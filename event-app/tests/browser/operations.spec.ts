import { test, expect } from "@playwright/test";
import { newTask } from "../../src/lib/operations-model";
import {
  operationsFixture,
  openOperations,
  panel,
  writes,
  chooseView,
  editTask,
  uid,
  ed,
  otherEd,
  own,
  other,
  taskId,
  zoneId,
  riderId,
  deferred,
  token,
} from "./fixtures/operations";

test("OPB01 operations load only after navigation and all reads carry the chosen edition", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  expect(
    api.state.calls.filter((c) => c.name.startsWith("operations_")),
  ).toHaveLength(0);
  await openOperations(page);
  await expect(
    panel(page).getByText("Počet úkolů: 4", { exact: false }),
  ).toBeVisible();
  for (const call of api.state.calls.filter((c) =>
    [
      "operations_tasks",
      "operations_zones",
      "operations_grants",
      "operations_registrations",
    ].includes(c.name),
  ))
    expect(call.query.edition_id).toBe(`eq.${ed}`);
  expect(writes(api)).toHaveLength(0);
});

test("OPB02 mobile member sees only own service and published work contact, no self attendance", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const api = await operationsFixture(page, { role: "member" });
  api.state.wide = true;
  await openOperations(page);
  await expect(
    panel(page).getByRole("button", { name: "Moje služba", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(panel(page)).toContainText("Pátek: 08:00–16:00");
  await expect(panel(page)).toContainText("Sobota: 07:00–18:00");
  await expect(
    panel(page).getByRole("button", {
      name: "Připravit registrace",
      exact: true,
    }),
  ).toBeVisible();
  await expect(panel(page)).not.toContainText("Cizí úkol");
  await expect(panel(page)).not.toContainText("2028 ·");
  await expect(panel(page)).not.toContainText("+420 000 777 999");
  await expect(
    panel(page).getByRole("link", { name: "Zavolat" }),
  ).toHaveAttribute("href", "tel:+420000000111");
  await expect(
    panel(page).getByRole("button", {
      name: /Dorazil|Potvrdit příchod|Úkol hotový/,
    }),
  ).toHaveCount(0);
  await editTask(page);
  await expect(
    panel(page).getByLabel("Název úkolu", { exact: true }),
  ).toBeDisabled();
  await expect(
    panel(page).getByRole("button", { name: "Uložit", exact: true }),
  ).toHaveCount(0);
  expect(
    api.state.calls.filter((c) => c.name === "operations_registrations"),
  ).toHaveLength(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("OPB03 financial coordinator can edit work but finance never implies rider access", async ({
  page,
}) => {
  const api = await operationsFixture(page, {
    role: "coordinator",
    finance: true,
  });
  await openOperations(page);
  await expect(
    panel(page).getByRole("button", { name: "Registrace", exact: true }),
  ).toHaveCount(0);
  await editTask(page);
  await expect(
    panel(page).getByLabel("Název úkolu", { exact: true }),
  ).toBeEnabled();
  await expect(panel(page)).not.toContainText("rider-private@example.invalid");
  expect(
    api.state.calls.filter((c) => c.name === "operations_registrations"),
  ).toHaveLength(0);
  await expect(
    panel(page).getByText("Správa přístupu k registracím"),
  ).toHaveCount(0);
});

test("OPB04 registration-granted member edits rider data without gaining task/crew rights", async ({
  page,
}) => {
  const api = await operationsFixture(page, {
    role: "member",
    registration: true,
  });
  await openOperations(page);
  await chooseView(page, "Registrace");
  await panel(page)
    .getByRole("button", {
      name: "Zkušební závodník neznámá úhrada",
      exact: true,
    })
    .click();
  const email = panel(page).getByLabel("E-mail", { exact: true });
  await expect(email).toBeEnabled();
  await email.fill("updated@example.invalid");
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("status")).toHaveText("Uloženo");
  expect(writes(api)[0].body.k).toBe("registration");
  expect(writes(api)[0].body.p.email).toBe("updated@example.invalid");
  expect(writes(api)[0].body.p).not.toHaveProperty("edition_id");
  expect(writes(api)[0].body.p).not.toHaveProperty("actor_id");
  await chooseView(page, "Úkoly");
  await editTask(page);
  await expect(
    panel(page).getByLabel("Název úkolu", { exact: true }),
  ).toBeDisabled();
  await expect(
    panel(page).getByRole("button", { name: "Nový úkol", exact: true }),
  ).toHaveCount(0);
});

test("OPB05 admin can revoke an existing registration grant even in an archive", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  api.state.archived = true;
  await page.reload();
  await page
    .getByRole("combobox", { name: "Ročník", exact: true })
    .selectOption(ed);
  await openOperations(page);
  await panel(page)
    .getByText("Správa přístupu k registracím", { exact: true })
    .click();
  await panel(page)
    .getByRole("button", { name: "account@example.invalid", exact: true })
    .click();
  const access = panel(page).getByLabel("Může správovat registrace", {
    exact: true,
  });
  await expect(access).toBeChecked();
  await access.uncheck();
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("status")).toHaveText("Uloženo");
  expect(writes(api).at(-1)!.body).toMatchObject({
    e: ed,
    k: "registration_grant",
    p: { user_id: uid(1), version: 1, can_registration: false },
  });
});

test("OPB06 inline task save sends exact assignment/time payload and refreshes without navigation", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  await panel(page)
    .getByLabel("Název úkolu", { exact: true })
    .fill("Upravený úkol");
  await panel(page)
    .getByRole("combobox", { name: "Odpovědná osoba", exact: true })
    .selectOption(other);
  await panel(page).locator('[name="due_at"]').fill("2027-10-29T10:45");
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("status")).toHaveText("Uloženo");
  expect(writes(api)).toHaveLength(1);
  expect(writes(api)[0].body).toMatchObject({
    e: ed,
    k: "task",
    p: {
      id: taskId,
      version: 1,
      title: "Upravený úkol",
      assignee_roster_id: other,
      zone_id: zoneId,
      due_at: "2027-10-29T10:45",
    },
  });
  await expect(
    panel(page).getByLabel("Název úkolu", { exact: true }),
  ).toHaveValue("Upravený úkol");
  expect(page.url()).toContain("/crew");
  expect(api.state.commits).toBe(1);
  expect(
    await panel(page)
      .locator("form")
      .evaluate((el) => el.closest("li")?.querySelector("button")?.textContent),
  ).toBe("Upravený úkol");
});

test("OPB07 lost refresh after committed save retries with identical request and one commit", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  await panel(page)
    .getByLabel("Název úkolu", { exact: true })
    .fill("Potvrzený zápis bez refresh");
  let first = true;
  api.state.write = async (route, body) => {
    const response = api.commit(body);
    if (first) {
      first = false;
      api.state.failTable = "operations_tasks";
    }
    await route.fulfill({ json: response });
  };
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("alert")).toContainText(
    "Zápis byl potvrzený",
    { timeout: 20000 },
  );
  await expect(
    panel(page).getByLabel("Název úkolu", { exact: true }),
  ).toHaveValue("Potvrzený zápis bez refresh");
  api.state.failTable = "";
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("status")).toHaveText("Uloženo");
  expect(writes(api)).toHaveLength(2);
  expect(writes(api)[0].body).toEqual(writes(api)[1].body);
  expect(api.state.commits).toBe(1);
});

test("OPB08 version conflict retains draft until an explicitly confirmed reload", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  const title = panel(page).getByLabel("Název úkolu", { exact: true });
  await title.fill("Zachovat při konfliktu");
  api.state.write = (route) =>
    route.fulfill({
      status: 409,
      json: { code: "40001", message: "OPERATIONS_VERSION_CONFLICT" },
    });
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("alert")).toContainText(
    "Záznam mezitím změnil někdo jiný",
  );
  await expect(title).toHaveValue("Zachovat při konfliktu");
  page.once("dialog", (dialog) => dialog.dismiss());
  await panel(page)
    .getByRole("button", { name: "Zkusit načíst znovu" })
    .click();
  await expect(title).toHaveValue("Zachovat při konfliktu");
  page.once("dialog", (dialog) => dialog.accept());
  await panel(page)
    .getByRole("button", { name: "Zkusit načíst znovu" })
    .click();
  await expect(title).toHaveCount(0);
  await expect(
    panel(page).getByRole("button", {
      name: "Připravit registrace",
      exact: true,
    }),
  ).toBeVisible();
});

test("OPB09 structured and bare HTTP403 hide loaded rider contacts and their draft", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  for (const plain of [false, true]) {
    await chooseView(page, "Registrace");
    await panel(page)
      .getByRole("button", {
        name: "Zkušební závodník neznámá úhrada",
        exact: true,
      })
      .click();
    await panel(page)
      .getByLabel("E-mail", { exact: true })
      .fill("draft-private@example.invalid");
    api.state.write = (route) =>
      route.fulfill(
        plain
          ? { status: 403, body: "PRIVATE ACCESS DETAIL" }
          : {
              status: 403,
              json: { code: "42501", message: "OPERATIONS_ACCESS_DENIED" },
            },
      );
    await panel(page)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(panel(page).getByRole("alert")).toBeVisible();
    await expect(panel(page).getByLabel("E-mail", { exact: true })).toHaveCount(
      0,
    );
    await expect(panel(page)).not.toContainText(
      "Zkušební závodník neznámá úhrada",
    );
    await expect(panel(page)).not.toContainText("PRIVATE ACCESS DETAIL");
    api.state.write = null;
    await panel(page)
      .getByRole("button", { name: "Zkusit načíst znovu" })
      .click();
  }
});

test("OPB10 read outage is an error, a genuinely empty dataset is an empty success", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  api.state.failTable = "operations_tasks";
  await openOperations(page);
  await expect(panel(page).getByRole("alert")).toBeVisible();
  await expect(panel(page)).not.toContainText("Žádné úkoly neodpovídají");
  await expect(panel(page)).not.toContainText("PRIVATE SYNTHETIC");
  api.state.failTable = "";
  api.state.tasks = [];
  await panel(page)
    .getByRole("button", { name: "Zkusit načíst znovu" })
    .click();
  await expect(
    panel(page).getByText("Žádné úkoly neodpovídají zadaným podmínkám."),
  ).toBeVisible();
  await expect(panel(page).getByRole("alert")).toHaveCount(0);
});

test("OPB11 dirty editor guards tabs edition crew logout partner link and filter changes", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  const title = panel(page).getByLabel("Název úkolu", { exact: true });
  await title.fill("Rozepsaná práce");
  const actions = [
    () => chooseView(page, "Zóny a plán"),
    () =>
      page
        .getByRole("combobox", { name: "Ročník", exact: true })
        .selectOption(otherEd),
    () =>
      page.getByRole("button", { name: "Lidi a crew", exact: true }).click(),
    () =>
      page.getByRole("button", { name: "Odhlásit se", exact: true }).click(),
    () => page.getByRole("link", { name: "Partneři", exact: true }).click(),
    () =>
      panel(page)
        .getByRole("searchbox", { name: "Hledat", exact: true })
        .fill("filtr"),
  ];
  for (const action of actions) {
    page.once("dialog", (dialog) => dialog.dismiss());
    await action();
    await expect(title).toHaveValue("Rozepsaná práce");
    await expect(
      page.getByRole("combobox", { name: "Ročník", exact: true }),
    ).toHaveValue(ed);
    expect(page.url()).toContain("/crew");
  }
  expect(api.state.calls.filter((c) => c.name === "logout")).toHaveLength(0);
  expect(writes(api)).toHaveLength(0);
});

test("OPB12 pending write blocks duplicates context changes and logout until completion", async ({
  page,
}) => {
  const api = await operationsFixture(page),
    gate = deferred();
  await openOperations(page);
  await editTask(page);
  await panel(page)
    .getByLabel("Název úkolu", { exact: true })
    .fill("Čekající zápis");
  api.state.write = async (route, body) => {
    await gate.promise;
    await route.fulfill({ json: api.commit(body) });
  };
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(
    panel(page).getByRole("button", { name: "Uložit", exact: true }),
  ).toBeDisabled();
  await expect(
    panel(page).getByRole("button", { name: "Zóny a plán", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("combobox", { name: "Ročník", exact: true })
    .selectOption(otherEd);
  await page.getByRole("button", { name: "Odhlásit se", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Ročník", exact: true }),
  ).toHaveValue(ed);
  expect(writes(api)).toHaveLength(1);
  expect(api.state.calls.filter((c) => c.name === "logout")).toHaveLength(0);
  gate.release();
  await expect(panel(page).getByRole("status")).toHaveText("Uloženo");
});

test("OPB13 registration revocation on refresh removes rider data without another rider read", async ({
  page,
}) => {
  const api = await operationsFixture(page, {
    role: "member",
    registration: true,
  });
  await openOperations(page);
  await chooseView(page, "Registrace");
  await panel(page)
    .getByRole("button", {
      name: "Zkušební závodník neznámá úhrada",
      exact: true,
    })
    .click();
  const before = api.state.calls.filter(
    (c) => c.name === "operations_registrations",
  ).length;
  api.state.registration = false;
  await panel(page)
    .getByRole("button", { name: "Obnovit", exact: true })
    .click();
  await expect(panel(page).getByLabel("E-mail", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    panel(page).getByRole("button", { name: "Registrace", exact: true }),
  ).toHaveCount(0);
  await expect(panel(page)).not.toContainText("rider-private@example.invalid");
  expect(
    api.state.calls.filter((c) => c.name === "operations_registrations"),
  ).toHaveLength(before);
});

test("OPB14 archive allows reading every module but no task zone or rider writes", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  api.state.archived = true;
  await page.reload();
  await page
    .getByRole("combobox", { name: "Ročník", exact: true })
    .selectOption(ed);
  await openOperations(page);
  for (const [view, name, field] of [
    ["Úkoly", "Připravit registrace", "Název úkolu"],
    ["Zóny a plán", "Zóna registrací", "Název"],
    ["Registrace", "Zkušební závodník neznámá úhrada", "Jméno a příjmení"],
  ]) {
    await chooseView(page, view);
    await panel(page).getByRole("button", { name, exact: true }).click();
    await expect(panel(page).getByLabel(field, { exact: true })).toBeDisabled();
    await expect(
      panel(page).getByRole("button", { name: "Uložit", exact: true }),
    ).toHaveCount(0);
    await expect(
      panel(page).getByRole("button", {
        name: /^(Nový úkol|Nová zóna|Nová registrace)$/,
      }),
    ).toHaveCount(0);
  }
  expect(writes(api)).toHaveLength(0);
});

test("OPB15 timeline retains event wall time on a Honolulu phone and sorts unknown dates last", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  api.state.wide = true;
  await openOperations(page);
  await chooseView(page, "Harmonogram");
  await expect(panel(page)).toContainText("Čas akce: Europe/Prague");
  await expect(panel(page)).toContainText("29. 10. 2027 08:30");
  await expect(panel(page)).not.toContainText("Archivovaný úkol");
  await expect(panel(page)).not.toContainText("Zrušený úkol");
  await expect(panel(page)).not.toContainText("2028 ·");
  expect(
    await panel(page).locator(".ops-row > button").allTextContents(),
  ).toEqual(["Připravit registrace", "Cizí úkol", "Úkol bez termínu"]);
  await panel(page)
    .getByRole("button", { name: "Připravit registrace", exact: true })
    .click();
  await expect(panel(page).locator('[name="starts_at"]')).toHaveValue(
    "2027-10-29T08:30",
  );
});

test("OPB16 orientation plan keeps zero coordinates and keyboard opens the same inline zone", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await chooseView(page, "Zóny a plán");
  const dot = panel(page).getByRole("button", {
    name: "Otevřít zónu Zóna registrací",
    exact: true,
  });
  await expect(dot).toHaveAttribute("cx", "0");
  await dot.focus();
  await page.keyboard.press("Enter");
  await expect(panel(page).getByLabel("Název", { exact: true })).toHaveValue(
    "Zóna registrací",
  );
  await expect(
    panel(page).getByText("Zóny bez umístění v plánu: 1"),
  ).toBeVisible();
  await expect(panel(page)).toContainText(
    "Orientační plán zón — bez mapového podkladu",
  );
  await panel(page)
    .getByRole("textbox", { name: "Pokyny pro oblast", exact: true })
    .fill("Změněné pokyny");
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("status")).toHaveText("Uloženo");
  expect(writes(api).at(-1)!.body.p).toMatchObject({
    map_x: 0,
    map_y: 40,
    instructions: "Změněné pokyny",
  });
});

test("OPB17 registration confirmation stays distinct from unknown zero partial and overpaid money", async ({
  page,
}) => {
  await operationsFixture(page);
  await openOperations(page);
  await chooseView(page, "Registrace");
  for (const [name, payment] of [
    ["neznámá úhrada", "Úhrada k ověření"],
    ["zdarma", "Bez poplatku"],
    ["částečně", "Částečně uhrazeno"],
    ["přeplatek", "Přeplatek"],
  ]) {
    const row = panel(page)
      .locator("li.ops-row")
      .filter({
        has: page.getByRole("button", {
          name: `Zkušební závodník ${name}`,
          exact: true,
        }),
      });
    await expect(row).toContainText(payment);
  }
  await panel(page)
    .getByRole("button", {
      name: "Zkušební závodník neznámá úhrada",
      exact: true,
    })
    .click();
  await expect(
    panel(page).getByLabel("Poplatek k úhradě (Kč)", { exact: true }),
  ).toHaveValue("");
  await expect(
    panel(page).getByLabel("Uhrazeno (Kč)", { exact: true }),
  ).toHaveValue("0,00");
});

test("OPB18 invalid fee stays in editor and known zero posts integer minor units", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await chooseView(page, "Registrace");
  await panel(page)
    .getByRole("button", { name: "Zkušební závodník zdarma", exact: true })
    .click();
  const paid = panel(page).getByLabel("Uhrazeno (Kč)", { exact: true });
  await paid.fill("-1");
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("alert")).toHaveText(
    "Zadaná částka není platná.",
  );
  await expect(paid).toHaveValue("-1");
  expect(writes(api)).toHaveLength(0);
  await paid.fill("0");
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("status")).toHaveText("Uloženo");
  expect(writes(api).at(-1)!.body.p).toMatchObject({ fee_due: 0, fee_paid: 0 });
});

test("OPB19 old edition and account loads cannot replace a newer operational context", async ({
  page,
}) => {
  const api = await operationsFixture(page),
    gate = deferred(),
    oldStarted = deferred(),
    oldDelivered = deferred();
  api.state.read = async (route, name, edition) => {
    if (name !== "operations_tasks" || edition !== ed) return false;
    const old = api.state.tasks.filter((t) => t.edition_id === ed);
    oldStarted.release();
    await gate.promise;
    await route.fulfill({ json: old }).catch(() => {});
    oldDelivered.release();
    return true;
  };
  await page
    .getByRole("button", { name: "Provoz závodu", exact: true })
    .click();
  await expect(
    panel(page).getByText("Načítání…", { exact: true }),
  ).toBeVisible();
  await oldStarted.promise;
  await page
    .getByRole("combobox", { name: "Ročník", exact: true })
    .selectOption(otherEd);
  await expect(
    panel(page).getByRole("button", {
      name: "2028 · Připravit registrace",
      exact: true,
    }),
  ).toBeVisible();
  gate.release();
  await oldDelivered.promise;
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await expect(
    panel(page).getByRole("button", {
      name: "Připravit registrace",
      exact: true,
    }),
  ).toHaveCount(0);
  api.state.read = null;
  const accountGate = deferred(),
    accountStarted = deferred(),
    accountDelivered = deferred();
  api.state.read = async (route, name, edition) => {
    if (name !== "operations_tasks" || api.state.user !== uid(1)) return false;
    accountStarted.release();
    await accountGate.promise;
    await route
      .fulfill({
        json: [
          {
            ...newTask(edition, uid(999)),
            title: "OLD ACCOUNT PRIVATE TASK",
            version: 1,
          },
        ],
      })
      .catch(() => {});
    accountDelivered.release();
    return true;
  };
  await panel(page)
    .getByRole("button", { name: "Obnovit", exact: true })
    .click();
  await expect(
    panel(page).getByText("Načítání…", { exact: true }),
  ).toBeVisible();
  await accountStarted.promise;
  api.state.user = uid(9);
  const account = await page.context().newPage();
  await account.goto(
    `/crew#access_token=${token(uid(9))}&refresh_token=fixture9&expires_in=3600&token_type=bearer&type=signup`,
  );
  await expect(
    page.getByText("Přihlášen jako ops-9@example.invalid"),
  ).toBeVisible();
  await account.close();
  await openOperations(page);
  accountGate.release();
  await accountDelivered.promise;
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  api.state.read = null;
  await expect(page.locator("body")).not.toContainText(
    "OLD ACCOUNT PRIVATE TASK",
  );
});

test("OPB20 browser loads beyond one500-row page without unscoped requests", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  api.state.tasks = Array.from({ length: 501 }, (_, i) => ({
    ...newTask(ed, uid(10000 + i)),
    title: `Syntetický úkol ${i}`,
    version: 1,
  }));
  await openOperations(page);
  await expect(
    panel(page).getByText("Počet úkolů: 501", { exact: false }),
  ).toBeVisible();
  const reads = api.state.calls.filter((c) => c.name === "operations_tasks");
  // React development Strict Mode may start two loads; each must paginate.
  const offsets = reads.map((c) => c.query.offset ?? "0");
  expect(new Set(offsets)).toEqual(new Set(["0", "500"]));
  expect(offsets.filter((v) => v === "0").length).toBe(
    offsets.filter((v) => v === "500").length,
  );
  for (const read of reads) expect(read.query.edition_id).toBe(`eq.${ed}`);
});
