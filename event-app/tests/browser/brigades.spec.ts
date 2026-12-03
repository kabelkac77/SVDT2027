import { expect, test, type Page } from "@playwright/test";
import { setupBrigadesDatabase } from "../fixtures/brigades-db";
import { staffingFixture as f } from "../fixtures/crew-staffing-db";
import { signInStaffing } from "./fixtures/staffing";

const open = (page: Page) =>
  page.getByRole("button", { name: "Brigády", exact: true }).click();
const editor = (page: Page) => page.getByRole("dialog");
const save = (page: Page) =>
  editor(page).getByRole("button", { name: "Uložit", exact: true }).click();
const matrix = (page: Page) =>
  page.getByRole("table", { name: "Termíny a účastníci" });
const row = (page: Page, work: string) =>
  matrix(page).getByRole("row").filter({ hasText: work });
const adjust = (page: Page, work: string) =>
  row(page, work)
    .getByRole("button", { name: `Upravit účast: ${f.name}`, exact: true })
    .click();
const refresh = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event("focus")));

test("one person keeps independent brigade terms and their confirmed race shift after retrying a correction", async ({
  page,
  browser,
}) => {
  test.setTimeout(45000);
  const database = await setupBrigadesDatabase();
  const { brigades, db } = database;
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  try {
    const race = await database.write(f.admin, "shift", {
      version: 0,
      category_id: f.registration,
      title: "Závodní sobota",
      day: "saturday",
      starts_at: "07:00",
      place: "Závodní zázemí",
      required_count: 1,
    });
    await database.write(f.lead, "assignment", {
      version: 0,
      shift_id: race.id,
      roster_id: database.anna.id,
      confirmed: true,
    });
    const raceBefore = await database.board(f.member);
    const financeBefore = await brigades.finance();
    let drop = true;
    await signInStaffing(page, database, f.lead, {
      brigades,
      dropBrigadeReply: (kind, payload) => {
        if (drop && kind === "participant" && payload.hours_minor === 425) {
          drop = false;
          return true;
        }
        return false;
      },
    });
    await open(page);
    const first = "Příprava vybavení";
    const second = "Úklid po závodě";
    for (const [work, date] of [
      [first, "2027-04-04"],
      [second, "2027-04-11"],
    ]) {
      await page.getByRole("button", { name: "Nová brigáda" }).click();
      await editor(page).getByLabel("Datum", { exact: true }).fill(date);
      await editor(page).getByLabel("Od", { exact: true }).fill("08:00");
      await editor(page).getByLabel("Do", { exact: true }).fill("12:00");
      await editor(page)
        .getByLabel("Místo", { exact: true })
        .fill("Fiktivní sklad");
      await editor(page).getByLabel("Popis práce").fill(work);
      await editor(page).getByLabel("Poznámka k termínu").fill("Vstup zleva.");
      await save(page);
      await row(page, work)
        .getByRole("button", { name: "Přidat člověka" })
        .click();
      await editor(page)
        .getByRole("combobox", { name: "Osoba", exact: true })
        .selectOption({ label: f.name });
      if (work === first) {
        await editor(page)
          .getByRole("combobox", { name: "Odpověď", exact: true })
          .selectOption("yes");
        await editor(page).getByLabel("Časová domluva").fill("Až od 9:00");
      } else {
        await editor(page)
          .getByRole("combobox", { name: "Skutečná účast", exact: true })
          .selectOption("true");
        await editor(page).getByLabel("Odpracované hodiny").fill("0");
      }
      await save(page);
      await expect(
        row(page, work).getByRole("button", {
          name: `Upravit účast: ${f.name}`,
        }),
      ).toBeVisible();
    }
    await expect(row(page, first)).toContainText("Až od 9:00");
    await expect(row(page, first)).toContainText("Účast nezapsána");
    await expect(row(page, second)).toContainText("Bez odpovědi");
    await expect(row(page, second).getByRole("cell").first()).toHaveText("0 h");
    const term = async (work: string) =>
      (await brigades.board(f.lead))!.terms.find((t) => t.work === work)!;
    const secondBefore = await term(second);
    const mobilePage = await mobile.newPage();
    await signInStaffing(mobilePage, database, f.member, { brigades });
    await open(mobilePage);
    const firstCard = mobilePage.getByRole("article", {
      name: first,
      exact: true,
    });
    await expect(firstCard.getByText(/Fiktivní sklad/)).toBeInViewport();
    await expect(firstCard).toContainText("08:00–12:00");
    await expect(matrix(mobilePage)).toHaveCount(0);
    expect(
      await mobilePage.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    await firstCard.getByRole("button", { name: "Upravit odpověď" }).click();
    await expect(
      editor(mobilePage).getByLabel("Odpracované hodiny"),
    ).toHaveCount(0);
    await editor(mobilePage)
      .getByRole("combobox", { name: "Odpověď", exact: true })
      .selectOption("unsure");
    await save(mobilePage);
    await expect(firstCard).toContainText("Ještě neví");
    await refresh(page);
    await expect(row(page, first)).toContainText("Ještě neví");

    await adjust(page, first);
    await editor(page)
      .getByRole("combobox", { name: "Skutečná účast", exact: true })
      .selectOption("true");
    await editor(page).getByLabel("Odpracované hodiny").fill("3,5");
    await save(page);
    await expect(row(page, first).getByRole("cell").first()).toHaveText(
      "3,5 h",
    );
    await adjust(page, first);
    await editor(page).getByLabel("Odpracované hodiny").fill("4,25");
    await save(page);
    await expect(editor(page).getByRole("alert")).toContainText(
      "nepodařilo ověřit",
    );
    expect((await term(first)).participants[0].hours_minor).toBe(425);
    await editor(page).getByRole("button", { name: "Zkusit znovu" }).click();
    await expect(editor(page)).toHaveCount(0);
    await expect(row(page, first).getByRole("cell").first()).toHaveText(
      "4,25 h",
    );
    await expect(row(page, second).getByRole("cell").first()).toHaveText("0 h");
    await expect(
      row(page, "Hodiny podle osoby").getByRole("cell").last(),
    ).toHaveText("4,25 h");
    const firstAfter = await term(first);
    expect(await term(second)).toEqual(secondBefore);
    expect(
      (
        await db.query(
          "select id from crew_brigade_audit where entity_id=$1 and after_data->>'hours_minor' = '425'",
          [firstAfter.participants[0].id],
        )
      ).rows,
    ).toHaveLength(1);
    expect(await database.board(f.member)).toEqual(raceBefore);
    expect(await brigades.finance()).toEqual(financeBefore);
    await refresh(mobilePage);
    await expect(firstCard).toContainText("Dorazil/a · 4,25 h");
    await mobilePage
      .getByRole("button", { name: "Provoz závodu", exact: true })
      .click();
    await expect(
      mobilePage.getByRole("article", { name: "Závodní sobota" }),
    ).toContainText("Potvrzeno");
    await open(mobilePage);
    await expect(firstCard).toBeVisible();

    await adjust(page, first);
    await editor(page).getByRole("button", { name: "Odebrat člověka" }).click();
    await editor(page)
      .getByRole("button", { name: "Odebrat", exact: true })
      .click();
    await expect(editor(page)).toHaveCount(0);
    await refresh(mobilePage);
    await expect(firstCard).toHaveCount(0);
    await expect(
      mobilePage.getByRole("article", { name: second, exact: true }),
    ).toBeVisible();
  } finally {
    await mobile.close();
    await db.close();
  }
});

test("the organizer loses scoped data on refresh and archive remains readable", async ({
  page,
  browser,
}) => {
  const database = await setupBrigadesDatabase();
  const { db, brigades } = database;
  const management = await browser.newContext();
  try {
    const term = {
      version: 0,
      category_id: f.registration,
      work_date: "2027-04-04",
      work: "Brigáda Registrace",
    };
    await brigades.write(f.lead, "term", null, term);
    await brigades.write(f.admin, "term", null, {
      ...term,
      category_id: f.vip,
      work: "Brigáda VIP",
    });
    const archiveArea = "10000000-0000-4000-8000-000000000033";
    await db.query(
      "insert into crew_categories(id,edition_id,name) values ($1,$2,'Archivní oblast')",
      [archiveArea, f.archive],
    );
    await db.query(
      "insert into crew_brigades(edition_id,category_id,work_date,work) values ($1,$2,'2026-04-05','Ukončená brigáda')",
      [f.archive, archiveArea],
    );

    await signInStaffing(page, database, f.lead, { brigades });
    await open(page);
    await expect(row(page, "Brigáda Registrace")).toBeVisible();
    await expect(page.getByText("Brigáda VIP", { exact: true })).toHaveCount(0);
    await db.query(
      "delete from crew_brigade_organizers where edition_id=$1 and user_id=$2",
      [f.edition, f.lead],
    );
    await refresh(page);
    await expect(matrix(page)).toHaveCount(0);
    await expect(
      page.getByText("Brigáda Registrace", { exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Nová brigáda" }),
    ).toHaveCount(0);

    const admin = await management.newPage();
    await signInStaffing(admin, database, f.admin, { brigades });
    await open(admin);
    await expect(row(admin, "Brigáda VIP")).toBeVisible();
    await admin
      .getByRole("combobox", { name: "Ročník", exact: true })
      .selectOption(f.archive);
    await expect(row(admin, "Ukončená brigáda")).toBeVisible();
    await expect(admin.getByText(/archivovaný/)).toBeVisible();
    await expect(
      admin.getByRole("button", { name: "Nová brigáda" }),
    ).toHaveCount(0);
    await expect(
      row(admin, "Ukončená brigáda").getByRole("button"),
    ).toHaveCount(0);
  } finally {
    await management.close();
    await db.close();
  }
});
