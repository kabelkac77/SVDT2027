import { test, expect, type Page } from "@playwright/test";
const id = "00000000-0000-0000-0000-000000000001";
const user = {
  id,
  aud: "authenticated",
  role: "authenticated",
  email: "recover@example.invalid",
  app_metadata: { provider: "email" },
  user_metadata: {},
  created_at: "2026-01-01T00:00:00Z",
};
const encode = (v: unknown) =>
  Buffer.from(JSON.stringify(v)).toString("base64url");
const token = () =>
  `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600, role: "authenticated", session_id: "synthetic-recovery" })}.test`;
const fragment = () =>
  `#access_token=${token()}&refresh_token=synthetic-only&expires_in=3600&token_type=bearer&type=recovery`;
async function fixture(page: Page) {
  const state = {
    calls: [] as { name: string; method: string; body: any; url: string }[],
    recoverStatus: 200,
    updateStatus: 200,
    authenticated: true,
    block: false,
  };
  await page.route("**/rest/v1/**", async (route) => {
    throw Error("Recovery must not read module data");
  });
  await page.route("**/auth/v1/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      name = url.pathname.split("/").at(-1)!;
    state.calls.push({
      name,
      method: req.method(),
      body: req.postDataJSON(),
      url: req.url(),
    });
    if (name === "settings")
      return route.fulfill({ json: { external: { email: true } } });
    if (name === "recover") {
      if (state.block) await new Promise((r) => setTimeout(r, 150));
      return route.fulfill({
        status: state.recoverStatus,
        json:
          state.recoverStatus === 200
            ? {}
            : {
                code: "over_email_send_rate_limit",
                message: "PRIVATE SERVICE DETAIL",
              },
      });
    }
    if (name === "user" && req.method() === "PUT")
      return route.fulfill({
        status: state.updateStatus,
        headers: {
          "x-supabase-api-version": "2024-01-01",
          "access-control-expose-headers": "X-Supabase-Api-Version",
        },
        json:
          state.updateStatus === 200
            ? user
            : { code: "weak_password", message: "PRIVATE PASSWORD POLICY" },
      });
    if (name === "user")
      return route.fulfill({
        status: state.authenticated ? 200 : 401,
        json: state.authenticated ? user : { message: "invalid token" },
      });
    if (name === "logout") return route.fulfill({ json: {} });
    return route.fulfill({
      status: 400,
      json: { message: "synthetic unsupported" },
    });
  });
  return state;
}
for (const path of ["/", "/crew"])
  test(`PWR01 login ${path} links to password recovery`, async ({ page }) => {
    await fixture(page);
    await page.goto(path);
    await page
      .getByRole("link", { name: "Zapomenuté heslo", exact: true })
      .click();
    await expect(page).toHaveURL("/zapomenute-heslo");
    await expect(
      page.getByRole("textbox", { name: "E-mail", exact: true }),
    ).toBeVisible();
  });
test("PWR02 sends one exact email request and gives a non-enumerating notice", async ({
  page,
}) => {
  const state = await fixture(page);
  state.block = true;
  await page.goto("/zapomenute-heslo");
  await page
    .getByRole("textbox", { name: "E-mail", exact: true })
    .fill("recover@example.invalid");
  await page.locator("form").evaluate((el) => {
    (el as HTMLFormElement).requestSubmit();
    (el as HTMLFormElement).requestSubmit();
  });
  await expect(page.getByRole("status")).toContainText(
    "Pokud pro tento e-mail existuje účet",
  );
  const calls = state.calls.filter((c) => c.name === "recover");
  expect(calls).toHaveLength(1);
  expect(calls[0].body.email).toBe("recover@example.invalid");
  expect(new URL(calls[0].url).searchParams.get("redirect_to")).toBe(
    "http://127.0.0.1:4328/",
  );
  await expect(page.getByRole("textbox")).toHaveCount(0);
});
for (const code of [429, 500])
  test(`PWR03 send ${code} fails safely and permits deliberate retry`, async ({
    page,
  }) => {
    const state = await fixture(page);
    state.recoverStatus = code;
    await page.goto("/zapomenute-heslo");
    await page.getByRole("textbox").fill("recover@example.invalid");
    await page
      .getByRole("button", { name: "Poslat odkaz pro obnovu hesla" })
      .click();
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await expect(page.getByText("PRIVATE SERVICE DETAIL")).toHaveCount(0);
    await expect(page.getByRole("textbox")).toHaveValue(
      "recover@example.invalid",
    );
    state.recoverStatus = 200;
    await page
      .getByRole("button", { name: "Poslat odkaz pro obnovu hesla" })
      .click();
    await expect(page.getByRole("status")).toContainText(
      "Pokud pro tento e-mail existuje účet",
    );
  });
for (const path of ["/", "/crew"])
  test(`PWR04 root callback ${path} routes recovery before any data load`, async ({
    page,
  }) => {
    const state = await fixture(page);
    await page.goto(path + fragment());
    await expect(page).toHaveURL("/obnova-hesla");
    await expect(page.getByLabel("Nové heslo", { exact: true })).toBeVisible();
    expect(state.calls.some((c) => c.name === "user")).toBe(true);
    expect(page.url()).not.toContain("access_token");
  });
test("PWR05 verified recovery changes password once, clears fields and signs out locally", async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto("/obnova-hesla" + fragment());
  await page
    .getByLabel("Nové heslo", { exact: true })
    .fill("Synthetic-password-849");
  await page
    .getByLabel("Nové heslo znovu", { exact: true })
    .fill("Synthetic-password-849");
  await page.locator("form").evaluate((el) => {
    (el as HTMLFormElement).requestSubmit();
    (el as HTMLFormElement).requestSubmit();
  });
  await expect(page.getByRole("status")).toContainText("Heslo bylo změněno");
  expect(
    state.calls.filter((c) => c.method === "PUT" && c.name === "user"),
  ).toHaveLength(1);
  expect(state.calls.filter((c) => c.method === "PUT")[0].body).toEqual({
    password: "Synthetic-password-849",
    code_challenge: null,
    code_challenge_method: null,
  });
  await expect
    .poll(() => state.calls.filter((c) => c.name === "logout").length)
    .toBe(1);
  expect(
    new URL(state.calls.find((c) => c.name === "logout")!.url).searchParams.get(
      "scope",
    ),
  ).toBe("local");
  await expect(page.locator("input[type=password]")).toHaveCount(0);
});
test("PWR06 mismatched password never writes and server policy error keeps safe retry", async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto("/obnova-hesla" + fragment());
  await page
    .getByLabel("Nové heslo", { exact: true })
    .fill("Synthetic-password-849");
  await page
    .getByLabel("Nové heslo znovu", { exact: true })
    .fill("Another-password-849");
  await page.getByRole("button", { name: "Uložit nové heslo" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Hesla se neshodují.",
  );
  expect(state.calls.filter((c) => c.method === "PUT")).toHaveLength(0);
  await expect(
    page.getByLabel("Nové heslo znovu", { exact: true }),
  ).toBeFocused();
  state.updateStatus = 422;
  await page
    .getByLabel("Nové heslo znovu", { exact: true })
    .fill("Synthetic-password-849");
  await page.getByRole("button", { name: "Uložit nové heslo" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Heslo nesplňuje",
  );
  await expect(page.getByText("PRIVATE PASSWORD POLICY")).toHaveCount(0);
  state.updateStatus = 200;
  await page.getByRole("button", { name: "Uložit nové heslo" }).click();
  await expect(page.getByRole("status")).toContainText("Heslo bylo změněno");
});
for (const path of [
  "/obnova-hesla",
  "/obnova-hesla#error=access_denied&error_code=otp_expired&error_description=PRIVATE_TOKEN_ERROR",
])
  test(`PWR07 absent or expired session fails closed ${path.includes("#") ? "expired" : "absent"}`, async ({
    page,
  }) => {
    const state = await fixture(page);
    await page.goto(path);
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Odkaz je neplatný nebo vypršel",
    );
    await expect(page.locator("input[type=password]")).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Poslat nový odkaz" }),
    ).toBeVisible();
    expect(page.url()).not.toContain("error_description");
    expect(state.calls.filter((c) => c.method === "PUT")).toHaveLength(0);
  });
test("PWR08 forged recovery token cannot enable new password inputs", async ({
  page,
}) => {
  const state = await fixture(page);
  state.authenticated = false;
  await page.goto("/obnova-hesla" + fragment());
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Odkaz je neplatný nebo vypršel",
  );
  await expect(page.locator("input[type=password]")).toHaveCount(0);
  expect(state.calls.filter((c) => c.method === "PUT")).toHaveLength(0);
});
test("PWR09 narrow screen fits recovery form without horizontal overflow", async ({
  page,
}) => {
  await fixture(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/zapomenute-heslo");
  await expect(
    page.getByRole("button", { name: "Poslat odkaz pro obnovu hesla" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
