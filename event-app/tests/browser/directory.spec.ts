import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import {
  setupLedgerDatabase,
  ledgerFixture as f,
} from "../fixtures/partner-ledger-db";
import { signInLedger } from "./fixtures/partner-ledger";

const button = (p: Page, name: string | RegExp) =>
  p.getByRole("button", { name, exact: typeof name === "string" });
async function fits(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
}
for (const width of [390, 1440])
  test(
    "Adresář od podkladu po další ročník · " + width,
    async ({ page: p }) => {
      p.setDefaultTimeout(6000);
      await p.setViewportSize({ width, height: 844 });
      await p.goto("/demo");
      await button(p, "Adresář").click();
      await button(p, /K projití/).click();
      await p
        .getByLabel("Spolupráce nebo rok evidence")
        .selectOption("record:2024");
      await button(p, /^Historie \(/).click();
      await expect(p.locator(".pd-history")).toContainText(/12\s000,00/);
      await expect(p.locator(".pd-history")).toContainText("platba neověřena");
      await p.getByRole("checkbox", { name: /Dílna u trati/ }).check();
      await p.getByLabel(/Kdo převezme/).selectOption("demo-admin");
      await fits(p);
      await button(p, /Přidat jako Neoslovený/).click();
      await expect(p.getByText(/Přidáno do ročníku 2027/)).toBeVisible();
      await button(p, /^Adresář \d/).click();
      await button(p, "Otevřít v ročníku 2027").click();
      await button(p, "Historie spolupráce").click();
      await button(p, "Upravit kategorii").click();
      await button(p, /Použít z roku 2024/).click();
      await expect(p.getByLabel("Kategorie partnera")).toHaveValue(
        "Hlavní partner",
      );
      await p.getByLabel("Kategorie partnera").fill("Přítel závodu");
      await button(p, "Uložit kategorii").click();
      await expect(p.locator(".pd-history")).toContainText("Přítel závodu");
      await fits(p);
      await p.reload();
      await button(p, "Adresář").click();
      await p.getByLabel("Hledat firmu nebo IČO").fill("dilna u trati");
      await button(p, /^Historie \(/).click();
      await expect(p.locator(".pd-history")).toContainText("Neoslovený");
      await expect(p.locator(".pd-history")).toContainText("Přítel závodu");
      p.once("dialog", (d) => d.accept());
      await button(p, "Založit ročník 2028").click();
      await expect(button(p, /Zpět na ročník 2028/)).toBeVisible();
      await button(p, /K projití/).click();
      await expect(
        p.getByRole("checkbox", { name: /Dílna u trati/ }),
      ).toBeEnabled();
      await expect(button(p, "Otevřít v ročníku 2028")).toHaveCount(0);
      await fits(p);
    },
  );

test("Ztracená odpověď po přidání, jedno oslovení a nedotčený archiv", async ({
  page: p,
}) => {
  const db = await setupLedgerDatabase();
  const org = "70000000-0000-4000-8000-000000000002";
  try {
    await db.db.exec(
      await readFile(
        new URL(
          "../../supabase/migrations/202612051500_partner_directory.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await db.db.exec(
      `update partner_prospects set edition_id='${f.archive}',status='potvrzen',category='Hlavní' where id='${f.other}'`,
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await signInLedger(p, f.vojta, db);
    const requests: string[] = [];
    await p.route("**/rest/v1/rpc/*partner_directory*", async (r) => {
      const b = r.request().postDataJSON();
      const write = !!b.p_action;
      const [row] = await db.as<{ result: unknown }>(
        f.vojta,
        write
          ? "select change_partner_directory($1,$2,$3,$4::jsonb) result"
          : "select partner_directory($1,$2) result",
        write
          ? [b.p_edition, b.p_request, b.p_action, JSON.stringify(b.p_rows)]
          : [b.p_edition, b.p_org],
      );
      if (write && requests.push(b.p_request) === 1)
        return r.abort("connectionreset");
      return r.fulfill({ json: row.result });
    });
    await button(p, "Adresář").click();
    await button(p, /K projití/).click();
    await p.getByRole("checkbox", { name: "Jiná fiktivní firma" }).check();
    await button(p, /Přidat jako Neoslovený/).click();
    await button(p, "Zkusit znovu").click();
    await expect(p.getByText(/Přidáno do ročníku 2027/)).toBeVisible();
    expect(requests).toHaveLength(2);
    expect(requests[1]).toBe(requests[0]);
    await p.reload();
    await button(p, "Adresář").click();
    await p.getByLabel("Hledat firmu nebo IČO").fill("jina");
    await button(p, "Otevřít v ročníku 2027").click();
    await button(p, "Historie spolupráce").click();
    await expect(p.locator(".pd-history-year")).toHaveCount(2);
    await expect(p.locator(".pd-history-year").first()).toContainText(
      "Neoslovený",
    );
    await expect(p.locator(".pd-history-year").last()).toContainText("Hlavní");
    expect(
      (
        await db.db.query(
          "select edition_id,status,category from partner_prospects where organization_id=$1 order by edition_id",
          [org],
        )
      ).rows,
    ).toEqual([
      { edition_id: f.edition, status: "neosloven", category: "" },
      { edition_id: f.archive, status: "potvrzen", category: "Hlavní" },
    ]);
    expect(
      (
        await db.db.query(
          "select id from audit_log where action='created' and edition_id=$1",
          [f.edition],
        )
      ).rows,
    ).toHaveLength(1);
  } finally {
    await db.db.close();
  }
});

test("Na telefonu lze neoslovování odvolat a neznámá částka zůstane bez hodnoty", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 740 });
  await p.goto("/demo");
  await button(p, "Adresář").click();
  await p.getByLabel("Hledat firmu nebo IČO").fill("horsky");
  await button(p, "Otevřít v ročníku 2027").click();
  await button(p, "Historie spolupráce").click();
  p.on("dialog", (d) => d.accept());
  await button(p, "Trvale neoslovovat").click();
  await expect(button(p, "Znovu povolit oslovení")).toBeVisible();
  await p.reload();
  await expect(
    p.locator(".pt-card").filter({ hasText: "Horský servis" }),
  ).toContainText("Trvale neoslovovat");
  await button(p, /Ukázka · Horský servis/)
    .first()
    .click();
  await button(p, "Historie spolupráce").click();
  await button(p, "Znovu povolit oslovení").click();
  await expect(button(p, "Trvale neoslovovat")).toBeVisible();
  await p.evaluate(() => {
    const key = "svdt-partners-demo-v1";
    const d = JSON.parse(localStorage.getItem(key)!);
    d.partnerHistory[0].cash_amount_czk = null;
    localStorage.setItem(key, JSON.stringify(d));
  });
  await p.reload();
  await button(p, "Adresář").click();
  await p.getByLabel("Hledat firmu nebo IČO").fill("dilna u trati");
  await button(p, /^Historie \(/).click();
  await expect(p.locator(".pd-history")).toContainText("Bez částky");
  await p.getByText("Plnění a poznámky").click();
  await expect(p.getByText("Ceny pro vítěze, ocenění neznámé.")).toBeVisible();
  await fits(p);
});

test("Na telefonu se adresář po krátkém výpadku čtení znovu načte", async ({
  page: p,
}) => {
  const db = await setupLedgerDatabase();
  try {
    await db.db.exec(
      await readFile(
        new URL(
          "../../supabase/migrations/202612051500_partner_directory.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await p.setViewportSize({ width: 320, height: 740 });
    await signInLedger(p, f.vojta, db);
    let directoryUnavailable = true;
    await p.route("**/rest/v1/rpc/partner_directory", async (r) => {
      if (directoryUnavailable) return r.abort("connectionreset");
      const b = r.request().postDataJSON();
      const [row] = await db.as<{ result: unknown }>(
        f.vojta,
        "select partner_directory($1,$2) result",
        [b.p_edition, b.p_org],
      );
      return r.fulfill({ json: row.result });
    });
    await button(p, "Adresář").click();
    const alert = p
      .getByRole("alert")
      .filter({ hasText: "Adresář se nepodařilo načíst" });
    await expect(alert).toBeVisible();
    await expect(button(p, "Načíst znovu")).toBeVisible();
    await fits(p);
    directoryUnavailable = false;
    await button(p, "Načíst znovu").click();
    await expect(alert).toHaveCount(0);
    await p.getByLabel("Hledat firmu nebo IČO").fill("jina");
    await expect(
      p.getByRole("checkbox", { name: "Jiná fiktivní firma" }),
    ).toBeVisible();
    await fits(p);
  } finally {
    await db.db.close();
  }
});
