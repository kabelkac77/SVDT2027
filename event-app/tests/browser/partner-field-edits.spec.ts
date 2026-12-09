import { expect, test, type Page } from "@playwright/test";
import {
  ledgerFixture as f,
  setupLedgerDatabase,
} from "../fixtures/partner-ledger-db";
import { signInLedger } from "./fixtures/partner-ledger";

const nextStep = "Další krok";
const contactDate = "Datum dalšího kontaktu";
const originalStep = "Původní domluva";
const open = (page: Page) =>
  page.locator(".pt-name:visible").filter({ hasText: f.name }).click();
const input = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true });
const editing = (page: Page, name: string) => input(page, name).locator("..");
const edit = (page: Page, name: string) =>
  page
    .getByRole("button", {
      name: `Upravit ${name.toLocaleLowerCase("cs")}`,
      exact: true,
    })
    .click();
const save = (page: Page, name: string) =>
  editing(page, name)
    .getByRole("button", { name: "Uložit", exact: true })
    .click();
const overview = (page: Page) =>
  page.getByRole("button", { name: "Přehled a plnění", exact: true }).click();
const history = (page: Page) =>
  page.getByRole("button", { name: /^Historie změn \(/ }).click();

async function seed() {
  const database = await setupLedgerDatabase();
  await database.db.query(
    "update partner_prospects set next_step=$1, next_contact_on=$2 where id=$3",
    [originalStep, "2027-03-01", f.prospect],
  );
  return database;
}

for (const { width, field, original, changed, scope } of [
  {
    width: 390,
    field: nextStep,
    original: originalStep,
    changed: "Dočasný další krok",
    scope: "edition",
  },
  {
    width: 1440,
    field: "Název firmy",
    original: f.name,
    changed: "Dočasný název firmy",
    scope: "profile",
  },
]) {
  test(`an acknowledged commit can be reversed after a lost reply on ${width}px`, async ({
    page,
  }) => {
    const database = await seed();
    const { db, as } = database;
    try {
      await page.setViewportSize({ width, height: 844 });
      await signInLedger(page, f.vlasta, database);
      const requests: Record<string, unknown>[] = [];
      let readUnavailable = false;
      await page.route("**/rest/v1/partner_prospects?*", (route) =>
        readUnavailable
          ? route.fulfill({
              status: 404,
              json: { message: "Fiktivní výpadek po zápisu" },
            })
          : route.fallback(),
      );
      await page.route("**/rest/v1/rpc/save_partner", async (route) => {
        const { e, payload } = route.request().postDataJSON();
        requests.push(payload);
        const [result] = await as<{ id: string }>(
          f.vlasta,
          "select save_partner($1, $2::jsonb) id",
          [e, JSON.stringify(payload)],
        );
        if (requests.length === 1) return route.abort("connectionreset");
        await route.fulfill({ json: result.id });
      });
      const readValue = async () => {
        const { rows } = await db.query<{ value: string }>(
          scope === "edition"
            ? "select next_step as value from partner_prospects where id=$1"
            : `select o.name as value from organizations o
               join partner_prospects p on p.organization_id=o.id where p.id=$1`,
          [f.prospect],
        );
        return rows[0].value;
      };
      await open(page);
      await edit(page, field);
      await input(page, field).fill(changed);
      await save(page, field);
      await expect(editing(page, field).getByRole("alert")).toBeVisible();
      expect(await readValue()).toBe(changed);

      // The application is still showing the original base. Resolve the first
      // request, then wait for a fresh read before reversing any durable value.
      readUnavailable = true;
      await input(page, field).fill(original);
      await save(page, field);
      await expect(editing(page, field).getByRole("alert")).toContainText(
        "Aktuální údaje se nepodařilo načíst",
      );
      await expect(input(page, field)).toHaveValue(original);
      expect(requests).toHaveLength(2);
      expect(requests[1]).toEqual(requests[0]);
      expect(await readValue()).toBe(changed);

      readUnavailable = false;
      await save(page, field);
      await expect(input(page, field)).toHaveCount(0);
      expect(await readValue()).toBe(original);
      expect(requests).toHaveLength(3);
      expect(requests[2]).toMatchObject({
        scope,
        [scope === "edition" ? "next_step" : "name"]: original,
        [scope === "edition" ? "version" : "organization_version"]: 2,
      });
      expect(requests[2].request_id).not.toEqual(requests[0].request_id);
      const { rows } = await db.query<{ audits: number; receipts: number }>(
        `select (select count(*)::int from audit_log where entity_id=$1) audits,
                (select count(*)::int from svdt_partners.save_receipts where prospect_id=$1) receipts`,
        [f.prospect],
      );
      expect(rows[0]).toEqual({ audits: 2, receipts: 2 });
      await page.reload();
      await open(page);
      await edit(page, field);
      await expect(input(page, field)).toHaveValue(original);
    } finally {
      await db.close();
    }
  });
}

test("two open fields save in order, and a real concurrent change to the same field stays protected", async ({
  page,
  browser,
}) => {
  const database = await seed();
  const context = await browser.newContext();
  try {
    await signInLedger(page, f.vlasta, database);
    await open(page);
    await edit(page, nextStep);
    await input(page, nextStep).fill("Ověřit nabídku");
    await edit(page, contactDate);
    await input(page, contactDate).fill("2027-05-01");
    await save(page, nextStep);
    await expect(input(page, nextStep)).toHaveCount(0);
    await expect(input(page, contactDate)).toHaveValue("2027-05-01");
    await save(page, contactDate);
    await expect(input(page, contactDate)).toHaveCount(0);

    const latest = async () =>
      (
        await database.db.query(
          "select next_step, next_contact_on::text, version from partner_prospects where id=$1",
          [f.prospect],
        )
      ).rows[0];
    expect(await latest()).toEqual({
      next_step: "Ověřit nabídku",
      next_contact_on: "2027-05-01",
      version: 3,
    });
    await edit(page, contactDate);
    await input(page, contactDate).fill("2027-06-01");
    const peer = await context.newPage();
    await signInLedger(peer, f.vojta, database);
    await open(peer);
    await edit(peer, contactDate);
    await input(peer, contactDate).fill("2027-07-01");
    await save(peer, contactDate);
    await expect(input(peer, contactDate)).toHaveCount(0);
    await save(page, contactDate);
    await expect(editing(page, contactDate).getByRole("alert")).toContainText(
      "mezitím",
    );
    await expect(input(page, contactDate)).toHaveValue("2027-06-01");
    // A second click after loading fresh data still protects the peer's date.
    await save(page, contactDate);
    await expect(editing(page, contactDate).getByRole("alert")).toContainText(
      "mezitím",
    );
    expect(await latest()).toEqual({
      next_step: "Ověřit nabídku",
      next_contact_on: "2027-07-01",
      version: 4,
    });
    await editing(page, contactDate)
      .getByRole("button", { name: "Zrušit" })
      .click();
    await edit(page, contactDate);
    await expect(input(page, contactDate)).toHaveValue("2027-07-01");
  } finally {
    await context.close();
    await database.db.close();
  }
});

test("History preserves the failed write and draft until the user can finish it", async ({
  page,
}) => {
  const database = await seed();
  const { db, as } = database;
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInLedger(page, f.vlasta, database);
    const requests: Record<string, unknown>[] = [];
    await page.route("**/rest/v1/rpc/save_partner", async (route) => {
      const { e, payload } = route.request().postDataJSON();
      requests.push(payload);
      if (requests.length === 1)
        return route.fulfill({
          status: 503,
          json: { message: "Fiktivní výpadek zápisu" },
        });
      const [result] = await as<{ id: string }>(
        f.vlasta,
        "select save_partner($1, $2::jsonb) id",
        [e, JSON.stringify(payload)],
      );
      await route.fulfill({ json: result.id });
    });
    await open(page);
    await edit(page, nextStep);
    await input(page, nextStep).fill("Doplnit potvrzení");
    await save(page, nextStep);
    await expect(editing(page, nextStep).getByRole("alert")).toBeVisible();
    await history(page);
    await expect(
      page.getByRole("heading", { name: "Historie změn" }),
    ).toBeVisible();
    await expect(input(page, nextStep)).toBeHidden();
    await overview(page);
    await expect(input(page, nextStep)).toBeVisible();
    await expect(input(page, nextStep)).toHaveValue("Doplnit potvrzení");
    await expect(editing(page, nextStep).getByRole("alert")).toBeVisible();
    await save(page, nextStep);
    await expect(input(page, nextStep)).toHaveCount(0);
    expect(requests).toHaveLength(2);
    expect(requests[1]).toEqual(requests[0]);
    expect(
      (
        await db.query(
          "select next_step, version from partner_prospects where id=$1",
          [f.prospect],
        )
      ).rows[0],
    ).toEqual({ next_step: "Doplnit potvrzení", version: 2 });
    await history(page);
    await expect(page.locator("details.audit")).toHaveCount(1);
  } finally {
    await db.close();
  }
});

for (const { width, field, original, changed, trigger, scope } of [
  {
    width: 390,
    field: nextStep,
    original: originalStep,
    changed: "Domluva po skutečném zápisu",
    trigger: "Zrušit",
    scope: "edition",
  },
  {
    width: 1440,
    field: "Název firmy",
    original: f.name,
    changed: "Fiktivní změněný název",
    trigger: "Escape",
    scope: "profile",
  },
]) {
  test(`${trigger} verifies the current value without writing after a lost reply on ${width}px`, async ({
    page,
  }) => {
    const database = await seed();
    const { db, as } = database;
    try {
      await page.setViewportSize({ width, height: 844 });
      await signInLedger(page, f.vlasta, database);
      const requests: Record<string, unknown>[] = [];
      let readUnavailable = false;
      await page.route("**/rest/v1/partner_prospects?*", (route) =>
        readUnavailable
          ? route.fulfill({
              status: 404,
              json: { message: "Fiktivní výpadek čtení" },
            })
          : route.fallback(),
      );
      await page.route("**/rest/v1/rpc/save_partner", async (route) => {
        const { e, payload } = route.request().postDataJSON();
        requests.push(payload);
        const [result] = await as<{ id: string }>(
          f.vlasta,
          "select save_partner($1, $2::jsonb) id",
          [e, JSON.stringify(payload)],
        );
        if (requests.length === 1) return route.abort("connectionreset");
        await route.fulfill({ json: result.id });
      });
      const stored = async () =>
        (
          await db.query<{ value: string; version: number; audits: number }>(
            `select ${scope === "edition" ? "p.next_step" : "o.name"} as value,
                  ${scope === "edition" ? "p.version" : "o.version"} as version,
                  (select count(*)::int from audit_log where entity_id=p.id) as audits
             from partner_prospects p join organizations o on o.id=p.organization_id
            where p.id=$1`,
            [f.prospect],
          )
        ).rows[0];

      const cancel = () =>
        trigger === "Escape"
          ? input(page, field).press("Escape")
          : editing(page, field)
              .getByRole("button", { name: "Zrušit" })
              .click();
      await open(page);
      await edit(page, field);
      await input(page, field).fill(changed);
      await save(page, field);
      await expect(editing(page, field).getByRole("alert")).toBeVisible();
      expect(await stored()).toEqual({ value: changed, version: 2, audits: 1 });

      // The unsubmitted replacement must not be written during cancellation.
      await input(page, field).fill(original);
      readUnavailable = true;
      await cancel();
      await expect(editing(page, field).getByRole("alert")).toContainText(
        "Aktuální hodnotu se nepodařilo ověřit",
      );
      await expect(input(page, field)).toHaveValue(original);
      await expect(
        page.getByRole("button", {
          name: `Upravit ${field.toLocaleLowerCase("cs")}`,
          exact: true,
        }),
      ).toHaveCount(0);
      expect(requests).toHaveLength(1);
      expect(await stored()).toEqual({ value: changed, version: 2, audits: 1 });

      readUnavailable = false;
      await cancel();
      await expect(input(page, field)).toHaveCount(0);
      expect(requests).toHaveLength(1);
      expect(await stored()).toEqual({ value: changed, version: 2, audits: 1 });
      await expect(
        page.getByText("Partner byl uložen.", { exact: true }),
      ).toHaveCount(0);
      await edit(page, field);
      await expect(input(page, field)).toHaveValue(changed);
      await input(page, field).fill(original);
      await save(page, field);
      await expect(input(page, field)).toHaveCount(0);
      expect(requests).toHaveLength(2);
      expect(requests[1].request_id).not.toEqual(requests[0].request_id);
      expect(await stored()).toEqual({
        value: original,
        version: 3,
        audits: 2,
      });
      await page.reload();
      await open(page);
      await edit(page, field);
      await expect(input(page, field)).toHaveValue(original);
    } finally {
      await db.close();
    }
  });
}

test("cancellation does not turn a still unresolved request into a write", async ({
  page,
}) => {
  const database = await seed();
  const { db, as } = database;
  try {
    await signInLedger(page, f.vlasta, database);
    let submitted: { e: string; payload: Record<string, unknown> } | undefined;
    let writes = 0;
    await page.route("**/rest/v1/rpc/save_partner", async (route) => {
      writes++;
      submitted = route.request().postDataJSON();
      await route.abort("connectionreset");
    });
    const cancel = () =>
      editing(page, nextStep).getByRole("button", { name: "Zrušit" }).click();
    await open(page);
    await edit(page, nextStep);
    await input(page, nextStep).fill("Opožděný zápis");
    await save(page, nextStep);
    await expect(editing(page, nextStep).getByRole("alert")).toBeVisible();

    await cancel();
    await expect(editing(page, nextStep).getByRole("alert")).toContainText(
      "Výsledek původního zápisu zatím není známý",
    );
    expect(writes).toBe(1);
    expect(
      (
        await db.query("select id from audit_log where entity_id=$1", [
          f.prospect,
        ])
      ).rows,
    ).toHaveLength(0);

    // The dropped browser reply did not stop the delayed original request.
    await as(f.vlasta, "select save_partner($1, $2::jsonb)", [
      submitted!.e,
      JSON.stringify(submitted!.payload),
    ]);
    await cancel();
    await expect(input(page, nextStep)).toHaveCount(0);
    await edit(page, nextStep);
    await expect(input(page, nextStep)).toHaveValue("Opožděný zápis");
    expect(writes).toBe(1);
    expect(
      (
        await db.query("select id from audit_log where entity_id=$1", [
          f.prospect,
        ])
      ).rows,
    ).toHaveLength(1);
  } finally {
    await db.close();
  }
});

const ownerPolicyMessage =
  "Změnu odpovědné osoby u tohoto partnera může potvrdit správce ročníku.";

async function rejectNextOwnerChange(page: Page) {
  await page.route(
    "**/rest/v1/rpc/save_partner",
    (route) =>
      route.fulfill({
        status: 403,
        json: { code: "42501", message: "PARTNER_OWNER_ADMIN_REQUIRED" },
      }),
    { times: 1 },
  );
}

test("a rejected owner change restores the table and leaves other fields editable", async ({
  page,
}) => {
  const database = await seed();
  try {
    await signInLedger(page, f.member, database);
    await page.getByRole("button", { name: "Všechny sloupce", exact: true }).click();
    await rejectNextOwnerChange(page);
    const owner = page.getByLabel(`Owner: ${f.name}`, { exact: true });
    await owner.selectOption(f.vojta);
    await expect(page.locator(".banners").getByRole("alert")).toContainText(
      ownerPolicyMessage,
    );
    await expect(owner).toHaveValue(f.vlasta);
    await expect(
      page.getByRole("button", { name: `Uložit změny: ${f.name}`, exact: true }),
    ).toHaveCount(0);

    const status = page.getByLabel(`Stav: ${f.name}`, { exact: true });
    await status.selectOption("potvrzen");
    await expect(page.getByText("Řádek byl uložen.")).toBeVisible();
    await expect(status).toHaveValue("potvrzen");
    await expect(owner).toHaveValue(f.vlasta);
  } finally {
    await database.db.close();
  }
});

test("on mobile a rejected owner edit can be cancelled", async ({ page }) => {
  const database = await seed();
  const field = "Odpovědná osoba";
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInLedger(page, f.member, database);
    await open(page);
    const editButton = page.getByRole("button", { name: "Upravit odpovědnou osobu", exact: true });
    await editButton.click();
    await rejectNextOwnerChange(page);
    await input(page, field).selectOption(f.vojta);
    await save(page, field);
    await expect(editing(page, field).getByRole("alert")).toContainText(ownerPolicyMessage);
    await editing(page, field).getByRole("button", { name: "Zrušit", exact: true }).click();
    await expect(input(page, field)).toHaveCount(0);
    await editButton.click();
    await expect(input(page, field)).toHaveValue(f.vlasta);
  } finally {
    await database.db.close();
  }
});
