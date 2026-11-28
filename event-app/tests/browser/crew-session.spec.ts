import { test, expect, type Page, type Locator } from "@playwright/test";
import {
  crewFixture,
  detail,
  nameField,
  openPerson,
  rosterSave,
  saved,
  sheet,
  person,
  eva,
  ed,
  otherEd,
  uid,
} from "./fixtures/crew-roster";
import { deferred, token } from "./fixtures/operations";
const fees = (page: Page) =>
  detail(page)
    .locator("form")
    .filter({ has: page.locator('[name="agreed"]') });
const feeSave = (page: Page) =>
  fees(page)
    .getByRole("button", { name: /Uložit/ })
    .click();
const settings = (page: Page) =>
  page.getByRole("region", { name: "Nastavení", exact: true });
async function frames(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}
async function twice(form: Locator) {
  await form.evaluate((el) => {
    (el as HTMLFormElement).requestSubmit();
    (el as HTMLFormElement).requestSubmit();
  });
}
function callback(user: string, rotated = false) {
  let jwt = token(user);
  if (rotated) {
    const [head, payload, sig] = jwt.split(".");
    jwt = `${head}.${Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, "base64url").toString()), jti: "synthetic-renewed-session", exp: Math.floor(Date.now() / 1000) + 7200 })).toString("base64url")}.${sig}`;
  }
  return `/crew#access_token=${jwt}&refresh_token=synthetic-new-session&expires_in=7200&token_type=bearer&type=signup`;
}

for (const item of [
  { id: "CFS01", kind: "roster" },
  { id: "CFS02", kind: "compensation" },
  { id: "CFS03", kind: "category" },
]) {
  test(`${item.id} ${item.kind} double submit has one request and no false error while pending`, async ({
    page,
  }) => {
    const api = await crewFixture(page, { finance: true }),
      started = deferred(),
      gate = deferred();
    let form: Locator;
    if (item.kind === "category") {
      await page
        .getByRole("button", { name: "Nová kategorie", exact: true })
        .click();
      await settings(page)
        .getByRole("textbox", { name: "Název", exact: true })
        .fill("Čekající kategorie");
      form = settings(page).locator("form");
    } else {
      await openPerson(page);
      if (item.kind === "roster") {
        await nameField(page).fill("Čekající crew řádek");
        form = detail(page)
          .locator("form")
          .filter({ has: page.locator('[name="name"]') });
      } else {
        await fees(page).locator('[name="agreed"]').fill("125,50");
        form = fees(page);
      }
    }
    api.state.write = async (route, body) => {
      started.release();
      await gate.promise;
      await route.fulfill({ json: api.commit(body) });
    };
    await twice(form);
    await started.promise;
    await frames(page);
    expect(api.writes()).toHaveLength(1);
    expect(api.writes()[0].body.k).toBe(item.kind);
    await expect(form.getByRole("alert")).toHaveCount(0);
    await expect(page.locator(".crew-error")).toHaveCount(0);
    await expect(form.getByRole("button", { name: /Uložit/ })).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Odhlásit se", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("combobox", { name: "Ročník", exact: true }),
    ).toBeDisabled();
    gate.release();
    await saved(page);
    expect(api.state.commits).toBe(1);
    expect(api.writes()).toHaveLength(1);
  });
}

test("CFS04 dirty roster and compensation exclude one another and rejected discard keeps money", async ({
  page,
}) => {
  const api = await crewFixture(page, { finance: true });
  await openPerson(page);
  await nameField(page).fill("Upravený crew řádek");
  await expect(fees(page).locator('[name="agreed"]')).toBeDisabled();
  await rosterSave(page);
  await saved(page);
  await expect(fees(page).locator('[name="agreed"]')).toBeEnabled();
  await fees(page).locator('[name="agreed"]').fill("80,00");
  await expect(nameField(page)).toBeDisabled();
  page.once("dialog", (d) => d.dismiss());
  await detail(page)
    .getByRole("button", { name: "Zavřít", exact: true })
    .click();
  await expect(fees(page).locator('[name="agreed"]')).toHaveValue("80,00");
  page.once("dialog", (d) => d.accept());
  await detail(page)
    .getByRole("button", { name: "Zavřít", exact: true })
    .click();
  await openPerson(page, "Upravený crew řádek");
  await expect(fees(page).locator('[name="agreed"]')).toHaveValue("");
  expect(api.writes()).toHaveLength(1);
});

test("CFS05 a dirty category cannot silently turn into a new person editor", async ({
  page,
}) => {
  const api = await crewFixture(page);
  await page
    .getByRole("button", { name: "Nová kategorie", exact: true })
    .click();
  await settings(page)
    .getByRole("textbox", { name: "Název", exact: true })
    .fill("Neuložená kategorie");
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Nová osoba", exact: true }).click();
  await expect(
    settings(page).getByRole("textbox", { name: "Název", exact: true }),
  ).toHaveValue("Neuložená kategorie");
  await expect(detail(page)).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Nová osoba", exact: true }).click();
  await expect(settings(page)).toHaveCount(0);
  await expect(nameField(page)).toHaveValue("");
  expect(api.writes()).toHaveLength(0);
});

test("CFS06 a lost compensation reply retries identical money barter and identity once", async ({
  page,
}) => {
  const api = await crewFixture(page, { finance: true });
  await openPerson(page);
  await fees(page).locator('[name="agreed"]').fill("125,50");
  await fees(page)
    .locator('[name="barter"]')
    .fill("Zkušební barter při výpadku");
  api.state.write = async (route, body) => {
    api.commit(body);
    await route.abort("failed");
  };
  await feeSave(page);
  await expect(page.locator(".crew-error")).toBeVisible();
  await expect(fees(page).locator('[name="agreed"]')).toHaveValue("125,50");
  api.state.write = null;
  await feeSave(page);
  await saved(page);
  expect(api.writes()).toHaveLength(2);
  expect(api.writes()[0].body).toEqual(api.writes()[1].body);
  expect(api.state.commits).toBe(1);
  expect(api.writes()[1].body.p).toMatchObject({
    agreed: 12550,
    barter: "Zkušební barter při výpadku",
  });
});

test("CFS07 two compensation editors preserve a conflicting draft until explicit reload", async ({
  page,
}) => {
  const api = await crewFixture(page, { finance: true });
  await openPerson(page);
  const second = await page.context().newPage();
  await second.goto("/crew");
  await api.ready(second);
  await openPerson(second);
  await fees(page).locator('[name="agreed"]').fill("100");
  await fees(second).locator('[name="paid"]').fill("20");
  await feeSave(page);
  await saved(page);
  await feeSave(second);
  await expect(second.locator(".crew-error")).toContainText("mezitím");
  await expect(fees(second).locator('[name="paid"]')).toHaveValue("20");
  expect(api.state.commits).toBe(1);
  second.once("dialog", (d) => d.accept());
  await second
    .getByRole("button", { name: "Zahodit změny a načíst znovu", exact: true })
    .click();
  await expect(detail(second)).toHaveCount(0);
  await openPerson(second);
  await expect(fees(second).locator('[name="agreed"]')).toHaveValue("100,00");
  await expect(fees(second).locator('[name="paid"]')).toHaveValue("0,00");
  await second.close();
});

test("CFS08 committed compensation followed by lost crew access hides all private fields", async ({
  page,
}) => {
  const api = await crewFixture(page, { finance: true });
  await openPerson(page);
  await fees(page).locator('[name="agreed"]').fill("125,50");
  api.state.write = async (route, body) => {
    const response = api.commit(body);
    api.base.state.denied = true;
    await route.fulfill({ json: response });
  };
  await feeSave(page);
  await expect(page.locator(".crew-error")).toContainText(
    "Změna byla potvrzena",
  );
  await expect(detail(page)).toHaveCount(0);
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(
    "SOUKROMÝ BARTER FIXTURE",
  );
  expect(api.state.commits).toBe(1);
});

test("CFS09 an old account receipt cannot unlock a new account pending write", async ({
  page,
}) => {
  const api = await crewFixture(page),
    startedOld = deferred(),
    gateOld = deferred(),
    deliveredOld = deferred(),
    startedNew = deferred(),
    gateNew = deferred();
  await openPerson(page);
  await detail(page).getByLabel("Pátek", { exact: true }).fill("OLD PÁ");
  api.state.write = async (route, body) => {
    const response = api.commit(body);
    startedOld.release();
    await gateOld.promise;
    await route.fulfill({ json: response }).catch(() => {});
    deliveredOld.release();
  };
  await rosterSave(page);
  await startedOld.promise;
  api.base.state.user = uid(9);
  api.base.state.role = "coordinator";
  api.base.state.finance = false;
  const second = await page.context().newPage();
  await second.goto(callback(uid(9)));
  await expect(
    page.getByText("Přihlášen jako ops-9@example.invalid"),
  ).toBeVisible();
  await api.ready();
  await openPerson(page);
  await nameField(page).fill("Nový účet drží vlastní zápis");
  api.state.write = async (route, body) => {
    startedNew.release();
    await gateNew.promise;
    await route.fulfill({ json: api.commit(body) });
  };
  await rosterSave(page);
  await startedNew.promise;
  gateOld.release();
  await deliveredOld.promise;
  await frames(page);
  await expect(
    detail(page).getByRole("button", { name: "Uložit", exact: true }),
  ).toBeDisabled();
  await expect(nameField(page)).toHaveValue("Nový účet drží vlastní zápis");
  await expect(page.locator(".crew-notice")).toHaveCount(0);
  expect(api.writes()).toHaveLength(2);
  gateNew.release();
  await saved(page);
  expect(api.state.commits).toBe(2);
  await second.close();
});

test("CFS10 a delayed denial for old compensation cannot clear a different account draft", async ({
  page,
}) => {
  const api = await crewFixture(page, { finance: true }),
    started = deferred(),
    gate = deferred(),
    delivered = deferred();
  await openPerson(page);
  await fees(page).locator('[name="barter"]').fill("OLD PRIVATE BARTER");
  api.state.write = async (route) => {
    started.release();
    await gate.promise;
    await route
      .fulfill({ status: 403, body: "OLD PRIVATE DENIAL" })
      .catch(() => {});
    delivered.release();
  };
  await feeSave(page);
  await started.promise;
  api.base.state.user = uid(9);
  api.base.state.role = "coordinator";
  api.base.state.finance = false;
  const second = await page.context().newPage();
  await second.goto(callback(uid(9)));
  await expect(
    page.getByText("Přihlášen jako ops-9@example.invalid"),
  ).toBeVisible();
  await api.ready();
  await openPerson(page);
  await nameField(page).fill("Nová práce jiného účtu");
  gate.release();
  await delivered.promise;
  await frames(page);
  await expect(nameField(page)).toHaveValue("Nová práce jiného účtu");
  await expect(page.locator(".crew-error")).toHaveCount(0);
  await expect(fees(page)).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("OLD PRIVATE");
  expect(api.state.commits).toBe(0);
  await second.close();
});

test("CFS11 external logout removes an in-flight financial editor and late success does not reload it", async ({
  page,
}) => {
  const api = await crewFixture(page, { finance: true }),
    started = deferred(),
    gate = deferred(),
    delivered = deferred();
  await openPerson(page);
  await fees(page).locator('[name="agreed"]').fill("10");
  api.state.write = async (route, body) => {
    const response = api.commit(body);
    started.release();
    await gate.promise;
    await route.fulfill({ json: response }).catch(() => {});
    delivered.release();
  };
  await feeSave(page);
  await started.promise;
  const second = await page.context().newPage();
  await second.goto("/crew");
  await api.ready(second);
  await second
    .getByRole("button", { name: "Odhlásit se", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Přihlásit se", exact: true }),
  ).toBeVisible();
  const readsBefore = api.base.state.calls.filter((c) =>
    c.name.startsWith("crew_"),
  ).length;
  gate.release();
  await delivered.promise;
  await frames(page);
  await expect(detail(page)).toHaveCount(0);
  await expect(page.locator(".crew-notice")).toHaveCount(0);
  expect(
    api.base.state.calls.filter((c) => c.name.startsWith("crew_")),
  ).toHaveLength(readsBefore);
  expect(api.state.commits).toBe(1);
  await second.close();
});

test("CFS12 a renewed session of the same identity preserves its pending financial write", async ({
  page,
}) => {
  const api = await crewFixture(page, { finance: true }),
    started = deferred(),
    gate = deferred();
  await openPerson(page);
  await fees(page).locator('[name="agreed"]').fill("80");
  api.state.write = async (route, body) => {
    started.release();
    await gate.promise;
    await route.fulfill({ json: api.commit(body) });
  };
  await feeSave(page);
  await started.promise;
  const second = await page.context().newPage();
  await second.goto(callback(uid(1), true));
  await expect(
    second.getByRole("button", { name: "Lidi a crew", exact: true }),
  ).toBeVisible();
  await frames(page);
  await expect(fees(page).locator('[name="agreed"]')).toHaveValue("80");
  await expect(
    fees(page).getByRole("button", { name: /Uložit/ }),
  ).toBeDisabled();
  gate.release();
  await saved(page);
  expect(api.writes()).toHaveLength(1);
  expect(api.state.commits).toBe(1);
  await second.close();
});

test("CFS13 financial grant loss after a confirmed write removes money but keeps readable crew", async ({
  page,
}) => {
  const api = await crewFixture(page, { role: "coordinator", finance: true });
  await openPerson(page);
  await fees(page).locator('[name="agreed"]').fill("100");
  const readsBefore = api.base.state.calls.filter(
    (c) => c.name === "crew_compensation",
  ).length;
  api.state.write = async (route, body) => {
    const response = api.commit(body);
    api.base.state.finance = false;
    await route.fulfill({ json: response });
  };
  await feeSave(page);
  await saved(page);
  await expect(nameField(page)).toBeEnabled();
  await expect(fees(page)).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(
    "SOUKROMÝ BARTER FIXTURE",
  );
  expect(
    api.base.state.calls.filter((c) => c.name === "crew_compensation"),
  ).toHaveLength(readsBefore);
  expect(api.state.commits).toBe(1);
});

test("CFS14 an invalid financial draft keeps its lock and discard guard without a write", async ({
  page,
}) => {
  const api = await crewFixture(page, { finance: true });
  await openPerson(page);
  await fees(page).locator('[name="paid"]').fill("-1");
  await feeSave(page);
  await expect(fees(page).getByRole("alert")).toBeVisible();
  await expect(nameField(page)).toBeDisabled();
  page.once("dialog", (d) => d.dismiss());
  await page
    .getByRole("combobox", { name: "Ročník", exact: true })
    .selectOption(otherEd);
  await expect(fees(page).locator('[name="paid"]')).toHaveValue("-1");
  await expect(
    page.getByRole("combobox", { name: "Ročník", exact: true }),
  ).toHaveValue(ed);
  expect(api.writes()).toHaveLength(0);
  await fees(page).locator('[name="paid"]').fill("0");
  await feeSave(page);
  await saved(page);
  await expect(nameField(page)).toBeEnabled();
  expect(api.writes()).toHaveLength(1);
});

test("CFS15 membership double submit does not show a false failure or widen the requested role", async ({
  page,
}) => {
  const api = await crewFixture(page),
    started = deferred(),
    gate = deferred();
  await page
    .getByRole("button", { name: "Správa přístupů", exact: true })
    .click();
  const form = settings(page).locator("form");
  await form
    .getByRole("textbox", { name: "E-mail existujícího účtu", exact: true })
    .fill("existing-fixture@example.invalid");
  api.state.write = async (route, body) => {
    expect(body.k).toBe("member");
    started.release();
    await gate.promise;
    await route.fulfill({ json: { user_id: uid(8), version: 1 } });
  };
  await twice(form);
  await started.promise;
  await frames(page);
  await expect(form.getByRole("alert")).toHaveCount(0);
  await expect(form.getByRole("button", { name: /Uložit/ })).toBeDisabled();
  expect(api.writes()).toHaveLength(1);
  expect(api.writes()[0].body.p).toMatchObject({
    email: "existing-fixture@example.invalid",
    role: "member",
    can_finance: false,
    version: 0,
  });
  gate.release();
  await saved(page);
  expect(api.writes()).toHaveLength(1);
});
