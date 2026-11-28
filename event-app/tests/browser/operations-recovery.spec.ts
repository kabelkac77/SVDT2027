import { test, expect, type Page } from "@playwright/test";
import {
  operationsFixture,
  openOperations,
  panel,
  writes,
  chooseView,
  editTask,
  ed,
  taskId,
  zoneId,
  riderId,
  deferred,
  token,
  uid,
} from "./fixtures/operations";

async function secondEditor(page: Page) {
  const second = await page.context().newPage();
  await second.goto("/crew");
  await expect(
    second.getByRole("button", { name: "Provoz závodu", exact: true }),
  ).toBeVisible();
  await openOperations(second);
  return second;
}
const save = (page: Page) =>
  panel(page).getByRole("button", { name: "Uložit", exact: true }).click();
const saved = (page: Page) =>
  expect(panel(page).getByRole("status")).toHaveText("Uloženo");
async function frames(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}
async function assertNoDraftStorage(page: Page, marker: string) {
  expect(
    await page.evaluate(() =>
      JSON.stringify({
        local: { ...localStorage },
        session: { ...sessionStorage },
        url: location.href,
      }),
    ),
  ).not.toContain(marker);
}

for (const item of [
  {
    id: "OPC01",
    kind: "task",
    view: "Úkoly",
    row: "Připravit registrace",
    field: "Název úkolu",
    idValue: taskId,
  },
  {
    id: "OPC02",
    kind: "zone",
    view: "Zóny a plán",
    row: "Zóna registrací",
    field: "Název",
    idValue: zoneId,
  },
  {
    id: "OPC03",
    kind: "registration",
    view: "Registrace",
    row: "Zkušební závodník neznámá úhrada",
    field: "Jméno a příjmení",
    idValue: riderId,
  },
]) {
  test(`${item.id} two ${item.kind} editors preserve a stale draft and require explicit conflict recovery`, async ({
    page,
  }) => {
    const api = await operationsFixture(page, { strictVersions: true });
    await openOperations(page);
    const second = await secondEditor(page);
    for (const p of [page, second]) {
      await chooseView(p, item.view);
      await panel(p)
        .getByRole("button", { name: item.row, exact: true })
        .click();
    }
    const firstField = panel(page).getByRole("textbox", {
      name: item.field,
      exact: true,
    });
    const secondField = panel(second).getByRole("textbox", {
      name: item.field,
      exact: true,
    });
    await firstField.fill("První uložená změna");
    await secondField.fill("Druhá rozepsaná změna");
    if (item.kind === "registration") {
      await panel(page)
        .getByLabel("Poplatek k úhradě (Kč)", { exact: true })
        .fill("125,50");
      await panel(second)
        .getByLabel("Poplatek k úhradě (Kč)", { exact: true })
        .fill("0");
    }
    await save(page);
    await saved(page);
    await expect(secondField).toHaveValue("Druhá rozepsaná změna");
    await save(second);
    await expect(panel(second).getByRole("alert")).toContainText(
      "Záznam mezitím změnil někdo jiný",
    );
    await expect(secondField).toHaveValue("Druhá rozepsaná změna");
    expect(api.state.commits).toBe(1);
    expect(writes(api).map((c) => c.body.p.version)).toEqual([1, 1]);
    second.once("dialog", (d) => d.dismiss());
    await panel(second)
      .getByRole("button", { name: "Zkusit načíst znovu" })
      .click();
    await expect(secondField).toHaveValue("Druhá rozepsaná změna");
    second.once("dialog", (d) => d.accept());
    await panel(second)
      .getByRole("button", { name: "Zkusit načíst znovu" })
      .click();
    await expect(secondField).toHaveCount(0);
    await panel(second)
      .getByRole("button", { name: "První uložená změna", exact: true })
      .click();
    if (item.kind === "registration") {
      await expect(
        panel(second).getByLabel("Poplatek k úhradě (Kč)", { exact: true }),
      ).toHaveValue("125,50");
    }
    await secondField.fill("Druhá vědomě uložená změna");
    await save(second);
    await saved(second);
    expect(api.state.commits).toBe(2);
    expect(writes(api).map((c) => c.body.p.version)).toEqual([1, 1, 2]);
    expect(writes(api).at(-1)!.body).toMatchObject({
      e: ed,
      k: item.kind,
      p: { id: item.idValue },
    });
    expect(writes(api).at(-1)!.body.request_id).not.toBe(
      writes(api)[1].body.request_id,
    );
    if (item.kind === "registration")
      expect(writes(api).at(-1)!.body.p.fee_due).toBe(12550);
    await second.close();
  });
}

test("OPC04 committed write with a lost transport response replays exactly once", async ({
  page,
}) => {
  const api = await operationsFixture(page, { strictVersions: true });
  await openOperations(page);
  await editTask(page);
  const input = panel(page).getByLabel("Název úkolu", { exact: true });
  await input.fill("Potvrzeno bez odpovědi");
  api.state.write = async (route, body) => {
    api.commit(body);
    await route.abort("failed");
  };
  await save(page);
  await expect(panel(page).getByRole("alert")).toBeVisible();
  await expect(input).toHaveValue("Potvrzeno bez odpovědi");
  expect(api.state.commits).toBe(1);
  expect(writes(api)).toHaveLength(1);
  api.state.write = null;
  await save(page);
  await saved(page);
  expect(writes(api)).toHaveLength(2);
  expect(writes(api)[0].body).toEqual(writes(api)[1].body);
  expect(api.state.commits).toBe(1);
});

test("OPC05 transport failure before commit keeps the draft and same retry identity", async ({
  page,
}) => {
  const api = await operationsFixture(page, { strictVersions: true });
  await openOperations(page);
  await editTask(page);
  const input = panel(page).getByLabel("Název úkolu", { exact: true });
  await input.fill("Dosud neuložený požadavek");
  api.state.write = (route) => route.abort("internetdisconnected");
  await save(page);
  await expect(panel(page).getByRole("alert")).toBeVisible();
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue("Dosud neuložený požadavek");
  expect(api.state.commits).toBe(0);
  api.state.write = null;
  await save(page);
  await saved(page);
  expect(writes(api)).toHaveLength(2);
  expect(writes(api)[0].body).toEqual(writes(api)[1].body);
  expect(api.state.commits).toBe(1);
});

test("OPC06 changed draft after an unknown committed result cannot overwrite the newer version", async ({
  page,
}) => {
  const api = await operationsFixture(page, { strictVersions: true });
  await openOperations(page);
  await editTask(page);
  const input = panel(page).getByLabel("Název úkolu", { exact: true });
  await input.fill("Uloženo před přerušením");
  api.state.write = async (route, body) => {
    api.commit(body);
    await route.abort("failed");
  };
  await save(page);
  await expect(panel(page).getByRole("alert")).toBeVisible();
  await input.fill("Nově změněný draft");
  api.state.write = null;
  await save(page);
  await expect(panel(page).getByRole("alert")).toContainText(
    "Záznam mezitím změnil někdo jiný",
  );
  await expect(input).toHaveValue("Nově změněný draft");
  expect(writes(api)[0].body.request_id).not.toBe(
    writes(api)[1].body.request_id,
  );
  expect(api.state.commits).toBe(1);
  expect(
    api.state.tasks.find((t) => t.edition_id === ed && t.id === taskId)?.title,
  ).toBe("Uloženo před přerušením");
});

test("OPC07 hard reload asks before losing a draft and never restores it from browser stores", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  const marker = "UNSAVED PRIVATE RELOAD MARKER";
  const input = panel(page).getByLabel("Název úkolu", { exact: true });
  await input.click();
  await input.fill(marker);
  const dismissed = new Promise<void>((resolve) =>
    page.once("dialog", async (d) => {
      expect(d.type()).toBe("beforeunload");
      await d.dismiss();
      resolve();
    }),
  );
  await page.evaluate(() => {
    setTimeout(() => location.reload(), 0);
  });
  await dismissed;
  await expect(input).toHaveValue(marker);
  await assertNoDraftStorage(page, marker);
  page.once("dialog", (d) => d.accept());
  await page.reload();
  await openOperations(page);
  await expect(panel(page)).not.toContainText(marker);
  await editTask(page);
  await expect(input).toHaveValue("Připravit registrace");
  await assertNoDraftStorage(page, marker);
  expect(writes(api)).toHaveLength(0);
});

test("OPC08 logout from another window clears a private draft and a new login starts clean", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await chooseView(page, "Registrace");
  await panel(page)
    .getByRole("button", {
      name: "Zkušební závodník neznámá úhrada",
      exact: true,
    })
    .click();
  const marker = "cross-window-private@example.invalid";
  await panel(page).getByLabel("E-mail", { exact: true }).fill(marker);
  const second = await page.context().newPage();
  await second.goto("/crew");
  await second
    .getByRole("button", { name: "Odhlásit se", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Přihlásit se", exact: true }),
  ).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(marker);
  await assertNoDraftStorage(page, marker);
  // A new Auth callback is a document navigation, not a hash-only change.
  await second.goto("about:blank");
  await second.goto(
    `/crew#access_token=${token(uid(1))}&refresh_token=fixture&expires_in=3600&token_type=bearer&type=signup`,
  );
  await expect(
    page.getByRole("button", { name: "Provoz závodu", exact: true }),
  ).toBeVisible();
  await openOperations(page);
  await chooseView(page, "Registrace");
  await panel(page)
    .getByRole("button", {
      name: "Zkušební závodník neznámá úhrada",
      exact: true,
    })
    .click();
  await expect(panel(page).getByLabel("E-mail", { exact: true })).toHaveValue(
    "rider-private@example.invalid",
  );
  expect(writes(api)).toHaveLength(0);
  await second.close();
});

test("OPC09 a delayed committed receipt from a previous account cannot refresh or mark the new account saved", async ({
  page,
}) => {
  const api = await operationsFixture(page, { strictVersions: true }),
    started = deferred(),
    gate = deferred(),
    delivered = deferred();
  await openOperations(page);
  await chooseView(page, "Registrace");
  await panel(page)
    .getByRole("button", {
      name: "Zkušební závodník neznámá úhrada",
      exact: true,
    })
    .click();
  await panel(page)
    .getByLabel("E-mail", { exact: true })
    .fill("old-identity-private@example.invalid");
  api.state.write = async (route, body) => {
    const response = api.commit(body);
    started.release();
    await gate.promise;
    await route.fulfill({ json: response }).catch(() => {});
    delivered.release();
  };
  await save(page);
  await started.promise;
  const second = await page.context().newPage();
  api.state.user = uid(9);
  api.state.role = "member";
  api.state.registration = false;
  await second.goto(
    `/crew#access_token=${token(uid(9))}&refresh_token=fixture9&expires_in=3600&token_type=bearer&type=signup`,
  );
  await expect(
    page.getByText("Přihlášen jako ops-9@example.invalid"),
  ).toBeVisible();
  await openOperations(page);
  await expect(
    panel(page).getByRole("button", { name: "Moje služba", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const callsBeforeReceipt = api.state.calls.length;
  gate.release();
  await delivered.promise;
  await frames(page);
  expect(api.state.calls).toHaveLength(callsBeforeReceipt);
  await expect(panel(page).getByRole("status")).toHaveCount(0);
  await expect(
    panel(page).getByRole("button", { name: "Registrace", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(
    "old-identity-private@example.invalid",
  );
  expect(writes(api)).toHaveLength(1);
  expect(api.state.commits).toBe(1);
  await second.close();
});

test("OPC10 replaying an older successful request reads a later editor version without overwriting it", async ({
  page,
}) => {
  const api = await operationsFixture(page, { strictVersions: true });
  await openOperations(page);
  const second = await secondEditor(page);
  await editTask(page);
  await panel(page)
    .getByLabel("Název úkolu", { exact: true })
    .fill("První zápis bez potvrzení");
  api.state.write = async (route, body) => {
    api.commit(body);
    await route.abort("failed");
  };
  await save(page);
  await expect(panel(page).getByRole("alert")).toBeVisible();
  api.state.write = null;
  await panel(second)
    .getByRole("button", { name: "Obnovit", exact: true })
    .click();
  await panel(second)
    .getByRole("button", { name: "První zápis bez potvrzení", exact: true })
    .click();
  await panel(second)
    .getByLabel("Název úkolu", { exact: true })
    .fill("Pozdější změna druhého editoru");
  await save(second);
  await saved(second);
  await save(page);
  await saved(page);
  await expect(
    panel(page).getByLabel("Název úkolu", { exact: true }),
  ).toHaveValue("Pozdější změna druhého editoru");
  expect(writes(api)).toHaveLength(3);
  expect(writes(api)[0].body).toEqual(writes(api)[2].body);
  expect(writes(api).map((c) => c.body.p.version)).toEqual([1, 2, 1]);
  expect(api.state.commits).toBe(2);
  expect(
    api.state.tasks.find((t) => t.id === taskId && t.edition_id === ed)
      ?.version,
  ).toBe(3);
  await second.close();
});

test("OPC11 a late denial from the old account cannot clear a new account draft", async ({
  page,
}) => {
  const api = await operationsFixture(page),
    started = deferred(),
    gate = deferred(),
    delivered = deferred();
  await openOperations(page);
  await editTask(page);
  await panel(page)
    .getByLabel("Název úkolu", { exact: true })
    .fill("Starý účet čeká na odpověď");
  api.state.write = async (route) => {
    started.release();
    await gate.promise;
    await route
      .fulfill({ status: 403, body: "OLD ACCOUNT PRIVATE DENIAL" })
      .catch(() => {});
    delivered.release();
  };
  await save(page);
  await started.promise;
  api.state.user = uid(9);
  api.state.role = "coordinator";
  api.state.registration = false;
  const second = await page.context().newPage();
  await second.goto(
    `/crew#access_token=${token(uid(9))}&refresh_token=fixture9&expires_in=3600&token_type=bearer&type=signup`,
  );
  await expect(
    page.getByText("Přihlášen jako ops-9@example.invalid"),
  ).toBeVisible();
  await openOperations(page);
  await editTask(page);
  const input = panel(page).getByLabel("Název úkolu", { exact: true });
  await input.fill("Nová práce jiného účtu");
  gate.release();
  await delivered.promise;
  await frames(page);
  await expect(input).toHaveValue("Nová práce jiného účtu");
  await expect(input).toBeEnabled();
  await expect(panel(page).getByRole("alert")).toHaveCount(0);
  await expect(panel(page).getByRole("status")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(
    "OLD ACCOUNT PRIVATE DENIAL",
  );
  page.once("dialog", (d) => d.dismiss());
  await chooseView(page, "Zóny a plán");
  await expect(input).toHaveValue("Nová práce jiného účtu");
  expect(writes(api)).toHaveLength(1);
  expect(api.state.commits).toBe(0);
  await second.close();
});
