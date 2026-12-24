import { test, expect } from "@playwright/test";
import {
  ledgerFixture as f,
  setupLedgerDatabase,
} from "../fixtures/partner-ledger-db";
import { retrySessionReadsEvent } from "../../src/lib/session-recovery";
import { signInLedger } from "./fixtures/partner-ledger";

test("krátké stránky zachovají druhou firmu i částku, výpadek nabídne opakování", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  try {
    await database.as(
      f.vojta,
      "select save_partner_amount($1,$2,$3,$4,$5,$6)",
      [f.edition, f.other, "confirmed_minor", 78901, 0, crypto.randomUUID()],
    );
    await signInLedger(page, f.vojta, database);
    const prospects = await database.as(
      f.vojta,
      "select * from partner_prospects order by id",
    );
    const amounts = await database.as(
      f.vojta,
      "select * from partner_amounts($1) order by prospect_id",
      [f.edition],
    );
    let failAmounts = true;
    let failProspects = false;
    for (const [source, rows] of [
      ["partner_prospects", prospects],
      ["rpc/partner_amounts", amounts],
    ] as const) {
      await page.route("**/rest/v1/" + source + "?*", (route) => {
        const offset = Number(
          new URL(route.request().url()).searchParams.get("offset"),
        );
        if (
          offset > 0 &&
          (source === "partner_prospects" ? failProspects : failAmounts)
        )
          return route.fulfill({
            status: 503,
            headers: {
              "Retry-After": "0",
              "Access-Control-Expose-Headers": "Retry-After",
            },
            json: { message: "Fiktivní výpadek" },
          });
        return route.fulfill({ json: rows.slice(offset, offset + 1) });
      });
    }
    const showTable = () =>
      page
        .getByRole("button", { name: "Všechny sloupce", exact: true })
        .click();
    const second = page.getByRole("button", {
      name: "Kč potvrzené: Jiná fiktivní firma",
      exact: true,
    });
    const first = page.getByRole("button", {
      name: "Kč potvrzené: " + f.name,
      exact: true,
    });
    await page.reload();
    await showTable();
    await expect(
      page.getByRole("row").filter({ hasText: "Jiná fiktivní firma" }),
    ).toBeVisible();
    const notice = page
      .getByRole("status")
      .filter({ hasText: "Partnerské částky se nepodařilo načíst." });
    await expect(notice).toBeVisible();
    await expect(first).toHaveCount(0);
    await expect(second).toHaveCount(0);
    failAmounts = false;
    await notice.getByRole("button", { name: "Zkusit znovu" }).click();
    await expect(first).toBeVisible();
    await expect(second).toContainText("789,01");
    await expect(notice).toHaveCount(0);

    await page.setViewportSize({ width: 320, height: 780 });
    failProspects = true;
    await page.reload();
    await expect(page.locator(".banners [role=alert]")).toHaveText(
      "Údaje Partnerů se nepodařilo načíst celé. Zkus je načíst znovu. Načíst znovu",
      { timeout: 12000 },
    );
    await expect(
      page.getByText(f.name, { exact: true }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    failProspects = false;
    await page
      .getByRole("button", { name: "Načíst znovu", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Přijato: Jiná fiktivní firma",
        exact: true,
      }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await database.db.close();
  }
});

test("výpadek druhé stránky faktur ponechá návrh, odebrání přístupu ho zruší", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  try {
    await signInLedger(page, f.vlasta, database);
    await page
      .getByRole("button", { name: "Všechny sloupce", exact: true })
      .click();
    const access = page.getByRole("button", {
      name: "Fakturace: " + f.name,
      exact: true,
    });
    const dialog = page.getByRole("dialog", { name: "Fakturace · " + f.name });
    const field = dialog.getByLabel("Číslo faktury");
    const start = () =>
      dialog.getByRole("button", { name: "Přidat fakturu" }).click();
    await access.click();
    await start();
    await field.fill("Fiktivní návrh");
    let outcome: "unavailable" | "denied" | "ready" = "unavailable";
    await page.route("**/rest/v1/rpc/partner_invoices?*", async (route) => {
      const offset = Number(
        new URL(route.request().url()).searchParams.get("offset"),
      );
      if (offset > 0 && outcome === "denied")
        return route.fulfill({ status: 403, json: { code: "42501" } });
      if (offset > 0 && outcome === "unavailable")
        return route.fulfill({
          status: 503,
          json: { message: "Fiktivní výpadek" },
        });
      const rows = await database.as(
        f.vlasta,
        "select * from partner_invoices($1) order by invoice_id",
        [f.edition],
      );
      return route.fulfill({ json: rows.slice(offset, offset + 1) });
    });
    const refresh = () =>
      page.evaluate(
        (event) => window.dispatchEvent(new Event(event)),
        retrySessionReadsEvent,
      );
    await refresh();
    await expect(dialog.getByRole("status")).toContainText(
      "Fakturace není dostupná",
    );
    outcome = "ready";
    await refresh();
    await expect(field).toHaveValue("Fiktivní návrh");

    outcome = "denied";
    await refresh();
    await expect(dialog).toHaveCount(0);
    await expect(access).toHaveCount(0);
    outcome = "ready";
    await refresh();
    await expect(access).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await access.click();
    await start();
    await expect(field).toHaveValue("");
    expect(
      (await database.db.query("select * from svdt_finance.invoice_changes"))
        .rows,
    ).toHaveLength(0);
  } finally {
    await database.db.close();
  }
});
