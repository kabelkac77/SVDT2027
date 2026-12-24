import { test, expect, Page } from "@playwright/test";
import { pagedRows } from "./fixtures/partner-ledger";
import { freshDemo } from "../../src/lib/demo";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const name = "Ukázka · Horský servis";

const openTableNote = (page: Page) =>
  page
    .getByRole("button", { name: `Upravit poznámku: ${name}`, exact: true })
    .click();

test("inline fields persist, failed validation retains draft, and archive has no editors", async ({
  page,
}) => {
  await page.goto("/demo");
  await page
    .getByRole("button", { name: "Všechny sloupce", exact: true })
    .click();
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
  await openTableNote(page);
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
  await expect(note).toHaveCount(0);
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
  await page
    .getByRole("button", { name: "Všechny sloupce", exact: true })
    .click();
  await expect(page.getByLabel(`Stav: ${name}`, { exact: true })).toHaveValue(
    "neosloven",
  );
  await expect(page.getByLabel(`Owner: ${name}`, { exact: true })).toHaveValue(
    "demo-owner",
  );
  await openTableNote(page);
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

async function loginFixture(
  page: Page,
  role: "admin" | "manager" | "viewer" = "admin",
  amounts: () => unknown[] = () => [],
  invoices: () => unknown[] = () => [],
  data = freshDemo(),
) {
  const id = "00000000-0000-4000-8000-000000000001";
  data.members = data.members.map((m) => ({
    ...m,
    user_id: m.user_id === "demo-admin" ? id : m.user_id,
    role: m.user_id === "demo-admin" ? role : m.role,
  }));
  for (const prospect of data.prospects) {
    if (prospect.owner_id === "demo-admin") prospect.owner_id = id;
  }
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
  const tables: Record<string, unknown[]> = {
    editions: data.editions,
    edition_members: data.members,
    organizations: data.organizations,
    people: data.people,
    partner_prospects: data.prospects,
    edition_partnerships: data.partnerships,
    partner_deliverables: data.deliverables,
    partner_historical_records: role === "admin" ? data.partnerHistory : [],
    audit_log: data.audit,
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
    pagedRows(r, tables[new URL(r.request().url()).pathname.split("/").at(-1)!] ?? []),
  );
  await page.route("**/rest/v1/rpc/partner_amounts*", (r) =>
    pagedRows(r, amounts()),
  );
  await page.route("**/rest/v1/rpc/partner_invoices*", (r) =>
    pagedRows(r, invoices()),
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
    page.getByRole("heading", { name: /^Partneři 202[67]$/ }),
  ).toBeVisible();
  return { data, id };
}

test("pending RPC locks all row editors; version conflict preserves draft until explicit reload", async ({
  page,
}) => {
  await loginFixture(page);
  await page
    .getByRole("button", { name: "Všechny sloupce", exact: true })
    .click();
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
  await openTableNote(page);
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

test("viewer sees annual history without private evidence and cannot edit rows", async ({
  page,
}) => {
  await loginFixture(page, "viewer");
  await page
    .getByRole("button", { name: "Všechny sloupce", exact: true })
    .click();
  await expect(page.locator(".cell-control")).toHaveCount(0);
  const row = page.getByRole("row").filter({
    has: page.getByRole("button", { name: name + " ↗", exact: true }),
  });
  await expect(row.locator("td").nth(8)).toHaveText("—");
  await page.getByRole("button", { name: name + " ↗", exact: true }).click();
  await page.route("**/rest/v1/rpc/partner_directory*", (r) =>
    r.fulfill({
      json: [
        {
          id: "o1",
          name,
          registration: "",
          prospect: "p1",
          status: "potvrzen",
          decision: "review",
          version: 0,
          owner: null,
          years: [
            {
              year: 2027,
              category: "",
              status: "potvrzen",
              cooperation: true,
              source: "edition",
              finance: false,
              cash: null,
              barter: [],
              note: "",
              fulfillment: "Veřejné plnění",
            },
          ],
        },
      ],
    }),
  );
  await page.getByRole("button", { name: "Historie spolupráce" }).click();
  await expect(
    page.getByText("Finanční údaje nejsou k dispozici"),
  ).toBeVisible();
  await page.getByText("Plnění a poznámky").click();
  await expect(page.getByText("Veřejné plnění")).toBeVisible();
  await expect(page.getByText("Fixture evidence")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Upravit kategorii" }),
  ).toHaveCount(0);
});

test("detail form saves annual work and shared contact independently", async ({
  page,
}) => {
  await page.goto("/demo");
  await page
    .getByRole("button", { name: "Všechny sloupce", exact: true })
    .click();
  await page.getByRole("button", { name: name + " ↗", exact: true }).click();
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
  await page
    .getByRole("button", { name: "Všechny sloupce", exact: true })
    .click();
  const email = page.getByLabel(`E-mail kontaktu: ${name}`, { exact: true });
  await email.fill("nedopsano");
  await email.press("Tab");
  await expect(page.locator(".banners [role=alert]")).toContainText(
    "platný e-mail",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator(".partner-account summary").click();
  await page.getByRole("button", { name: "Odhlásit se" }).click();
  await page.locator('form input[name="email"]').fill("fixture@example.com");
  await page.getByLabel("Heslo").fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  await page
    .getByRole("button", { name: "Všechny sloupce", exact: true })
    .click();
  await expect(email).toHaveValue("partner@example.com");
  await expect(page.locator(".banners [role=alert]")).toHaveCount(0);
});

test("uncertain financial write keeps its request and a missing finance backend leaves partners usable", async ({
  page,
}) => {
  let saved: number | null = null;
  const requests: Record<string, unknown>[] = [];
  await loginFixture(page, "admin", () => [
    {
      prospect_id: "p1",
      planned_minor: saved,
      confirmed_minor: null,
      version: saved === null ? 0 : 1,
      can_write: true,
    },
  ]);
  await page.route("**/rest/v1/rpc/save_partner_amount", async (route) => {
    const change = route.request().postDataJSON();
    requests.push(change);
    saved = change.p_minor;
    if (requests.length === 1) return route.abort("failed");
    await route.fulfill({ json: 1 });
  });
  await page
    .getByRole("button", { name: "Všechny sloupce", exact: true })
    .click();
  const label = "Kč odhad: " + name;
  const amount = page.getByRole("button", { name: label, exact: true });
  await amount.click();
  await page
    .getByRole("textbox", { name: label, exact: true })
    .fill("1 234,56");
  const save = page.getByRole("button", { name: "Uložit", exact: true });
  await save.click();
  await expect(page.locator(".partner-amount-form [role=alert]")).toContainText(
    "nepodařilo ověřit",
  );
  await save.click();
  await expect(amount).toHaveText(/1\s234,56/);
  expect(requests).toHaveLength(2);
  expect(requests[0]).toMatchObject({
    p_field: "planned_minor",
    p_minor: 123456,
    p_version: 0,
  });
  expect(requests[1]).toEqual(requests[0]);
  await page.route("**/rest/v1/rpc/partner_amounts*", (route) =>
    route.fulfill({ status: 404, json: { code: "PGRST202" } }),
  );
  await page.reload();
  await page
    .getByRole("button", { name: "Všechny sloupce", exact: true })
    .click();
  await expect(
    page.getByText("Partnerské částky se nepodařilo načíst.", { exact: false }),
  ).toBeVisible();
  await expect(amount).toHaveCount(0);
  await openTableNote(page);
  await expect(
    page.getByLabel(`Poznámka: ${name}`, { exact: true }),
  ).toBeEditable();
});

test("invoice entry remains usable on mobile and a missing invoice API leaves contacts editable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let row = {
    prospect_id: "p1",
    can_write: true,
    invoice_id: null as string | null,
    reference: "",
    status: "issued",
    issued_on: null,
    due_on: null,
    amount_minor: null,
    version: 0,
  };
  await loginFixture(
    page,
    "admin",
    () => [],
    () => [row],
  );
  await page.locator(".pv9-more summary").click();
  await page.getByRole("button", { name: "Všechny sloupce" }).click();
  const cell = page.getByRole("button", {
    name: "Fakturace: " + name,
    exact: true,
  });
  const dialog = page.getByRole("dialog");
  await cell.click();
  await expect(dialog).toBeVisible();
  const bounds = await dialog.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  await dialog.getByLabel("Číslo faktury").fill("TEST-01");
  await page.route("**/rpc/save_partner_invoice", async (r) => {
    const change = r.request().postDataJSON();
    expect(change).toMatchObject({
      p_reference: "TEST-01",
      p_amount_minor: null,
      p_version: 0,
    });
    row = {
      ...row,
      invoice_id: change.p_invoice,
      reference: change.p_reference,
      version: 1,
    };
    await r.fulfill({ json: 1 });
  });
  await dialog.getByRole("button", { name: "Uložit fakturu" }).click();
  await expect(cell).toHaveText("Vystavená · TEST-01");
  await cell.click();
  await expect(dialog).toContainText("Částka neuvedena");
  await page.keyboard.press("Escape");
  await expect(cell).toBeFocused();
  await page.route("**/rest/v1/rpc/partner_invoices*", (r) =>
    r.fulfill({ status: 404, json: { code: "PGRST202" } }),
  );
  await page.reload();
  await page.locator(".pv9-more summary").click();
  await page.getByRole("button", { name: "Všechny sloupce" }).click();
  await expect(
    page.getByRole("button", { name: "Načíst faktury znovu" }),
  ).toBeVisible();
  await expect(cell).toHaveCount(0);
  await openTableNote(page);
  await expect(
    page.getByLabel("Poznámka: " + name, { exact: true }),
  ).toBeEditable();
});

test("signed-in mobile editor saves and repeats the same request after a lost response", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { data, id } = await loginFixture(page, "manager");
  for (const rpc of ["partner_invoices", "partner_amounts"]) {
    await page.route("**/rest/v1/rpc/" + rpc + "*", (route) =>
      route.fulfill({ status: 404, json: { code: "PGRST202" } }),
    );
  }
  await page.reload();
  await expect(
    page.getByRole("complementary", { name: "Testovací prostředí" }),
  ).toBeVisible();
  await expect(
    page.getByText("Partnerské částky se nepodařilo načíst.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("Fakturaci se nepodařilo načíst.", { exact: false }),
  ).toBeVisible();
  const first = page.locator(".pt-card .pt-name").first();
  await expect(first).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const noHorizontalScroll = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
  expect(await noHorizontalScroll()).toBe(true);
  await page.getByRole("searchbox").fill("Horsky");
  const link = page.getByRole("button", { name, exact: true });
  await link.click();
  await page.getByRole("button", { name: "Upravit partnera" }).click();
  await page.getByRole("link", { name: "Přejít na stav a další krok" }).click();
  await page.getByLabel("Stav spolupráce *").selectOption({ label: "Řeší se" });
  await page.getByLabel("Další krok", { exact: true }).fill("Vyžádat podklady");
  expect(await noHorizontalScroll()).toBe(true);
  const requests: {
    request_id: string;
    status: "řeší se";
    next_step: string;
  }[] = [];
  await page.route("**/rest/v1/rpc/save_partner", async (route) => {
    const { e, payload } = route.request().postDataJSON();
    expect(e).toBe("2027");
    requests.push(payload);
    if (requests.length === 1) {
      const row = data.prospects.find((p) => p.id === "p1")!;
      const before = { ...row };
      Object.assign(row, {
        status: payload.status,
        next_step: payload.next_step,
        version: 2,
      });
      data.audit.push({
        id: "status-audit",
        edition_id: e,
        actor_id: id,
        entity: "partner",
        entity_id: row.id,
        action: "updated",
        old_data: { prospect: before },
        new_data: { prospect: row },
        created_at: "2027-01-01T10:00:00Z",
      });
      return route.abort("connectionreset");
    }
    await route.fulfill({ json: "p1" });
  });
  const save = page.getByRole("button", {
    name: "Uložit partnera",
    exact: true,
  });
  await save.click();
  const warning = page.locator("form").filter({ has: save }).getByRole("alert");
  await expect(warning).toBeVisible();
  await expect(warning).toContainText("Uložení se nepodařilo potvrdit");
  expect(requests).toHaveLength(1);
  await save.click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0].request_id).toMatch(/^[a-f0-9-]{36}$/);
  expect(requests[1]).toEqual(requests[0]);
  await page.reload();
  await expect(page.getByLabel("Ročník", { exact: true })).toHaveValue("2027");
  const card = page.locator(".pt-card").filter({ has: link });
  await expect(card.getByLabel(`Stav: ${name}`)).toHaveValue("řeší se");
  await expect(card).toContainText("Vyžádat podklady");
  await link.click();
  await page.getByRole("button", { name: "Historie změn (1)" }).click();
  await page.locator("details.audit summary").click();
  await expect(page.locator(".audit-values")).toContainText("Potvrzeno");
  await expect(page.locator(".audit-values")).toContainText("Řeší se");
  await page.getByLabel("Ročník", { exact: true }).selectOption("2026");
  await expect(card.getByText("Potvrzeno", { exact: true })).toBeVisible();
  await link.click();
  await expect(
    page.getByRole("button", { name: "Upravit partnera" }),
  ).toHaveCount(0);
});

test("committed company without IČO is recovered when its open draft changes after a lost response", async ({
  page,
}) => {
  await verifyCreationAfterLostResponse(page, "committed");
});

test("rejected duplicate IČO can be corrected after a lost response", async ({
  page,
}) => {
  await verifyCreationAfterLostResponse(page, "rejected");
});

async function verifyCreationAfterLostResponse(
  page: Page,
  outcome: "committed" | "rejected",
) {
  const rejected = outcome === "rejected";
  const name = "Fiktivní společnost";
  const usedRegistration = "00000001";
  const correctedRegistration = "00000002";
  const editionId = "20000000-0000-4000-8000-000000000001";
  const db = new PGlite();
  try {
    await db.exec(`
      create schema auth;
      create table auth.users(id uuid primary key);
      create role anon nologin;
      create role authenticated nologin;
      grant usage on schema public, auth to authenticated;
      create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
    `);
    for (const migration of [
      "202609280001_partners.sql",
      "202609290001_partner_history.sql",
      "202611291318_partner_write_scope.sql",
      "202612011520_partner_statuses.sql",
    ]) {
      await db.exec(
        await readFile(
          new URL(`../../supabase/migrations/${migration}`, import.meta.url),
          "utf8",
        ),
      );
    }
    const fixture = freshDemo();
    fixture.editions = [
      { id: editionId, name: "Test 2027", year: 2027, archived: false },
    ];
    fixture.members = [
      {
        edition_id: editionId,
        user_id: "demo-admin",
        display_name: "Testovací editor",
        role: "manager",
      },
    ];
    fixture.prospects = [];
    fixture.organizations = [];
    fixture.people = [];
    const { id } = await loginFixture(
      page,
      "manager",
      undefined,
      undefined,
      fixture,
    );
    await db.query("insert into auth.users values ($1)", [id]);
    await db.exec(
      "insert into events values ('10000000-0000-0000-0000-000000000001', 'Test')",
    );
    await db.query(
      `
  insert into editions (id, event_id, year, name)
  values ($1, '10000000-0000-0000-0000-000000000001', 2027, 'Test 2027')
    `,
      [editionId],
    );
    await db.query(
      "insert into edition_members values ($1, $2, 'Testovací editor', 'manager')",
      [editionId, id],
    );
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      id,
    ]);
    await db.exec("set role authenticated");
    const saveToDatabase = (edition: string, payload: object) =>
      db.query<{ id: string }>("select save_partner($1, $2::jsonb) as id", [
        edition,
        JSON.stringify(payload),
      ]);
    if (rejected) {
      await saveToDatabase(editionId, {
        name: "Fiktivní držitel IČO",
        country_code: "CZ",
        registration_id: usedRegistration,
        owner_id: id,
        status: "neosloven",
      });
    }

    for (const table of ["organizations", "partner_prospects", "audit_log"]) {
      await page.route(`**/rest/v1/${table}?*`, async (route) => {
        const params = new URL(route.request().url()).searchParams;
        const idFilter = params.get("id")?.slice(3);
        if (table === "partner_prospects" && idFilter) {
          const { rows } = await db.query(
            "select organization_id from partner_prospects where id=$1 and edition_id=$2",
            [idFilter, params.get("edition_id")?.slice(3)],
          );
          return route.fulfill({ json: rows[0] });
        }
        const { rows } = await db.query(`select * from ${table} order by id`);
        await pagedRows(route, rows);
      });
    }
    const requests: Record<string, unknown>[] = [];
    await page.route("**/rest/v1/rpc/save_partner", async (route) => {
      const { e, payload } = route.request().postDataJSON();
      requests.push(payload);
      try {
        const { rows } = await saveToDatabase(e, payload);
        // Drop the reply only after the actual database transaction finishes.
        if (requests.length === 1) return route.abort("connectionreset");
        await route.fulfill({ json: rows[0].id });
      } catch (error) {
        const { code, message } = error as {
          code?: string;
          message: string;
        };
        if (code !== "23505") throw error;
        expect(message).toContain(
          "organizations_country_code_registration_id_key",
        );
        if (requests.length === 1) return route.abort("connectionreset");
        await route.fulfill({ status: 409, json: { code, message } });
      }
    });
    const readOrganization = () =>
      db
        .query<{ id: string; registration_id: string | null }>(
          "select id, registration_id from organizations where name=$1",
          [name],
        )
        .then(({ rows }) => rows);
    const readPartner = () =>
      db
        .query<{
          id: string;
          organization_id: string;
          internal_note: string;
        }>(
          `select p.id, p.organization_id, p.internal_note
         from partner_prospects p join organizations o on o.id=p.organization_id
         where p.edition_id=$1 and o.name=$2`,
          [editionId, name],
        )
        .then(({ rows }) => rows);

    const add = page.getByRole("button", {
      name: "+ Partner",
      exact: true,
    });
    const save = page.getByRole("button", {
      name: "Založit",
      exact: true,
    });
    const note = page.getByLabel("Interní poznámka", { exact: true });
    async function fillNewPartner() {
      await add.click();
      await page.getByRole("button", { name: "Více polí" }).click();
      await page.getByLabel("Název organizace").fill(name);
      await page.getByLabel("Owner *").selectOption(id);
      await page.getByLabel("Stav spolupráce *").selectOption("neosloven");
    }
    await fillNewPartner();
    const registration = page.getByLabel("IČO / registrační číslo", {
      exact: true,
    });
    if (rejected) await registration.fill(usedRegistration);
    await note.fill("Původní poznámka");
    await save.click();
    await expect(page.locator("form [role=alert]")).toBeVisible();
    if (rejected) {
      expect(await readOrganization()).toEqual([]);
      expect(await readPartner()).toEqual([]);
      await expect(note).toHaveValue("Původní poznámka");
      await registration.fill(correctedRegistration);
      await save.click();
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
      const companies = await readOrganization();
      expect(companies).toHaveLength(1);
      expect(companies[0].registration_id).toBe(correctedRegistration);
      expect(await readPartner()).toEqual([
        {
          id: expect.any(String),
          organization_id: companies[0].id,
          internal_note: "Původní poznámka",
        },
      ]);
      const { rows } = await db.query(
        "select registration_id from organizations order by registration_id",
      );
      expect(rows).toEqual([
        { registration_id: usedRegistration },
        { registration_id: correctedRegistration },
      ]);
      expect(requests).toHaveLength(3);
      expect(requests[1]).toEqual(requests[0]);
      expect(requests[2]).toMatchObject({
        registration_id: correctedRegistration,
        internal_note: "Původní poznámka",
      });
      expect(requests[2].id).toBeUndefined();
      expect(requests[2].request_id).not.toBe(requests[0].request_id);
      return;
    }
    // A missing reply is not permission to abandon the original request.
    await note.press("Escape");
    await expect(note).toHaveValue("Původní poznámka");
    await page
      .locator("#partner-quick")
      .getByRole("button", { name: "Zrušit" })
      .click();
    await page
      .locator(".partner-nav")
      .getByRole("button", { name: /^Plnění/ })
      .click();
    await expect(note).toHaveValue("Původní poznámka");
    expect(requests).toHaveLength(1);
    const [company] = await readOrganization();
    const [original] = await readPartner();
    expect(company.registration_id).toBeNull();
    expect(original.internal_note).toBe("Původní poznámka");

    await note.fill("Opravená poznámka v otevřeném formuláři");
    await save.click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    expect(await readOrganization()).toEqual([company]);
    expect(await readPartner()).toEqual([
      {
        id: original.id,
        organization_id: company.id,
        internal_note: "Opravená poznámka v otevřeném formuláři",
      },
    ]);
    expect(requests[1]).toEqual(requests[0]);
    expect(requests[2]).toMatchObject({
      id: original.id,
      organization_id: company.id,
      scope: "edition",
      version: 1,
    });
    expect(requests[2].request_id).not.toBe(requests[0].request_id);

    // An independently opened form may deliberately create a namesake.
    await page.getByRole("button", { name: "← Všichni partneři" }).click();
    await fillNewPartner();
    await save.click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    expect(await readOrganization()).toHaveLength(2);
    expect(await readPartner()).toHaveLength(2);
  } finally {
    await db.close();
  }
}

test("partner detail keeps the entered value and repeats a scoped request after losing its reply", async ({
  page,
}) => {
  const { data, id } = await loginFixture(page, "manager");
  const requests: Record<string, unknown>[] = [];
  await page.route("**/rest/v1/rpc/save_partner", async (route) => {
    const { e, payload } = route.request().postDataJSON();
    requests.push(payload);
    if (requests.length === 1) {
      const row = data.prospects.find((partner) => partner.id === payload.id)!;
      const before = { ...row };
      expect(payload.version).toBe(row.version);
      Object.assign(row, {
        next_step: payload.next_step,
        version: row.version + 1,
      });
      data.audit.push({
        id: "fixture-step-1",
        edition_id: e,
        actor_id: id,
        entity: "partner",
        entity_id: row.id,
        action: "updated",
        old_data: { prospect: before },
        new_data: { prospect: row },
        created_at: "2027-01-01T10:00:00Z",
      });
      return route.abort("connectionreset");
    }
    await route.fulfill({ json: payload.id });
  });

  await page.getByRole("button", { name: name, exact: true }).click();
  await page
    .getByRole("button", { name: "Upravit další krok", exact: true })
    .click();
  const field = page.getByRole("textbox", { name: "Další krok", exact: true });
  const form = field.locator("..");
  await field.fill("Ověřit počet cen.");
  const save = form.getByRole("button", { name: "Uložit", exact: true });
  await save.click();
  await expect(form.getByRole("alert")).toBeVisible();
  await expect(field).toHaveValue("Ověřit počet cen.");
  await save.click();
  await expect(field).toHaveCount(0);
  expect(requests).toHaveLength(2);
  expect(requests[0]).toMatchObject({
    scope: "edition",
    next_step: "Ověřit počet cen.",
  });
  expect(requests[1]).toEqual(requests[0]);
  await page.getByRole("button", { name: "Historie změn (1)" }).click();
  await expect(page.locator("details.audit")).toHaveCount(1);
  await page.getByRole("button", { name: "Všichni partneři" }).click();
  await expect(page.locator(".pt-table")).toContainText("Ověřit počet cen.");
  await page.reload();
  await expect(page.locator(".pt-table")).toContainText("Ověřit počet cen.");
});
