import { type Page, expect } from "@playwright/test";
import type { setupStaffingDatabase } from "../../fixtures/crew-staffing-db";
import type { setupBrigadesDatabase } from "../../fixtures/brigades-db";
import { token } from "./operations";

type Database = Awaited<ReturnType<typeof setupStaffingDatabase>>;
type StaffFaults = {
  dropWrite?: () => boolean;
  staffingUnavailable?: () => boolean;
  brigades?: Awaited<ReturnType<typeof setupBrigadesDatabase>>["brigades"];
  dropBrigadeReply?: (
    kind: string,
    payload: Record<string, unknown>,
  ) => boolean;
};

export async function signInStaffing(
  page: Page,
  database: Database,
  actor: string,
  faults: StaffFaults = {},
) {
  page.setDefaultTimeout(7500);
  const { as, board, names, write, crew } = database;
  await page.route("**/auth/v1/user", (route) =>
    route.fulfill({
      json: {
        id: actor,
        email: "fixture@example.invalid",
        aud: "authenticated",
        role: "authenticated",
        created_at: "2026-01-01T00:00:00Z",
        app_metadata: {},
        user_metadata: {},
      },
    }),
  );
  await page.route("**/rest/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const source = url.pathname.split("/").at(-1)!;
    const args = route.request().postDataJSON() ?? {};
    const edition = url.searchParams.get("edition_id")?.replace(/^eq\./, "");
    try {
      if (source === "crew_brigades_board" && faults.brigades) {
        return route.fulfill({
          json: await faults.brigades.board(actor, args.p_edition),
        });
      }
      if (source === "write_crew_brigade" && faults.brigades) {
        const result = await faults.brigades.write(
          actor,
          args.p_kind,
          args.p_term,
          args.p_change,
          args.p_edition,
          args.p_request,
        );
        if (faults.dropBrigadeReply?.(args.p_kind, args.p_change))
          return route.abort("connectionreset");
        return route.fulfill({ json: result });
      }
      if (source === "crew_staffing") {
        if (faults.staffingUnavailable?.()) {
          return route.fulfill({
            status: 503,
            json: { message: "Fiktivní výpadek čtení směn" },
          });
        }
        return route.fulfill({ json: await board(actor, args.p_edition) });
      }
      if (source === "crew_shift_names")
        return route.fulfill({
          json: await names(actor, args.p_shift, args.p_edition),
        });
      if (source === "write_crew_staffing") {
        const result = await write(
          actor,
          args.p_kind,
          args.p_change,
          args.p_edition,
          args.p_request,
        );
        if (faults.dropWrite?.()) return route.abort("connectionreset");
        return route.fulfill({ json: result });
      }
      if (source === "crew_write")
        return route.fulfill({
          json: await crew(actor, args.k, args.p, args.e, args.request_id),
        });
      if (
        [
          "crew_role",
          "crew_finance",
          "operations_registration_access",
        ].includes(source)
      ) {
        const rows = await as<{ value: string | boolean | null }>(
          actor,
          `select ${source}($1) as value`,
          [args.e],
        );
        return route.fulfill({ json: rows[0].value });
      }
      if (source === "crew_member_directory") {
        return route.fulfill({
          json: await as(actor, "select * from crew_member_directory($1)", [
            args.e,
          ]),
        });
      }
      if (source === "editions") {
        return route.fulfill({
          json: await as(actor, "select * from editions order by year desc"),
        });
      }
      if (
        [
          "crew_categories",
          "crew_roster",
          "crew_members",
          "crew_compensation",
          "operations_tasks",
          "operations_zones",
          "operations_registrations",
          "operations_grants",
        ].includes(source)
      ) {
        return route.fulfill({
          json: await as(actor, `select * from ${source} where edition_id=$1`, [
            edition,
          ]),
        });
      }
    } catch (failure) {
      const { code, message } = failure as { code?: string; message: string };
      return route.fulfill({
        status: code === "42501" ? 403 : 400,
        json: { code, message },
      });
    }
    return route.fulfill({ status: 404, json: { code: "PGRST202" } });
  });
  await page.goto(
    `/crew#access_token=${token(actor)}&refresh_token=fixture&expires_in=3600&token_type=bearer&type=signup`,
  );
  await expect(
    page.getByRole("button", { name: "Směny a obsazení", exact: true }),
  ).toBeVisible();
}
