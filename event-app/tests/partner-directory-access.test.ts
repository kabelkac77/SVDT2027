import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import type { Session } from "@supabase/supabase-js";
import {
  ledgerFixture as f,
  ledgerMigrations,
  paymentRecoveryMigration,
} from "./fixtures/partner-ledger-db";
import type { BudgetChange, BudgetItems } from "../src/lib/budget-items";
import { emptyPartner, partnerPayload, type PartnerInput } from "../src/lib/model";
import type { LedgerChange } from "../src/lib/partner-ledger";
import type { DirectoryEntry } from "../src/lib/partner-directory";
import { createSessionRecovery } from "../src/lib/session-recovery";

// Nezávislá kontrola čtení historie a finančních údajů Partnerů.
// Vše běží na fiktivních účtech v izolovaném PGlite. Čistá sada Partnerů se
// sestavuje z migračních souborů bez rozpočtu a bez změny sdílených fixture.

const manualBudgetMigration = "202612021000_manual_budget.sql";
const directoryMigration = "202612051500_partner_directory.sql";
const ownerPolicyMigration = "202612091410_partner_owner_policy.sql";
const directoryMigrations = [
  directoryMigration,
  ownerPolicyMigration,
  paymentRecoveryMigration,
];
const org = "70000000-0000-4000-8000-000000000001";
const other = "70000000-0000-4000-8000-000000000002";
const next = "20000000-0000-4000-8000-000000000003";
const otherEdition = "20000000-0000-4000-8000-000000000004";
const eventId = "60000000-0000-4000-8000-000000000001";
const otherEvent = "60000000-0000-4000-8000-000000000002";
const outsider = "10000000-0000-4000-8000-000000000005";
const archiveItem = "40000000-0000-4000-8000-000000000002";

type As = <T>(actor: string, sql: string, args?: unknown[]) => Promise<T[]>;

function* scalarValues(value: unknown): Generator<string | number | bigint> {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) yield* scalarValues(child);
  } else if (typeof value === "string" || typeof value === "number" || typeof value === "bigint") {
    yield value;
  }
}

function findSensitiveValues(response: unknown, markers: (string | number)[]) {
  const values = [...scalarValues(response)];
  return markers.filter((marker) =>
    typeof marker === "number"
      ? values.some((value) => String(value) === String(marker))
      : values.some((value) => typeof value === "string" && value.includes(marker)),
  );
}

const migration = (name: string) =>
  readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8");

async function build(withBudget = false) {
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
    const files = [
      ...ledgerMigrations.filter((file) => withBudget || file !== manualBudgetMigration),
      ...directoryMigrations,
    ];
    for (const file of files) await db.exec(await migration(file));
    await db.exec(`
      insert into auth.users values ('${f.vlasta}'), ('${f.vojta}'), ('${f.reader}'), ('${f.member}'), ('${outsider}');
      insert into events values ('${eventId}', 'Fiktivní SVDT');
      insert into editions (id,event_id,year,name,archived) values
        ('${f.edition}','${eventId}',2027,'Test 2027',false),
        ('${f.archive}','${eventId}',2026,'Test 2026',true);
      insert into edition_members values
        ('${f.edition}','${f.vlasta}','Vlasta','admin'),
        ('${f.edition}','${f.vojta}','Vojta','admin'),
        ('${f.edition}','${f.reader}','Čtenář','viewer'),
        ('${f.edition}','${f.member}','Člen','manager'),
        ('${f.archive}','${f.vojta}','Vojta','admin');
      insert into editions(id,event_id,year,name) values ('${next}','${eventId}',2028,'Test 2028');
      insert into edition_members select '${next}',user_id,display_name,role from edition_members
        where edition_id='${f.edition}' and user_id<>'${f.vlasta}';
      insert into edition_members values ('${next}','${outsider}','Nový','manager');
      insert into organizations(id,name) values ('${org}','${f.name}'), ('${other}','Jiná fiktivní firma');
      insert into partner_prospects(id,edition_id,organization_id,owner_id) values
        ('${f.prospect}','${f.edition}','${org}','${f.vlasta}'),
        ('${f.older}','${f.archive}','${org}','${f.vojta}'),
        ('${f.other}','${f.edition}','${other}','${f.vojta}');
      update partner_prospects set status='potvrzen' where id='${f.prospect}';
      insert into svdt_finance.partner_grants values
        ('${f.edition}','${f.vlasta}','owned','write'),
        ('${f.edition}','${f.vojta}','all_partners','write'),
        ('${f.edition}','${f.reader}','all_partners','read'),
        ('${f.archive}','${f.vojta}','all_partners','write');
      insert into svdt_finance.items(id,edition_id,prospect_id,confirmed_minor)
        values ('${f.item}','${f.edition}','${f.prospect}',3000000);
      insert into svdt_finance.invoices(id,item_id,reference,amount_minor,status,version)
        values ('${f.invoice}','${f.item}','TEST-01',9876500,'issued',1);
      insert into partner_historical_records(organization_id,year,cash_amount_czk,position,source_ref)
        values ('${org}',2024,123,'Hlavní','synthetic'),('${org}',2024,null,'Jiný podklad','synthetic-2');
    `);
  } catch (error) {
    await db.close();
    throw error;
  }
  const as: As = <T>(actor: string, sql: string, args: unknown[] = []) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [
        actor,
      ]);
      await tx.exec("set local role authenticated");
      return (await tx.query<T>(sql, args)).rows;
    });
  const asAnon = (sql: string) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      return (await tx.query(sql)).rows;
    });
  const list = async (actor: string, e = f.edition, only?: string) =>
    (
      await as<{ rows: DirectoryEntry[] }>(
        actor,
        "select partner_directory($1::uuid,$2::uuid) rows",
        [e, only ?? null],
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
  const write = async (
    actor: string,
    movement: LedgerChange,
    request: string = crypto.randomUUID(),
    e = f.edition,
    prospect = f.prospect,
  ) =>
    (
      await as<{ id: string }>(
        actor,
        "select save_partner_ledger($1,$2,$3,$4::jsonb) id",
        [e, prospect, request, JSON.stringify(movement)],
      )
    )[0].id;
  const count = async (sql: string, args: unknown[] = []) =>
    (await db.query<{ n: number }>(sql, args)).rows[0].n;
  return { db, as, asAnon, list, change, write, count };
}

const tables = [
  "events",
  "editions",
  "edition_members",
  "people",
  "organizations",
  "partner_prospects",
  "edition_partnerships",
  "partner_deliverables",
  "audit_log",
  "partner_historical_records",
];

// Všechny čtecí cesty, které klient nebo přímý volající může použít.
async function surfaces(
  as: As,
  actor: string,
  edition: string,
  prospects: string[],
) {
  const out: Record<string, unknown> = {};
  for (const table of tables)
    out[table] = await as(actor, `select * from ${table}`);
  out.ledger = await as(actor, "select * from partner_ledger($1)", [edition]);
  out.amounts = await as(actor, "select * from partner_amounts($1)", [edition]);
  out.invoices = await as(actor, "select * from partner_invoices($1)", [
    edition,
  ]);
  out.directory = await as(actor, "select partner_directory($1,null) d", [
    edition,
  ]);
  for (const prospect of prospects)
    out["details-" + prospect] = await as(
      actor,
      "select partner_ledger_details($1,$2) d",
      [edition, prospect],
    );
  return out;
}

const year = (rows: DirectoryEntry[], y: number, source = "edition") =>
  rows.find((x) => x.id === org)!.years.find(
    (v) => v.year === y && v.source === source,
  )!;

test("kontrola odpovědi rozpozná přesnou částku i text a přehlédne shodu uvnitř UUID či klíče", () => {
  const amount = 3000000;
  const note = "Fiktivní kontrolní poznámka";
  const markers = [amount, note];
  const unrelated = {
    id: f.prospect,
    [amount]: true,
    [note]: false,
    otherAmounts: [13000000, 13000000n, "13000000"],
  };
  assert.ok(unrelated.id.includes(String(amount)));
  assert.deepEqual(findSensitiveValues(unrelated, markers), []);

  for (const value of [amount, 3000000n, "3000000"]) {
    assert.deepEqual(findSensitiveValues({ unrelated, rows: [{ amount: value }] }, markers), [amount]);
  }
  assert.deepEqual(findSensitiveValues({ unrelated, note: `Předáno: ${note}` }, markers), [note]);
});

test("čistá sada Partnerů nemá rozpočtovou cestu a ve standardní sadě rozpočet nevrací pohyby partnerů", async (t) => {
  const clean = await build();
  t.after(() => clean.db.close());
  const absent = (
    await clean.db.query<{ fn: string | null; tbl: string | null }>(
      "select to_regprocedure('public.budget_items(uuid)')::text fn, to_regclass('svdt_finance.budget_grants')::text tbl",
    )
  ).rows[0];
  assert.deepEqual(absent, { fn: null, tbl: null });

  const std = await build(true);
  t.after(() => std.db.close());
  await std.write(f.vojta, {
    kind: "payment",
    amount_minor: 5550123,
    posted_on: "2027-04-01",
    note: "Fiktivní poznámka platby",
  });
  await std.write(f.vojta, {
    kind: "barter",
    amount_minor: 5550124,
    posted_on: "2027-04-01",
    note: "Fiktivní poznámka barteru",
  });
  const budget = async (actor: string) =>
    (await std.as<{ b: BudgetItems | null }>(
      actor, "select budget_items($1) b", [f.edition],
    ))[0].b;
  const manualItem: BudgetChange = {
    title: "Fiktivní ruční položka",
    direction: "expense",
    category: "",
    note: "",
    planned_minor: 74000,
    confirmed_minor: null,
  };
  const saveManual = (actor: string) =>
    std.as<{ id: string }>(
      actor,
      "select save_budget_item($1,null,0,$2,$3::jsonb) id",
      [f.edition, crypto.randomUUID(), JSON.stringify(manualItem)],
    );

  assert.equal(await budget(f.vojta), null);
  await assert.rejects(saveManual(f.vojta), /ACCESS_DENIED/);
  await std.db.query(
    "insert into svdt_finance.budget_grants values ($1,$2,'read'), ($1,$3,'write')",
    [f.edition, f.vojta, f.member],
  );
  assert.deepEqual(await budget(f.vojta), { can_write: false, items: [] });
  const [{ id }] = await saveManual(f.member);
  assert.deepEqual(await budget(f.vojta), {
    can_write: false, items: [{ ...manualItem, id, version: 1 }],
  });
  assert.deepEqual(
    await std.as(f.member, "select * from partner_ledger($1)", [f.edition]), [],
  );
  assert.equal(year(await std.list(f.member), 2027).finance, false);
  assert.equal(year(await std.list(f.vojta), 2027).cash, "5550123");
});

test("role anon a požadavek bez platné identity nevrací údaje ani nezapisuje", async (t) => {
  const { db, as, asAnon, write, change, count } = await build();
  t.after(() => db.close());
  await write(f.vojta, {
    kind: "payment",
    amount_minor: 5550123,
    posted_on: "2027-04-01",
    note: "Fiktivní poznámka platby",
  });
  const statements = [
    "select * from partner_prospects",
    "select * from audit_log",
    "select * from partner_historical_records",
    "select * from svdt_finance.movements",
    `select partner_directory('${f.edition}',null)`,
    `select * from partner_ledger('${f.edition}')`,
    `select partner_ledger_details('${f.edition}','${f.prospect}')`,
    `select * from partner_amounts('${f.edition}')`,
    `select * from partner_invoices('${f.edition}')`,
    `select partner_payment_receipt('${f.edition}','${f.prospect}','${f.vojta}','${crypto.randomUUID()}')`,
  ];
  for (const sql of statements)
    await assert.rejects(asAnon(sql), /permission denied/, sql);

  // Přihlášený token bez subjektu: čtení vrací prázdno nebo ACCESS_DENIED.
  for (const table of ["partner_prospects", "audit_log", "partner_historical_records"])
    assert.deepEqual(await as("", `select * from ${table}`), [], table);
  await assert.rejects(
    as("", "select partner_directory($1,null)", [f.edition]),
    /ACCESS_DENIED/,
  );
  assert.deepEqual(
    await as("", "select * from partner_ledger($1)", [f.edition]),
    [],
  );
  assert.deepEqual(
    await as("", "select partner_ledger_details($1,$2) d", [f.edition, f.prospect]),
    [{ d: null }],
  );
  await assert.rejects(
    write("", { kind: "payment", amount_minor: 1, posted_on: "2027-04-01", note: "" }),
    /ACCESS_DENIED/,
  );
  await assert.rejects(
    change("skip", [{ id: org, version: 0 }], ""),
    /ACCESS_DENIED/,
  );
  // Nevalidní identita selže hlasitě, nikdy nevrátí řádky.
  await assert.rejects(
    as("not-a-uuid", "select * from partner_prospects"),
    /invalid input syntax/,
  );
  assert.equal(await count("select count(*)::int n from svdt_finance.movements"), 1);
});

test("finanční rozsah se posuzuje v každém ročníku zvlášť a cizí identifikátor ročníku nic neprozradí", async (t) => {
  const { db, as, list, write } = await build();
  t.after(() => db.close());
  const detail = async (actor: string, e: string, p: string) =>
    (
      await as<{ d: { movements: unknown[] } | null }>(
        actor,
        "select partner_ledger_details($1,$2) d",
        [e, p],
      )
    )[0].d;
  const ledger = (actor: string, e: string) =>
    as<{ prospect_id: string }>(actor, "select * from partner_ledger($1)", [e]);
  await write(f.vojta, {
    kind: "payment",
    amount_minor: 1200000,
    posted_on: "2027-04-01",
    note: "Test",
  });
  await db.exec(`
    insert into svdt_finance.items(id,edition_id,prospect_id) values ('${archiveItem}','${f.archive}','${f.older}');
    insert into svdt_finance.movements(item_id,kind,posted_on,amount_minor,note) values
      ('${archiveItem}','payment','2026-05-01',500000,'Archiv'),
      ('${archiveItem}','barter','2026-05-02',null,'Archivní barter');
  `);

  // Záměna identifikátoru ročníku a prospektu vrací prázdno, ne cizí data.
  assert.equal(await detail(f.vojta, f.edition, f.older), null);
  assert.equal(await detail(f.vojta, f.archive, f.prospect), null);
  assert.equal((await detail(f.vojta, f.archive, f.older))?.movements.length, 2);
  assert.deepEqual(
    (await ledger(f.vojta, f.archive)).map((r) => r.prospect_id),
    [f.older],
  );
  assert.equal((await ledger(f.vojta, f.edition)).length, 2);

  const before = await list(f.vojta);
  assert.equal(year(before, 2027).cash, "1200000");
  assert.equal(year(before, 2026).finance, true);
  assert.equal(year(before, 2026).cash, "500000");
  assert.equal(year(before, 2026).cooperation, true);
  assert.deepEqual(year(before, 2026).barter, [
    { note: "Archivní barter", amount: null },
  ]);

  // Čtenář s finančním přístupem jen v letošním ročníku nevidí ani archivní rok.
  const reader = (await list(f.reader)).find((x) => x.id === org)!;
  assert.deepEqual(
    reader.years.map((y) => [y.year, y.source, y.finance]),
    [[2027, "edition", true]],
  );

  // Odebrání přístupu jen v archivním ročníku. Letošní rok a starší podklady zůstanou.
  await db.exec(
    `delete from svdt_finance.partner_grants where edition_id='${f.archive}' and user_id='${f.vojta}'`,
  );
  const after = await list(f.vojta);
  const archived = year(after, 2026);
  assert.equal(archived.finance, false);
  assert.equal(archived.cash, null);
  assert.deepEqual(archived.barter, []);
  // Příznak spolupráce nesmí prozradit skrytou platbu.
  assert.equal(archived.cooperation, false);
  assert.deepEqual(findSensitiveValues(after, ["Archivní barter", 500000]), []);
  assert.equal(year(after, 2027).cash, "1200000");
  assert.equal(await detail(f.vojta, f.archive, f.older), null);
  assert.deepEqual(await ledger(f.vojta, f.archive), []);
});

test("alternativní čtecí cesty nevracejí plateby, barter ani doklady bez finančního rozsahu", async (t) => {
  const { db, as, write } = await build();
  t.after(() => db.close());
  await write(f.vojta, {
    kind: "payment",
    amount_minor: 5550123,
    posted_on: "2027-04-01",
    note: "Fiktivní poznámka platby",
  });
  await write(f.vojta, {
    kind: "barter",
    amount_minor: 5550124,
    posted_on: "2027-04-01",
    note: "Fiktivní poznámka barteru",
  });
  await write(
    f.vojta,
    { kind: "payment", amount_minor: 2468013, posted_on: "2027-04-02", note: "Poznámka cizí platby" },
    crypto.randomUUID(),
    f.edition,
    f.other,
  );
  await write(
    f.vojta,
    { kind: "barter", amount_minor: null, posted_on: "2027-04-02", note: "Cizí barter ZZ" },
    crypto.randomUUID(),
    f.edition,
    f.other,
  );
  const ownSecrets = [5550123, 5550124, "Fiktivní poznámka barteru", "Fiktivní poznámka platby"];
  const foreignSecrets = [2468013, "Cizí barter ZZ", "Poznámka cizí platby"];
  const all = [...ownSecrets, ...foreignSecrets, 3000000, 9876500];
  const both = [f.prospect, f.other];

  // Pozitivní kontrola: účet s plným rozsahem tyto údaje skutečně vidí.
  const vojta = await surfaces(as, f.vojta, f.edition, both);
  assert.deepEqual(findSensitiveValues(vojta, all), all);

  // Negativní kontrola: manažer bez finančního přístupu nezíská nic žádnou cestou.
  const member = await surfaces(as, f.member, f.edition, both);
  assert.deepEqual(findSensitiveValues(member, all), []);
  assert.deepEqual(member.ledger, []);
  assert.deepEqual(member.amounts, []);
  assert.deepEqual(member.invoices, []);
  assert.deepEqual(member.partner_historical_records, []);
  assert.deepEqual(member["details-" + f.prospect], [{ d: null }]);
  const visibleProspects = member.partner_prospects as { id: string }[];
  assert.equal(visibleProspects.length, 2);
  assert.ok(visibleProspects.some(({ id }) => id === f.prospect));
  const memberNext = await as(f.member, "select partner_directory($1,null) d", [next]);
  assert.deepEqual(findSensitiveValues(memberNext, all), []);

  // Rozsah owned: vlastní partner ano, cizí partner nikde.
  const vlasta = await surfaces(as, f.vlasta, f.edition, both);
  assert.deepEqual(findSensitiveValues(vlasta, foreignSecrets), []);
  assert.deepEqual(findSensitiveValues(vlasta, ["Fiktivní poznámka barteru", 5550123]), ["Fiktivní poznámka barteru", 5550123]);
  assert.deepEqual(
    (vlasta.ledger as { prospect_id: string }[]).map((r) => r.prospect_id),
    [f.prospect],
  );
  assert.deepEqual(vlasta["details-" + f.other], [{ d: null }]);
  assert.equal((vlasta.amounts as unknown[]).length, 1);

  // Čtecí přístup nedovoluje zápis.
  await assert.rejects(
    write(f.reader, { kind: "payment", amount_minor: 1, posted_on: "2027-04-01", note: "x" }),
    /ACCESS_DENIED/,
  );
  assert.equal(
    (await db.query<{ n: number }>("select count(*)::int n from svdt_finance.movements")).rows[0].n,
    4,
  );

  // Soukromá schémata nejsou přímo čitelná.
  for (const table of [
    "svdt_finance.items",
    "svdt_finance.movements",
    "svdt_finance.allocations",
    "svdt_finance.invoices",
    "svdt_finance.ledger_changes",
    "svdt_finance.partner_grants",
    "svdt_finance.partner_amount_changes",
    "svdt_finance.invoice_changes",
    "svdt_partners.save_receipts",
    "svdt_partners.directory_state",
    "svdt_partners.directory_receipts",
  ])
    await assert.rejects(as(f.vojta, `select * from ${table}`), /permission denied/, table);
});

test("odebrání přístupu okamžitě zavře čtení, opětovné přidání nevrací finanční rozsah a opakování po změně role selže", async (t) => {
  const { db, as, list, write, change, count } = await build();
  t.after(() => db.close());
  await write(f.vojta, {
    kind: "barter",
    amount_minor: 5550124,
    posted_on: "2027-04-01",
    note: "Fiktivní poznámka barteru",
  });
  await db.exec(
    `insert into audit_log(edition_id,actor_id,entity,entity_id,action,new_data) values ('${f.edition}','${f.vojta}','partner','${f.prospect}','updated','{}')`,
  );
  const secrets = [5550124, "Fiktivní poznámka barteru"];
  const ledger = () => as(f.reader, "select * from partner_ledger($1)", [f.edition]);
  const detail = async () =>
    (await as<{ d: unknown }>(f.reader, "select partner_ledger_details($1,$2) d", [f.edition, f.prospect]))[0].d;

  assert.equal((await ledger()).length, 2);
  assert.notEqual(await detail(), null);
  assert.equal(year(await list(f.reader), 2027).finance, true);
  assert.equal((await as(f.reader, "select * from audit_log")).length, 1);

  await db.exec(`delete from edition_members where edition_id='${f.edition}' and user_id='${f.reader}'`);
  assert.deepEqual(await ledger(), []);
  assert.equal(await detail(), null);
  assert.deepEqual(await as(f.reader, "select * from partner_prospects"), []);
  assert.deepEqual(await as(f.reader, "select * from audit_log"), []);
  await assert.rejects(list(f.reader), /ACCESS_DENIED/);

  // Nové členství jako čtenář neobnoví dřívější finanční přístup.
  await db.exec(`insert into edition_members values ('${f.edition}','${f.reader}','Čtenář','viewer')`);
  assert.equal((await as(f.reader, "select * from partner_prospects")).length, 2);
  assert.deepEqual(await ledger(), []);
  assert.equal(await detail(), null);
  const again = await list(f.reader);
  assert.equal(year(again, 2027).finance, false);
  assert.deepEqual(findSensitiveValues(again, secrets), []);

  // Opakování se stejným požadavkem po snížení role na čtenáře neprojde.
  const rid = crypto.randomUUID();
  await change("skip", [{ id: org, version: 0 }], f.member, rid);
  await db.exec(`update edition_members set role='viewer' where edition_id='${next}' and user_id='${f.member}'`);
  await assert.rejects(change("skip", [{ id: org, version: 0 }], f.member, rid), /ACCESS_DENIED/);
  await assert.rejects(change("skip", [{ id: other, version: 0 }], f.member), /ACCESS_DENIED/);
  // Čtení zůstává čtenáři povoleno a vidí platné rozhodnutí.
  assert.equal((await list(f.member, next)).find((x) => x.id === org)?.decision, "skip");

  // Totéž po archivaci ročníku.
  const rid2 = crypto.randomUUID();
  await change("skip", [{ id: other, version: 0 }], f.vojta, rid2);
  await db.exec(`update editions set archived=true where id='${next}'`);
  await assert.rejects(change("skip", [{ id: other, version: 0 }], f.vojta, rid2), /EDITION_ARCHIVED/);
  assert.equal(await count("select count(*)::int n from svdt_partners.directory_receipts"), 2);
  assert.equal(await count("select count(*)::int n from audit_log where edition_id=$1", [next]), 2);
});

test("předání partnera, změna grantu a archivace mění přístup k historii i potvrzení platby", async (t) => {
  for (const withBudget of [false, true]) {
    await t.test(withBudget ? "Partneři s Rozpočtem" : "samostatní Partneři", async (t) => {
      const { db, as, list } = await build(withBudget);
      t.after(() => db.close());

      // Manažer s rozsahem vlastních partnerů potřebuje pro chráněné předání správce.
      await db.query(
        "update edition_members set role='manager' where edition_id=$1 and user_id=$2",
        [f.edition, f.vlasta],
      );
      const request = crypto.randomUUID();
      const payment = {
        kind: "payment",
        amount_minor: 415726,
        posted_on: "2027-04-04",
        note: "Fiktivní platba při předání firmy",
      } satisfies LedgerChange;
      const save = async (id = request) =>
        (await as<{ movement: string }>(
          f.vlasta,
          "select save_partner_payment_attempt($1,$2,$3,$4,$5::jsonb) movement",
          [f.edition, f.prospect, f.vlasta, id, JSON.stringify(payment)],
        ))[0].movement;
      const receipt = async (actor: string) =>
        (await as<{ movement: string | null }>(
          actor,
          "select partner_payment_receipt($1,$2,$3,$4) movement",
          [f.edition, f.prospect, actor, request],
        ))[0].movement;
      const history = async (actor: string) => year(await list(actor), 2027);
      const handover = async (actor: string, owner: string) => {
        const { rows: [row] } = await db.query<{
          id: string;
          version: number;
          organization_id: string;
          organization_version: number;
        }>(
          `select p.id,p.version,p.organization_id,o.version organization_version
           from partner_prospects p join organizations o on o.id=p.organization_id
           where p.id=$1`,
          [f.prospect],
        );
        const input: PartnerInput = {
          ...emptyPartner(),
          ...row,
          name: f.name,
          status: "potvrzen",
          owner_id: owner,
        };
        return as(actor, "select save_partner($1,$2::jsonb)", [
          f.edition,
          JSON.stringify({ ...partnerPayload(input, "edition"), request_id: crypto.randomUUID() }),
        ]);
      };

      assert.equal(await receipt(f.vlasta), null);
      const movement = await save();
      assert.equal(await receipt(f.vlasta), movement);
      assert.equal(await save(), movement);
      assert.equal((await history(f.vlasta)).cash, "415726");
      assert.equal((await history(f.vojta)).cash, "415726");
      assert.equal(await receipt(f.vojta), null);

      await assert.rejects(handover(f.vlasta, f.vojta), {
        code: "42501", message: "PARTNER_OWNER_ADMIN_REQUIRED",
      });
      assert.equal(await receipt(f.vlasta), movement);
      assert.equal((await history(f.vlasta)).finance, true);

      await handover(f.vojta, f.vojta);
      assert.equal((await history(f.vlasta)).finance, false);
      assert.equal((await history(f.vlasta)).cash, null);
      assert.equal((await history(f.vojta)).cash, "415726");
      assert.equal(await receipt(f.vojta), null);
      await assert.rejects(receipt(f.vlasta), /ACCESS_DENIED/);
      await assert.rejects(save(), /ACCESS_DENIED/);

      await handover(f.vojta, f.vlasta);
      assert.equal((await history(f.vlasta)).cash, "415726");
      assert.equal(await receipt(f.vlasta), movement);
      await db.query(
        "update svdt_finance.partner_grants set permission='read' where edition_id=$1 and user_id=$2",
        [f.edition, f.vlasta],
      );
      assert.equal((await history(f.vlasta)).cash, "415726");
      assert.equal(await receipt(f.vlasta), movement);
      await assert.rejects(save(), /ACCESS_DENIED/);

      await db.query(
        "update svdt_finance.partner_grants set permission='write' where edition_id=$1 and user_id=$2",
        [f.edition, f.vlasta],
      );
      await db.query("update editions set archived=true where id=$1", [f.edition]);
      assert.equal((await history(f.vlasta)).cash, "415726");
      assert.equal(await receipt(f.vlasta), movement);
      assert.equal(await save(), movement);
      await assert.rejects(save(crypto.randomUUID()), /EDITION_ARCHIVED/);

      const audit = await db.query(
        "select request_id, movement_id, actor_id from svdt_finance.ledger_changes",
      );
      assert.deepEqual(audit.rows, [{ request_id: request, movement_id: movement, actor_id: f.vlasta }]);
      assert.deepEqual(
        (await db.query("select id from svdt_finance.movements")).rows,
        [{ id: movement }],
      );
    });
  }
});

test("starší podklad vyžaduje správce s plným rozsahem ve zdrojovém ročníku", async (t) => {
  const { db, as, list } = await build();
  t.after(() => db.close());
  await db.exec(
    `insert into partner_historical_records(organization_id,year,cash_amount_czk,position,source_ref) values ('${org}',2026,77,'Archiv','synthetic-26')`,
  );
  const legacy = async (actor = f.vojta) =>
    (await list(actor))
      .find((x) => x.id === org)!
      .years.filter((y) => y.source === "legacy")
      .map((y) => `${y.year}:${y.cash}`)
      .sort();
  const direct = async () =>
    (
      await as<{ source_ref: string }>(
        f.vojta,
        "select source_ref from partner_historical_records order by source_ref",
      )
    ).map((r) => r.source_ref);

  assert.deepEqual(await legacy(), ["2024:12300", "2024:null", "2026:7700"]);
  assert.deepEqual(await direct(), ["synthetic", "synthetic-2", "synthetic-26"]);
  // Správce s omezeným rozsahem vlastních partnerů starší podklady nevidí.
  assert.deepEqual(await legacy(f.vlasta), []);

  // Rok 2026 má vlastní ročník, takže rozhoduje jeho přístup.
  await db.exec(
    `delete from svdt_finance.partner_grants where edition_id='${f.archive}' and user_id='${f.vojta}'`,
  );
  assert.deepEqual(await legacy(), ["2024:12300", "2024:null"]);
  assert.deepEqual(await direct(), ["synthetic", "synthetic-2"]);

  // Bez role správce se skryje i rok bez vlastního ročníku.
  await db.exec(
    `update edition_members set role='manager' where edition_id='${f.edition}' and user_id='${f.vojta}'`,
  );
  assert.deepEqual(await legacy(), []);
  assert.deepEqual(await direct(), []);
});

test("nejednoznačný původ staršího podkladu ho skryje a jiná akce ho nezíská", async (t) => {
  const { db, list } = await build();
  t.after(() => db.close());
  await db.exec(`
    insert into events values ('${otherEvent}','Jiná fiktivní akce');
    insert into editions(id,event_id,year,name) values ('${otherEdition}','${otherEvent}',2027,'Jiná 2027');
    insert into edition_members values ('${otherEdition}','${f.vlasta}','Vlasta','admin');
    insert into svdt_finance.partner_grants values ('${otherEdition}','${f.vlasta}','all_partners','write');
    insert into partner_prospects(edition_id,organization_id,owner_id) values ('${otherEdition}','${org}','${f.vlasta}');
  `);
  const legacy = async (actor: string, edition: string) =>
    (await list(actor, edition))
      .find((x) => x.id === org)!
      .years.filter((y) => y.source === "legacy")
      .map((y) => `${y.year}:${y.cash}`)
      .sort();
  // Firma je ve dvou akcích a podklad nemá výslovnou akci: skryje se všem.
  assert.deepEqual(await legacy(f.vojta, f.edition), []);
  assert.deepEqual(await legacy(f.vlasta, otherEdition), []);
  assert.ok((await list(f.vojta)).find((x) => x.id === org)!.years.length > 0);

  // Výslovná akce vrátí podklad jen správci této akce.
  await db.exec(`update partner_historical_records set source_event_id='${eventId}'`);
  assert.deepEqual(await legacy(f.vojta, f.edition), ["2024:12300", "2024:null"]);
  assert.deepEqual(await legacy(f.vlasta, otherEdition), []);
  assert.deepEqual(await legacy(f.vlasta, f.edition), []);
  // Stejná firma v jiné akci nesdílí finance ani ročníky této akce.
  const foreign = (await list(f.vlasta, otherEdition)).find((x) => x.id === org)!;
  assert.deepEqual(foreign.years.map((y) => y.year), [2027]);
});

test("člen jen nového ročníku nevidí firmy dřívějších ročníků a nic jim nezapíše", async (t) => {
  const { db, as, list, change, count } = await build();
  t.after(() => db.close());
  assert.deepEqual(await list(outsider, next), []);
  assert.deepEqual(await list(outsider, next, org), []);
  await assert.rejects(list(outsider, f.edition), /ACCESS_DENIED/);
  await assert.rejects(
    change("add", [{ id: org, version: 0, owner: null, fallback: outsider }], outsider),
    /ACCESS_DENIED/,
  );
  await assert.rejects(change("skip", [{ id: org, version: 0 }], outsider), /ACCESS_DENIED/);
  await assert.rejects(
    change("category", [{ id: org, version: 1, category: "x" }], outsider),
    /ACCESS_DENIED/,
  );
  assert.equal(await count("select count(*)::int n from svdt_partners.directory_state"), 0);
  assert.equal(await count("select count(*)::int n from svdt_partners.directory_receipts"), 0);
  assert.equal(await count("select count(*)::int n from audit_log"), 0);
  assert.equal(await count("select count(*)::int n from partner_prospects where edition_id=$1", [next]), 0);

  // Vypočtené pole trvalého označení se nedá vyvolat pro řádek z cizího ročníku.
  await change("block", [{ id: org, version: 0 }]);
  const blocked = async (actor: string, id: string) =>
    (
      await as<{ b: boolean }>(
        actor,
        "select public.directory_blocked(jsonb_populate_record(null::public.partner_prospects, jsonb_build_object('id', $1::text))) b",
        [id],
      )
    )[0].b;
  assert.equal(await blocked(f.vojta, f.prospect), true);
  assert.equal(await blocked(f.reader, f.prospect), true);
  assert.equal(await blocked(outsider, f.prospect), false);
  assert.equal(await blocked(f.vojta, "99999999-0000-4000-8000-000000000009"), false);
  // Čtenář označení nezmění.
  await assert.rejects(change("review", [{ id: org, version: 1 }], f.reader), /ACCESS_DENIED/);
});

test("audit čte jen člen příslušného ročníku a finanční zápisy do něj nic nepřidají", async (t) => {
  const { db, as, change, write, count } = await build();
  t.after(() => db.close());
  await change("skip", [{ id: org, version: 0 }]);
  await db.exec(
    `insert into audit_log(edition_id,actor_id,entity,entity_id,action,new_data) values ('${f.archive}','${f.vojta}','partner','${f.older}','updated','{"note":"archivní audit"}')`,
  );
  assert.deepEqual(
    await as(f.reader, "select edition_id,action from audit_log order by 1,2"),
    [{ edition_id: next, action: "skip" }],
  );
  assert.equal(
    (await as(f.reader, "select * from audit_log where edition_id=$1", [f.archive])).length,
    0,
  );
  assert.equal(
    (await as(f.vojta, "select * from audit_log where edition_id=$1", [f.archive])).length,
    1,
  );
  const before = await count("select count(*)::int n from audit_log");
  await write(f.vojta, { kind: "payment", amount_minor: 5550123, posted_on: "2027-04-01", note: "Fiktivní poznámka platby" });
  await write(f.vojta, { kind: "barter", amount_minor: 5550124, posted_on: "2027-04-01", note: "Fiktivní poznámka barteru" });
  assert.equal(await count("select count(*)::int n from audit_log"), before);
  const rows = await as(f.reader, "select * from audit_log");
  assert.deepEqual(findSensitiveValues(rows, [5550123, 5550124, "Fiktivní poznámka barteru", "Fiktivní poznámka platby"]), []);
});

test("přechod mezi účty a souběžná čtení nepřenášejí identitu ani rozsah", async (t) => {
  const { db, as, list, write } = await build();
  t.after(() => db.close());
  await write(f.vojta, { kind: "payment", amount_minor: 5550123, posted_on: "2027-04-01", note: "Fiktivní poznámka platby" });
  const first = await list(f.vojta);
  const [a, b, c] = await Promise.all([list(f.vojta), list(f.member), list(f.reader)]);
  assert.deepEqual(a, first);
  assert.ok(b.every((x) => x.years.every((y) => !y.finance && y.cash === null && y.barter.length === 0)));
  assert.deepEqual(findSensitiveValues(b, [5550123]), []);
  assert.equal(year(c, 2027).finance, true);
  // Střídání účtů ve stejné databázi nezmění výsledek původního účtu.
  assert.deepEqual(await list(f.vojta), first);
  await assert.rejects(list(outsider, f.edition), /ACCESS_DENIED/);
  assert.deepEqual(await list(f.vojta), first);
  // Po transakci nezůstane identita ani role volajícího.
  const identity = (
    await db.query<{ u: string | null; r: string }>("select auth.uid()::text u, current_user r")
  ).rows[0];
  assert.equal(identity.u, null);
  assert.notEqual(identity.r, "authenticated");
});

const base = "https://db.example.test";
const session = (user: string, token: string) =>
  ({ access_token: token, user: { id: user }, expires_at: 4102444800 }) as unknown as Session;
const expired = () =>
  Response.json({ code: "PGRST303", message: "JWT expired" }, { status: 401 });

test("opožděná odpověď po přepnutí účtu se neopakuje s novým přístupem", async () => {
  for (const rpc of ["partner_directory", "partner_payment_receipt"]) {
    const calls: string[] = [];
    let refreshes = 0;
    let release!: (response: Response) => void;
    const gate = new Promise<Response>((resolve) => {
      release = resolve;
    });
    const recovery = createSessionRecovery(
      (() => ({
        refreshSession: async () => {
          refreshes++;
          return { data: { session: null, user: null }, error: null };
        },
      })) as never,
      async (_input, init) => {
        calls.push(new Headers(init?.headers).get("Authorization") ?? "");
        return calls.length === 1 ? gate : Response.json([], { status: 200 });
      },
    );
    recovery.observe("SIGNED_IN", session(f.vojta, "token-a"));
    const fetcher = recovery.fetchFor(base);
    const pending = fetcher(`${base}/rest/v1/rpc/${rpc}`, {
      method: "POST",
      headers: { Authorization: "Bearer token-a" },
      body: "{}",
    });
    recovery.observe("SIGNED_IN", session(f.member, "token-b"));
    release(expired());
    const response = await pending;
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "SVDT_SESSION_RETRY");
    assert.deepEqual(calls, ["Bearer token-a"]);
    assert.equal(refreshes, 0);
  }
});

test("pozitivní kontrola: čtení stejného účtu se po obnově relace zopakuje jednou s novým tokenem", async () => {
  const calls: string[] = [];
  let refreshes = 0;
  const recovery = createSessionRecovery(
    (() => ({
      refreshSession: async () => {
        refreshes++;
        return { data: { session: session(f.vojta, "token-a2") }, error: null };
      },
    })) as never,
    async (_input, init) => {
      calls.push(new Headers(init?.headers).get("Authorization") ?? "");
      return calls.length === 1 ? expired() : Response.json([], { status: 200 });
    },
  );
  recovery.observe("SIGNED_IN", session(f.vojta, "token-a"));
  const response = await recovery.fetchFor(base)(
    `${base}/rest/v1/rpc/partner_directory`,
    { method: "POST", headers: { Authorization: "Bearer token-a" }, body: "{}" },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(calls, ["Bearer token-a", "Bearer token-a2"]);
  assert.equal(refreshes, 1);
});

test("zápis finančního údaje se po vypršení tokenu automaticky neopakuje", async () => {
  for (const rpc of ["save_partner_ledger", "save_partner_payment_attempt"]) {
    const calls: string[] = [];
    const recovery = createSessionRecovery(
      (() => ({
        refreshSession: async () => ({
          data: { session: session(f.vojta, "token-a2") },
          error: null,
        }),
      })) as never,
      async (_input, init) => {
        calls.push(new Headers(init?.headers).get("Authorization") ?? "");
        return expired();
      },
    );
    recovery.observe("SIGNED_IN", session(f.vojta, "token-a"));
    const response = await recovery.fetchFor(base)(
      `${base}/rest/v1/rpc/${rpc}`,
      { method: "POST", headers: { Authorization: "Bearer token-a" }, body: "{}" },
    );
    assert.equal(response.status, 400, rpc);
    const body = await response.json();
    assert.equal(body.code, "SVDT_SESSION_RETRY", rpc);
    assert.ok(String(body.message).includes("Uložení"), rpc);
    assert.deepEqual(calls, ["Bearer token-a"], rpc);
  }
});
