import { test, expect, type Page } from "@playwright/test";
import { demoKey, freshDemo } from "../../src/lib/demo";
import {
  ledgerFixture as f,
  setupLedgerDatabase,
} from "../fixtures/partner-ledger-db";
import { signInLedger } from "./fixtures/partner-ledger";
const table = (page: Page) => page.locator(".pt-table");
const rows = (page: Page) => table(page).locator("tbody tr");
const filter = (page: Page) => page.locator(".pv9-filter-toggle");
const group = (page: Page, name: string) =>
  page.locator(".pv9-facet").filter({
    has: page
      .locator("legend")
      .filter({ hasText: new RegExp("^" + name + "$") }),
  });
async function start(page: Page) {
  await page.goto("/demo");
  await expect(page.locator(".pt-name")).toHaveCount(2);
}

test("desktop filters fit the window and closing them restores keyboard focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await start(page);
  await filter(page).click();
  const panel = page.getByRole("group", { name: "Filtry a řazení" });
  await expect(panel).toBeVisible();
  const bounds = await panel.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(1366);
  await page.keyboard.press("Escape");
  await expect(filter(page)).toBeFocused();
});

for (const action of [
  "columns",
  "search",
  "fulfillments",
  "detail",
  "decline",
] as const) {
  test(`an open next step survives an attempted switch via ${action} without writing`, async ({
    page,
  }) => {
    await start(page);
    page.on("dialog", (dialog) => dialog.dismiss());
    const row = rows(page).first();
    await row.getByRole("button", { name: /^Upravit další krok/ }).click();
    const draft = row.getByRole("textbox", { name: /Další krok/ });
    await draft.fill("Rozepsaný krok bez souhlasu k uložení");
    const target = {
      columns: page.getByRole("button", { name: "Všechny sloupce" }),
      search: page.getByRole("searchbox"),
      fulfillments: page
        .locator(".partner-nav")
        .getByRole("button", { name: /^Plnění/ }),
      detail: row.locator(".pt-name"),
      decline: row.getByRole("combobox", { name: /^Stav:/ }),
    }[action];
    await expect(target).toBeVisible();
    if (await target.isEnabled()) {
      if (action === "search") {
        if (await target.isEditable())
          await target.fill("nezobrazit žádnou firmu");
      } else if (action === "decline") await target.selectOption("zamítnut");
      else await target.click();
    }
    await expect(draft).toHaveValue("Rozepsaný krok bez souhlasu k uložení");
    expect(
      await page.evaluate(() => localStorage.getItem("svdt-partners-demo-v1")),
    ).toBeNull();
    await row.getByRole("button", { name: "Zrušit", exact: true }).click();
    await expect(draft).toHaveCount(0);
    await page
      .locator(".partner-nav")
      .getByRole("button", { name: /^Plnění/ })
      .click();
    await expect(
      page.getByRole("heading", { name: "Plnění", exact: true }),
    ).toBeVisible();
  });
}
test("PL01 ten working columns, both sort directions and all extended columns", async ({
  page,
}) => {
  await start(page);
  const heads = table(page).locator("th");
  await expect(heads).toHaveCount(10);
  await expect(heads.locator("button")).toHaveCount(10);
  const sort = heads.first().getByRole("button");
  await sort.click();
  await expect(heads.first()).toHaveAttribute("aria-sort", "ascending");
  const before = await rows(page).locator(".pt-name").allTextContents();
  await sort.press("Enter");
  await expect(heads.first()).toHaveAttribute("aria-sort", "descending");
  expect(await rows(page).locator(".pt-name").allTextContents()).toEqual(
    before.reverse(),
  );
  await page.getByRole("button", { name: "Všechny sloupce" }).click();
  const full = page.locator(".partners-table");
  await expect(full.locator("th")).toHaveCount(15);
  await expect(full.locator("th button")).toHaveCount(30);
  await full
    .getByRole("button", { name: "Partner: vzestupně", exact: true })
    .click();
  await expect(full.locator("th").first()).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
});
test("PL02 status supports multiple choices all none and clear", async ({
  page,
}) => {
  await start(page);
  await filter(page).click();
  await group(page, "Stav").getByText("Nic", { exact: true }).click();
  await expect(rows(page)).toHaveCount(0);
  await group(page, "Stav")
    .locator("label")
    .filter({ hasText: "Potvrzeno" })
    .click();
  await expect(rows(page)).toHaveCount(1);
  await group(page, "Stav")
    .locator("label")
    .filter({ hasText: /^\s*Oslovený\s*\d*\s*$/ })
    .click();
  await expect(rows(page)).toHaveCount(2);
  await group(page, "Stav").getByText("Vše", { exact: true }).click();
  await expect(rows(page)).toHaveCount(3);
  await group(page, "Stav").getByText("Nic", { exact: true }).click();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Zrušit filtry", exact: true })
    .click();
  await expect(rows(page)).toHaveCount(2);
});
test("PL03 status and owners intersect while options within one filter combine", async ({
  page,
}) => {
  await start(page);
  await filter(page).click();
  await group(page, "Odpovídá").getByText("Nic", { exact: true }).click();
  await group(page, "Odpovídá")
    .locator("label")
    .filter({ hasText: "Ukázkový správce" })
    .click();
  const count = await rows(page).count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(3);
  await group(page, "Stav").getByText("Nic", { exact: true }).click();
  await expect(rows(page)).toHaveCount(0);
  await group(page, "Stav").getByText("Vše", { exact: true }).click();
  await expect(rows(page)).toHaveCount(count + 1);
  await expect(rows(page).filter({ hasText: "Sportovní dílna" })).toHaveCount(
    1,
  );
});
test("PL04 inline panel closes on Escape and its toggle and remains within narrow viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await expect(page.locator(".pt-card")).toHaveCount(2);
  await filter(page).click();
  await expect(group(page, "Stav")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(group(page, "Stav")).not.toBeVisible();
  await expect(filter(page)).toBeFocused();
  await filter(page).click();
  await expect(group(page, "Termín")).toBeVisible();
  const box = await group(page, "Termín").boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await filter(page).click();
  await expect(group(page, "Termín")).not.toBeVisible();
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
  await page.getByRole("searchbox").fill("Sportovní dílna");
  await expect(rows(page)).toHaveCount(0);
  await filter(page).click();
  await group(page, "Stav")
    .locator("label")
    .filter({ hasText: "Odmítnutý" })
    .click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).getByLabel("Stav:", { exact: false })).toHaveValue(
    "zamítnut",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Zrušit filtry" }).click();
  await expect(rows(page)).toHaveCount(2);
});

for (const width of [390, 480, 500, 600]) {
  test(`all three mobile filter groups fit and can apply a selection at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await start(page);
    for (const [label, option] of [
      ["Stav", "Odmítnutý"],
      ["Odpovídá", "Ukázkový správce"],
      ["Termín", "Bez aktivního termínu"],
    ]) {
      await filter(page).click();
      const menu = group(page, label);
      await expect(menu).toBeVisible();
      await menu.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await expect(menu).toBeInViewport({ ratio: 1 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await menu.getByText("Nic", { exact: true }).click();
      await expect(page.locator(".pt-card")).toHaveCount(0);
      await menu.locator("label").filter({ hasText: option }).click();
      await expect(page.locator(".pt-card")).toHaveCount(1);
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
    .locator(".partner-nav")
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
    .locator(".partner-nav")
    .getByRole("button", { name: /^Partneři/ })
    .click();
  await expect(page.locator(".pt-card .pt-name").first()).toBeInViewport({
    ratio: 1,
  });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("desktop sorting by next step or agreement survives switching to the phone filters", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await start(page);
  for (const [label, key] of [
    ["Další krok", "step"],
    ["Dohoda", "agreement"],
  ]) {
    const header = table(page).locator("th").filter({ hasText: label });
    await header.getByRole("button").click();
    const direction = await header.getAttribute("aria-sort");
    expect(["ascending", "descending"]).toContain(direction);
    await page.setViewportSize({ width: 390, height: 844 });
    await filter(page).click();
    const selectors = page.locator(".pv9-sort-row select");
    await expect(selectors.first()).toHaveValue(key);
    await expect(selectors.last()).toHaveValue(
      direction === "ascending" ? "asc" : "desc",
    );
    await page.getByRole("button", { name: /^Zobrazit 2 firmy/ }).click();
    await page.setViewportSize({ width: 1366, height: 768 });
    await expect(header).toHaveAttribute("aria-sort", direction!);
  }
});

const longName = "StudioDlouhýchSportovníchProjektůBezMezer".repeat(2);
const cardWidths = [320, 390, 430];

async function checkCardHeading(page: Page, editable: boolean) {
  const card = page.locator(".pt-card").filter({ hasText: longName });
  const status = card.locator(editable ? ".pt-status" : ".pt-badge");
  await expect(status).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const metrics = await status.evaluate((element) => {
    const style = getComputedStyle(element);
    const canvas = document.createElement("canvas").getContext("2d")!;
    canvas.font = style.font;
    const labels =
      element instanceof HTMLSelectElement
        ? Array.from(element.options, (option) => option.text)
        : [element.textContent!];
    const text = Math.max(
      ...labels.map((label) => canvas.measureText(label).width),
    );
    const padding =
      parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const arrows = element instanceof HTMLSelectElement ? 18 : 0;
    const name = element.parentElement!.querySelector<HTMLElement>(".pt-name")!;
    const head = element.parentElement!;
    return {
      needed: text + padding + arrows,
      width: element.getBoundingClientRect().width,
      overflow: Math.max(
        element.scrollHeight - element.clientHeight,
        name.scrollWidth - name.clientWidth,
        head.scrollWidth - head.clientWidth,
        document.documentElement.scrollWidth - innerWidth,
      ),
      font: parseFloat(style.fontSize),
    };
  });
  expect.soft(metrics.width).toBeGreaterThanOrEqual(metrics.needed - 0.5);
  expect.soft(metrics.overflow).toBeLessThanOrEqual(0);
  return metrics.font;
}

test("mobilní karta ukáže celý stav se šipkou i dlouhý název při zvětšení písma", async ({
  page,
}) => {
  const data = freshDemo();
  data.organizations.find((o) => o.id === "o1")!.name = longName;
  data.prospects.find((p) => p.id === "p1")!.status = "neosloven";
  await page.addInitScript(
    ({ key, data }) => localStorage.setItem(key, JSON.stringify(data)),
    { key: demoKey, data },
  );
  await page.setViewportSize({ width: 320, height: 740 });
  await start(page);
  await expect(
    page.getByRole("combobox", { name: "Stav: " + longName }),
  ).toHaveValue("neosloven");
  for (const width of cardWidths) {
    await page.setViewportSize({ width, height: 844 });
    for (const scale of [100, 150, 200]) {
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size + "%";
      }, scale);
      const fontSize = await checkCardHeading(page, true);
      expect.soft(fontSize).toBe((16 * scale) / 100);
    }
  }
});

test("čtenářovi zůstane celý štítek stavu vedle dlouhého názvu", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  try {
    await database.db.query("update organizations set name=$1 where name=$2", [
      longName,
      f.name,
    ]);
    await database.db.query(
      "update partner_prospects set status='neosloven' where id=$1",
      [f.prospect],
    );
    await page.setViewportSize({ width: 320, height: 740 });
    await signInLedger(page, f.reader, database);
    await expect(
      page
        .locator(".pt-card")
        .filter({ hasText: longName })
        .locator(".pt-badge"),
    ).toHaveText("Neoslovený");
    for (const width of [...cardWidths, 899]) {
      await page.setViewportSize({ width, height: 844 });
      const normal = await checkCardHeading(page, false);
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "200%";
      });
      const enlarged = await checkCardHeading(page, false);
      expect.soft(enlarged).toBe(normal * 2);
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "100%";
      });
    }
  } finally {
    await database.db.close();
  }
});

for (const width of [320, 390, 430, 768]) {
  test(`Tab a Shift+Tab nechají aktivní prvek karty mezi lištami na ${width} px`, async ({
    page,
  }) => {
    const data = freshDemo();
    const firm = data.organizations.find((o) => o.id === "o2")!;
    const prospect = data.prospects.find((p) => p.id === "p2")!;
    for (let i = 0; i < 8; i++) {
      data.organizations.push({
        ...firm,
        id: "firm" + i,
        name: i === 1 ? longName : "Dílna " + i,
      });
      data.prospects.push({
        ...prospect,
        id: "partner" + i,
        organization_id: "firm" + i,
      });
    }
    await page.setViewportSize({ width, height: width === 320 ? 740 : 844 });
    await page.addInitScript(
      ({ key, data }) => localStorage.setItem(key, JSON.stringify(data)),
      { key: demoKey, data },
    );
    await page.goto("/demo");
    await expect(page.locator(".pt-card")).toHaveCount(10);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "150%";
    });
    await page.evaluate(() => document.fonts.ready);
    const first = page.locator(".pt-name").first();
    await first.focus();
    const hidden = [];
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press(key);
        const focus = await page.evaluate(async () => {
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          const active = document.activeElement!;
          if (!active.closest(".pt-card")) return null;
          const rect = active.getBoundingClientRect();
          const top = document
            .querySelector(".partner-topbar")!
            .getBoundingClientRect().bottom;
          const nav = document.querySelector(".partner-nav")!;
          const bottom =
            getComputedStyle(nav).position === "fixed"
              ? nav.getBoundingClientRect().top
              : innerHeight;
          const hit = document.elementFromPoint(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
          );
          return {
            visible:
              rect.top >= top + 4 &&
              rect.bottom <= bottom - 4 &&
              active.contains(hit),
            label: active.getAttribute("aria-label") ?? active.textContent,
            top,
            bottom,
            start: rect.top,
            end: rect.bottom,
          };
        });
        expect(focus).not.toBeNull();
        if (!focus!.visible) hidden.push({ key, ...focus });
      }
    }
    await expect(first).toBeFocused();
    expect(hidden).toEqual([]);
  });
}
