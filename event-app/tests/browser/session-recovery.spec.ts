import { expect, test, type Page } from "@playwright/test";
import {
  ledgerFixture as f,
  setupLedgerDatabase,
} from "../fixtures/partner-ledger-db";
import { signInLedger } from "./fixtures/partner-ledger";
import { token } from "./fixtures/operations";
import { crewFixture, sheet } from "./fixtures/crew-roster";
import type { InvoiceChange } from "../../src/lib/partner-invoices";

const recovery = (page: Page) =>
  page.getByRole("dialog", { name: "Obnovení přihlášení" });
const jwtError = (message: string) => ({
  status: 401,
  json: { code: "PGRST303", message },
});
const open = (page: Page) =>
  page.locator(".pt-name:visible").filter({ hasText: f.name }).click();
const step = (page: Page) =>
  page.getByRole("textbox", { name: "Další krok", exact: true });
const save = (page: Page) =>
  step(page)
    .locator("..")
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
const invoice = (page: Page) =>
  page.getByRole("dialog", { name: "Fakturace · " + f.name });

async function writeInvoice(
  database: Awaited<ReturnType<typeof setupLedgerDatabase>>,
  change: InvoiceChange,
) {
  const [result] = await database.as<{ version: number }>(
    f.vlasta,
    "select save_partner_invoice($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) version",
    [change.p_edition, change.p_prospect, change.p_invoice, change.p_reference,
      change.p_issued_on, change.p_due_on, change.p_amount_minor, change.p_status,
      change.p_version, change.p_request],
  );
  return result.version;
}

for (const mobile of [false, true]) {
  test(`invoice stays open through ${mobile ? "mobile reauthentication" : "desktop clock recovery"}`, async ({
    page,
  }) => {
    const database = await setupLedgerDatabase();
    try {
      if (mobile) await page.setViewportSize({ width: 390, height: 844 });
      await signInLedger(page, f.vlasta, database);
      if (mobile) await page.locator(".pv9-more summary").click();
      await page.getByRole("button", { name: "Všechny sloupce", exact: true }).click();
      await page.getByRole("button", { name: "Fakturace: " + f.name, exact: true }).click();
      await invoice(page).getByRole("button", {
        name: mobile ? "Upravit TEST-01" : "Přidat fakturu",
        exact: true,
      }).click();
      const reference = mobile ? "TEST-89-ZMĚNA" : "TEST-89";
      await invoice(page).getByLabel("Číslo faktury").fill(reference);
      await invoice(page).getByLabel("Datum vystavení").fill("2027-01-03");
      await invoice(page).getByLabel("Splatnost").fill("2027-01-17");
      await invoice(page).getByLabel("Částka faktury (Kč)").fill("4321,50");
      if (mobile) await invoice(page).getByLabel("Stav dokladu").selectOption("void");

      let readingUnavailable = !mobile;
      if (mobile) {
        await page.route("**/auth/v1/token?grant_type=refresh_token", (route) =>
          route.fulfill({ status: 400, json: {
            code: "refresh_token_not_found", error_code: "refresh_token_not_found",
          } }),
        );
      }
      await page.route("**/rest/v1/rpc/partner_invoices?*", (route) =>
        readingUnavailable
          ? route.fulfill({ status: 404, json: { code: "PGRST202" } })
          : route.fallback(),
      );
      const submissions: InvoiceChange[] = [];
      await page.route("**/rest/v1/rpc/save_partner_invoice", async (route) => {
        const change: InvoiceChange = route.request().postDataJSON();
        submissions.push(change);
        if (submissions.length === 1) {
          if (mobile) await writeInvoice(database, change);
          return route.fulfill(jwtError(mobile ? "JWT expired" : "JWT issued at future"));
        }
        return route.fulfill({ json: await writeInvoice(database, change) });
      });

      await invoice(page).getByRole("button", { name: "Uložit fakturu" }).click();
      await expect(recovery(page)).toContainText(
        mobile ? "Přihlášení vypršelo" : "čas vydání přihlášení",
      );
      await expect(invoice(page).getByLabel("Číslo faktury")).toBeHidden();
      expect(submissions).toHaveLength(1);
      if (mobile) {
        const second = await page.context().newPage();
        await signInLedger(second, f.vlasta, database);
        await second.close();
      } else {
        await recovery(page).getByRole("button", { name: "Zkusit znovu" }).click();
        await expect(invoice(page).getByRole("status")).toContainText("Fakturace není dostupná");
        await expect(invoice(page).getByRole("button", { name: "Uložit fakturu" })).toHaveCount(0);
        readingUnavailable = false;
        await invoice(page).getByRole("button", { name: "Načíst faktury znovu" }).click();
      }

      await expect(invoice(page).getByLabel("Číslo faktury")).toHaveValue(reference);
      await expect(invoice(page).getByLabel("Datum vystavení")).toHaveValue("2027-01-03");
      await expect(invoice(page).getByLabel("Splatnost")).toHaveValue("2027-01-17");
      await expect(invoice(page).getByLabel("Částka faktury (Kč)")).toHaveValue("4321,50");
      await expect(invoice(page).getByLabel("Stav dokladu")).toHaveValue(mobile ? "void" : "issued");
      expect(submissions).toHaveLength(1);
      await invoice(page).getByRole("button", { name: "Uložit fakturu" }).click();
      await expect(invoice(page)).toHaveCount(0);
      expect(submissions).toHaveLength(2);
      expect(submissions[1]).toEqual(submissions[0]);
      expect(submissions[1].p_version).toBe(mobile ? 1 : 0);

      const row = (await database.db.query(
        `select (select count(*)::int from svdt_finance.invoices where item_id=$1) documents,
                (select count(*)::int from svdt_finance.invoice_changes where invoice_id=$2) history,
                reference, amount_minor, status, version
         from svdt_finance.invoices where id=$2 and item_id=$1`,
        [f.item, submissions[0].p_invoice],
      )).rows;
      expect(row).toEqual([{
        documents: mobile ? 2 : 3, history: 1, reference, amount_minor: 432150,
        status: mobile ? "void" : "issued", version: mobile ? 2 : 1,
      }]);
    } finally {
      await database.db.close();
    }
  });
}

test("invoices discard the draft on confirmed revocation even when the grant later returns", async ({ page }) => {
  const database = await setupLedgerDatabase();
  try {
    await signInLedger(page, f.vlasta, database);
    await page.getByRole("button", { name: "Všechny sloupce", exact: true }).click();
    const access = page.getByRole("button", { name: "Fakturace: " + f.name, exact: true });
    await access.click();
    await invoice(page).getByRole("button", { name: "Přidat fakturu" }).click();
    await invoice(page).getByLabel("Číslo faktury").fill("SOUKROMÝ TEST");
    const setPermission = (permission: "read" | "write") =>
      database.db.query(
        "update svdt_finance.partner_grants set permission=$1 where user_id=$2 and edition_id=$3",
        [permission, f.vlasta, f.edition],
      );
    const retryRead = () => page.evaluate(() => window.dispatchEvent(new Event("svdt:retry-session-reads")));
    await setPermission("read");
    await retryRead();
    await expect(invoice(page).getByText("TEST-01", { exact: true })).toBeVisible();
    await expect(invoice(page).getByLabel("Číslo faktury")).toHaveCount(0);
    await expect(invoice(page).getByRole("button", { name: "Přidat fakturu" })).toHaveCount(0);

    await setPermission("write");
    await retryRead();
    await invoice(page).getByRole("button", { name: "Přidat fakturu" }).click();
    await expect(invoice(page).getByLabel("Číslo faktury")).toHaveValue("");
    expect((await database.db.query("select * from svdt_finance.invoice_changes")).rows).toHaveLength(0);
  } finally {
    await database.db.close();
  }
});

async function openDraft(page: Page) {
  await open(page);
  await page
    .getByRole("button", { name: "Upravit další krok", exact: true })
    .click();
  await step(page).fill("Rozepsaný fiktivní kontakt");
}

test("Partners automatically retry a future token and offer Czech retry for a persistent failure", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  try {
    await signInLedger(page, f.vlasta, database);
    let remaining = 1;
    let persistent = false;
    let rejected = 0;
    let refreshes = 0;
    await page.route("**/auth/v1/token?grant_type=refresh_token", (route) => {
      refreshes++;
      return route.abort();
    });
    await page.route("**/rest/v1/editions?*", (route) => {
      if (persistent || remaining-- > 0) {
        rejected++;
        return route.fulfill(jwtError("JWT issued at future"));
      }
      return route.fallback();
    });
    await page.reload();
    await expect(
      page.getByRole("button", { name: f.name, exact: true }),
    ).toBeVisible();
    expect(rejected).toBe(1);
    expect(refreshes).toBe(0);
    expect(await recovery(page).count()).toBe(0);

    persistent = true;
    await page.reload();
    await expect(recovery(page)).toContainText("čas vydání přihlášení");
    expect(rejected).toBeGreaterThanOrEqual(4);
    persistent = false;
    await recovery(page).getByRole("button", { name: "Zkusit znovu" }).click();
    await expect(
      page.getByRole("button", { name: f.name, exact: true }),
    ).toBeVisible();
    expect(refreshes).toBe(0);
    await expect(page.getByText("JWT issued at future")).toHaveCount(0);
  } finally {
    await database.db.close();
  }
});

test("Crew also retries a future token for a read-only role RPC", async ({
  page,
}) => {
  await crewFixture(page);
  let failures = 0;
  await page.route("**/rest/v1/rpc/crew_role", (route) => {
    if (failures === 0) {
      failures++;
      return route.fulfill(jwtError("JWT issued at future"));
    }
    return route.fallback();
  });
  await page.reload();
  await expect(sheet(page).locator(".crew-group-row")).toHaveCount(4);
  expect(failures).toBe(1);
  await expect(recovery(page)).toHaveCount(0);
});

test("an expired session in an open editor refreshes once and keeps the write explicit", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  try {
    await signInLedger(page, f.vlasta, database);
    await openDraft(page);
    let refreshes = 0;
    let submissions = 0;
    await page.route("**/auth/v1/token?grant_type=refresh_token", (route) => {
      refreshes++;
      return route.fulfill({
        json: {
          access_token: token(f.vlasta),
          refresh_token: "renewed-fixture",
          token_type: "bearer",
          expires_in: 3600,
          user: {
            id: f.vlasta,
            email: "fixture@example.test",
            aud: "authenticated",
            role: "authenticated",
            created_at: "2026-01-01T00:00:00Z",
          },
        },
      });
    });
    await page.route("**/rest/v1/rpc/save_partner", (route) => {
      submissions++;
      return submissions === 1
        ? route.fulfill(jwtError("JWT expired"))
        : route.fallback();
    });
    await save(page);
    await expect(step(page).locator("..").getByRole("alert")).toContainText(
      "Uložení můžeš zopakovat",
    );
    await expect(step(page)).toHaveValue("Rozepsaný fiktivní kontakt");
    expect(submissions).toBe(1);
    expect(refreshes).toBe(1);
    await save(page);
    await expect(step(page)).toHaveCount(0);
    expect(submissions).toBe(2);
    expect(
      (
        await database.db.query(
          "select next_step, version from partner_prospects where id=$1",
          [f.prospect],
        )
      ).rows[0],
    ).toEqual({ next_step: "Rozepsaný fiktivní kontakt", version: 2 });
  } finally {
    await database.db.close();
  }
});

for (const { user, same } of [
  { user: f.vlasta, same: true },
  { user: f.vojta, same: false },
]) {
  test(`reauthentication after session expiry ${same ? "preserves the same user's draft" : "drops the previous user's draft"}`, async ({
    page,
  }) => {
    const database = await setupLedgerDatabase();
    try {
      await signInLedger(page, f.vlasta, database);
      await openDraft(page);
      let expired = true;
      await page.route("**/auth/v1/token?grant_type=refresh_token", (route) =>
        route.fulfill({
          status: 400,
          json: {
            code: "refresh_token_not_found",
            error_code: "refresh_token_not_found",
            msg: "synthetic expiry",
          },
        }),
      );
      await page.route("**/rest/v1/rpc/save_partner", (route) =>
        expired ? route.fulfill(jwtError("JWT expired")) : route.fallback(),
      );
      await save(page);
      await expect(recovery(page)).toContainText("Přihlášení vypršelo");
      await expect(step(page)).toBeHidden();
      await recovery(page)
        .getByRole("button", { name: "Zkusit znovu" })
        .click();
      await expect(recovery(page)).toContainText(
        "Přihlášení zatím není k dispozici",
      );
      expired = false;

      const second = await page.context().newPage();
      await signInLedger(second, user, database);
      await expect(recovery(page)).toHaveCount(0);
      if (same) {
        await expect(step(page)).toHaveValue("Rozepsaný fiktivní kontakt");
        await save(page);
        await expect(step(page)).toHaveCount(0);
        expect(
          (
            await database.db.query(
              "select version from partner_prospects where id=$1",
              [f.prospect],
            )
          ).rows[0],
        ).toEqual({ version: 2 });
      } else {
        await expect(step(page)).toHaveCount(0);
        await expect(
          page.getByText("Rozepsaný fiktivní kontakt", { exact: true }),
        ).toHaveCount(0);
        expect(
          (
            await database.db.query(
              "select version from partner_prospects where id=$1",
              [f.prospect],
            )
          ).rows[0],
        ).toEqual({ version: 1 });
      }
      await second.close();
    } finally {
      await database.db.close();
    }
  });
}
