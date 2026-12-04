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
    await signInStaffing(page, database, f.admin, {
      dropWrite: () => {
        const lose = drop;
        drop = false;
        return lose;
      },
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

const saturday = {
  version: 0,
  title: "Sobotní zápis",
  category_id: f.registration,
  day: "saturday",
  starts_at: "08:00",
  ends_at: "10:00",
  place: "Stan u vstupu",
  instructions: "Přijď k označenému vchodu.",
  required_count: 1,
};

async function seedConfirmedSaturday(
  database: Awaited<ReturnType<typeof setupStaffingDatabase>>,
) {
  const saved = await database.write(f.admin, "shift", saturday);
  const assignment = await database.write(f.lead, "assignment", {
    version: 0,
    shift_id: saved.id,
    roster_id: database.anna.id,
    confirmed: true,
  });
  return { saved, assignment };
}

const refreshOnReturn = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event("focus")));

test("moving a shift requires a new confirmation while editing instructions preserves it", async ({
  page,
  browser,
}) => {
  const database = await setupStaffingDatabase();
  const leadContext = await browser.newContext();
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  try {
    await seedConfirmedSaturday(database);
    const lead = await leadContext.newPage();
    const member = await mobileContext.newPage();
    await signInStaffing(page, database, f.admin);
    await signInStaffing(lead, database, f.lead);
    await signInStaffing(member, database, f.member);
    for (const actor of [page, lead]) {
      await openBoard(actor);
      await area(actor, "Registrace").locator("summary").click();
    }
    const managed = shift(page, saturday.title);
    const led = shift(lead, saturday.title);
    const own = shift(member, saturday.title);
    await expect(led).toContainText("Potvrzeno 1 z 1 · Chybí 0");
    await expect(own).toContainText("08:00–10:00 · Potvrzeno");

    await managed.getByRole("button", { name: "Upravit směnu" }).click();
    await editor(page).getByLabel("Od", { exact: true }).fill("15:00");
    await editor(page).getByLabel("Do", { exact: true }).fill("17:00");
    await save(page);
    await expect(managed).toContainText("15:00–17:00");
    await Promise.all([refreshOnReturn(lead), refreshOnReturn(member)]);
    await expect(led).toContainText("Potvrzeno 0 z 1 · Chybí 1");
    await expect(led).toContainText(`${f.name} · Čeká na potvrzení`);
    await expect(own).toContainText("15:00–17:00 · Čeká na potvrzení");

    await led.getByRole("button", { name: "Potvrdit", exact: true }).click();
    await save(lead);
    await expect(led).toContainText("Potvrzeno 1 z 1 · Chybí 0");
    await refreshOnReturn(member);
    await expect(own).toContainText("15:00–17:00 · Potvrzeno");

    await managed.getByRole("button", { name: "Upravit směnu" }).click();
    await editor(page).getByLabel("Pokyny").fill("Použij boční vstup.");
    await save(page);
    await expect(editor(page)).toHaveCount(0);
    await Promise.all([refreshOnReturn(lead), refreshOnReturn(member)]);
    await expect(own).toContainText("Použij boční vstup.");
    await expect(own).toContainText("15:00–17:00 · Potvrzeno");
    await expect(led).toContainText("Potvrzeno 1 z 1 · Chybí 0");
  } finally {
    await Promise.all([leadContext.close(), mobileContext.close()]);
    await database.db.close();
  }
});

test("the first load of My Service offers a retry without switching tabs", async ({
  page,
}) => {
  const database = await setupStaffingDatabase();
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedConfirmedSaturday(database);
    let unavailable = true;
    await signInStaffing(page, database, f.member, {
      staffingUnavailable: () => unavailable,
    });
    const service = page.getByRole("button", {
      name: "Moje služba",
      exact: true,
    });
    await expect(service).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Směny se nepodařilo načíst.")).toBeVisible();
    await expect(shift(page, saturday.title)).toHaveCount(0);
    unavailable = false;
    await page
      .getByRole("button", { name: "Obnovit celou službu", exact: true })
      .click();
    await expect(shift(page, saturday.title)).toContainText(
      "08:00–10:00 · Potvrzeno",
    );
    await expect(service).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Směny se nepodařilo načíst.")).toHaveCount(0);
  } finally {
    await database.db.close();
  }
});

test("returning to My Service discards the open list of coworkers", async ({
  page,
}) => {
  const database = await setupStaffingDatabase();
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    const { saved } = await seedConfirmedSaturday(database);
    const peer = await database.write(f.lead, "assignment", {
      version: 0,
      shift_id: saved.id,
      roster_id: database.peer.id,
      confirmed: true,
    });
    await signInStaffing(page, database, f.member);
    const own = shift(page, saturday.title);
    const team = own.getByRole("button", { name: "Kdo je se mnou na směně" });
    await team.click();
    await expect(own.getByText(f.peer, { exact: true })).toBeVisible();

    await database.write(f.admin, "shift", {
      ...saturday,
      id: saved.id,
      version: saved.version,
      place: "Druhý stan",
    });
    await database.write(f.lead, "remove", {
      id: peer.id,
      version: peer.version,
      shift_id: saved.id,
    });
    await refreshOnReturn(page);
    await expect(own).toContainText("Druhý stan");
    await expect(own).toContainText("08:00–10:00 · Potvrzeno");
    await expect(own.getByText(f.peer, { exact: true })).toHaveCount(0);
    await expect(team).toHaveAttribute("aria-expanded", "false");
    await team.click();
    await expect(own).toContainText(
      "Další potvrzení spolupracovníci nejsou k dispozici.",
    );
    await expect(own.getByText(f.peer, { exact: true })).toHaveCount(0);
  } finally {
    await database.db.close();
  }
});

async function showTestBar(page: Page) {
  await page.evaluate(() => {
    if (document.querySelector(".test-environment")) return;
    const bar = document.createElement("aside");
    bar.className = "test-environment";
    bar.setAttribute("aria-label", "Testovací prostředí");
    bar.innerHTML =
      "<strong>TESTOVACÍ VERZE</strong> · Přihlášení a data jsou společné s místní aplikací. Změny se ukládají do stejné evidence.";
    document.body.prepend(bar);
  });
}

test("My Service refreshes a moved shift in place, states its scope, survives an outage and keeps the meeting point visible under the test bar", async ({
  page,
}) => {
  test.setTimeout(45000);
  const database = await setupStaffingDatabase();
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    const contact = "Fiktivní koordinace 700 000 000";
    const saved = await database.write(f.admin, "shift", {
      ...saturday,
      contact,
    });
    await database.write(f.lead, "assignment", {
      version: 0,
      shift_id: saved.id,
      roster_id: database.anna.id,
      confirmed: true,
    });
    let unavailable = false;
    await signInStaffing(page, database, f.member, {
      staffingUnavailable: () => unavailable,
    });
    await showTestBar(page);
    const own = shift(page, saturday.title);
    const stamp = page.getByText(/^Celá služba načtena v \d{1,2}:\d{2}:\d{2}/);
    const refresh = page.getByRole("button", {
      name: "Obnovit celou službu",
      exact: true,
    });
    await expect(own).toContainText("08:00–10:00 · Potvrzeno");
    await expect(stamp).toBeVisible();
    const serviceActions = page.getByRole("button", {
      name: /^(Obnovit|Načíst znovu|Zkusit načíst znovu)/,
    });
    await expect(serviceActions).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "Obnovit", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("complementary", { name: "Testovací prostředí" }),
    ).toBeInViewport();
    for (const part of [
      own.getByText(/08:00–10:00 · Potvrzeno/),
      own.getByText("Místo srazu: Stan u vstupu"),
      own.getByText(`Pracovní kontakt: ${contact}`),
    ])
      await expect(part).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => scrollY)).toBe(0);
    for (const control of [
      page.getByRole("combobox", { name: "Ročník", exact: true }),
      page.getByRole("button", { name: "Odhlásit se", exact: true }),
      page.getByRole("button", { name: "Tmavý", exact: true }),
      page.getByRole("button", { name: "Směny a obsazení", exact: true }),
    ])
      await expect(control).toBeVisible();
    await expect(page.getByText("Sobota: Neurčeno")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);

    unavailable = true;
    await refresh.click();
    const failure = page
      .getByRole("alert")
      .filter({ hasText: "Směny se nepodařilo načíst." });
    await expect(failure).toBeVisible();
    await expect(own).toContainText("Stav neověřen");
    await expect(own).not.toContainText("Potvrzeno");
    await expect(
      own.getByRole("button", { name: "Kdo je se mnou na směně" }),
    ).toHaveCount(0);
    await expect(stamp).toHaveCount(0);
    await expect(refresh).toBeFocused();
    await expect(failure).toContainText("Nejstarší údaje byly načteny v");
    await expect(failure).not.toContainText("Celá služba");
    await expect(failure).not.toContainText(";");
    await expect(page.locator("main").getByRole("alert")).toHaveCount(1);
    await expect(serviceActions).toHaveCount(1);
    await expect(failure.getByRole("button")).toHaveCount(0);

    unavailable = false;
    await refresh.click();
    await expect(failure).toHaveCount(0);
    await expect(own).toContainText("08:00–10:00 · Potvrzeno");
    await expect(stamp).toBeVisible();
    await expect(refresh).toBeFocused();

    unavailable = true;
    await refresh.click();
    await expect(failure).toBeVisible();
    await expect(own).toContainText("Stav neověřen");
    await expect(serviceActions).toHaveCount(1);
    await expect(refresh).toBeFocused();
    unavailable = false;
    await refresh.click();
    await expect(failure).toHaveCount(0);
    await expect(own).toContainText("08:00–10:00 · Potvrzeno");
    await expect(stamp).toBeVisible();
    await expect(serviceActions).toHaveCount(1);
    await expect(refresh).toBeFocused();

    await database.write(f.admin, "shift", {
      ...saturday,
      contact,
      id: saved.id,
      version: saved.version,
      starts_at: "15:00",
      ends_at: "17:00",
      instructions: "Nově přijď k bočnímu vstupu.",
    });
    const crewRead = page.waitForRequest((request) =>
      /\/rest\/v1\/(rpc\/)?crew_(roster|role)/.test(request.url()),
    );
    const tasksRead = page.waitForRequest((request) =>
      request.url().includes("/rest/v1/operations_tasks"),
    );
    await refresh.click();
    await Promise.all([crewRead, tasksRead]);
    await expect(own).toContainText("15:00–17:00 · Čeká na potvrzení");
    await expect(own).toContainText("Nově přijď k bočnímu vstupu.");
    await expect(own).not.toContainText("08:00–10:00");
    await expect(stamp).toBeVisible();
    await expect(refresh).toBeFocused();
    await expect(
      page.getByRole("button", { name: "Moje služba", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(serviceActions).toHaveCount(1);
    await page.getByRole("button", { name: "Úkoly", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Obnovit", exact: true }).first(),
    ).toBeVisible();
  } finally {
    await database.db.close();
  }
});
