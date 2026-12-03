import { expect, type Page } from "@playwright/test";
import type { LedgerChange } from "../../../src/lib/partner-ledger";
import type { setupLedgerDatabase } from "../../fixtures/partner-ledger-db";

type LedgerRequest = {
  p_edition: string;
  p_prospect: string;
  p_request: string;
  p_change: LedgerChange;
};
type LedgerFaults = {
  dropReply?: (request: LedgerRequest) => boolean;
  dropBudgetReply?: () => boolean;
  budgetUnavailable?: () => boolean;
  summaryUnavailable?: () => boolean;
  detailUnavailable?: (prospect: string) => boolean;
};

export async function signInLedger(
  p: Page,
  actor: string,
  {
    as,
    read,
    details,
    write,
    budget,
    saveBudget,
  }: Awaited<ReturnType<typeof setupLedgerDatabase>>,
  faults: LedgerFaults = {},
) {
  p.setDefaultTimeout(7500);
  const account = {
    id: actor,
    email: "fixture@example.test",
    aud: "authenticated",
    role: "authenticated",
    created_at: "2026-01-01T00:00:00Z",
    app_metadata: {},
    user_metadata: {},
  };
  await p.route("**/auth/v1/user", (route) => route.fulfill({ json: account }));
  await p.route("**/rest/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const source = url.pathname.split("/").at(-1)!;
    const filters = url.searchParams;
    if (source === "save_partner_ledger") {
      const { p_edition, p_prospect, p_request, p_change } = route
        .request()
        .postDataJSON();
      try {
        const id = await write(
          actor,
          p_change,
          p_request,
          p_edition,
          p_prospect,
        );
        if (faults.dropReply?.({ p_edition, p_prospect, p_request, p_change }))
          return route.abort("connectionreset");
        return route.fulfill({ json: id });
      } catch (error) {
        const { code, message } = error as {
          code?: string;
          message: string;
        };
        return route.fulfill({
          status: code === "42501" ? 403 : 400,
          json: { code, message },
        });
      }
    }
    const args =
      route.request().method() === "POST" ? route.request().postDataJSON() : {};
    const edition = args.p_edition ?? filters.get("p_edition");
    if (source === "budget_items") {
      if (faults.budgetUnavailable?.()) {
        return route.fulfill({
          status: 503,
          json: { message: "Fiktivní výpadek rozpočtových položek" },
        });
      }
      return route.fulfill({ json: await budget(actor, edition) });
    }
    if (source === "save_budget_item") {
      try {
        const id = await saveBudget(actor, args.p_change, {
          id: args.p_item,
          version: args.p_version,
          request: args.p_request,
          edition,
        });
        if (faults.dropBudgetReply?.()) return route.abort("connectionreset");
        return route.fulfill({ json: id });
      } catch (error) {
        const { code, message } = error as { code?: string; message: string };
        return route.fulfill({
          status: code === "42501" ? 403 : 400,
          json: { code, message },
        });
      }
    }
    if (source === "partner_ledger") {
      if (faults.summaryUnavailable?.()) {
        return route.fulfill({
          status: 503,
          json: { message: "Fiktivní výpadek přehledu" },
        });
      }
      return route.fulfill({ json: await read(actor, edition) });
    }
    if (source === "partner_ledger_details") {
      const prospect = args.p_prospect ?? filters.get("p_prospect");
      if (faults.detailUnavailable?.(prospect)) {
        return route.fulfill({
          status: 503,
          json: { message: "Fiktivní výpadek detailu" },
        });
      }
      return route.fulfill({ json: await details(actor, edition, prospect) });
    }
    if (source === "save_partner") {
      const { e, payload } = args;
      try {
        const [saved] = await as<{ id: string }>(
          actor,
          "select save_partner($1, $2::jsonb) id",
          [e, JSON.stringify(payload)],
        );
        return route.fulfill({ json: saved.id });
      } catch (error) {
        const { code, message } = error as { code?: string; message: string };
        return route.fulfill({
          status: code === "42501" ? 403 : 400,
          json: { code, message },
        });
      }
    }
    if (source === "partner_amounts" || source === "partner_invoices")
      return route.fulfill({
        json: await as(actor, `select * from ${source}($1)`, [edition]),
      });
    if (
      [
        "editions",
        "edition_members",
        "organizations",
        "people",
        "partner_prospects",
        "edition_partnerships",
        "partner_deliverables",
        "partner_historical_records",
        "audit_log",
      ].includes(source)
    ) {
      // Match the REST JSON date format instead of PGlite's JavaScript Dates.
      const rows = await as<{ body: unknown }>(
        actor,
        `select to_jsonb(row_data) body from ${source} row_data`,
      );
      return route.fulfill({ json: rows.map((row) => row.body) });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: actor,
    exp: Math.floor(Date.now() / 1000) + 3600,
    role: "authenticated",
    session_id: actor,
  })}.${crypto.randomUUID()}`;
  await p.goto(
    `/#access_token=${token}&refresh_token=fixture&expires_in=3600&token_type=bearer&type=signup`,
  );
  await expect(
    p.getByRole("heading", { name: "Partneři", exact: true }),
  ).toBeVisible();
}
