import { expect, type Page, type Route } from "@playwright/test";
import type {
  LedgerChange,
  LedgerDetails,
  LedgerSummary,
} from "../../../src/lib/partner-ledger";
import type { setupLedgerDatabase } from "../../fixtures/partner-ledger-db";

// The fixture omits the total, so clients must read through the empty page.
export function pagedRows(route: Route, rows: unknown[]) {
  const params = new URL(route.request().url()).searchParams;
  const offset = Number(params.get("offset") ?? 0);
  const limit = Number(params.get("limit") ?? rows.length);
  return route.fulfill({ json: rows.slice(offset, offset + limit) });
}

export type LedgerRequest = {
  p_edition: string;
  p_prospect: string;
  p_request: string;
  p_change: LedgerChange;
};
type LedgerFaults = {
  dropReply?: (request: LedgerRequest) => boolean;
  dropBeforeWrite?: (request: LedgerRequest) => boolean;
  receiptUnavailable?: () => boolean;
  dropBudgetReply?: () => boolean;
  budgetUnavailable?: () => boolean;
  summaryUnavailable?: () => boolean;
  detailUnavailable?: (prospect: string) => boolean;
  summarySnapshot?: () => LedgerSummary[] | undefined;
  detailSnapshot?: (prospect: string) => LedgerDetails | undefined;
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
    if (
      source === "save_partner_ledger" ||
      source === "save_partner_payment_attempt"
    ) {
      const { p_edition, p_prospect, p_actor, p_request, p_change } = route
        .request()
        .postDataJSON();
      const request = { p_edition, p_prospect, p_request, p_change };
      try {
        if (faults.dropBeforeWrite?.(request))
          return route.abort("connectionreset");
        const id =
          source === "save_partner_payment_attempt"
            ? (
                await as<{ id: string }>(
                  actor,
                  "select save_partner_payment_attempt($1,$2,$3,$4,$5::jsonb) id",
                  [
                    p_edition,
                    p_prospect,
                    p_actor,
                    p_request,
                    JSON.stringify(p_change),
                  ],
                )
              )[0].id
            : await write(actor, p_change, p_request, p_edition, p_prospect);
        if (faults.dropReply?.(request)) return route.abort("connectionreset");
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
    if (source === "partner_payment_receipt") {
      if (faults.receiptUnavailable?.())
        return route.fulfill({
          status: 503,
          json: { message: "Fiktivní výpadek ověření platby" },
        });
      try {
        const [result] = await as<{ id: string | null }>(
          actor,
          "select partner_payment_receipt($1,$2,$3,$4) id",
          [args.p_edition, args.p_prospect, args.p_actor, args.p_request],
        );
        return route.fulfill({ json: result.id });
      } catch (error) {
        const { code, message } = error as { code?: string; message?: string };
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
      return pagedRows(route, faults.summarySnapshot?.() ?? (await read(actor, edition)));
    }
    if (source === "partner_ledger_details") {
      const prospect = args.p_prospect ?? filters.get("p_prospect");
      if (faults.detailUnavailable?.(prospect)) {
        return route.fulfill({
          status: 503,
          json: { message: "Fiktivní výpadek detailu" },
        });
      }
      return route.fulfill({
        json:
          faults.detailSnapshot?.(prospect) ??
          (await details(actor, edition, prospect)),
      });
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
      return pagedRows(route, await as(actor, `select * from ${source}($1)`, [edition]));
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
      return pagedRows(route, rows.map((row) => row.body));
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
    p.getByRole("heading", { name: /^Partneři 202[67]$/ }),
  ).toBeVisible();
}
