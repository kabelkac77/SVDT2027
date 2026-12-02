import { expect, test, type Page } from "@playwright/test";
import { setupBudgetDatabase } from "../fixtures/budget-db";
import { ledgerFixture as f } from "../fixtures/partner-ledger-db";
import { signInLedger } from "./fixtures/partner-ledger";

const budget = (page: Page) => page.getByRole("button", { name: /^Rozpočet/ });
const rows = (page: Page) =>
  page.getByRole("region", { name: "Samostatné položky" });
const dialog = (page: Page) => page.getByRole("dialog");
const save = (page: Page) =>
  dialog(page).getByRole("button", { name: "Uložit", exact: true }).click();
const edit = (page: Page, title: string) =>
  rows(page).getByRole("button", { name: title, exact: true }).click();

for (const withPartners of [true, false]) {
  test(`first manual budget read can be retried ${withPartners ? "with" : "without"} partner finance access`, async ({
    page,
  }) => {
    const database = await setupBudgetDatabase();
    try {
      if (!withPartners) {
        await database.db.query(
          "delete from svdt_finance.partner_grants where edition_id=$1 and user_id=$2",
          [f.edition, f.vlasta],
        );
      }
      const title = "Fiktivní rozpočtový výdaj";
      await database.saveBudget(f.vlasta, {
        title,
        direction: "expense",
        planned_minor: 160025,
        confirmed_minor: null,
        category: "",
        note: "",
      });
      let unavailable = true;
      await signInLedger(page, f.vlasta, database, {
        budgetUnavailable: () => unavailable,
      });

      await budget(page).click();
      const partner = page.getByRole("button", { name: f.name, exact: true });
      if (withPartners) await expect(partner).toBeVisible();
      else await expect(partner).toHaveCount(0);
      await expect(rows(page).getByRole("status")).toContainText(
        "Rozpočtové položky se nepodařilo načíst.",
      );
      await expect(rows(page).getByRole("table")).toHaveCount(0);
      await expect(
        rows(page).getByRole("button", { name: "Přidat výdaj" }),
      ).toHaveCount(0);

      unavailable = false;
      await rows(page).getByRole("button", { name: "Načíst znovu" }).click();
      const item = rows(page).getByRole("row").filter({ hasText: title });
      await expect(item).toHaveCount(1);
      await expect(item).toContainText(/1\s600,25\sKč/);

      await database.db.query(
        "delete from svdt_finance.budget_grants where edition_id=$1 and user_id=$2",
        [f.edition, f.vlasta],
      );
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect(rows(page)).toHaveCount(0);
      await expect(page.getByText(title, { exact: true })).toHaveCount(0);
      if (withPartners) await expect(partner).toBeVisible();
      else {
        await page.getByRole("button", { name: /^Partneři/ }).click();
        await expect(budget(page)).toHaveCount(0);
      }
    } finally {
      await database.db.close();
    }
  });
}

test("standalone income and expense can be created from the edition budget", async ({
  page,
  browser,
}) => {
  const database = await setupBudgetDatabase();
  const desktop = await browser.newContext();
  const readOnly = await browser.newContext();
  const outsider = await browser.newContext();
  try {
    const vojta = await desktop.newPage();
    const reader = await readOnly.newPage();
    const member = await outsider.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    let responsesToDrop = 1;
    await signInLedger(page, f.vlasta, database, {
      dropBudgetReply: () => responsesToDrop-- > 0,
    });
    await signInLedger(vojta, f.vojta, database);
    await signInLedger(reader, f.reader, database);
    await signInLedger(member, f.member, database);

    await budget(page).click();
    await rows(page).getByRole("button", { name: "Přidat výdaj" }).click();
    await expect(dialog(page)).toBeInViewport({ ratio: 1 });
    await dialog(page)
      .getByLabel("Název", { exact: true })
      .fill("Fiktivní materiál");
    await save(page);
    await expect(dialog(page).getByRole("alert")).toContainText(
      "nepodařilo ověřit",
    );
    expect((await database.budget(f.vlasta))?.items).toHaveLength(1);
    await dialog(page).getByRole("button", { name: "Zkusit znovu" }).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(
      (
        await database.db.query(
          "select 1 from svdt_finance.budget_item_changes",
        )
      ).rows,
    ).toHaveLength(1);
    await expect(
      rows(page).getByRole("row").filter({ hasText: "Fiktivní materiál" }),
    ).toContainText("Výdaj");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);

    await budget(vojta).click();
    await edit(vojta, "Fiktivní materiál");
    await dialog(vojta)
      .getByLabel("Plán (Kč)", { exact: true })
      .fill("1 600,25");
    await dialog(vojta).getByLabel("Domluveno (Kč)", { exact: true }).fill("0");
    await save(vojta);
    await expect(
      rows(vojta).getByRole("row").filter({ hasText: "Fiktivní materiál" }),
    ).toContainText(/1\s600,25\sKč/);

    await rows(vojta).getByRole("button", { name: "Přidat příjem" }).click();
    await dialog(vojta)
      .getByLabel("Název", { exact: true })
      .fill("Fiktivní dotace");
    await save(vojta);
    await expect(
      rows(vojta).getByRole("row").filter({ hasText: "Fiktivní dotace" }),
    ).toContainText("Příjem");

    await page.reload();
    await budget(page).click();
    await edit(page, "Fiktivní materiál");
    await expect(
      dialog(page).getByLabel("Plán (Kč)", { exact: true }),
    ).toHaveValue("1600.25");
    await expect(
      dialog(page).getByLabel("Domluveno (Kč)", { exact: true }),
    ).toHaveValue("0");
    await dialog(page).getByRole("button", { name: "Zrušit" }).click();
    await expect(rows(page)).toContainText("Fiktivní dotace");

    await budget(reader).click();
    await expect(rows(reader)).toContainText("Fiktivní materiál");
    await expect(rows(reader).getByRole("button")).toHaveCount(0);
    await expect(budget(member)).toHaveCount(0);
    await expect(rows(member)).toHaveCount(0);

    await vojta.getByLabel("Ročník", { exact: true }).selectOption(f.archive);
    await budget(vojta).click();
    await expect(rows(vojta)).toContainText(
      "Žádné samostatné rozpočtové položky.",
    );
    await expect(rows(vojta).getByRole("button")).toHaveCount(0);
  } finally {
    await Promise.all([desktop.close(), readOnly.close(), outsider.close()]);
    await database.db.close();
  }
});

test("standalone budget edits preserve the newer version and hide data after grant removal", async ({
  page,
}) => {
  const database = await setupBudgetDatabase();
  try {
    const change = {
      title: "Fiktivní tisk",
      direction: "expense",
      planned_minor: 200000,
      confirmed_minor: null,
      category: "Produkce",
      note: "",
    } as const;
    const id = await database.saveBudget(f.vlasta, change);
    await signInLedger(page, f.vlasta, database);
    await budget(page).click();
    await edit(page, change.title);
    const planned = dialog(page).getByLabel("Plán (Kč)", { exact: true });
    await planned.fill("2500");
    await database.saveBudget(
      f.vojta,
      { ...change, planned_minor: 300000 },
      { id, version: 1 },
    );
    await save(page);
    await expect(dialog(page).getByRole("alert")).toContainText(
      "mezitím někdo upravil",
    );
    await expect(planned).toHaveValue("2500");
    await expect(
      dialog(page).getByRole("button", { name: "Uložit", exact: true }),
    ).toBeDisabled();
    const latest = dialog(page).getByRole("button", {
      name: "Převzít uložené údaje",
    });
    await latest.click();
    await expect(planned).toHaveValue("3000");
    await planned.fill("4000");
    await save(page);
    await expect(rows(page)).toContainText(/4\s000,00\sKč/);

    await edit(page, change.title);
    await database.db.query(
      "delete from svdt_finance.budget_grants where edition_id=$1 and user_id=$2",
      [f.edition, f.vlasta],
    );
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(dialog(page)).toHaveCount(0);
    await expect(rows(page)).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: f.name, exact: true }),
    ).toBeVisible();
  } finally {
    await database.db.close();
  }
});
