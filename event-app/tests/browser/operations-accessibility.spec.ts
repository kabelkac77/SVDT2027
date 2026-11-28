import { mkdir } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import {
  operationsFixture,
  openOperations,
  panel,
  chooseView,
  editTask,
  writes,
  ed,
} from "./fixtures/operations";
async function visual(page: Page, name: string) {
  if (process.env.OPK_VISUAL_REVIEW !== "1") return;
  await mkdir(".local/operations-keyboard-review", {
    recursive: true,
    mode: 0o700,
  });
  await page.screenshot({
    path: `.local/operations-keyboard-review/${name}.png`,
    fullPage: false,
  });
}
const taskRow = (page: Page) =>
  panel(page).getByRole("button", {
    name: "Připravit registrace",
    exact: true,
  });
const title = (page: Page) =>
  panel(page).getByLabel("Název úkolu", { exact: true });

test("OPK01 Enter opens an announced inline detail and focuses its first field", async ({
  page,
}) => {
  await operationsFixture(page);
  await openOperations(page);
  const row = taskRow(page);
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(row).toHaveAttribute("aria-expanded", "true");
  const id = await row.getAttribute("aria-controls");
  expect(id).toBeTruthy();
  expect(
    await page.evaluate((id) => Boolean(document.getElementById(id!)), id),
  ).toBe(true);
  await expect(title(page)).toBeFocused();
  await visual(page, "desktop-editor");
  await page.keyboard.press("Tab");
  await expect(
    panel(page).getByRole("textbox", { name: "Popis", exact: true }),
  ).toBeFocused();
});

test("OPK02 keyboard cancel restores the row and a rejected dirty cancel retains the editor", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  const cancel = panel(page).getByRole("button", {
    name: "Zrušit",
    exact: true,
  });
  await title(page).fill("Rozepsaná klávesnice");
  page.once("dialog", (d) => d.dismiss());
  await cancel.focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveValue("Rozepsaná klávesnice");
  page.once("dialog", (d) => d.accept());
  await cancel.focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveCount(0);
  await expect(taskRow(page)).toBeFocused();
  await expect(taskRow(page)).toHaveAttribute("aria-expanded", "false");
  expect(writes(api)).toHaveLength(0);
});

test("OPK03 save restores the edited field after the versioned editor remount", async ({
  page,
}) => {
  await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  const description = panel(page).getByRole("textbox", {
    name: "Popis",
    exact: true,
  });
  await description.fill("Uložený popis z klávesnice");
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("status")).toHaveText("Uloženo");
  await expect(description).toBeFocused();
});

test("OPK04 new task gets focus and cancel returns to the create button", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  const create = panel(page).getByRole("button", {
    name: "Nový úkol",
    exact: true,
  });
  await create.focus();
  await page.keyboard.press("Space");
  await expect(title(page)).toBeFocused();
  await panel(page)
    .getByRole("button", { name: "Zrušit", exact: true })
    .click();
  await expect(create).toBeFocused();
  expect(writes(api)).toHaveLength(0);
});

test("OPK05 read-only service focuses a named group and returns to the same task", async ({
  page,
}) => {
  const api = await operationsFixture(page, { role: "member" });
  await openOperations(page);
  await taskRow(page).focus();
  await page.keyboard.press("Enter");
  const region = panel(page).getByRole("group", {
    name: "Detail: Připravit registrace",
    exact: true,
  });
  await expect(region).toBeFocused();
  await expect(title(page)).toBeDisabled();
  await page.keyboard.press("Tab");
  await expect(
    panel(page).getByRole("button", { name: "Zpět", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(taskRow(page)).toBeFocused();
  expect(writes(api)).toHaveLength(0);
});

test("OPK06 map Space opens the zone and Back returns focus to its SVG marker", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await chooseView(page, "Zóny a plán");
  const marker = panel(page).getByRole("button", {
    name: "Otevřít zónu Zóna registrací",
    exact: true,
  });
  await marker.focus();
  await page.keyboard.press("Space");
  await expect(
    panel(page).getByRole("textbox", { name: "Název", exact: true }),
  ).toBeFocused();
  await panel(page)
    .getByRole("button", { name: "Zrušit", exact: true })
    .click();
  await expect(marker).toBeFocused();
  expect(writes(api)).toHaveLength(0);
});

test("OPK07 registration grant focuses the checkbox and returns to the selected account", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  const summary = panel(page).getByText("Správa přístupu k registracím", {
    exact: true,
  });
  await summary.focus();
  await page.keyboard.press("Enter");
  const account = panel(page).getByRole("button", {
    name: "account@example.invalid",
    exact: true,
  });
  await account.focus();
  await page.keyboard.press("Enter");
  await expect(
    panel(page).getByLabel("Může správovat registrace", { exact: true }),
  ).toBeFocused();
  await panel(page)
    .getByRole("button", { name: "Zrušit", exact: true })
    .click();
  await expect(account).toBeFocused();
  expect(writes(api)).toHaveLength(0);
});

for (const width of [320, 390])
  test(`OPK${width === 320 ? "08" : "09"} ${width}px keeps long rows controls and editors inside the viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const api = await operationsFixture(page);
    const task = api.state.tasks.find((t) => t.edition_id === ed)!;
    task.title = "DlouhýÚkol".repeat(16);
    task.description = "pokyny".repeat(40);
    const zone = api.state.zones.find((z) => z.edition_id === ed)!;
    zone.name = "DlouháZóna".repeat(12);
    zone.instructions = "instrukce".repeat(50);
    const rider = api.state.registrations.find((r) => r.edition_id === ed)!;
    rider.full_name = "DlouhéJméno".repeat(16);
    rider.email = "syntheticlongaddress".repeat(8) + "@example.invalid";
    await openOperations(page);
    const timelineButton = panel(page).getByRole("button", {
      name: "Harmonogram",
      exact: true,
    });
    expect(
      await timelineButton.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getClientRects().length;
      }),
    ).toBe(1);
    await visual(page, `mobile-${width}-overview`);
    for (const [view, row, field] of [
      ["Úkoly", task.title, "Název úkolu"],
      ["Harmonogram", task.title, "Název úkolu"],
      ["Zóny a plán", zone.name, "Název"],
      ["Registrace", rider.full_name, "Jméno a příjmení"],
      ["Moje služba", task.title, "Název úkolu"],
    ]) {
      await chooseView(page, view);
      await panel(page).getByRole("button", { name: row, exact: true }).click();
      await expect(
        panel(page).getByRole("textbox", { name: field, exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        view,
      ).toBeLessThanOrEqual(1);
      const overflow = await panel(page)
        .locator(
          "form input:not([type=checkbox]), form select, form textarea, form button",
        )
        .evaluateAll((els) =>
          els
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width && (r.left < -1 || r.right > innerWidth + 1);
            })
            .map((el) => el.getAttribute("name") || el.textContent),
        );
      expect(overflow, view).toEqual([]);
      if (view === "Úkoly") await visual(page, `mobile-${width}-editor`);
      const openRow = panel(page)
        .locator("li.ops-row")
        .filter({ has: page.getByRole("button", { name: row, exact: true }) })
        .first();
      expect(
        await openRow.evaluate((el) => el.scrollWidth - el.clientWidth),
        view,
      ).toBeLessThanOrEqual(1);
    }
    expect(writes(api)).toHaveLength(0);
  });

test("OPK10 keyboard focus is visible and mobile buttons have comfortable height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await operationsFixture(page);
  await openOperations(page);
  const row = taskRow(page);
  await row.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(row).toBeFocused();
  const css = await row.evaluate((el) => ({
    style: getComputedStyle(el).outlineStyle,
    width: parseFloat(getComputedStyle(el).outlineWidth),
    height: el.getBoundingClientRect().height,
  }));
  expect(css.style).not.toBe("none");
  expect(css.width).toBeGreaterThanOrEqual(2);
  expect(css.height).toBeGreaterThanOrEqual(44);
});

test("OPK11 conflict focuses the alert while keeping the draft", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  await title(page).fill("Zachovaný konflikt");
  api.state.write = (route) =>
    route.fulfill({
      status: 409,
      json: { code: "40001", message: "OPERATIONS_VERSION_CONFLICT" },
    });
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("alert")).toBeFocused();
  await expect(title(page)).toHaveValue("Zachovaný konflikt");
});

test("OPK12 invalid money points keyboard focus and its error to the invalid field", async ({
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
  await expect(paid).toBeFocused();
  await expect(paid).toHaveAttribute("aria-invalid", "true");
  const id = await paid.getAttribute("aria-describedby");
  expect(id).toBeTruthy();
  expect(
    await page.evaluate((id) => document.getElementById(id!)?.textContent, id),
  ).toContain("Zadaná částka není platná");
  expect(writes(api)).toHaveLength(0);
  await paid.fill("0");
  await expect(paid).not.toHaveAttribute("aria-invalid", "true");
  await expect(panel(page).getByRole("alert")).toHaveCount(0);
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("status")).toHaveText("Uloženo");
  await expect(paid).toBeFocused();
  expect(writes(api)).toHaveLength(1);
});

test("OPK13 access loss focuses the safe error and keyboard retry never restores the old draft", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  await title(page).fill("Smazat po ztrátě přístupu");
  api.state.write = (route) =>
    route.fulfill({ status: 403, body: "PRIVATE DENIAL" });
  await panel(page)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await expect(panel(page).getByRole("alert")).toBeFocused();
  await expect(title(page)).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(
    panel(page).getByRole("button", { name: "Zkusit načíst znovu" }),
  ).toBeFocused();
  api.state.write = null;
  await page.keyboard.press("Enter");
  await expect(taskRow(page)).toBeVisible();
  await expect(panel(page)).not.toContainText("Smazat po ztrátě přístupu");
  expect(writes(api)).toHaveLength(1);
});

test("OPK14 accepted keyboard navigation keeps focus on the newly selected view", async ({
  page,
}) => {
  const api = await operationsFixture(page);
  await openOperations(page);
  await editTask(page);
  await title(page).fill("Zahodit při přepnutí");
  const next = panel(page).getByRole("button", {
    name: "Zóny a plán",
    exact: true,
  });
  await next.focus();
  page.once("dialog", (d) => d.accept());
  await page.keyboard.press("Enter");
  await expect(next).toHaveAttribute("aria-pressed", "true");
  await expect(next).toBeFocused();
  await expect(title(page)).toHaveCount(0);
  expect(writes(api)).toHaveLength(0);
});
