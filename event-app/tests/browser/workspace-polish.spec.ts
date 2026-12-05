import { expect, test, type Page } from "@playwright/test";
import { freshDemo } from "../../src/lib/demo";

const first = "Ukázka · Horský servis";
const theme = (page: Page) => page.locator("html");
const card = (page: Page, name: string) =>
  page.locator(".pt-card").filter({ hasText: name });

test("system theme and manual preference follow navigation, refresh and initial paint", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Tmavý" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Světlý" }).focus();
  await page.keyboard.press("Enter");
  await expect(theme(page)).toHaveAttribute("data-theme", "light");
  await page.goto("/crew");
  await expect(page.getByRole("button", { name: "Světlý" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.goto("/zapomenute-heslo");
  await expect(theme(page)).toHaveAttribute("data-theme", "light");

  await page.route(/\/_next\/static\/.*\.js(\?|$)/, (route) => route.abort());
  await page.goto("/demo", { waitUntil: "domcontentloaded" });
  await expect(theme(page)).toHaveAttribute("data-theme", "light");
  expect(
    await page
      .locator("body")
      .evaluate((body) => getComputedStyle(body).backgroundColor),
  ).toBe("rgb(243, 245, 248)");
});

test("partner notes use actual lines and row tints follow the sticky cell in both themes", async ({
  page,
}, testInfo) => {
  const data = freshDemo();
  const paragraph =
    "Ateliér dodá ceny.\n\n" + "Přehled potvrzených podkladů. ".repeat(15);
  data.prospects[0].internal_note = paragraph;
  data.prospects[1].internal_note = "Krátká poznámka.";
  await page.addInitScript(
    (fixture) =>
      localStorage.setItem("svdt-partners-demo-v1", JSON.stringify(fixture)),
    data,
  );
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/demo");
  const row = page.locator('.pt-table tr[data-partner-status="potvrzen"]');
  const short = page.locator('.pt-table tr[data-partner-status="osloven"]');
  await expect(
    row.getByRole("button", { name: "Více", exact: true }),
  ).toBeVisible();
  await expect(
    short.getByRole("button", { name: "Více", exact: true }),
  ).toHaveCount(0);
  const verifyColor = async () => {
    const colors = await row.evaluate((element) =>
      Array.from(
        element.children,
        (cell) => getComputedStyle(cell).backgroundColor,
      ),
    );
    expect(new Set(colors).size).toBe(1);
    expect(colors[0]).not.toBe(
      await short
        .locator("td")
        .first()
        .evaluate((cell) => getComputedStyle(cell).backgroundColor),
    );
    const contrast = await row.evaluate((element) => {
      function rgb(hex: string) {
        return hex
          .trim()
          .slice(1)
          .match(/../g)!
          .map((channel) => parseInt(channel, 16) / 255);
      }
      function luminance(channels: number[]) {
        const [red, green, blue] = channels.map((value) =>
          value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
        );
        return red * 0.2126 + green * 0.7152 + blue * 0.0722;
      }
      const style = getComputedStyle(element);
      const token = (key: string) => style.getPropertyValue(`--svdt-${key}`);
      const text = luminance(rgb(token("text-soft")));
      const base = rgb(token("row-focus"));
      const shade = parseFloat(token("partner-tint")) / 100;
      return Math.min(
        ...["blue", "amber", "green", "teal", "red"].map((status) => {
          const tint = rgb(token(`partner-${status}`));
          const background = luminance(
            base.map((channel, i) => channel * (1 - shade) + tint[i] * shade),
          );
          return (
            (Math.max(text, background) + 0.05) /
            (Math.min(text, background) + 0.05)
          );
        }),
      );
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    return colors[0];
  };
  const lightTint = await verifyColor();
  if (process.env.SVDT_REVIEW_SCREENSHOTS)
    await page.screenshot({
      style: "nextjs-portal { display: none; }",
      path: testInfo.outputPath("partneri-desktop-svetly.png"),
    });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Tmavý režim" }).click();
  const mobile = card(page, first);
  const more = mobile.getByRole("button", { name: "Více", exact: true });
  const note = mobile.locator(".note-preview__text");
  await expect(more).toBeVisible();
  await expect(
    card(page, "Ukázka · Městská kavárna").getByRole("button", {
      name: "Více",
    }),
  ).toHaveCount(0);
  await expect(
    mobile.getByRole("button", { name: first, exact: true }),
  ).toBeInViewport();
  expect(
    await note.evaluate((element) =>
      Math.abs(
        element.clientHeight -
          3 * parseFloat(getComputedStyle(element).lineHeight),
      ),
    ),
  ).toBeLessThan(2);
  if (process.env.SVDT_REVIEW_SCREENSHOTS)
    await page.screenshot({
      style: "nextjs-portal { display: none; }",
      path: testInfo.outputPath("partneri-mobil-tmavy.png"),
    });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(mobile.getByRole("button", { name: "Méně" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  expect(
    await note.evaluate((element) => element.clientHeight),
  ).toBeGreaterThan(100);
  await mobile.getByRole("button", { name: "Méně" }).click();
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(note).toHaveText(paragraph);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  expect(await verifyColor()).not.toBe(lightTint);
});

test("quick edits persist from partner detail and next step stays editable on mobile", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo");
  let organization = "Ukázka · Horský servis";
  const open = () =>
    card(page, organization)
      .getByRole("button", { name: organization, exact: true })
      .click();
  await open();

  async function edit(label: string, value: string, select = false) {
    await page
      .getByRole("button", {
        name:
          label === "Odpovědná osoba"
            ? "Upravit odpovědnou osobu"
            : `Upravit ${label.toLocaleLowerCase("cs")}`,
        exact: true,
      })
      .click();
    const field = page.getByLabel(label, { exact: true });
    await expect(field).toBeFocused();
    if (select) await field.selectOption(value);
    else await field.fill(value);
    await field
      .locator("..")
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(field).toHaveCount(0);
  }

  await edit("Telefon", "+420 000 000 123");
  await edit("E-mail", "cenik@example.invalid");
  await edit("Web", "https://example.invalid/");
  await edit("IČO", "00000001");
  await edit("Země", "SK");
  await edit("Kontaktní osoba", "Fiktivní kontakt");
  await edit("Odpovědná osoba", "demo-owner", true);
  await edit("Datum dalšího kontaktu", "2027-05-01");
  await edit("Další krok", "Domluvit termín předání cen.");
  const nameTrigger = page.getByRole("button", { name: "Upravit název firmy" });
  await nameTrigger.click();
  await page.getByLabel("Název firmy", { exact: true }).fill("Zrušený návrh");
  await page.keyboard.press("Escape");
  await expect(nameTrigger).toBeFocused();
  await expect(
    page.getByRole("heading", { name: organization, exact: true }),
  ).toBeVisible();
  organization = "Ukázka · Fiktivní horský servis";
  await edit("Název firmy", organization);
  await expect(
    page.getByRole("heading", { name: organization, exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Zavolat" })).toHaveAttribute(
    "href",
    "tel:+420000000123",
  );
  await expect(
    page.getByRole("link", { name: "Napsat e-mail" }),
  ).toHaveAttribute("href", "mailto:cenik@example.invalid");

  await page
    .getByRole("button", { name: /^Upravit plnění / })
    .first()
    .click();
  await page.getByLabel("Název plnění").fill("Ceny pro vítěze");
  if (process.env.SVDT_REVIEW_SCREENSHOTS)
    await page.screenshot({
      style: "nextjs-portal { display: none; }",
      path: testInfo.outputPath("partner-plneni-mobil.png"),
    });
  await page.getByRole("button", { name: "Uložit plnění" }).click();
  await expect(
    page.getByRole("button", { name: "Upravit plnění Ceny pro vítěze" }),
  ).toBeVisible();
  await edit("Stav", "uzavřeno", true);
  await page.getByRole("button", { name: "Všichni partneři" }).click();
  await expect(card(page, organization)).toContainText(
    "Domluvit termín předání cen.",
  );
  await card(page, organization)
    .getByRole("button", { name: /upravit další krok/i })
    .click();
  const next = card(page, organization).getByRole("textbox", {
    name: /další krok/i,
  });
  await next.fill("Poslat potvrzení.");
  await card(page, organization)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
  await page.reload();
  await expect(card(page, organization)).toContainText("Poslat potvrzení.");
  await expect(card(page, organization)).toContainText("Uzavřeno");
  await open();
  await expect(
    page.getByRole("button", { name: "Upravit kontaktní osoba" }),
  ).toContainText("Fiktivní kontakt");
  await expect(
    page.getByRole("button", { name: "Upravit plnění Ceny pro vítěze" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await edit("Datum dalšího kontaktu", "");
  await edit("Další krok", "");
  await page.getByLabel("Ročník", { exact: true }).selectOption("2026");
  await open();
  await expect(
    page.getByText("Potvrzeno", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("Fiktivní kontakt", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Upravit kontaktní osoba" }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Poslat potvrzení.", { exact: true }),
  ).toHaveCount(0);
});
