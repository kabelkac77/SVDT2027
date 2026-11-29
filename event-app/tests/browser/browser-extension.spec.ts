import { test, expect, type Page } from "@playwright/test";
async function extension(page: Page, nested = false) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.route("**/auth/v1/**", (route) =>
    route.fulfill({ json: { external: { email: true } } }),
  );
  await page.addInitScript(
    ({ nested }) => {
      const apply = () => {
        if (document.body) {
          document.body.setAttribute("data-new-gr-c-s-check-loaded", "9.72.0");
          document.body.setAttribute("data-gr-ext-installed", "");
        }
        const main = document.querySelector("main");
        if (nested && main)
          main.setAttribute("data-synthetic-unexpected", "test");
        if (document.body && (!nested || main)) observer.disconnect();
      };
      const observer = new MutationObserver(apply);
      observer.observe(document, { childList: true, subtree: true });
      apply();
    },
    { nested },
  );
  return errors;
}
for (const path of ["/", "/crew"])
  test(`EXT body attributes do not block login ${path}`, async ({ page }) => {
    const errors = await extension(page);
    await page.goto(path);
    await expect(
      page.getByRole("button", { name: /Přihlásit se/i, exact: true }),
    ).toBeVisible({ timeout: 7000 });
    await expect(page.locator("body")).toHaveAttribute(
      "data-new-gr-c-s-check-loaded",
      "9.72.0",
    );
    expect(
      errors.filter((e) => /hydrated|hydration|server rendered/i.test(e)),
    ).toEqual([]);
  });
test("EXT child hydration mismatch remains reported", async ({ page }) => {
  const errors = await extension(page, true);
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /Přihlásit se/i, exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      errors.some((e) => /hydrated|hydration|server rendered/i.test(e)),
    )
    .toBe(true);
});
