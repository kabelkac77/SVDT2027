import { test, expect, type Page } from "@playwright/test";
import {
  ledgerFixture as f,
  setupLedgerDatabase,
} from "../fixtures/partner-ledger-db";
import { signInLedger, type LedgerRequest } from "./fixtures/partner-ledger";

const overview = (page: Page) =>
  page.getByRole("region", { name: "Platby a barter" });
const budget = (page: Page) => page.getByRole("button", { name: /^Rozpočet/ });
const dialog = (page: Page) => page.getByRole("dialog");
const label = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true });
const inCzk = (amount: string) =>
  new RegExp(amount.replace(" ", "\\s") + ",00\\s+Kč");

test("partner and budget share payments, barter, invoice allocations and permissions", async ({
  browser,
  page,
}) => {
  test.setTimeout(60000);
  const database = await setupLedgerDatabase();
  const { db, details } = database;
  const vlasta = page;
  const vojtaContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const readerContext = await browser.newContext();
  const noFinanceContext = await browser.newContext();
  try {
    const vojta = await vojtaContext.newPage();
    const reader = await readerContext.newPage();
    const member = await noFinanceContext.newPage();
    const paymentRequests: unknown[] = [];
    let dropPaymentResponse = true;

    await signInLedger(vlasta, f.vlasta, database, {
      dropReply: (request) => {
        if (request.p_change.kind !== "payment") return false;
        paymentRequests.push(request);
        const drop = dropPaymentResponse;
        dropPaymentResponse = false;
        return drop;
      },
    });
    await signInLedger(vojta, f.vojta, database);
    await signInLedger(reader, f.reader, database);
    await signInLedger(member, f.member, database);

    await budget(vojta).click();
    const budgetTotals = vojta.getByLabel("Souhrn partnerských příjmů");
    await expect(budgetTotals).toContainText(inCzk("0"));
    await vlasta
      .getByRole("button", { name: `Přijato: ${f.name}`, exact: true })
      .click();
    await vlasta
      .getByRole("button", { name: "Zapsat platbu", exact: true })
      .click();
    await expect(label(vlasta, "Datum")).not.toHaveValue("");
    await label(vlasta, "Částka (Kč)").fill("12 000");
    await label(vlasta, "Poznámka").fill("Převod od partnera");
    await dialog(vlasta)
      .getByRole("button", { name: "Uložit", exact: true })
      .evaluate((button: HTMLButtonElement) => {
        button.click();
        button.click();
      });
    await expect(dialog(vlasta).getByRole("alert")).toContainText(
      "nepodařilo ověřit",
    );
    expect(paymentRequests).toHaveLength(1);
    expect((await details(f.vojta))?.movements).toHaveLength(1);
    await dialog(vlasta).getByRole("button", { name: "Zkusit znovu" }).click();
    await expect(dialog(vlasta)).toHaveCount(0);
    expect(paymentRequests).toHaveLength(2);
    expect(paymentRequests[1]).toEqual(paymentRequests[0]);
    expect(
      (await db.query("select movement_id from svdt_finance.ledger_changes"))
        .rows,
    ).toHaveLength(1);
    await expect(budgetTotals).toContainText(inCzk("12 000"), {
      timeout: 10000,
    });

    await vojta.getByRole("button", { name: f.name, exact: true }).click();
    await expect(overview(vojta)).toContainText(inCzk("18 000"));
    await vojta
      .getByRole("button", { name: "Zapsat barter", exact: true })
      .click();
    await expect(dialog(vojta)).toBeInViewport({ ratio: 1 });
    await label(vojta, "Popis").fill("Ceny pro závod");
    await label(vojta, "Ocenění (Kč)").fill("5 000");
    await dialog(vojta)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(budgetTotals).toContainText(inCzk("5 000"));
    await expect(budgetTotals).toContainText(inCzk("12 000"));
    await expect(overview(vojta)).toContainText(inCzk("18 000"));

    await vojta.getByRole("button", { name: "Přiřadit k faktuře" }).click();
    await vojta
      .getByRole("combobox", { name: "Faktura", exact: true })
      .selectOption(f.invoice);
    await label(vojta, "Přiřazená částka (Kč)").fill("7 000");
    await dialog(vojta)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(overview(vojta).getByText(/Zůstatek 13/)).toBeVisible();
    await expect(overview(vojta).getByText(/K přiřazení 5/)).toBeVisible();
    await vojta.getByRole("button", { name: "Přiřadit k faktuře" }).click();
    await vojta
      .getByRole("combobox", { name: "Faktura", exact: true })
      .selectOption(f.invoice);
    const allocated = label(vojta, "Přiřazená částka (Kč)");
    await expect(allocated).toHaveValue("7000");
    await allocated.fill("12 000");
    await save(vojta);
    await expect(overview(vojta)).toContainText("Celá platba přiřazena");
    await expect(overview(vojta).getByText(/Zůstatek 8/)).toBeVisible();
    await expect(overview(vojta)).toContainText(inCzk("18 000"));
    const afterAllocation = await details(f.vojta);
    expect(
      afterAllocation?.movements.filter((m) => m.kind === "payment"),
    ).toHaveLength(1);
    expect(
      afterAllocation?.invoices.find((i) => i.id === f.invoice)
        ?.remaining_minor,
    ).toBe(800000);
    // One payment, one barter receipt, then two deliberate allocations of the same payment.
    expect(
      (await db.query("select movement_id from svdt_finance.ledger_changes"))
        .rows,
    ).toHaveLength(4);
    await expect(budgetTotals).toContainText(inCzk("12 000"));
    await vojta
      .getByRole("listitem")
      .filter({ hasText: "Převod od partnera" })
      .getByRole("button", { name: "Otevřít partnera" })
      .click();
    await expect(
      vojta.getByRole("heading", { name: f.name, exact: true }),
    ).toBeVisible();
    await expect(overview(vojta)).toContainText(inCzk("18 000"));
    expect(
      await vojta.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);

    await vojta.reload();
    const mobilePartner = vojta.getByRole("button", {
      name: `Přijato: ${f.name}`,
      exact: true,
    });
    await expect(mobilePartner).toContainText(/12\s000(?:,00)?\s+Kč/);
    await expect(
      vojta.getByRole("button", { name: `Barter: ${f.name}`, exact: true }),
    ).toContainText(/5\s000(?:,00)?\s+Kč/);
    await mobilePartner.click();
    await expect(overview(vojta)).toContainText(inCzk("18 000"));

    await vlasta.reload();
    await expect(
      vlasta.getByRole("button", { name: `Přijato: ${f.name}`, exact: true }),
    ).toHaveText(/12\s000(?:,00)?\s+Kč/);
    await expect(
      vlasta.getByRole("button", { name: `Barter: ${f.name}`, exact: true }),
    ).toHaveText(/5\s000(?:,00)?\s+Kč/);

    await budget(vojta).click();
    await vojta.getByRole("button", { name: f.name, exact: true }).click();
    await vojta
      .getByRole("button", { name: "Zapsat platbu", exact: true })
      .click();
    await label(vojta, "Částka (Kč)").fill("100");
    await label(vojta, "Poznámka").fill("Samostatná platba z rozpočtu");
    await dialog(vojta)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(budgetTotals).toContainText(inCzk("12 100"));
    await vlasta.reload();
    await vlasta
      .getByRole("button", { name: `Přijato: ${f.name}`, exact: true })
      .click();
    await expect(overview(vlasta)).toContainText(
      "Samostatná platba z rozpočtu",
    );

    await vojta
      .getByRole("button", { name: "Zapsat barter", exact: true })
      .click();
    await label(vojta, "Popis").fill("Dárky bez ceny");
    await dialog(vojta)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(
      overview(vojta)
        .getByRole("listitem")
        .filter({ hasText: "Dárky bez ceny" }),
    ).toContainText("Bez ocenění");
    await expect(budgetTotals).toContainText(inCzk("5 000"));

    await vojta
      .getByRole("listitem")
      .filter({ hasText: "Samostatná platba z rozpočtu" })
      .getByRole("button", { name: "Zapsat vratku", exact: true })
      .click();
    await label(vojta, "Částka (Kč)").fill("50");
    await label(vojta, "Poznámka").fill("Vrácení části převodu");
    await dialog(vojta)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(budgetTotals).toContainText(inCzk("12 050"));
    await expect(
      overview(vojta)
        .getByRole("listitem")
        .filter({ hasText: "Vrácení části převodu" }),
    ).toContainText("K platbě z");

    await budget(reader).click();
    await reader.getByRole("button", { name: f.name, exact: true }).click();
    await expect(overview(reader)).toContainText(inCzk("12 050"));
    await expect(
      reader.getByRole("button", { name: "Zapsat platbu", exact: true }),
    ).toHaveCount(0);
    await expect(budget(member)).toHaveCount(0);
    await expect(
      member.getByRole("button", { name: `Přijato: ${f.name}`, exact: true }),
    ).toHaveCount(0);
    await label(vojta, "Ročník").selectOption(f.archive);
    await budget(vojta).click();
    await vojta.getByRole("button", { name: f.name, exact: true }).click();
    await expect(overview(vojta)).toContainText("Žádné evidované pohyby.");
    await expect(
      vojta.getByRole("button", { name: "Zapsat platbu", exact: true }),
    ).toHaveCount(0);
    expect(
      (await db.query("select id from svdt_finance.movements")).rows,
    ).toHaveLength(5);
    expect(
      (await db.query("select id from svdt_finance.items")).rows,
    ).toHaveLength(1);
    expect(
      (await db.query("select movement_id from svdt_finance.ledger_changes"))
        .rows,
    ).toHaveLength(7);
  } finally {
    await Promise.all([
      vojtaContext.close(),
      readerContext.close(),
      noFinanceContext.close(),
    ]);
    await db.close();
  }
});

const budgetTotals = (page: Page) =>
  page.getByLabel("Souhrn partnerských příjmů");
const cashCell = (page: Page) =>
  page.getByRole("button", { name: `Přijato: ${f.name}`, exact: true });
const save = (page: Page) =>
  dialog(page).getByRole("button", { name: "Uložit", exact: true }).click();

async function openBudgetPartner(page: Page, name = f.name) {
  await budget(page).click();
  await page.getByRole("button", { name, exact: true }).click();
}

async function startPayment(page: Page, amount: string) {
  await page
    .getByRole("button", { name: "Zapsat platbu", exact: true })
    .click();
  await expect(label(page, "Datum")).not.toHaveValue("");
  await label(page, "Částka (Kč)").fill(amount);
}

test("budget keeps a lost payment response through a failed detail poll and hides it on access loss", async ({
  page,
}) => {
  await verifyPaymentRetryThroughOutage(page, false);
});

test("budget keeps the original payment through an outage of both summary and detail", async ({
  page,
}) => {
  test.setTimeout(45000);
  await verifyPaymentRetryThroughOutage(page, true);
});

async function verifyPaymentRetryThroughOutage(
  page: Page,
  wholeBudget: boolean,
) {
  const database = await setupLedgerDatabase();
  const { db } = database;
  try {
    let detailUnavailable = false;
    let summaryUnavailable = false;
    let summaryFailures = 0;
    let detailFailures = 0;
    let dropNext = true;
    const writes: unknown[] = [];
    await signInLedger(page, f.vojta, database, {
      detailUnavailable: () => {
        if (detailUnavailable) detailFailures += 1;
        return detailUnavailable;
      },
      summaryUnavailable: () => {
        if (summaryUnavailable) summaryFailures += 1;
        return summaryUnavailable;
      },
      dropReply: (request) => {
        writes.push(request);
        if (!dropNext) return false;
        dropNext = false;
        detailUnavailable = true;
        summaryUnavailable = wholeBudget;
        return true;
      },
    });
    await openBudgetPartner(page);

    await startPayment(page, "12 000");
    await save(page);
    await expect(dialog(page).getByRole("alert")).toContainText(
      "nepodařilo ověřit",
    );
    await expect(
      dialog(page).getByText(/Pohyby se nepodařilo načíst/),
    ).toBeVisible({ timeout: 12000 });
    if (wholeBudget) {
      await expect
        .poll(() => summaryFailures > 0 && detailFailures > 0, {
          timeout: 12000,
        })
        .toBe(true);
      await expect(budgetTotals(page)).toHaveCount(0);
    }
    await expect(label(page, "Částka (Kč)")).toHaveCount(0);
    expect(writes).toHaveLength(1);
    await expect(
      dialog(page).getByRole("button", { name: "Zkusit znovu" }),
    ).toBeDisabled();
    if (wholeBudget) {
      const restoredDetail = page.waitForResponse(
        (response) =>
          response.url().includes("/rpc/partner_ledger_details") &&
          response.ok(),
      );
      detailUnavailable = false;
      await restoredDetail;
      await expect(budgetTotals(page)).toHaveCount(0);
      await expect(overview(page)).toHaveCount(0);
      await expect(
        dialog(page).getByRole("button", { name: "Zkusit znovu" }),
      ).toBeDisabled();
    }
    detailUnavailable = false;
    summaryUnavailable = false;
    await dialog(page).getByRole("button", { name: "Načíst znovu" }).click();
    await dialog(page).getByRole("button", { name: "Zkusit znovu" }).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(writes[1]).toEqual(writes[0]);
    const movements = () =>
      db
        .query(
          "select amount_minor from svdt_finance.movements order by created_at",
        )
        .then((r) => r.rows);
    const audit = () =>
      db
        .query("select request_id from svdt_finance.ledger_changes")
        .then((r) => r.rows);
    expect(await movements()).toEqual([{ amount_minor: 1200000 }]);
    expect(await audit()).toHaveLength(1);

    // A separate entry with exactly the same fields is intentional.
    await startPayment(page, "12 000");
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    expect(await movements()).toEqual([
      { amount_minor: 1200000 },
      { amount_minor: 1200000 },
    ]);
    expect(await audit()).toHaveLength(2);
    expect(writes[2]).not.toEqual(writes[0]);

    // Revoke the grant while the next committed payment is still unresolved in the UI.
    dropNext = true;
    await startPayment(page, "123,45");
    await save(page);
    await expect(dialog(page).getByRole("alert")).toContainText(
      "nepodařilo ověřit",
    );
    await expect(
      dialog(page).getByText(/Pohyby se nepodařilo načíst/),
    ).toBeVisible({ timeout: 12000 });
    await db.query(
      "delete from svdt_finance.partner_grants where edition_id=$1 and user_id=$2",
      [f.edition, f.vojta],
    );
    if (wholeBudget) {
      // The summary is the first read to recover and confirms the lost grant.
      summaryUnavailable = false;
    } else {
      detailUnavailable = false;
    }
    await expect(dialog(page)).toHaveCount(0, { timeout: 12000 });
    await expect(budgetTotals(page)).toHaveCount(0);
    await expect(page.getByText("123,45 Kč", { exact: false })).toHaveCount(0);
    await expect(
      page.getByText(
        "V tomto ročníku nemáš přístup k žádným partnerským příjmům.",
      ),
    ).toBeVisible();
    expect(await audit()).toHaveLength(3);
    expect(writes).toHaveLength(4);
  } finally {
    await db.close();
  }
}

test("partner payment survives a lost reply and returning to the tab during an outage", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  const { db } = database;
  try {
    let dropNext = true;
    let summaryUnavailable = false;
    let detailUnavailable = false;
    const writes: { id: string; change: unknown }[] = [];
    await signInLedger(page, f.vlasta, database, {
      summaryUnavailable: () => summaryUnavailable,
      detailUnavailable: () => detailUnavailable,
      dropReply: ({ p_request, p_change }) => {
        writes.push({ id: p_request, change: p_change });
        if (!dropNext) return false;
        dropNext = false;
        summaryUnavailable = true;
        detailUnavailable = true;
        return true;
      },
    });
    await cashCell(page).click();

    async function returnToTab(status: number) {
      const summary = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname.endsWith("/rpc/partner_ledger") &&
          response.status() === status,
      );
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await summary;
    }

    const retry = dialog(page).getByRole("button", { name: "Zkusit znovu" });
    async function confirmLost() {
      await expect(dialog(page).getByRole("alert")).toContainText(
        "nepodařilo ověřit",
      );
      const detail = page.waitForResponse(
        (response) =>
          response.url().includes("/rpc/partner_ledger_details") &&
          response.status() === 503,
      );
      await Promise.all([returnToTab(503), detail]);
      await expect(
        dialog(page).getByText("Pohyby se nepodařilo načíst."),
      ).toBeVisible();
      await expect(
        page.getByRole("region", {
          name: "Platby a barter",
          includeHidden: true,
        }),
      ).toHaveCount(0);
      await expect(label(page, "Částka (Kč)")).toHaveCount(0);
      await expect(retry).toBeDisabled();
    }
    const movements = async () =>
      (
        await db.query<{ id: string; amount_minor: number }>(
          "select id, amount_minor from svdt_finance.movements",
        )
      ).rows;
    const audit = async () =>
      (
        await db.query(
          "select request_id, movement_id from svdt_finance.ledger_changes",
        )
      ).rows;

    await startPayment(page, "12 000");
    await save(page);
    await confirmLost();
    expect(writes).toHaveLength(1);
    expect(await movements()).toEqual([
      { id: expect.any(String), amount_minor: 1200000 },
    ]);

    summaryUnavailable = false;
    detailUnavailable = false;
    await dialog(page).getByRole("button", { name: "Načíst znovu" }).click();
    await retry.click();
    await expect(dialog(page)).toHaveCount(0);
    expect(writes).toHaveLength(2);
    expect(writes[1]).toEqual(writes[0]);
    const saved = await movements();
    expect(saved).toEqual([{ id: expect.any(String), amount_minor: 1200000 }]);
    expect(await audit()).toEqual([
      { request_id: writes[0].id, movement_id: saved[0].id },
    ]);

    await startPayment(page, "12 000");
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    await expect(overview(page)).toContainText(inCzk("24 000"));
    expect(writes[2].id).not.toBe(writes[0].id);
    expect(writes[2].change).toEqual(writes[0].change);
    expect(await movements()).toHaveLength(2);
    expect(await audit()).toHaveLength(2);

    dropNext = true;
    await startPayment(page, "123,45");
    await save(page);
    await confirmLost();
    await db.query(
      "delete from svdt_finance.partner_grants where edition_id=$1 and user_id=$2",
      [f.edition, f.vlasta],
    );
    summaryUnavailable = false;
    await returnToTab(200);
    await expect(dialog(page)).toHaveCount(0);
    await expect(overview(page)).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Platby a barter", exact: true }),
    ).toHaveCount(0);
    expect(writes).toHaveLength(4);
    expect(await audit()).toHaveLength(3);
  } finally {
    await db.close();
  }
});

test("an open budget discovers a partner and receipt created in another account", async ({
  page,
  browser,
}) => {
  const database = await setupLedgerDatabase();
  const otherAccount = await browser.newContext();
  try {
    const vlasta = await otherAccount.newPage();
    await signInLedger(page, f.vojta, database);
    await signInLedger(vlasta, f.vlasta, database);
    await budget(page).click();
    await expect(budgetTotals(page)).toContainText(inCzk("0"));

    const name = "Nová fiktivní firma";
    await vlasta
      .getByRole("button", { name: "+ Partner", exact: true })
      .click();
    await vlasta.getByRole("button", { name: "Více polí" }).click();
    await vlasta.getByLabel("Název organizace").fill(name);
    await vlasta
      .getByRole("combobox", { name: "Owner *", exact: true })
      .selectOption(f.vlasta);
    await vlasta.getByLabel("Stav spolupráce *").selectOption("neosloven");
    await vlasta.getByRole("button", { name: "Založit", exact: true }).click();
    await vlasta
      .getByRole("button", { name: "Platby a barter", exact: true })
      .click();
    await startPayment(vlasta, "4 200");
    await label(vlasta, "Poznámka").fill("První příjem nové firmy");
    await save(vlasta);
    await expect(overview(vlasta)).toContainText(inCzk("4 200"));

    await expect(budgetTotals(page)).toContainText(inCzk("4 200"), {
      timeout: 12000,
    });
    await page.getByRole("button", { name, exact: true }).click();
    await page
      .getByRole("listitem")
      .filter({ hasText: "První příjem nové firmy" })
      .getByRole("button", { name: "Otevřít partnera" })
      .click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(overview(page)).toContainText(inCzk("4 200"));
  } finally {
    await otherAccount.close();
    await database.db.close();
  }
});

test("partner allocation conflict loads the current amount and version before saving again", async ({
  page,
  browser,
}) => {
  const database = await setupLedgerDatabase();
  const otherAccount = await browser.newContext();
  try {
    const { write, details, read } = database;
    const id = await write(f.vlasta, {
      kind: "payment",
      amount_minor: 1200000,
      posted_on: "2027-03-01",
      note: "",
    });
    await write(f.vlasta, {
      kind: "allocation",
      payment_id: id,
      invoice_id: f.invoice,
      amount_minor: 200000,
      version: 0,
    });
    const vojta = await otherAccount.newPage();
    await signInLedger(page, f.vlasta, database);
    await signInLedger(vojta, f.vojta, database);
    for (const p of [page, vojta]) {
      await cashCell(p).click();
      await p.getByRole("button", { name: "Přiřadit k faktuře" }).click();
      await p
        .getByRole("combobox", { name: "Faktura", exact: true })
        .selectOption(f.invoice);
      await expect(label(p, "Přiřazená částka (Kč)")).toHaveValue("2000");
    }
    await label(vojta, "Přiřazená částka (Kč)").fill("3 000");
    await save(vojta);
    await expect(dialog(vojta)).toHaveCount(0);
    await label(page, "Přiřazená částka (Kč)").fill("4 000");
    await save(page);
    await expect(dialog(page).getByRole("alert")).toContainText(
      "Přiřazení se mezitím změnilo",
    );
    await expect(label(page, "Přiřazená částka (Kč)")).toHaveValue("3000");
    const assignment = async () =>
      (await details(f.vlasta))?.movements.find(
        (movement) => movement.id === id,
      )?.allocations[0];
    expect(await assignment()).toMatchObject({
      amount_minor: 300000,
      version: 2,
    });
    await label(page, "Přiřazená částka (Kč)").fill("4 000");
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    expect(await assignment()).toMatchObject({
      amount_minor: 400000,
      version: 3,
    });
    expect((await read(f.vlasta))[0].received_minor).toBe(1200000);
    expect(
      (await database.db.query("select * from svdt_finance.ledger_changes"))
        .rows,
    ).toHaveLength(4);
  } finally {
    await otherAccount.close();
    await database.db.close();
  }
});

test("partner receipt validates the date and amount before writing exact haléře", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  try {
    let requests = 0;
    await signInLedger(page, f.vlasta, database, {
      dropReply: () => {
        requests++;
        return false;
      },
    });
    await cashCell(page).click();
    await startPayment(page, "1 600,25");
    const date = label(page, "Datum");
    const today = await date.inputValue();
    await date.fill("2999-12-31");
    await save(page);
    await expect(dialog(page)).toBeVisible();
    await date.fill(today);
    for (const invalid of ["0", "-10", "1 60,25", "1,001", "1.2,3"]) {
      await label(page, "Částka (Kč)").fill(invalid);
      await save(page);
      await expect(dialog(page).getByRole("alert")).toBeVisible();
    }
    expect(requests).toBe(0);
    await label(page, "Částka (Kč)").fill("1 600,25");
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    expect(requests).toBe(1);
    expect(
      (await database.details(f.vlasta))?.movements.map((m) => m.amount_minor),
    ).toEqual([160025]);
    await page.reload();
    await expect(cashCell(page)).toContainText(/1\s600,25\s+Kč/);
  } finally {
    await database.db.close();
  }
});

for (const example of [
  {
    label: "běžné",
    payment: 12345678,
    barter: 7654321,
    cash: /123\s456,78\s+Kč/,
    goods: /76\s543,21\s+Kč.*bez ocenění/i,
  },
  {
    label: "dlouhé",
    payment: 99999999999,
    barter: 99999999999,
    cash: /999\s999\s999,99\s+Kč/,
    goods: /999\s999\s999,99\s+Kč.*bez ocenění/i,
  },
]) {
  test(
    example.label +
      " amounts keep their currency on one line, including haléře and partly unpriced barter",
    async ({ page }) => {
      const database = await setupLedgerDatabase();
      try {
        for (const change of [
          { kind: "payment", amount_minor: example.payment },
          { kind: "barter", amount_minor: example.barter },
          { kind: "barter", amount_minor: null },
        ] as const)
          await database.write(
            f.vlasta,
            { ...change, posted_on: "2026-11-01", note: "Zkouška zobrazení" },
            crypto.randomUUID(),
            f.edition,
            f.prospect,
          );
        await signInLedger(page, f.vlasta, database);
        for (const width of [1366, 900, 390, 320]) {
          await page.setViewportSize({ width, height: 844 });
          await expect(
            page.locator(width < 900 ? ".pt-card" : ".pt-table").first(),
          ).toBeVisible();
          const barter = page.getByRole("button", {
            name: "Barter: " + f.name,
            exact: true,
          });
          await expect(barter).toContainText(example.goods);
          await expect(cashCell(page)).toContainText(example.cash);
          await page.evaluate(() => document.fonts.ready);
          for (const button of [cashCell(page), barter]) {
            await expect
              .poll(
                () =>
                  button.evaluate((el) => {
                    const nodes = document.createTreeWalker(
                      el,
                      NodeFilter.SHOW_TEXT,
                    );
                    const range = document.createRange();
                    let started = false;
                    while (nodes.nextNode()) {
                      const node = nodes.currentNode;
                      const text = node.textContent ?? "";
                      const digit = text.search(/\d/);
                      if (!started && digit >= 0) {
                        range.setStart(node, digit);
                        started = true;
                      }
                      const end = text.indexOf("Kč");
                      if (started && end >= 0) {
                        range.setEnd(node, end + 2);
                        const box = el
                          .closest("td,.pt-card-money > span")!
                          .getBoundingClientRect();
                        const parts = Array.from(range.getClientRects()).filter(
                          (r) => r.width > 0,
                        );
                        return (
                          parts.length > 0 &&
                          parts.every(
                            (r) =>
                              Math.abs(r.top - parts[0].top) < 2 &&
                              r.left >= box.left - 1 &&
                              r.right <= box.right + 1,
                          )
                        );
                      }
                    }
                    return false;
                  }),
                {
                  message:
                    "Částka i měna musí být čitelné v jedné buňce na jediném řádku při šířce " +
                    width,
                },
              )
              .toBe(true);
          }
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
        }
      } finally {
        await database.db.close();
      }
    },
  );
}

test("Po úplném obnovení je uložený pokus potvrzený a další shodná platba má nové ID", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  const ids: string[] = [];
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInLedger(page, f.vlasta, database, {
      dropReply: (request) => {
        ids.push(request.p_request);
        return ids.length === 1;
      },
    });
    await cashCell(page).click();
    await page
      .getByRole("button", { name: "Zapsat platbu", exact: true })
      .click();
    const date = await label(page, "Datum").inputValue();
    await label(page, "Částka (Kč)").fill("12 000");
    await label(page, "Poznámka").fill("Fiktivní příjem");
    await dialog(page)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(dialog(page).getByRole("alert")).toContainText(
      "nepodařilo ověřit",
    );
    expect(ids).toHaveLength(1);
    expect(
      await page.evaluate(() =>
        Object.entries(localStorage).filter(([key]) =>
          key.startsWith("svdt:partner-payment:"),
        ),
      ),
    ).toEqual([
      [
        ["svdt:partner-payment", f.vlasta, f.edition, f.prospect].join(":"),
        ids[0],
      ],
    ]);

    await page.reload();
    await cashCell(page).click();
    await expect(
      overview(page).getByText(/Původní platba je uložená/),
    ).toContainText(inCzk("12 000"));
    await expect(
      overview(page).getByRole("button", {
        name: "Zapsat platbu",
        exact: true,
      }),
    ).toHaveCount(0);
    expect(ids).toHaveLength(1);
    expect((await database.details(f.vlasta))?.movements).toHaveLength(1);

    await overview(page)
      .getByRole("button", { name: "Zapsat další platbu" })
      .click();
    await label(page, "Datum").fill(date);
    await label(page, "Částka (Kč)").fill("12 000");
    await label(page, "Poznámka").fill("Fiktivní příjem");
    await dialog(page)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(dialog(page)).toHaveCount(0);
    expect(ids).toHaveLength(2);
    expect(ids[1]).not.toBe(ids[0]);
    expect(
      (await database.details(f.vlasta))?.movements.map(
        (movement) => movement.amount_minor,
      ),
    ).toEqual([1_200_000, 1_200_000]);
    expect(
      (
        await database.db.query(
          "select request_id from svdt_finance.ledger_changes",
        )
      ).rows,
    ).toEqual(
      expect.arrayContaining(ids.map((request_id) => ({ request_id }))),
    );
    expect(
      (
        await database.db.query(
          "select count(*)::int as count from svdt_finance.ledger_changes",
        )
      ).rows,
    ).toEqual([{ count: 2 }]);
  } finally {
    await database.db.close();
  }
});

for (const delayed of [false, true]) {
  test(
    "Rozpočet po obnově naváže stejným ID" +
      (delayed ? " i při opožděném původním zápisu" : ""),
    async ({ page }) => {
      const database = await setupLedgerDatabase();
      const attempts: LedgerRequest[] = [];
      let receiptUnavailable = true;
      try {
        await signInLedger(page, f.vojta, database, {
          dropBeforeWrite: (request) => {
            attempts.push(request);
            return attempts.length === 1;
          },
          receiptUnavailable: () => receiptUnavailable,
        });
        const open = async () => {
          await budget(page).click();
          await page.getByRole("button", { name: f.name, exact: true }).click();
        };
        await open();
        await page
          .getByRole("button", { name: "Zapsat platbu", exact: true })
          .click();
        const date = await label(page, "Datum").inputValue();
        await label(page, "Částka (Kč)").fill("120");
        await label(page, "Poznámka").fill("Fiktivní platba");
        await dialog(page)
          .getByRole("button", { name: "Uložit", exact: true })
          .click();
        await expect(dialog(page).getByRole("alert")).toContainText(
          "nepodařilo ověřit",
        );
        expect((await database.details(f.vojta))?.movements).toHaveLength(0);

        await page.reload();
        await open();
        await expect(overview(page).getByText(/nelze ověřit/)).toBeVisible();
        await expect(
          overview(page).getByRole("button", {
            name: "Zapsat platbu",
            exact: true,
          }),
        ).toHaveCount(0);
        expect(attempts).toHaveLength(1);
        receiptUnavailable = false;
        await overview(page)
          .getByRole("button", { name: "Ověřit stav platby" })
          .click();
        await expect(
          overview(page).getByText(/zatím nepotvrdila/),
        ).toBeVisible();
        expect(attempts).toHaveLength(1);
        const resume = overview(page).getByRole("button", {
          name: "Dokončit původní platbu",
        });
        await expect(resume.locator("..")).toHaveCSS("gap", "8px");
        await resume.click();
        await expect(label(page, "Částka (Kč)")).toHaveValue("");
        const [original] = attempts;
        if (delayed) {
          await database.write(f.vojta, original.p_change, original.p_request);
        }
        await label(page, "Datum").fill(date);
        await label(page, "Částka (Kč)").fill(delayed ? "121" : "120");
        await label(page, "Poznámka").fill("Fiktivní platba");
        await dialog(page)
          .getByRole("button", { name: "Uložit", exact: true })
          .click();
        await expect(dialog(page)).toHaveCount(0);
        expect(attempts).toHaveLength(2);
        expect(attempts[1].p_request).toBe(original.p_request);
        await expect(
          overview(page).getByText(/Původní platba je uložená/),
        ).toBeVisible();
        expect(
          (await database.details(f.vojta))?.movements.map(
            (movement) => movement.amount_minor,
          ),
        ).toEqual([12000]);
        expect(
          (
            await database.db.query(
              "select request_id from svdt_finance.ledger_changes",
            )
          ).rows,
        ).toEqual([{ request_id: original.p_request }]);
      } finally {
        await database.db.close();
      }
    },
  );
}

test("Otevřený formulář ve druhé kartě nepřepíše pokus první karty", async ({
  page,
  context,
}) => {
  const database = await setupLedgerDatabase();
  const second = await context.newPage();
  let requests = 0;
  try {
    for (const tab of [page, second]) {
      await signInLedger(tab, f.vlasta, database, {
        dropReply: () => {
          requests += 1;
          return false;
        },
      });
      await cashCell(tab).click();
      await tab
        .getByRole("button", { name: "Zapsat platbu", exact: true })
        .click();
      await label(tab, "Částka (Kč)").fill("120");
    }
    await dialog(page)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(dialog(page)).toHaveCount(0);
    await dialog(second)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(dialog(second)).toHaveCount(0);
    await expect(
      overview(second).getByText(/Původní platba je uložená/),
    ).toBeVisible();
    expect(requests).toBe(1);
    expect(
      (
        await database.db.query(
          "select movement_id from svdt_finance.ledger_changes",
        )
      ).rows,
    ).toHaveLength(1);
  } finally {
    await second.close();
    await database.db.close();
  }
});

test("Selhání uložení technického ID zastaví platbu a ponechá ostatní akce", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  let requests = 0;
  try {
    await page.addInitScript(() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith("svdt:partner-payment:"))
          throw Error("Fiktivní chyba úložiště");
        return setItem.call(this, key, value);
      };
    });
    await signInLedger(page, f.vlasta, database, {
      dropReply: () => {
        requests += 1;
        return false;
      },
    });
    await cashCell(page).click();
    await page
      .getByRole("button", { name: "Zapsat platbu", exact: true })
      .click();
    await label(page, "Částka (Kč)").fill("120");
    await dialog(page)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(dialog(page).getByRole("alert")).toContainText(
      "nemůže bezpečně uchovat",
    );
    expect(requests).toBe(0);
    await dialog(page).getByRole("button", { name: "Zrušit" }).click();
    await page
      .getByRole("button", { name: "Zapsat barter", exact: true })
      .click();
    await label(page, "Popis").fill("Fiktivní ceny");
    await dialog(page)
      .getByRole("button", { name: "Uložit", exact: true })
      .click();
    await expect(dialog(page)).toHaveCount(0);
    expect(
      (await database.details(f.vlasta))?.movements.map(
        (movement) => movement.kind,
      ),
    ).toEqual(["barter"]);
  } finally {
    await database.db.close();
  }
});

test("Potvrzená platba čeká po obnově na aktuální detail i čistý součet", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    const oldDetails = (await database.details(f.vlasta))!;
    const oldSummary = await database.read(f.vlasta);
    let staleDetails = false;
    let staleSummary = false;
    let requests = 0;
    await signInLedger(page, f.vlasta, database, {
      dropReply: () => ++requests === 1,
      summarySnapshot: () => (staleSummary ? oldSummary : undefined),
      detailSnapshot: () => (staleDetails ? oldDetails : undefined),
    });
    await cashCell(page).click();
    await startPayment(page, "120");
    await save(page);
    await expect(dialog(page).getByRole("alert")).toContainText(
      "nepodařilo ověřit",
    );

    staleDetails = staleSummary = true;
    await page.reload();
    await cashCell(page).click();
    const ledger = overview(page);
    const waiting = ledger.getByText(
      "Server potvrdil uložení platby. Čekám na aktuální přehled.",
    );
    const newPayment = ledger.getByRole("button", {
      name: /Zapsat (?:další )?platbu/,
    });
    const refresh = ledger.getByRole("button", {
      name: "Obnovit přehled platby",
    });
    await expect(waiting).toBeVisible();
    await expect(newPayment).toHaveCount(0);
    await expect(ledger.getByText("Žádné evidované pohyby.")).toHaveCount(0);
    await expect(
      ledger.locator(".ledger-totals").getByText(inCzk("0")),
    ).toHaveCount(0);
    expect(requests).toBe(1);

    staleDetails = false;
    await refresh.click();
    await expect(
      ledger.getByRole("listitem").filter({ hasText: /Platba/ }),
    ).toHaveCount(1);
    await expect(waiting).toBeVisible();
    await expect(newPayment).toHaveCount(0);

    const otherPayment = await database.write(f.vlasta, {
      kind: "payment",
      posted_on: "2026-12-01",
      amount_minor: 30000,
      note: "",
    });
    await database.write(f.vlasta, {
      kind: "refund",
      posted_on: "2026-12-01",
      amount_minor: 5000,
      note: "",
      payment_id: otherPayment,
    });
    staleSummary = false;
    await refresh.click();
    await expect(
      ledger.locator(".ledger-totals").getByText(inCzk("370")),
    ).toBeVisible();
    await expect(waiting).toHaveCount(0);
    await expect(
      ledger.getByRole("button", { name: "Zapsat další platbu" }),
    ).toBeVisible();
    expect(requests).toBe(1);
  } finally {
    await database.db.close();
  }
});
