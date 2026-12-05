import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  setupLedgerDatabase,
  ledgerFixture as f,
} from "./fixtures/partner-ledger-db";
import type { DirectoryEntry } from "../src/lib/partner-directory";

const org = "70000000-0000-4000-8000-000000000001",
  other = "70000000-0000-4000-8000-000000000002";
const next = "20000000-0000-4000-8000-000000000003";
async function setup() {
  const fixture = await setupLedgerDatabase();
  const { db, as } = fixture;
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/202612051500_partner_directory.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.exec(`
 insert into editions(id,event_id,year,name) select '${next}',event_id,2028,'Test 2028' from editions where id='${f.edition}';
 insert into edition_members select '${next}',user_id,display_name,role from edition_members where edition_id='${f.edition}' and user_id<>'${f.vlasta}';
 insert into partner_historical_records(organization_id,year,cash_amount_czk,position,source_ref)
 values ('${org}',2024,123,'Hlavní','synthetic'),('${org}',2024,null,'Jiný podklad','synthetic-2');
 update partner_prospects set status='potvrzen',next_step='Dřívější úkol',internal_note='Původní poznámka' where id='${f.prospect}';
 `);
  const list = async (actor = f.vojta, e = next) =>
    (
      await as<{ rows: DirectoryEntry[] }>(
        actor,
        "select partner_directory($1,null) rows",
        [e],
      )
    )[0].rows;
  const change = (
    action: string,
    rows: unknown[],
    actor = f.vojta,
    request: string = crypto.randomUUID(),
    e = next,
  ) =>
    as(actor, "select change_partner_directory($1,$2,$3,$4::jsonb)", [
      e,
      request,
      action,
      JSON.stringify(rows),
    ]);
  return { ...fixture, list, change };
}
const first = { id: org, version: 0, owner: null, fallback: f.vojta },
  second = { id: other, version: 0, owner: f.vojta };
test("výběr je atomický, zachová identitu, přebírá jen oprávněného vlastníka a opakování nepřidá druhý zápis", async (t) => {
  const { db, change, list } = await setup();
  t.after(() => db.close());
  const before = (await list()).find((x) => x.id === org)!;
  assert.equal(before.owner, null);
  assert.equal(before.decision, "review");
  assert.equal((await list()).find((x) => x.id === other)?.owner, f.vojta);
  await assert.rejects(
    change("add", [first, { ...second, version: 99 }]),
    /VERSION_CONFLICT/,
  );
  assert.ok((await list()).every((x) => !x.prospect));
  await assert.rejects(
    change("add", [{ ...first, fallback: f.vlasta }]),
    /INVALID_OWNER/,
  );
  const rid = crypto.randomUUID();
  await change("add", [first, second], f.vojta, rid);
  await change("add", [first, second], f.vojta, rid);
  await assert.rejects(change("skip", [first], f.vojta, rid), /REQUEST_REUSED/);
  await assert.rejects(change("add", [first]), /VERSION_CONFLICT/);
  assert.deepEqual(
    (
      await db.query(
        "select status,owner_id,internal_note,next_step,next_contact_on,category from partner_prospects where edition_id=$1",
        [next],
      )
    ).rows,
    Array(2).fill({
      status: "neosloven",
      owner_id: f.vojta,
      internal_note: "",
      next_step: "",
      next_contact_on: null,
      category: "",
    }),
  );
  assert.equal(
    (await db.query("select * from audit_log where edition_id=$1", [next])).rows
      .length,
    2,
  );
  assert.equal(
    (
      await db.query("select * from svdt_finance.items where edition_id=$1", [
        next,
      ])
    ).rows.length,
    0,
  );
  assert.equal(
    (
      await db.query("select * from edition_partnerships where edition_id=$1", [
        next,
      ])
    ).rows.length,
    0,
  );
  assert.deepEqual(
    (await list())
      .find((x) => x.id === org)!
      .years.filter((y) => y.year < 2028),
    before.years,
  );
});
test("vynechání je ročníkové, trvalé vyřazení vratné jen správcem, archiv ani cizí akci nelze změnit", async (t) => {
  const { db, change, list, as } = await setup();
  t.after(() => db.close());
  await change("skip", [first], f.member);
  assert.equal((await list()).find((x) => x.id === org)?.decision, "skip");
  assert.equal(
    (await list(f.vojta, f.edition)).find((x) => x.id === org)?.decision,
    "review",
  );
  await assert.rejects(
    change("block", [{ ...first, version: 1 }], f.member),
    /ACCESS_DENIED/,
  );
  await change("block", [{ ...first, version: 1 }]);
  assert.equal(
    (await list(f.vojta, f.edition)).find((x) => x.id === org)?.decision,
    "blocked",
  );
  await assert.rejects(
    change("review", [{ ...first, version: 2 }], f.member),
    /DIRECTORY_BLOCKED/,
  );
  await assert.rejects(
    db.query(
      "insert into partner_prospects(edition_id,organization_id,owner_id) values($1,$2,$3)",
      [next, org, f.vojta],
    ),
    /DIRECTORY_BLOCKED/,
  );
  await change("review", [{ ...first, version: 2 }]);
  await assert.rejects(change("skip", [second], f.reader), /ACCESS_DENIED/);
  await assert.rejects(
    change("skip", [second], f.vojta, crypto.randomUUID(), f.archive),
    /EDITION_ARCHIVED/,
  );
  await assert.rejects(list(f.vlasta), /ACCESS_DENIED/);
  await assert.rejects(
    as(f.vojta, "select * from svdt_partners.directory_state"),
    /permission denied/,
  );
  await db.exec(
    "insert into events(name) values('Jiná akce'); update editions set event_id=(select id from events where name='Jiná akce') where year=2028",
  );
  assert.deepEqual(await list(), []);
  await assert.rejects(change("add", [second]), /ACCESS_DENIED/);
});
test("historie oddělí podklady, vratky, neoceněný barter, kategorie a rozsahy i při přímém čtení", async (t) => {
  const { db, change, list, as, write } = await setup();
  t.after(() => db.close());
  const payment = await write(f.vojta, {
    kind: "payment",
    amount_minor: 1200000,
    posted_on: "2027-04-01",
    note: "Test",
  });
  await write(f.vojta, {
    kind: "refund",
    amount_minor: 200000,
    posted_on: "2027-04-02",
    note: "Test",
    payment_id: payment,
  });
  await write(f.vojta, {
    kind: "barter",
    amount_minor: null,
    posted_on: "2027-04-01",
    note: "Ceny",
  });
  const edit = [{ id: org, version: 1, category: "Hlavní" }],
    rid = crypto.randomUUID();
  await change("category", edit, f.vojta, rid, f.edition);
  await change("category", edit, f.vojta, rid, f.edition);
  await assert.rejects(
    change("category", edit, f.vojta, crypto.randomUUID(), f.edition),
    /VERSION_CONFLICT/,
  );
  const years = (await list()).find((x) => x.id === org)!.years;
  assert.equal(years[0].category, "Hlavní");
  assert.equal(years[0].cash, "1000000");
  assert.deepEqual(years[0].barter, [{ note: "Ceny", amount: null }]);
  assert.deepEqual(
    years
      .filter((y) => y.year === 2024)
      .map((y) => y.cash)
      .sort(),
    ["12300", null],
  );
  assert.equal(
    (await as(f.member, "select * from partner_historical_records")).length,
    0,
  );
  assert.equal(
    (await as(f.vojta, "select * from partner_historical_records")).length,
    2,
  );
  const restricted = (await list(f.member)).find((x) => x.id === org)!.years;
  assert.equal(restricted.length, 1);
  assert.equal(restricted[0].finance, false);
  assert.equal(restricted[0].cash, null);
  assert.deepEqual(restricted[0].barter, []);
  assert.equal(
    (await list(f.vlasta, f.edition)).find((x) => x.id === other)!.years[0]
      .finance,
    false,
  );
  await db.exec("delete from svdt_finance.partner_grants");
  assert.equal(
    (await as(f.vojta, "select * from partner_historical_records")).length,
    0,
  );
  assert.ok(
    (await list()).every((x) =>
      x.years.every((y) => !y.finance && y.source !== "legacy"),
    ),
  );
});

test("další ročník je prázdný, opakování vrací stejný rok, bez převzetí přístupů nebo financí", async (t) => {
  const { db, as, list } = await setup();
  t.after(() => db.close());
  const request = crypto.randomUUID();
  const open = (who: string, id: string = request) =>
    as<{ id: string }>(who, "select open_partner_year($1,$2) id", [next, id]);
  await assert.rejects(open(f.member), /ACCESS_DENIED/);
  const [{ id }] = await open(f.vojta);
  assert.equal((await open(f.vojta))[0].id, id);
  await assert.rejects(open(f.vojta, crypto.randomUUID()), /YEAR_EXISTS/);
  assert.deepEqual(
    (
      await db.query(
        "select user_id,role from edition_members where edition_id=$1",
        [id],
      )
    ).rows,
    [{ user_id: f.vojta, role: "admin" }],
  );
  assert.equal(
    (
      await db.query(
        "select * from svdt_finance.partner_grants where edition_id=$1",
        [id],
      )
    ).rows.length,
    0,
  );
  assert.ok(
    (await list(f.vojta, id)).every(
      (x) => !x.prospect && x.decision === "review",
    ),
  );
  await assert.rejects(list(f.member, id), /ACCESS_DENIED/);
});

test("ročníkový správce nemění zákaz celé akce, výstraha nemění rozpracované oslovení", async (t) => {
  const { db, as, change, list } = await setup();
  t.after(() => db.close());
  const set = (who: string, action: string, version: number) =>
    change(action, [{ id: org, version }], who, crypto.randomUUID(), f.edition);
  await assert.rejects(set(f.vlasta, "block", 0), /ACCESS_DENIED/);
  await set(f.vojta, "block", 0);
  const flag = async () =>
    (
      await as(
        f.reader,
        "select directory_blocked(p) as blocked,status from partner_prospects p where id=$1",
        [f.prospect],
      )
    )[0];
  assert.deepEqual(await flag(), { blocked: true, status: "potvrzen" });
  await assert.rejects(set(f.vlasta, "review", 1), /ACCESS_DENIED/);
  await set(f.vojta, "review", 1);
  assert.deepEqual(await flag(), { blocked: false, status: "potvrzen" });
  assert.equal((await list()).find((x) => x.id === org)?.decision, "review");
});
test("z posledního archivovaného roku lze založit nový bez odemčení archivu", async (t) => {
  const { db, as } = await setup();
  t.after(() => db.close());
  await db.exec("update editions set archived=true");
  const [created] = await as<{ id: string }>(
    f.vojta,
    "select open_partner_year($1,$2) id",
    [next, crypto.randomUUID()],
  );
  assert.deepEqual(
    (await db.query("select id from editions where not archived")).rows,
    [created],
  );
});

test("samotný starší podklad je dohledatelný jen s jednoznačnou akcí a oprávněním, přidání nepřenese peníze", async (t) => {
  const { db, change, list } = await setup();
  t.after(() => db.close());
  const id = crypto.randomUUID();
  await db.query(
    "insert into organizations(id,name) values($1,'Dřívější firma')",
    [id],
  );
  await db.query(
    "insert into partner_historical_records(organization_id,year,position,source_ref,cash_amount_czk) values($1,2024,'Partner','test',0)",
    [id],
  );
  assert.ok(!(await list()).some((x) => x.id === id));
  await db.query(
    "update partner_historical_records set source_event_id=(select event_id from editions where id=$2) where organization_id=$1",
    [id, next],
  );
  const found = (await list()).find((x) => x.id === id)!;
  assert.equal(found.years[0].cash, "0");
  assert.equal(found.years[0].cooperation, false);
  assert.ok(!(await list(f.member)).some((x) => x.id === id));
  await change("add", [{ id, version: 0, fallback: f.vojta }]);
  const current = (await list(f.member)).find((x) => x.id === id)!;
  assert.equal(current.years.length, 1);
  assert.equal(current.years[0].category, "");
  assert.equal(current.years[0].cash, null);
  assert.equal(current.status, "neosloven");
});
