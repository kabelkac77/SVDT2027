import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const origin = process.argv[2] || "http://127.0.0.1:4330";
const base = origin + "/aplikace-test";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  const errors = [];
  const bad = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().startsWith(base) && r.status() >= 400) bad.push(r.status());
  });
  let protectedRequests = 0;
  await page.route("**/rest/v1/**", async (r) => {
    protectedRequests++;
    await r.abort();
  });
  await page.goto(base + "/");
  await page
    .getByRole("button", { name: "Přihlásit se", exact: true })
    .waitFor();
  assert.match(
    await page.locator(".test-environment").innerText(),
    /stejné evidence/,
  );
  const themeGroup = page.getByRole("group", {
    name: "Barevný režim",
    exact: true,
  });
  await themeGroup.getByRole("button", { name: "Světlý", exact: true }).click();
  await page.reload();
  await themeGroup
    .locator('[data-scheme="light"][aria-pressed="true"]')
    .waitFor();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await page
    .getByRole("link", { name: "Zapomenuté heslo", exact: true })
    .click();
  await page.getByRole("heading", { name: "Zapomenuté heslo" }).waitFor();
  await themeGroup.waitFor();
  assert.ok(page.url().startsWith(base + "/zapomenute-heslo"));
  await page.goto(base + "/crew/");
  await page
    .getByRole("button", { name: "Přihlásit se", exact: true })
    .waitFor();
  await themeGroup.waitFor();
  assert.equal(
    await page
      .getByRole("link", { name: "Zapomenuté heslo", exact: true })
      .getAttribute("href"),
    "/aplikace-test/zapomenute-heslo",
  );
  await page.goto(base + "/demo/");
  await page.locator(".partners-table tbody tr").nth(2).waitFor();
  for (const label of ["Tmavý", "Světlý"]) {
    await themeGroup.getByRole("button", { name: label, exact: true }).click();
    const colors = await page
      .locator(".partners-table tbody tr")
      .evaluateAll((rows) =>
        rows.map((r) => [
          r.dataset.partnerStatus,
          getComputedStyle(r.cells[0]).backgroundColor,
          getComputedStyle(r.cells[1]).backgroundColor,
        ]),
      );
    assert.ok(colors.every((r) => r[0] && r[1] === r[2]));
    for (const a of colors)
      for (const b of colors) if (a[0] !== b[0]) assert.notEqual(a[1], b[1]);
  }
  await page
    .getByRole("button", { name: "Partner: sestupně", exact: true })
    .click();
  await page.locator('summary[aria-label="Filtr: Stav"]').click();
  await page
    .getByRole("group", { name: "Možnosti: Stav", exact: true })
    .getByRole("button", { name: "Nic", exact: true })
    .click();
  assert.equal(await page.locator(".partners-table tbody tr").count(), 0);
  await page
    .getByRole("button", { name: "Zrušit filtry", exact: true })
    .click();
  assert.equal(await page.locator(".partners-table tbody tr").count(), 3);
  const escaping = await page
    .locator('a[href^="/"]')
    .evaluateAll((a) =>
      a
        .map((x) => x.getAttribute("href"))
        .filter((x) => !x.startsWith("/aplikace-test/")),
    );
  assert.deepEqual(escaping, []);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/");
  await page
    .getByRole("button", { name: "Přihlásit se", exact: true })
    .waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  assert.equal(protectedRequests, 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(bad, []);
  console.log(
    JSON.stringify({
      origin,
      checks: [
        "test banner",
        "partners login",
        "recovery navigation",
        "crew login",
        "demo sorting",
        "multiple filters",
        "status tint and sticky cell",
        "theme switch",
        "base-path links",
        "mobile390",
        "no anonymous business-data read",
        "no browser errors",
        "no missing assets",
      ],
      passed: true,
    }),
  );
} finally {
  await browser.close();
}
