import { test, expect, type Page } from "@playwright/test";
import { deferred } from "./fixtures/operations";
import {
  crewFixture,
  sheet,
  group,
  person,
  detail,
  nameField,
  openPerson,
  rosterSave,
  saved,
  registration,
  vip,
  eva,
  ed,
  otherEd,
  uid,
} from "./fixtures/crew-roster";

test("CRB01 categories start collapsed with separate status counts colors and honest coverage", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await expect(sheet(page).locator(".crew-group-row")).toHaveCount(4);
  for (const name of ["Registrace", "VIP", "Trať", "Zázemí"])
    await expect(group(page, name).getByRole("button")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  await expect(person(page)).toHaveCount(0);
  await expect(detail(page)).toHaveCount(0);
  await expect(group(page, "Registrace")).toContainText("Registrace (2)");
  await expect(group(page, "Registrace")).toContainText("Potvrzený: 1");
  await expect(group(page, "Registrace")).toContainText("Poptaný: 1");
  await expect(group(page, "VIP")).toContainText("Odmítl: 1");
  await expect(group(page, "Registrace")).toContainText("Chybí 1");
  await expect(group(page, "Trať")).toContainText("K ověření");
  await expect(group(page, "Zázemí")).toContainText("Neurčeno");
  await expect(group(page, "Registrace")).toHaveClass(/cat-0/);
  await expect(group(page, "VIP")).toHaveClass(/cat-1/);
  expect(
    api.base.state.calls.filter((c) =>
      c.name.startsWith("crew_transfer_history"),
    ),
  ).toHaveLength(0);
  expect(api.writes()).toHaveLength(0);
});

test("CRB02 keyboard collapse is independent and category color follows each person", async ({
  page,
}) => {
  const api = await crewFixture(page);
  const registrations = group(page, "Registrace").getByRole("button");
  await registrations.focus();
  await page.keyboard.press("Space");
  await expect(person(page)).toBeVisible();
  await expect(person(page).locator("xpath=ancestor::tr")).toHaveClass(/cat-0/);
  const vipButton = group(page, "VIP").getByRole("button");
  await vipButton.focus();
  await page.keyboard.press("Enter");
  await expect(person(page, "VIP odmítnutý")).toBeVisible();
  await expect(
    person(page, "VIP odmítnutý").locator("xpath=ancestor::tr"),
  ).toHaveClass(/cat-1/);
  await registrations.click();
  await expect(person(page)).toHaveCount(0);
  await expect(person(page, "VIP odmítnutý")).toBeVisible();
  expect(api.writes()).toHaveLength(0);
});

test("CRB03 clicking a day cell opens the detail directly under its original row and contacts stay there", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await group(page, "Registrace").getByRole("button").click();
  await expect(sheet(page)).not.toContainText("private-crew@example.invalid");
  const row = person(page).locator("xpath=ancestor::tr");
  await row.locator('[data-label="PÁ (od–do)"]').click();
  await expect(nameField(page)).toHaveValue("Eva Zkušební");
  expect(
    await row.evaluate((el) =>
      el.nextElementSibling?.classList.contains("crew-detail"),
    ),
  ).toBe(true);
  expect(await detail(page).locator("td").getAttribute("colspan")).toBe("9");
  await expect(detail(page).getByLabel("E-mail", { exact: true })).toHaveValue(
    "private-crew@example.invalid",
  );
  expect(page.url()).toMatch(/\/crew$/);
  await detail(page)
    .getByRole("button", { name: "Zavřít", exact: true })
    .click();
  await expect(detail(page)).toHaveCount(0);
  expect(api.writes()).toHaveLength(0);
});

test("CRB04 Friday and Saturday round-trip literally and explicit clearing never overwrites2026", async ({
  page,
}) => {
  const api = await crewFixture(page);
  const history = structuredClone(
    api.state.entries.find((e) => e.edition_id === otherEd),
  );
  await openPerson(page);
  await detail(page)
    .getByLabel("Pátek", { exact: true })
    .fill("08:00–16:00 (domluva)");
  await detail(page).getByLabel("Sobota", { exact: true }).fill("07:30–18:00");
  await rosterSave(page);
  await saved(page);
  expect(api.writes()[0].body).toMatchObject({
    e: ed,
    k: "roster",
    p: {
      id: eva,
      version: 1,
      friday: "08:00–16:00 (domluva)",
      saturday: "07:30–18:00",
    },
  });
  expect(api.writes()[0].body.p).not.toHaveProperty("edition_id");
  await detail(page)
    .getByRole("button", { name: "Zavřít", exact: true })
    .click();
  await page.reload();
  await api.ready();
  await openPerson(page);
  await expect(detail(page).getByLabel("Pátek", { exact: true })).toHaveValue(
    "08:00–16:00 (domluva)",
  );
  await detail(page).getByLabel("Sobota", { exact: true }).fill("");
  await rosterSave(page);
  await saved(page);
  expect(api.writes().at(-1)!.body.p).toMatchObject({
    version: 2,
    friday: "08:00–16:00 (domluva)",
    saturday: "",
  });
  expect(api.state.entries.find((e) => e.edition_id === otherEd)).toEqual(
    history,
  );
});

test("CRB05 confirmed participation requires its own term and does not infer it from PÁ/SO", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await openPerson(page);
  const term = detail(page).locator('[name="term"]');
  await term.fill("");
  await rosterSave(page);
  expect(api.writes()).toHaveLength(0);
  await expect(term).toBeFocused();
  await term.fill("SO — výslovně potvrzeno");
  await rosterSave(page);
  await saved(page);
  expect(api.writes()[0].body.p.term).toBe("SO — výslovně potvrzeno");
});

test("CRB06 category changes stay anchored until save then move the same row and detail", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await openPerson(page);
  await detail(page)
    .getByRole("combobox", { name: "Kategorie", exact: true })
    .selectOption(vip);
  await expect(group(page, "Registrace")).toContainText("Registrace (2)");
  expect(
    await person(page)
      .locator("xpath=ancestor::tr")
      .evaluate((el) =>
        el.previousElementSibling?.classList.contains("crew-group-row"),
      ),
  ).toBe(true);
  await rosterSave(page);
  await saved(page);
  await expect(group(page, "Registrace")).toContainText("Registrace (1)");
  await expect(group(page, "VIP")).toContainText("VIP (2)");
  await expect(person(page).locator("xpath=ancestor::tr")).toHaveClass(/cat-1/);
  await expect(nameField(page)).toHaveValue("Eva Zkušební");
  expect(api.state.entries.find((e) => e.id === eva)?.category_id).toBe(vip);
});

test("CRB07 a new person has empty day values and saves once inside a category", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await page.getByRole("button", { name: "Nová osoba", exact: true }).click();
  await expect(detail(page)).toHaveCount(1);
  await expect(detail(page).getByLabel("Pátek", { exact: true })).toHaveValue(
    "",
  );
  await expect(detail(page).getByLabel("Sobota", { exact: true })).toHaveValue(
    "",
  );
  await nameField(page).fill("Nová crew zkouška");
  await rosterSave(page);
  await saved(page);
  expect(api.writes()).toHaveLength(1);
  expect(api.writes()[0].body.p).toMatchObject({
    version: 0,
    name: "Nová crew zkouška",
    friday: "",
    saturday: "",
  });
  expect(api.state.commits).toBe(1);
  await expect(person(page, "Nová crew zkouška")).toBeVisible();
  await expect(detail(page)).toHaveCount(1);
});

test("CRB08 a dirty row guards collapse filter edition another row and logout", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await openPerson(page);
  await nameField(page).fill("Rozepsaná crew");
  const actions = [
    () => group(page, "Registrace").getByRole("button").click(),
    () => page.getByRole("searchbox", { name: "Hledat v crew" }).fill("Petr"),
    () =>
      page
        .getByRole("combobox", { name: "Ročník", exact: true })
        .selectOption(otherEd),
    () => person(page, "Petr Testovací").click(),
    () =>
      page.getByRole("button", { name: "Odhlásit se", exact: true }).click(),
  ];
  for (const action of actions) {
    page.once("dialog", (d) => d.dismiss());
    await action();
    await expect(nameField(page)).toHaveValue("Rozepsaná crew");
    await expect(
      page.getByRole("combobox", { name: "Ročník", exact: true }),
    ).toHaveValue(ed);
  }
  await group(page, "VIP").getByRole("button").click();
  await expect(nameField(page)).toHaveValue("Rozepsaná crew");
  expect(api.writes()).toHaveLength(0);
});

test("CRB09 search status and archive filters update visible counts and preserve team coverage", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await group(page, "Registrace").getByRole("button").click();
  await page.getByRole("searchbox", { name: "Hledat v crew" }).fill("zkusebni");
  await expect(group(page, "Registrace")).toContainText("Registrace (1)");
  await expect(person(page)).toBeVisible();
  await expect(group(page, "Registrace")).toContainText("Chybí 1");
  await page.getByRole("searchbox", { name: "Hledat v crew" }).fill("");
  await page
    .getByRole("combobox", { name: "Stav účasti" })
    .selectOption("contacted");
  await expect(person(page)).toHaveCount(0);
  await expect(person(page, "Petr Testovací")).toBeVisible();
  await page.getByRole("combobox", { name: "Stav účasti" }).selectOption("all");
  await page.getByLabel("Zahrnout archivované", { exact: true }).check();
  await expect(group(page, "Registrace")).toContainText("Registrace (3)");
  await expect(person(page, "Archivovaná posila")).toBeVisible();
  expect(api.writes()).toHaveLength(0);
});

test("CRB10 finance is separate and absent from a coordinator without its grant", async ({
  page,
}) => {
  const api = await crewFixture(page, { role: "coordinator", finance: false });
  await openPerson(page);
  await expect(sheet(page)).toContainText("Odměna neveřejná");
  await expect(page.locator("body")).not.toContainText(
    "SOUKROMÝ BARTER FIXTURE",
  );
  await expect(detail(page).locator('[name="agreed"]')).toHaveCount(0);
  expect(
    api.base.state.calls.filter((c) => c.name === "crew_compensation"),
  ).toHaveLength(0);
  await expect(nameField(page)).toBeEnabled();
  expect(api.writes()).toHaveLength(0);
});

test("CRB11 financial edits keep NULL and zero distinct and do not write roster days", async ({
  page,
}) => {
  const api = await crewFixture(page, { finance: true });
  await openPerson(page);
  const fees = detail(page)
    .locator("form")
    .filter({ has: page.locator('[name="agreed"]') });
  await expect(fees.locator('[name="agreed"]')).toHaveValue("");
  await expect(fees.locator('[name="paid"]')).toHaveValue("0,00");
  await fees.locator('[name="agreed"]').fill("125,50");
  await fees.locator('[name="barter"]').fill("Zkušební barter");
  await fees.locator('[name="merch"]').fill("Triko M");
  await fees.getByRole("button", { name: /Uložit/ }).click();
  await saved(page);
  expect(api.writes()).toHaveLength(1);
  expect(api.writes()[0].body).toMatchObject({
    k: "compensation",
    p: {
      id: eva,
      agreed: 12550,
      paid: 0,
      barter: "Zkušební barter",
      merch: "Triko M",
    },
  });
  expect(api.writes()[0].body.p).not.toHaveProperty("friday");
  await expect(detail(page).getByLabel("Pátek", { exact: true })).toHaveValue(
    "08:00–16:00",
  );
});

test("CRB12 archive2026 stays read-only and a member sees only own assignment", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await page
    .getByRole("combobox", { name: "Ročník", exact: true })
    .selectOption(otherEd);
  await group(page, "Registrace2026").getByRole("button").click();
  await person(page, "Historická crew2026").click();
  await expect(nameField(page)).toBeDisabled();
  await expect(detail(page).getByLabel("Pátek", { exact: true })).toHaveValue(
    "HIST2026 PÁ",
  );
  await expect(
    detail(page).getByRole("button", { name: "Uložit", exact: true }),
  ).toHaveCount(0);
  await detail(page)
    .getByRole("button", { name: "Zavřít", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Ročník", exact: true })
    .selectOption(ed);
  api.base.state.role = "member";
  await page.reload();
  await api.ready();
  await openPerson(page);
  await expect(person(page, "Petr Testovací")).toHaveCount(0);
  await expect(nameField(page)).toBeDisabled();
  await expect(group(page, "Registrace")).toContainText("Moje přiřazení");
  await expect(group(page, "Registrace")).not.toContainText("Chybí");
  expect(api.writes()).toHaveLength(0);
});

test("CRB13 concurrent row edits keep a conflicting draft until explicit reload", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await openPerson(page);
  const second = await page.context().newPage();
  await second.goto("/crew");
  await api.ready(second);
  await openPerson(second);
  await nameField(page).fill("První uložená crew");
  await nameField(second).fill("Druhý draft crew");
  await rosterSave(page);
  await saved(page);
  await rosterSave(second);
  await expect(second.locator(".crew-error")).toContainText("mezitím");
  await expect(nameField(second)).toHaveValue("Druhý draft crew");
  expect(api.state.commits).toBe(1);
  second.once("dialog", (d) => d.accept());
  await second
    .getByRole("button", { name: "Zahodit změny a načíst znovu", exact: true })
    .click();
  await expect(nameField(second)).toHaveCount(0);
  await expect(person(second, "První uložená crew")).toBeVisible();
  await second.close();
});

test("CRB14 committed save with failed refresh keeps exact replay identity", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const api = await crewFixture(page);
  await openPerson(page);
  await detail(page).getByLabel("Pátek", { exact: true }).fill("09:00–17:00");
  api.state.write = async (route, body) => {
    const response = api.commit(body);
    api.state.failTable = "crew_roster";
    await route.fulfill({ json: response });
  };
  await rosterSave(page);
  await expect(page.locator(".crew-error")).toContainText(
    "Změna byla potvrzena",
    { timeout: 15000 },
  );
  await expect(detail(page).getByLabel("Pátek", { exact: true })).toHaveValue(
    "09:00–17:00",
  );
  api.state.failTable = "";
  api.state.write = null;
  await rosterSave(page);
  await saved(page);
  expect(api.writes()[0].body).toEqual(api.writes()[1].body);
  expect(api.state.commits).toBe(1);
  expect(pageErrors).toEqual([]);
});

test("CRB15 bare denied write clears private crew details and the draft", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await openPerson(page);
  await detail(page)
    .getByLabel("E-mail", { exact: true })
    .fill("draft-private@example.invalid");
  api.state.write = (route) =>
    route.fulfill({ status: 403, body: "PRIVATE ACCESS DETAIL" });
  await rosterSave(page);
  await expect(page.locator(".crew-error")).toBeVisible();
  await expect(detail(page)).toHaveCount(0);
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("PRIVATE ACCESS DETAIL");
});

test("CRB16 narrow crew cards keep explicit day labels and inline fields inside the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const api = await crewFixture(page);
  await openPerson(page);
  const row = person(page).locator("xpath=ancestor::tr");
  await expect(row.locator('[data-label="PÁ (od–do)"]')).toContainText(
    "08:00–16:00",
  );
  await expect(row.locator('[data-label="SO (od–do)"]')).toContainText(
    "07:00–18:00",
  );
  expect(
    await row
      .locator('[data-label="PÁ (od–do)"]')
      .evaluate((el) => getComputedStyle(el, "::before").content),
  ).toContain("PÁ");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
  const overflow = await detail(page)
    .locator("input,select,textarea,button")
    .evaluateAll((els) =>
      els
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width && (r.left < -1 || r.right > innerWidth + 1);
        })
        .map((el) => el.getAttribute("name") || el.textContent),
    );
  expect(overflow).toEqual([]);
  expect(api.writes()).toHaveLength(0);
});

test("CRB17 category editing changes its stripe and new category keeps unknown distinct from zero", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await page
    .getByRole("button", { name: "Nová kategorie", exact: true })
    .click();
  const settings = page.getByRole("region", { name: "Nastavení", exact: true });
  await settings
    .getByRole("combobox", { name: "Kategorie", exact: true })
    .selectOption(vip);
  await settings
    .getByRole("textbox", { name: "Název", exact: true })
    .fill("VIP zkouška");
  await settings
    .getByRole("combobox", { name: "Barva", exact: true })
    .selectOption("cat-5");
  await settings
    .getByRole("button", { name: "Uložit kategorii", exact: true })
    .click();
  await saved(page);
  await expect(group(page, "VIP zkouška")).toHaveClass(/cat-5/);
  expect(api.writes()[0].body).toMatchObject({
    k: "category",
    p: { id: vip, version: 1, name: "VIP zkouška", color: "cat-5" },
  });
  await settings.getByRole("button", { name: "Zavřít", exact: true }).click();
  await page
    .getByRole("button", { name: "Nová kategorie", exact: true })
    .click();
  await settings
    .getByRole("textbox", { name: "Název", exact: true })
    .fill("Nové zázemí");
  await expect(settings.locator('[name="required_count"]')).toHaveValue("");
  await settings
    .getByRole("button", { name: "Uložit kategorii", exact: true })
    .click();
  await saved(page);
  await expect(group(page, "Nové zázemí")).toContainText("Neurčeno");
  expect(api.writes().at(-1)!.body.p.required_count).toBeNull();
  await settings.locator('[name="required_count"]').fill("0");
  await settings
    .getByRole("button", { name: "Uložit kategorii", exact: true })
    .click();
  await expect(group(page, "Nové zázemí")).toContainText("Cíl pokryt");
  expect(api.writes().at(-1)!.body.p.required_count).toBe(0);
});

test("CRB18 browser paginates501 rows without counting duplicate person identities as501 confirmed people", async ({
  page,
}) => {
  const api = await crewFixture(page);
  const source = api.state.entries.find((e) => e.id === eva)!;
  api.state.entries = Array.from({ length: 501 }, (_, i) => ({
    ...source,
    id: uid(10000 + i),
    name: `Zkušební řádek ${i}`,
  }));
  const start = api.base.state.calls.length;
  await page.reload();
  await api.ready();
  await expect(group(page, "Registrace")).toContainText("Registrace (501)");
  await expect(group(page, "Registrace")).toContainText("Chybí 1");
  const reads = api.base.state.calls
    .slice(start)
    .filter((c) => c.name === "crew_roster");
  expect(new Set(reads.map((c) => c.query.offset ?? "0"))).toEqual(
    new Set(["0", "500"]),
  );
  for (const read of reads) expect(read.query.edition_id).toBe(`eq.${ed}`);
  await group(page, "Registrace").getByRole("button").click();
  await expect(person(page, "Zkušební řádek 500")).toBeVisible();
  expect(api.writes()).toHaveLength(0);
});

test("Crew distinguishes an unready database and retries in place without losing notes during expansion", async ({
  page,
}) => {
  const api = await crewFixture(page);
  const original = "Původní poznámka.\n\n" + "Dlouhý odstavec s domluvou. ".repeat(24);
  api.state.entries.find((entry) => entry.id === eva)!.notes = original;
  api.state.entries.find((entry) => entry.name === "Petr Testovací")!.notes = "Krátká poznámka.";
  const path = "**/rest/v1/rpc/crew_role";
  let unavailable = true;
  await page.route(path, (route) =>
    unavailable
      ? route.fulfill({ status: 404, json: { code: "PGRST202" } })
      : route.fallback(),
  );
  await page.reload();
  const error = page.getByRole("alert").filter({ hasText: "Sdílená databáze" });
  await expect(error).toBeVisible();
  await expect(page.getByLabel("Ročník")).toBeDisabled();
  await expect(page.getByText("Eva Zkušební")).toHaveCount(0);
  unavailable = false;
  await error.getByRole("button", { name: "Načíst znovu" }).click();
  await expect(error).toHaveCount(0);
  await expect(page.getByLabel("Ročník")).toHaveValue(ed);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Světlý" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await openPerson(page);
  const note = detail(page).getByLabel("Poznámka pro crew");
  await expect(note).toHaveValue(original);
  await note.fill(original + "\nRozepsaná změna.");
  const row = person(page).locator("xpath=ancestor::tr");
  const more = row.getByRole("button", { name: "Více", exact: true });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(row.getByRole("button", { name: "Méně" })).toHaveAttribute("aria-expanded", "true");
  await expect(note).toHaveValue(original + "\nRozepsaná změna.");
  await row.getByRole("button", { name: "Méně" }).click();
  await expect(person(page, "Petr Testovací").locator("xpath=ancestor::tr").getByRole("button", { name: "Více" })).toHaveCount(0);
  expect(api.state.commits).toBe(0);
});

const rosterRead = "**/rest/v1/crew_roster?*";
const crewLoading = (page: Page) => page.getByText("Načítání…", { exact: true });

async function openDraftWithReadFailure(page: Page) {
  const api = await crewFixture(page);
  await openPerson(page);
  const note = detail(page).getByLabel("Poznámka pro crew");
  const draft = "Rozepsaná domluva posádky";
  await note.fill(draft);
  let unavailable = true;
  await page.route(rosterRead, (route) =>
    unavailable
      ? route.fulfill({ status: 404, json: { code: "PGRST205" } })
      : route.fallback(),
  );
  await page.evaluate(() => window.dispatchEvent(new Event("svdt:retry-session-reads")));
  const error = page.getByRole("alert").filter({ hasText: "Sdílená databáze" });
  await expect(error).toBeVisible();
  await expect(note).toHaveValue(draft);
  return {
    api, note, draft, error,
    retry: error.getByRole("button", { name: "Načíst znovu" }),
    restore: () => { unavailable = false; },
  };
}

test("Crew can retry a failed read without discarding the open form", async ({ page }) => {
  const { api, note, draft, error, retry, restore } =
    await openDraftWithReadFailure(page);
  restore();
  await retry.click();
  await expect(error).toHaveCount(0);
  await expect(note).toHaveValue(draft);
  expect(api.writes()).toHaveLength(0);
  await rosterSave(page);
  await saved(page);
  expect(api.state.entries.find((entry) => entry.id === eva)?.notes).toBe(draft);
});

for (const status of [200, 403]) {
  test(`Crew discards an older read with HTTP ${status} after accepting the saved roster`, async ({ page }) => {
    const { api, note, draft, retry, restore } = await openDraftWithReadFailure(page);
    const started = deferred();
    const release = deferred();
    const snapshot = structuredClone(api.state.entries.filter((entry) => entry.edition_id === ed));
    try {
      restore();
      await page.route(rosterRead, async (route) => {
        started.release();
        await release.promise;
        await route.fulfill(status === 200
          ? { json: snapshot }
          : { status, json: { code: "42501" } });
      }, { times: 1 });
      await retry.click();
      await started.promise;
      await expect(crewLoading(page)).toBeVisible();

      await rosterSave(page);
      await saved(page);
      const cell = person(page).locator("xpath=ancestor::tr").locator('[data-label="Poznámka"]');
      await expect(cell).toContainText(draft);
      await expect(crewLoading(page)).toHaveCount(0);
      const lastResponse = page.waitForResponse((response) =>
        status === 200
          ? response.url().includes("/crew_member_directory?")
          : response.url().includes("/crew_roster?") && response.status() === 403,
      );
      release.release();
      await (await lastResponse).finished();
      await page.evaluate(() => new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ));

      await expect(crewLoading(page)).toHaveCount(0);
      await expect(page.locator(".crew-error")).toHaveCount(0);
      await expect(note).toHaveValue(draft);
      await expect(cell).toContainText(draft);
      expect(api.writes()).toHaveLength(1);
      expect(api.state.commits).toBe(1);
      expect(api.state.entries.find((entry) => entry.id === eva)?.notes).toBe(draft);
    } finally {
      release.release();
    }
  });
}

test("Crew moves an open mobile draft under a remotely changed category and retains its write version", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { api, note, draft, retry, restore } = await openDraftWithReadFailure(page);
  const vipGroup = group(page, "VIP");
  const vipButton = vipGroup.getByRole("button");
  await expect(vipButton).toHaveAttribute("aria-expanded", "false");
  const original = api.state.entries.find((entry) => entry.id === eva)!;
  api.commit({
    e: ed, k: "roster", request_id: "synthetic-second-session",
    p: { id: eva, version: original.version, category_id: vip },
  });
  const originalInput = (await note.elementHandle())!;

  restore();
  await retry.click();
  await expect(crewLoading(page)).toHaveCount(0);
  await expect(vipButton).toHaveAttribute("aria-expanded", "true");
  await expect(person(page)).toHaveAttribute("aria-expanded", "true");
  await expect(note).toHaveValue(draft);
  expect(await originalInput.evaluate((input) => input.isConnected)).toBe(true);
  expect(api.writes()).toHaveLength(0);

  await rosterSave(page);
  await expect(page.locator(".crew-error")).toContainText("Záznam mezitím upravil někdo jiný");
  await expect(note).toHaveValue(draft);
  expect(api.writes()[0].body.p.version).toBe(original.version);
  expect(api.state.commits).toBe(1);
  expect(api.state.entries.find((entry) => entry.id === eva)).toMatchObject({
    category_id: vip, version: original.version + 1, notes: original.notes,
  });
});

test("Crew clears the earlier read failure after a confirmed save and complete reload", async ({ page }) => {
  const { api, note, draft, error, restore } = await openDraftWithReadFailure(page);
  restore();
  await rosterSave(page);
  await saved(page);
  await expect(error).toHaveCount(0);
  await expect(note).toHaveValue(draft);
  expect(api.writes()).toHaveLength(1);
  expect(api.state.commits).toBe(1);
});

test("Crew closes the draft when the new read confirms revoked access", async ({ page }) => {
  const { api, note, retry, restore } = await openDraftWithReadFailure(page);
  api.base.state.denied = true;
  restore();
  await retry.click();
  await expect(page.locator(".crew-error")).toContainText("nemáš oprávnění");
  await expect(note).toHaveCount(0);
  await expect(sheet(page)).toHaveCount(0);
  expect(api.writes()).toHaveLength(0);

  api.base.state.denied = false;
  await page.locator(".crew-error").getByRole("button", { name: "Načíst znovu" }).click();
  await openPerson(page);
  await expect(note).toHaveValue("");
});
