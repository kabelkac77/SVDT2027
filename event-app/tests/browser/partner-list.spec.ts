import { test, expect, type Page } from "@playwright/test";
const table = (page: Page) => page.locator(".partners-table");
const rows = (page: Page) => table(page).locator("tbody tr");
const filter = (page: Page, name: string) =>
  page.locator(`summary[aria-label="Filtr: ${name}"]`);
const group = (page: Page, name: string) =>
  page.getByRole("group", { name: `Možnosti: ${name}`, exact: true });
async function start(page: Page) {
  await page.goto("/demo");
  await expect(rows(page)).toHaveCount(2);
}
test("PL01 all14 headers have up/down actions and name sorts in both directions", async ({
  page,
}) => {
  await start(page);
  await expect(table(page).locator("th")).toHaveCount(14);
  await expect(table(page).locator("th button")).toHaveCount(28);
  const before = await rows(page)
    .locator("td:first-child .partner-link")
    .allTextContents();
  await page
    .getByRole("button", { name: "Partner: sestupně", exact: true })
    .click();
  expect(
    await rows(page).locator("td:first-child .partner-link").allTextContents(),
  ).toEqual(before.reverse());
  await expect(table(page).locator("th").first()).toHaveAttribute(
    "aria-sort",
    "descending",
  );
  await page
    .getByRole("button", { name: "Partner: vzestupně", exact: true })
    .click();
  await expect(table(page).locator("th").first()).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
});
test("PL02 status supports multiple choices all none and clear", async ({
  page,
}) => {
  await start(page);
  await page.locator(".stats button").filter({ hasText: "Potvrzeno" }).click();
  await expect(rows(page)).toHaveCount(1);
  await page
    .getByRole("button", { name: "Zrušit filtry", exact: true })
    .click();
  await filter(page, "Stav").click();
  await group(page, "Stav")
    .getByRole("button", { name: "Nic", exact: true })
    .click();
  await expect(rows(page)).toHaveCount(0);
  await group(page, "Stav")
    .getByRole("checkbox", { name: "Potvrzeno", exact: true })
    .check();
  await expect(rows(page)).toHaveCount(1);
  await group(page, "Stav")
    .getByRole("checkbox", { name: "Oslovený", exact: true })
    .check();
  await expect(rows(page)).toHaveCount(2);
  await group(page, "Stav")
    .getByRole("button", { name: "Vše", exact: true })
    .click();
  await expect(rows(page)).toHaveCount(3);
  await group(page, "Stav")
    .getByRole("button", { name: "Nic", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Zrušit filtry", exact: true })
    .click();
  await expect(rows(page)).toHaveCount(2);
});
test("PL03 status and owners intersect while options within one filter combine", async ({
  page,
}) => {
  await start(page);
  await filter(page, "Owner").click();
  await group(page, "Owner")
    .getByRole("button", { name: "Nic", exact: true })
    .click();
  await group(page, "Owner")
    .getByRole("checkbox", { name: "Ukázkový správce", exact: true })
    .check();
  const count = await rows(page).count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(3);
  await filter(page, "Stav").click();
  await group(page, "Stav")
    .getByRole("button", { name: "Nic", exact: true })
    .click();
  await expect(rows(page)).toHaveCount(0);
  await group(page, "Stav")
    .getByRole("button", { name: "Vše", exact: true })
    .click();
  await expect(rows(page)).toHaveCount(count + 1);
  await expect(rows(page).filter({ hasText: "Sportovní dílna" })).toHaveCount(
    1,
  );
});
test("PL04 dropdown closes on Escape and outside click and remains within narrow viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await expect(page.locator(".partner-compact-list li")).toHaveCount(2);
  await filter(page, "Stav").click();
  await expect(group(page, "Stav")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(group(page, "Stav")).not.toBeVisible();
  await expect(filter(page, "Stav")).toBeFocused();
  await filter(page, "Další kontakt").click();
  await expect(group(page, "Další kontakt")).toBeVisible();
  const box = await group(page, "Další kontakt").boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.getByRole("heading", { name: "Partneři", exact: true }).click();
  await expect(group(page, "Další kontakt")).not.toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("the status filter can reveal a declined firm and resets to hide it", async ({
  page,
}) => {
  await start(page);
  await page.getByLabel("Hledat partnera").fill("Sportovní dílna");
  await expect(rows(page)).toHaveCount(0);
  await filter(page, "Stav").click();
  await group(page, "Stav")
    .getByRole("checkbox", { name: "Odmítnutý", exact: true })
    .check();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).getByLabel("Stav:", { exact: false })).toHaveValue(
    "zamítnut",
  );
  await page.getByRole("button", { name: "Zrušit filtry" }).click();
  await expect(rows(page)).toHaveCount(2);
});

for (const width of [390, 480, 500, 600]) {
  test(`all three mobile filter menus fit and can apply a selection at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await start(page);
    for (const [label, option] of [
      ["Stav", "Odmítnutý"],
      ["Owner", "Ukázkový správce"],
      ["Další kontakt", "Bez aktivního termínu"],
    ]) {
      await filter(page, label).click();
      const menu = group(page, label);
      await expect(menu).toBeVisible();
      await expect(menu).toBeInViewport({ ratio: 1 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await menu.getByRole("button", { name: "Nic", exact: true }).click();
      await expect(page.locator(".partner-compact-list li")).toHaveCount(0);
      await menu.getByRole("checkbox", { name: option, exact: true }).check();
      await expect(page.locator(".partner-compact-list li")).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await page.keyboard.press("Escape");
      await expect(menu).not.toBeVisible();
      await page
        .getByRole("button", { name: "Zrušit filtry", exact: true })
        .click();
    }
  });
}

test("mobile demo Finance keeps both totals and Partners still starts above the fold", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await page
    .locator(".sidebar")
    .getByRole("button", { name: /^Finance/ })
    .click();
  for (const name of ["Příjmy", "Výdaje"]) {
    const summary = page.locator(".stats .stat").filter({
      has: page.getByText(name, { exact: true }),
    });
    await expect(summary).toBeInViewport({ ratio: 1 });
    await expect(summary.locator("strong")).toBeVisible();
  }
  await page
    .locator(".sidebar")
    .getByRole("button", { name: /^Partneři/ })
    .click();
  await expect(
    page.locator(".partner-compact-list .partner-link").first(),
  ).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
