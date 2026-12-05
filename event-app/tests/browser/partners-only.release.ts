import { expect, test } from "@playwright/test";
import {
  ledgerFixture as f,
  setupLedgerDatabase,
} from "../fixtures/partner-ledger-db";
import { signInLedger } from "./fixtures/partner-ledger";

test("samostatní Partneři zapisují příjem přímo u firmy a nikdy neotevřou ruční rozpočet", async ({
  page,
}) => {
  const db = await setupLedgerDatabase();
  try {
    const budgetRequests: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (/\/rpc\/(save_)?budget_item(s)?$/.test(path))
        budgetRequests.push(path);
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await signInLedger(page, f.vlasta, db);
    const budget = page.getByRole("button", { name: /^Rozpočet/ });
    const cash = page.getByRole("button", {
      name: "Přijato: " + f.name,
      exact: true,
    });
    await expect(cash).toBeVisible();
    await expect(budget).toHaveCount(0);
    await cash.click();
    await page
      .getByRole("button", { name: "Zapsat platbu", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Částka (Kč)", { exact: true }).fill("12 000");
    await dialog.getByRole("button", { name: "Uložit", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(cash).toContainText(/12\s000\s+Kč/);
    await page.setViewportSize({ width: 1366, height: 768 });
    await expect(page.locator(".pt-table")).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page
      .locator(".partner-nav")
      .getByRole("button", { name: /^Plnění/ })
      .click();
    await expect(
      page.getByRole("heading", { name: "Plnění", exact: true }),
    ).toBeVisible();
    await page
      .locator(".partner-nav")
      .getByRole("button", { name: /^Partneři/ })
      .click();
    await expect(cash).toContainText(/12\s000\s+Kč/);
    await expect(budget).toHaveCount(0);
    expect(budgetRequests).toEqual([]);
    expect(
      (await db.details(f.vojta))?.movements.map((m) => m.amount_minor),
    ).toEqual([1200000]);
  } finally {
    await db.db.close();
  }
});

test("samostatné vydání zachová dřívější fiktivní Finance v demu", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Finance", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Ukázkový příspěvek partnera",
      exact: true,
    }),
  ).toBeVisible();
});
