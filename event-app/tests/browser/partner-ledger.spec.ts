import { test, expect, type Page } from "@playwright/test";
import {
  ledgerFixture as f,
  setupLedgerDatabase,
} from "../fixtures/partner-ledger-db";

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
  const { db, as, read, details, write } = await setupLedgerDatabase();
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

    async function signIn(p: Page, actor: string) {
      p.setDefaultTimeout(7500);
      const account = {
        id: actor,
        email: "fixture@example.test",
        aud: "authenticated",
        role: "authenticated",
        created_at: "2026-01-01T00:00:00Z",
        app_metadata: {},
        user_metadata: {},
      };
      await p.route("**/auth/v1/user", (route) =>
        route.fulfill({ json: account }),
      );
      await p.route("**/rest/v1/**", async (route) => {
        const url = new URL(route.request().url());
        const source = url.pathname.split("/").at(-1)!;
        const filters = url.searchParams;
        if (source === "save_partner_ledger") {
          const { p_edition, p_prospect, p_request, p_change } = route
            .request()
            .postDataJSON();
          try {
            const id = await write(
              actor,
              p_change,
              p_request,
              p_edition,
              p_prospect,
            );
            if (actor === f.vlasta && p_change.kind === "payment") {
              paymentRequests.push(route.request().postDataJSON());
              if (dropPaymentResponse) {
                dropPaymentResponse = false;
                return route.abort("connectionreset");
              }
            }
            return route.fulfill({ json: id });
          } catch (error) {
            const { code, message } = error as {
              code?: string;
              message: string;
            };
            return route.fulfill({
              status: code === "42501" ? 403 : 400,
              json: { code, message },
            });
          }
        }
        const args =
          route.request().method() === "POST"
            ? route.request().postDataJSON()
            : {};
        const edition = args.p_edition ?? filters.get("p_edition");
        if (source === "partner_ledger")
          return route.fulfill({ json: await read(actor, edition) });
        if (source === "partner_ledger_details")
          return route.fulfill({
            json: await details(
              actor,
              edition,
              args.p_prospect ?? filters.get("p_prospect"),
            ),
          });
        if (source === "partner_amounts" || source === "partner_invoices")
          return route.fulfill({
            json: await as(actor, `select * from ${source}($1)`, [edition]),
          });
        if (
          [
            "editions",
            "edition_members",
            "organizations",
            "people",
            "partner_prospects",
            "edition_partnerships",
            "partner_deliverables",
            "partner_historical_records",
            "audit_log",
          ].includes(source)
        )
          return route.fulfill({
            json: await as(actor, `select * from ${source}`),
          });
        return route.fulfill({ status: 404, json: {} });
      });
      const encode = (value: object) =>
        Buffer.from(JSON.stringify(value)).toString("base64url");
      const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
        sub: actor,
        exp: Math.floor(Date.now() / 1000) + 3600,
        role: "authenticated",
        session_id: actor,
      })}.fixture`;
      await p.goto(
        `/#access_token=${token}&refresh_token=fixture&expires_in=3600&token_type=bearer&type=signup`,
      );
      await expect(
        p.getByRole("heading", { name: "Partneři", exact: true }),
      ).toBeVisible();
    }

    await signIn(vlasta, f.vlasta);
    await signIn(vojta, f.vojta);
    await signIn(reader, f.reader);
    await signIn(member, f.member);

    await budget(vojta).click();
    const budgetTotals = vojta.getByLabel("Souhrn partnerských příjmů");
    await expect(budgetTotals).toContainText(inCzk("0"));
    await vlasta
      .getByRole("button", { name: `Kč: ${f.name}`, exact: true })
      .click();
    await vlasta
      .getByRole("button", { name: "Zapsat platbu", exact: true })
      .click();
    await label(vlasta, "Datum").fill("2027-03-01");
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
      name: `Platby a barter: ${f.name}`,
      exact: true,
    });
    await expect(mobilePartner).toContainText(inCzk("12 000"));
    await expect(mobilePartner).toContainText(inCzk("5 000"));
    await mobilePartner.click();
    await expect(overview(vojta)).toContainText(inCzk("18 000"));

    await vlasta.reload();
    await expect(
      vlasta.getByRole("button", { name: `Kč: ${f.name}`, exact: true }),
    ).toHaveText(inCzk("12 000"));
    await expect(
      vlasta.getByRole("button", { name: `Bartr: ${f.name}`, exact: true }),
    ).toHaveText(inCzk("5 000"));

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
      .getByRole("button", { name: `Kč: ${f.name}`, exact: true })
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
      member.getByRole("button", { name: `Kč: ${f.name}`, exact: true }),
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
    ).toHaveLength(6);
  } finally {
    await Promise.all([
      vojtaContext.close(),
      readerContext.close(),
      noFinanceContext.close(),
    ]);
    await db.close();
  }
});
