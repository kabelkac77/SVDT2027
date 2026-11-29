import { test, expect, Page } from "@playwright/test";
import { freshDemo } from "../../src/lib/demo";

const name = "Ukázka · Horský servis";

test("inline fields persist, failed validation retains draft, and archive has no editors", async ({
  page,
}) => {
  await page.goto("/demo");
  await page
    .getByLabel(`Stav: ${name}`, { exact: true })
    .selectOption("neosloven");
  await expect(page.getByText("Řádek byl uložen.")).toBeVisible();
  await page
    .getByLabel(`Owner: ${name}`, { exact: true })
    .selectOption("demo-owner");
  await expect(
    page.getByLabel(`Owner: ${name}`, { exact: true }),
  ).toBeEnabled();
  await page
    .getByLabel(`Další kontakt: ${name}`, { exact: true })
    .fill("2027-02-01");
  await expect(
    page.getByLabel(`Další kontakt: ${name}`, { exact: true }),
  ).toBeEnabled();
  const note = page.getByLabel(`Poznámka: ${name}`, { exact: true });
  const multilineNote =
    "Domluva partnera a podklady ".repeat(18) +
    "\nDruhý odstavec: " +
    "dlouhytextbezmezer".repeat(12);
  await note.fill(multilineNote);
  await expect
    .poll(() =>
      note.evaluate(
        (el: HTMLTextAreaElement) => el.clientHeight >= el.scrollHeight,
      ),
    )
    .toBe(true);
  await note.press("Tab");
  await expect(note).toBeEnabled();
  const email = page.getByLabel(`E-mail kontaktu: ${name}`, { exact: true });
  await email.fill("invalid");
  await email.press("Tab");
  await expect(page.locator(".banners [role=alert]")).toContainText(
    "Zadej jeden platný e-mail",
  );
  await expect(email).toHaveValue("invalid");
  await email.fill("new@example.com");
  await email.press("Tab");
  await expect(page.locator(".banners [role=alert]")).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel(`Stav: ${name}`, { exact: true })).toHaveValue(
    "neosloven",
  );
  await expect(page.getByLabel(`Owner: ${name}`, { exact: true })).toHaveValue(
    "demo-owner",
  );
  await expect(note).toHaveValue(multilineNote);
  await expect
    .poll(() =>
      note.evaluate(
        (el: HTMLTextAreaElement) => el.clientHeight >= el.scrollHeight,
      ),
    )
    .toBe(true);
  await expect(email).toHaveValue("new@example.com");
  await expect(
    page.getByLabel(`Další kontakt: ${name}`, { exact: true }),
  ).toHaveValue("2027-02-01");
  await page.getByLabel("Ročník", { exact: true }).selectOption("2026");
  await expect(page.locator(".cell-control")).toHaveCount(0);
});

async function loginFixture(page: Page, role: "admin" | "viewer" = "admin") {
  const id = "00000000-0000-4000-8000-000000000001";
  const data = freshDemo();
  data.members = data.members.map((m) => ({
    ...m,
    user_id: m.user_id === "demo-admin" ? id : m.user_id,
    role: m.user_id === "demo-admin" ? role : m.role,
  }));
  data.partnerHistory = [
    {
      id: "history-fixture",
      organization_id: "o1",
      event_name: "SVDT",
      year: 2025,
      cash_amount_czk: null,
      fulfillment: "Fixture evidence",
      position: "",
      source_ref: "fixture:1",
    },
  ];
  const tables: Record<string, unknown> = {
    editions: data.editions,
    edition_members: data.members,
    organizations: data.organizations,
    people: data.people,
    partner_prospects: data.prospects,
    edition_partnerships: data.partnerships,
    partner_deliverables: data.deliverables,
    partner_historical_records: data.partnerHistory,
    audit_log: [],
  };
  const user = {
    id,
    aud: "authenticated",
    role: "authenticated",
    email: "fixture@example.com",
    app_metadata: {},
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  };
  await page.route("**/auth/v1/user", (route) => route.fulfill({ json: user }));
  await page.route("**/rest/v1/*?*", (r) =>
    r.fulfill({
      json:
        tables[new URL(r.request().url()).pathname.split("/").at(-1)!] ?? [],
    }),
  );
  const encode = (v: unknown) =>
    Buffer.from(JSON.stringify(v)).toString("base64url");
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600, role: "authenticated", session_id: "fixture" })}.test`;
  await page.route("**/auth/v1/logout*", (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route("**/auth/v1/token?grant_type=password", (route) =>
    route.fulfill({
      json: {
        access_token: token,
        refresh_token: "fixture",
        expires_in: 3600,
        token_type: "bearer",
        user,
      },
    }),
  );
  await page.goto(
    `/#access_token=${token}&refresh_token=fixture&expires_in=3600&token_type=bearer&type=signup`,
  );
  await expect(
    page.getByRole("heading", { name: "Partneři", exact: true }),
  ).toBeVisible();
}

test("pending RPC locks all row editors; version conflict preserves draft until explicit reload", async ({
  page,
}) => {
  await loginFixture(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const writes: Record<string, unknown>[] = [];
  await page.route("**/rest/v1/rpc/save_partner", async (r) => {
    writes.push(r.request().postDataJSON().payload);
    await pending;
    await r.fulfill({
      status: 409,
      json: { code: "P0001", message: "VERSION_CONFLICT" },
    });
  });
  const note = page.getByLabel(`Poznámka: ${name}`, { exact: true });
  await note.fill("Retain failed draft");
  await note.press("Tab");
  await expect(
    page.getByLabel("Stav: Ukázka · Městská kavárna", { exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel("Ročník", { exact: true })).toBeDisabled();
  release();
  await expect(page.locator(".banners [role=alert]")).toContainText(
    "Záznam mezitím upravil někdo jiný",
  );
  await expect(note).toHaveValue("Retain failed draft");
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({
    scope: "edition",
    internal_note: "Retain failed draft",
  });
  expect(writes[0]).not.toHaveProperty("organization_version");
  expect(writes[0]).not.toHaveProperty("contact_name");
  await page
    .getByRole("button", { name: "Načíst aktuální data a zahodit úpravy" })
    .click();
  await expect(note).toHaveValue("Fiktivní data pro vyzkoušení aplikace.");
});

test("viewer sees history with unknown amount and cannot edit rows", async ({
  page,
}) => {
  await loginFixture(page, "viewer");
  await expect(page.locator(".cell-control")).toHaveCount(0);
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("button", { name }) });
  await expect(row.locator("td").nth(7)).toHaveText("—");
  await page.getByRole("button", { name }).click();
  await expect(page.getByText("Částka: neuvedena")).toBeVisible();
  await expect(page.getByText("Plnění: Fixture evidence")).toBeVisible();
});

test("detail form saves annual work and shared contact independently", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.getByRole("button", { name }).click();
  await page.getByRole("button", { name: "Upravit partnera" }).click();
  await page
    .getByRole("textbox", { name: "Interní poznámka", exact: true })
    .fill("Ročníková dohoda");
  await page.getByRole("button", { name: "Uložit partnera" }).click();
  await expect(
    page.getByRole("button", { name: "Upravit partnera" }),
  ).toBeVisible();
  const versions = () =>
    page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem("svdt-partners-demo-v1")!);
      const org = saved.organizations.find(
        (value: { id: string }) => value.id === "o1",
      );
      const prospect = saved.prospects.find(
        (value: { organization_id: string; edition_id: string }) =>
          value.organization_id === org.id && value.edition_id === "2027",
      );
      return { profile: org.version, year: prospect.version };
    });
  expect(await versions()).toEqual({ profile: 1, year: 2 });
  await page.getByRole("button", { name: "Upravit partnera" }).click();
  await page.getByLabel("Telefon", { exact: true }).fill("123456789");
  await page.getByRole("button", { name: "Uložit partnera" }).click();
  await expect(
    page.getByRole("button", { name: "Upravit partnera" }),
  ).toBeVisible();
  expect(await versions()).toEqual({ profile: 2, year: 2 });
});

test("a new sign-in starts with saved partner fields", async ({ page }) => {
  await loginFixture(page);
  const email = page.getByLabel(`E-mail kontaktu: ${name}`, { exact: true });
  await email.fill("nedopsano");
  await email.press("Tab");
  await expect(page.locator(".banners [role=alert]")).toContainText(
    "platný e-mail",
  );
  await page.getByRole("button", { name: "Odhlásit se" }).click();
  await page.locator('form input[name="email"]').fill("fixture@example.com");
  await page.getByLabel("Heslo").fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  await expect(email).toHaveValue("partner@example.com");
  await expect(page.locator(".banners [role=alert]")).toHaveCount(0);
});
