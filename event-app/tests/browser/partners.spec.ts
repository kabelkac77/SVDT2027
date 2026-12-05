import { test, expect } from "@playwright/test";

test("create, confirm, fulfill, audit and archived edition", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/demo");
  await expect(
    page.getByRole("heading", { name: /^Partneři 202[67]$/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Obnovit demo" }).click();
  await page.getByRole("button", { name: "+ Partner", exact: true }).click();
  await page.getByLabel("Název organizace").fill("Testovací partner E2E");
  await page.getByRole("button", { name: "Více polí" }).click();
  await expect(page.getByLabel("Název organizace")).toHaveValue(
    "Testovací partner E2E",
  );
  await page
    .getByRole("combobox", { name: "Owner *", exact: true })
    .selectOption("demo-admin");
  await page.getByLabel("Stav spolupráce *").selectOption("osloven");
  await page.getByLabel("Interní poznámka").fill("Důležitá interní domluva.");
  await page.getByRole("button", { name: "Založit", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Testovací partner E2E", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Důležitá interní domluva.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "+ Přidat plnění" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Upravit partnera", exact: true })
    .click();
  await page.getByLabel("Stav spolupráce *").selectOption("potvrzen");
  await page
    .getByRole("button", { name: "Uložit partnera", exact: true })
    .click();
  await page.getByRole("button", { name: "+ Přidat plnění" }).click();
  await page.getByLabel("Název plnění").fill("Banner u cíle");
  await page
    .getByRole("combobox", { name: "Stav plnění", exact: true })
    .selectOption("splněno");
  await page.getByLabel("Důkaz — odkaz").fill("https://example.com/proof");
  await page.getByRole("button", { name: "Uložit plnění" }).click();
  await expect(
    page.getByRole("link", { name: "Otevřít důkaz" }),
  ).toHaveAttribute("href", "https://example.com/proof");
  await page.getByRole("button", { name: /Historie změn/ }).click();
  await expect(page.locator("details.audit")).toHaveCount(3);
  await page.getByRole("button", { name: "← Všichni partneři" }).click();
  await page.getByRole("searchbox").fill("E2E");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.reload();
  await expect(
    page.getByRole("button", { name: /^Testovací partner E2E/ }),
  ).toBeVisible();
  await page.getByLabel("Ročník", { exact: true }).selectOption("2026");
  await expect(
    page.getByText("Archivovaný ročník · pouze ke čtení."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "+ Partner", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /^Ukázka · Horský servis/ }).click();
  await expect(
    page.getByRole("button", { name: "Upravit partnera", exact: true }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("mobile layout, empty filtering and navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo");
  await expect(
    page.getByRole("heading", { name: /^Partneři 202[67]$/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("searchbox").fill("nenalezitelný");
  await expect(
    page.getByRole("heading", { name: "Nic neodpovídá filtrům." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Zrušit filtry" }).click();
  await page.getByRole("button", { name: /^Ukázka · Horský servis/ }).click();
  await expect(
    page.getByRole("heading", { name: "Domluvená plnění" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
});

test("intake stays local and does not infer outreach or confirmed status", async ({
  page,
}) => {
  let writes = 0;
  page.on("request", (r) => {
    if (r.method() === "POST") writes++;
  });
  await page.goto("/podklady");
  await page.locator("input[type=file]").setInputFiles({
    name: "sample.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "svdt-partner-intake-v1",
        target_year: 2027,
        source_file: "test.xlsx",
        source_url: "https://example.com",
        unnamed: [],
        candidates: [
          {
            name: "Zdrojový partner",
            classification: "svdt_candidate",
            reasons: ["Historie DT 2026"],
            emails: ["test@example.com"],
            records: [
              {
                sheet: "2027 - aktuální",
                row: 9,
                task: "DT a Piknik",
                history_2026: 30000,
              },
            ],
          },
        ],
      }),
    ),
  });
  await page.getByRole("button", { name: /Zdrojový partner/ }).click();
  await expect(
    page.getByRole("heading", { name: "Zdrojový partner" }),
  ).toBeVisible();
  await expect(page.getByText("DT a Piknik", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Zkontrolovat ve formuláři" }),
  ).toHaveCount(0);
  expect(writes).toBe(0);
});

test("desktop screenshot", async ({ page }) => {
  await page.goto("/demo");
  await expect(
    page.getByRole("heading", { name: /^Partneři 202[67]$/ }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
});

// End-to-end checks against the real demo state, isolated in each browser context.
test("390 px: create by name only and reopen the single candidate after a reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo");
  await page.getByRole("button", { name: "+ Partner", exact: true }).click();
  await page.getByLabel("Název organizace").fill("Zkušební dílna Jih");
  await page.getByRole("button", { name: "Založit", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Zkušební dílna Jih", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("searchbox").fill("dilna jih");
  const firm = page.getByRole("button", { name: /^Zkušební dílna Jih/ });
  await expect(firm).toHaveCount(1);
  await firm.click();
  await expect(
    page.getByText("Neoslovený", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Upravit odpovědnou osobu" }),
  ).toContainText("Ukázkový správce");
});

test("390 px: annual promises ignore company filters, keep today open, complete once and isolate the archive", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2027-03-01T23:30:00Z")); // March 2 in Prague
  const { freshDemo } = await import("../../src/lib/demo");
  const data = freshDemo();
  data.prospects[0].status = "uzavřeno";
  const first = data.deliverables[0];
  data.deliverables.push(
    { ...first, id: "today", title: "Dnešní poděkování", due_on: "2027-03-02" },
    {
      ...first,
      id: "archive",
      edition_id: "2026",
      partnership_id: "s2",
      title: "Starší slib",
    },
  );
  await page.addInitScript((seed) => {
    if (!localStorage.getItem("svdt-partners-demo-v1"))
      localStorage.setItem("svdt-partners-demo-v1", JSON.stringify(seed));
  }, data);
  await page.goto("/demo");
  await page.getByRole("searchbox").fill("kavárna");
  await page.getByRole("searchbox").blur();
  await page
    .getByRole("navigation", { name: "Sekce partnerů" })
    .getByRole("button", { name: /^Plnění/ })
    .click();
  const items = page.locator(".partner-fulfillment-list li");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText(first.title);
  await expect(items.nth(0)).toContainText(/po termínu/i);
  await expect(items.nth(1)).toContainText("Dnešní poděkování");
  await expect(items.nth(1)).not.toContainText(/po termínu/i);
  await expect(items.nth(2)).toContainText(data.deliverables[1].title);
  await page.getByRole("searchbox").fill("logo");
  await items.getByRole("button").click();
  await expect(page.locator("#deliverable-d1 :focus")).toHaveCount(1);
  await page.getByLabel("Stav plnění").selectOption("splněno");
  await page.getByRole("button", { name: "Uložit plnění" }).click();
  await expect(page.getByRole("button", { name: "Uložit plnění" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: /Zpět na plnění/ }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("logo");
  await expect(items).toHaveCount(0);
  await page.getByRole("button", { name: /^Splněná/ }).click();
  await expect(items).toHaveCount(1);
  await expect(items).toContainText(first.title);
  const nav = page.getByRole("navigation", { name: "Sekce partnerů" });
  await nav.getByRole("button", { name: /^Partneři/ }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("kavárna");
  await nav.getByRole("button", { name: /^Plnění/ }).click();
  await page.getByRole("combobox", { name: "Ročník" }).selectOption("2026");
  await expect(items).toHaveCount(1);
  await items.getByRole("button", { name: /Starší slib/ }).click();
  await expect(page.getByText("Starší slib", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Uložit plnění" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Upravit plnění" }),
  ).toHaveCount(0);
});

test("quick creation can be undone after Escape and Cancel, warns about namesakes and still accepts Enter", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo");
  await page.getByRole("button", { name: "+ Partner", exact: true }).click();
  const input = page.getByLabel("Název organizace");
  const text = "ukazka ·   HORSKY servis";
  await input.fill(text);
  const warning = page
    .locator("#partner-quick")
    .getByText(/Podobně pojmenovaná firma/)
    .first();
  await expect(warning).toBeVisible();
  const undo = page.getByRole("button", { name: "Vrátit", exact: true });
  for (const cancel of ["escape", "button"]) {
    if (cancel === "escape") await input.press("Escape");
    else
      await page
        .locator("#partner-quick")
        .getByRole("button", { name: "Zrušit" })
        .click();
    await expect(input).toHaveCount(0);
    await undo.click();
    await expect(input).toHaveValue(text);
    await expect(warning).toBeVisible();
  }
  await input.fill("Ukázka · Horský servis");
  await input.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Ukázka · Horský servis", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("searchbox").fill("horský servis");
  await expect(page.locator(".pt-card .pt-name")).toHaveCount(2);
  await expect(undo).toHaveCount(0);
});

test("next step accepts Shift+Enter, saves with Enter in the list and detail and survives reload", async ({
  page,
}) => {
  await page.goto("/demo");
  const row = page
    .locator(".pt-table tbody tr")
    .filter({ hasText: "Ukázka · Horský servis" });
  await row.getByRole("button", { name: /^Upravit další krok/ }).click();
  const field = row.getByRole("textbox", { name: /Další krok/ });
  await field.fill("První řádek");
  await field.press("Shift+Enter");
  await field.pressSequentially("ABC");
  await expect(field).toHaveValue("První řádek\nABC");
  await field.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(field).toBeVisible();
  await field.press("Enter");
  await expect(field).toHaveCount(0);
  await row.locator(".pt-name").click();
  await page
    .getByRole("button", { name: "Upravit další krok", exact: true })
    .click();
  const detail = page.getByLabel("Další krok", { exact: true });
  await expect(detail).toHaveValue("První řádek\nABC");
  await detail.fill("Předat grafiku");
  await detail.press("Enter");
  await expect(detail).toHaveCount(0);
  await page.reload();
  await expect(row).toContainText("Předat grafiku");
  await row
    .getByRole("button", {
      name: "Upravit poznámku: Ukázka · Horský servis",
      exact: true,
    })
    .click();
  const note = row.getByRole("textbox", { name: /Poznámka/ });
  await note.fill("Jeden");
  await note.press("Enter");
  await note.pressSequentially("XYZ");
  await expect(note).toHaveValue("Jeden\nXYZ");
});
