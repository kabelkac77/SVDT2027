import { expect, test, type Page } from "@playwright/test";
import {
  setupStaffingDatabase,
  staffingFixture as f,
} from "../fixtures/crew-staffing-db";
import { signInStaffing } from "./fixtures/staffing";

const openBoard = (page: Page) =>
  page.getByRole("button", { name: "Směny a obsazení", exact: true }).click();
const area = (page: Page, name: string) =>
  page
    .locator(".staffing-area")
    .filter({ has: page.locator("summary").getByText(name, { exact: true }) });
const shift = (page: Page, name: string) =>
  page.getByRole("article", { name, exact: true });
const editor = (page: Page) => page.getByRole("dialog");
const save = (page: Page) =>
  editor(page).getByRole("button", { name: "Uložit", exact: true }).click();

test("management defines shifts, a scoped lead confirms Saturday, and the member sees their mobile service without a task", async ({
  page,
  browser,
}) => {
  test.setTimeout(45000);
  const database = await setupStaffingDatabase();
  const leadContext = await browser.newContext();
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  try {
    let drop = true;
    const lead = await leadContext.newPage();
    const member = await mobileContext.newPage();
    await signInStaffing(page, database, f.admin, () => {
      const lose = drop;
      drop = false;
      return lose;
    });
    await signInStaffing(lead, database, f.lead);
    await openBoard(page);
    const registration = area(page, "Registrace");
    await registration.locator("summary").click();

    await registration.getByRole("button", { name: "Nová směna" }).click();
    await editor(page)
      .getByLabel("Název", { exact: true })
      .fill("Páteční příprava");
    await editor(page)
      .getByRole("combobox", { name: "Den", exact: true })
      .selectOption("friday");
    await editor(page).getByLabel("Potřebný počet").fill("1");
    await save(page);
    await expect(editor(page).getByRole("alert")).toContainText(
      "nepodařilo ověřit",
    );
    await editor(page).getByRole("button", { name: "Zkusit znovu" }).click();
    await expect(shift(page, "Páteční příprava")).toContainText(
      "Potvrzeno 0 z 1 · Chybí 1",
    );
    expect(
      (await database.db.query("select kind from crew_shift_audit")).rows,
    ).toEqual([{ kind: "shift" }]);

    await registration.getByRole("button", { name: "Nová směna" }).click();
    await editor(page)
      .getByLabel("Název", { exact: true })
      .fill("Sobotní zápis");
    await editor(page).getByLabel("Od", { exact: true }).fill("08:00");
    await editor(page).getByLabel("Místo srazu").fill("Stan u vstupu");
    await editor(page)
      .getByLabel("Pracovní kontakt")
      .fill("Fiktivní vedoucí · +420 000 000 111");
    await editor(page).getByLabel("Pokyny").fill("Přijď k označenému vchodu.");
    await editor(page).getByLabel("Potřebný počet").fill("2");
    await save(page);
    await expect(shift(page, "Sobotní zápis")).toContainText(
      "Potvrzeno 0 z 2 · Chybí 2",
    );

    await openBoard(lead);
    await expect(area(lead, "VIP")).toHaveCount(0);
    await area(lead, "Registrace").locator("summary").click();
    await expect(lead.getByRole("button", { name: "Nová směna" })).toHaveCount(
      0,
    );
    const fri = shift(lead, "Páteční příprava");
    const sat = shift(lead, "Sobotní zápis");
    for (const row of [fri, sat]) {
      await row.getByRole("button", { name: "Přiřadit člověka" }).click();
      await editor(lead)
        .getByRole("combobox", { name: "Osoba", exact: true })
        .selectOption({ label: f.name });
      await save(lead);
      await expect(row).toContainText("Čeká na potvrzení");
    }
    await sat.getByRole("button", { name: "Potvrdit", exact: true }).click();
    await save(lead);
    await expect(sat).toContainText("Potvrzeno 1 z 2 · Chybí 1");
    await expect(fri).toContainText("Potvrzeno 0 z 1 · Chybí 1");
    await expect(
      lead.getByText("Soukromá odměna", { exact: false }),
    ).toHaveCount(0);

    const satDb = (await database.board(f.admin))?.areas
      .flatMap((category) => category.shifts)
      .find((row) => row.title === "Sobotní zápis");
    expect(satDb).toBeDefined();
    await database.write(f.lead, "assignment", {
      version: 0,
      shift_id: satDb!.id,
      roster_id: database.peer.id,
      confirmed: true,
    });

    await signInStaffing(member, database, f.member);
    const mySat = shift(member, "Sobotní zápis");
    await expect(mySat).toContainText("Stan u vstupu");
    await expect(mySat).toContainText("08:00");
    await expect(mySat).toContainText("Pracovní kontakt");
    await expect(mySat.getByText(/^Pracovní kontakt/)).toBeInViewport();
    await expect(mySat).toContainText("Přijď k označenému vchodu.");
    await expect(shift(member, "Páteční příprava")).toContainText(
      "Čeká na potvrzení",
    );
    await expect(mySat.getByText(f.peer, { exact: true })).toHaveCount(0);
    await mySat
      .getByRole("button", { name: "Kdo je se mnou na směně" })
      .click();
    await expect(mySat.getByText(f.peer, { exact: true })).toBeVisible();
    expect(
      await member.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    const annaOnSat = satDb!.assignments.find(
      (a) => a.roster_id === database.anna.id,
    )!;
    await database.write(f.lead, "remove", {
      id: annaOnSat.id,
      version: annaOnSat.version,
      shift_id: satDb!.id,
    });
    await member.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(mySat).toHaveCount(0);
    await expect(member.getByText(f.peer, { exact: true })).toHaveCount(0);
  } finally {
    await Promise.all([leadContext.close(), mobileContext.close()]);
    await database.db.close();
  }
});
