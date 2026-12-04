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
  await page
    .getByRole("button", { name: `Upravit poznámku: ${name}`, exact: true })
    .click();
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
  await expect(page.getByLabel(`Stav: ${name}`, { exact: true })).toHaveValue(
    "neosloven",
  );
  await expect(page.getByLabel(`Owner: ${name}`, { exact: true })).toHaveValue(
    "demo-owner",
  );
  const noteRow = page.locator(".partners-table tbody tr").filter({
    has: page.getByRole("button", {
      name: `Upravit poznámku: ${name}`,
      exact: true,
    }),
  });
  const preview = noteRow.locator(".note-preview__text");
  await expect(preview).toHaveAttribute("data-collapsed", "");
  await expect
    .poll(() =>
      preview.evaluate(
        (el) =>
          el.scrollHeight > el.clientHeight &&
          el.clientHeight <=
            3 * parseFloat(getComputedStyle(el).lineHeight) + 1,
      ),
    )
    .toBe(true);
  await noteRow.getByRole("button", { name: "Více", exact: true }).click();
  await expect(
    noteRow.getByRole("button", { name: "Méně", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
  expect(await preview.evaluate((el) => el.textContent)).toBe(multilineNote);
  await expect
    .poll(() => preview.evaluate((el) => el.clientHeight >= el.scrollHeight))
    .toBe(true);
  await noteRow.getByRole("button", { name: "Méně", exact: true }).click();
  await expect(preview).toHaveAttribute("data-collapsed", "");
  await noteRow
    .getByRole("button", { name: `Upravit poznámku: ${name}`, exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(note).toBeFocused();
  await expect(note).toHaveValue(multilineNote);
  await expect
    .poll(() =>
      note.evaluate(
        (el: HTMLTextAreaElement) => el.clientHeight >= el.scrollHeight,
      ),
    )
    .toBe(true);
  await note.press("Tab");
  await expect(note).toHaveCount(0);
  await expect(page.getByText("Řádek byl uložen.")).toHaveCount(0);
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
  await page.route("**/auth/v1/user", (r) =>
    r.fulfill({
      json: {
        id,
        aud: "authenticated",
        role: "authenticated",
        email: "fixture@example.com",
        app_metadata: {},
        user_metadata: {},
        created_at: "2026-01-01T00:00:00Z",
      },
    }),
  );
  await page.route("**/rest/v1/*?*", (r) =>
    r.fulfill({
      json:
        tables[new URL(r.request().url()).pathname.split("/").at(-1)!] ?? [],
    }),
  );
  const encode = (v: unknown) =>
    Buffer.from(JSON.stringify(v)).toString("base64url");
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600, role: "authenticated", session_id: "fixture" })}.test`;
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
  let writes = 0;
  await page.route("**/rest/v1/rpc/save_partner", async (r) => {
    writes++;
    await pending;
    await r.fulfill({
      status: 409,
      json: { code: "P0001", message: "VERSION_CONFLICT" },
    });
  });
  const note = page.getByLabel(`Poznámka: ${name}`, { exact: true });
  await page
    .getByRole("button", { name: `Upravit poznámku: ${name}`, exact: true })
    .click();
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
  expect(writes).toBe(1);
  await page
    .getByRole("button", { name: "Načíst aktuální data a zahodit úpravy" })
    .click();
  await expect(note).toHaveCount(0);
  await expect(
    page
      .locator(".partners-table tbody tr")
      .filter({ hasText: name })
      .locator(".note-preview__text"),
  ).toHaveText("Fiktivní data pro vyzkoušení aplikace.");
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

test("theme choice and status tint stay readable while short notes need no toggle", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/demo");
  const root = page.locator("html");
  const themes = page.getByRole("group", {
    name: "Barevný režim",
    exact: true,
  });
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(
    themes.getByRole("button", { name: "Světlý", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const rows = page.locator(".partners-table tbody tr");
  await expect(rows).toHaveCount(3);
  for (const [theme, label] of [
    ["dark", "Tmavý"],
    ["light", "Světlý"],
  ] as const) {
    await themes.getByRole("button", { name: label, exact: true }).click();
    await expect(root).toHaveAttribute("data-theme", theme);
    const tints = await rows.evaluateAll((list) =>
      (list as HTMLTableRowElement[]).map((row) => [
        row.dataset.partnerStatus ?? "",
        getComputedStyle(row.cells[0]).backgroundColor,
        getComputedStyle(row.cells[1]).backgroundColor,
      ]),
    );
    for (const [status, sticky, cell] of tints) {
      expect(status).not.toBe("");
      expect(sticky).toBe(cell);
    }
    for (const a of tints)
      for (const b of tints) if (a[0] !== b[0]) expect(a[1]).not.toBe(b[1]);
  }
  const shortRow = rows.filter({
    has: page.getByRole("button", {
      name: `Upravit poznámku: ${name}`,
      exact: true,
    }),
  });
  await expect(shortRow.locator(".note-preview__text")).toHaveText(
    "Fiktivní data pro vyzkoušení aplikace.",
  );
  await expect(
    shortRow.getByRole("button", { name: "Více", exact: true }),
  ).toHaveCount(0);
  await themes.getByRole("button", { name: "Tmavý", exact: true }).click();
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.evaluate(() => localStorage.removeItem("svdt-color-theme"));
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(page.getByText("Řádek byl uložen.")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(themes).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("mobile note column stays readable beside the pinned partner after horizontal scroll", async ({
  page,
}) => {
  await page.goto("/demo");
  const longNote =
    "Domluva partnera a podklady ".repeat(12) +
    "\nDruhý odstavec: " +
    "dlouhytextbezmezer".repeat(8);
  const note = page.getByLabel(`Poznámka: ${name}`, { exact: true });
  const row = page.locator(".partners-table tbody tr").filter({ hasText: name });
  const edit = row.getByRole("button", {
    name: `Upravit poznámku: ${name}`,
    exact: true,
  });
  await edit.click();
  await note.fill(longNote);
  await note.press("Tab");
  await expect(page.getByText("Řádek byl uložen.")).toBeVisible();
  await expect(note).toHaveCount(0);
  const geometry = () =>
    row.evaluate((tr: HTMLTableRowElement) => {
      const scroller = tr.closest(".table-scroll")!.getBoundingClientRect();
      const sticky = tr.cells[0].getBoundingClientRect();
      const cell = tr.cells[8];
      const fits = (el: Element | null) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.left >= sticky.right - 1 &&
          r.right <= scroller.right + 1
        );
      };
      const text = cell.querySelector(".note-preview__text");
      const head = tr.closest("table")!.tHead!.rows[0].cells[0];
      const editor = cell.querySelector("textarea");
      return {
        pinned: Math.abs(sticky.left - scroller.left) <= 1,
        heading:
          head.scrollWidth <= head.clientWidth + 1 &&
          [...head.querySelectorAll("button")].every(
            (b) => b.getBoundingClientRect().right <= sticky.right + 1,
          ),
        cell: fits(cell),
        text: fits(text) && text!.scrollWidth <= text!.clientWidth + 1,
        toggle: fits(cell.querySelector(".note-preview button")),
        edit: fits(cell.querySelector(".partner-inline-trigger")),
        editor: editor ? fits(editor) : null,
      };
    });
  const fitted = {
    pinned: true,
    heading: true,
    cell: true,
    text: true,
    toggle: true,
    edit: true,
    editor: null,
  };
  const scrollLeft = () =>
    row.evaluate((tr) => tr.closest(".table-scroll")!.scrollLeft);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await row.evaluate((tr: HTMLTableRowElement) => {
      window.scrollTo(
        window.scrollX,
        window.scrollY + tr.getBoundingClientRect().top - 200,
      );
      const scroller = tr.closest(".table-scroll")!;
      scroller.scrollLeft = 0;
      scroller.scrollLeft =
        tr.cells[8].getBoundingClientRect().left -
        tr.cells[0].getBoundingClientRect().right;
    });
    await expect.poll(geometry).toEqual(fitted);
    const offset = await scrollLeft();
    expect(offset).toBeGreaterThan(0);
    await row.getByRole("button", { name: "Více", exact: true }).click();
    await expect(
      row.getByRole("button", { name: "Méně", exact: true }),
    ).toHaveAttribute("aria-expanded", "true");
    await expect.poll(geometry).toEqual(fitted);
    expect(await scrollLeft()).toBe(offset);
    await row.getByRole("button", { name: "Méně", exact: true }).click();
    await expect(row.locator(".note-preview__text")).toHaveAttribute(
      "data-collapsed",
      "",
    );
    await expect.poll(geometry).toEqual(fitted);
    expect(await scrollLeft()).toBe(offset);
    await edit.click();
    await expect(note).toBeFocused();
    await expect(note).toHaveValue(longNote);
    await expect
      .poll(geometry)
      .toEqual({ ...fitted, text: false, toggle: false, edit: false, editor: true });
    expect(await scrollLeft()).toBe(offset);
    await note.press("Tab");
    await expect(note).toHaveCount(0);
  }
});
