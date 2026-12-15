import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import type { BudgetChange, BudgetItems } from "../../src/lib/budget-items";
import type {
  LedgerChange,
  LedgerDetails,
  LedgerSummary,
} from "../../src/lib/partner-ledger";

export const ledgerMigrations = [
  "202609280001_partners.sql",
  "202609290001_partner_history.sql",
  "202611291318_partner_write_scope.sql",
  "202611291950_partner_amounts.sql",
  "202611300930_partner_invoices.sql",
  "202612011520_partner_statuses.sql",
  "202612011830_partner_ledger.sql",
  "202612021000_manual_budget.sql",
];

export const paymentRecoveryMigration = "202612151200_partner_payment_recovery.sql";

export const ledgerFixture = {
  vlasta: "10000000-0000-4000-8000-000000000001",
  vojta: "10000000-0000-4000-8000-000000000002",
  reader: "10000000-0000-4000-8000-000000000003",
  member: "10000000-0000-4000-8000-000000000004",
  edition: "20000000-0000-4000-8000-000000000001",
  archive: "20000000-0000-4000-8000-000000000002",
  prospect: "30000000-0000-4000-8000-000000000001",
  older: "30000000-0000-4000-8000-000000000002",
  other: "30000000-0000-4000-8000-000000000003",
  item: "40000000-0000-4000-8000-000000000001",
  invoice: "50000000-0000-4000-8000-000000000001",
  invoice2: "50000000-0000-4000-8000-000000000002",
  name: "Fiktivní Horský servis",
};

export async function setupLedgerDatabase() {
  const db = new PGlite();
  const f = ledgerFixture;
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
    for (const migration of [...ledgerMigrations, paymentRecoveryMigration]) {
      await db.exec(
        await readFile(
          new URL(`../../supabase/migrations/${migration}`, import.meta.url),
          "utf8",
        ),
      );
    }
    await db.exec(`
      insert into auth.users values ('${f.vlasta}'), ('${f.vojta}'), ('${f.reader}'), ('${f.member}');
      insert into events values ('60000000-0000-4000-8000-000000000001', 'Fiktivní SVDT');
      insert into editions (id,event_id,year,name,archived) values
        ('${f.edition}','60000000-0000-4000-8000-000000000001',2027,'Test 2027',false),
        ('${f.archive}','60000000-0000-4000-8000-000000000001',2026,'Test 2026',true);
      insert into edition_members values
        ('${f.edition}','${f.vlasta}','Vlasta','admin'),
        ('${f.edition}','${f.vojta}','Vojta','admin'),
        ('${f.edition}','${f.reader}','Čtenář','viewer'),
        ('${f.edition}','${f.member}','Člen','manager'),
        ('${f.archive}','${f.vojta}','Vojta','admin');
      insert into organizations(id,name) values
        ('70000000-0000-4000-8000-000000000001','${f.name}'),
        ('70000000-0000-4000-8000-000000000002','Jiná fiktivní firma');
      insert into partner_prospects(id,edition_id,organization_id,owner_id) values
        ('${f.prospect}','${f.edition}','70000000-0000-4000-8000-000000000001','${f.vlasta}'),
        ('${f.older}','${f.archive}','70000000-0000-4000-8000-000000000001','${f.vojta}'),
        ('${f.other}','${f.edition}','70000000-0000-4000-8000-000000000002','${f.vojta}');
      insert into svdt_finance.partner_grants values
        ('${f.edition}','${f.vlasta}','owned','write'),
        ('${f.edition}','${f.vojta}','all_partners','write'),
        ('${f.edition}','${f.reader}','all_partners','read'),
        ('${f.archive}','${f.vojta}','all_partners','write');
      insert into svdt_finance.items(id,edition_id,prospect_id,confirmed_minor)
        values ('${f.item}','${f.edition}','${f.prospect}',3000000);
      insert into svdt_finance.invoices (id,item_id,reference,amount_minor,status,version) values
        ('${f.invoice}','${f.item}','TEST-01',2000000,'issued',1),
        ('${f.invoice2}','${f.item}','TEST-02',1000000,'issued',1);
    `);
  } catch (error) {
    await db.close();
    throw error;
  }

  const as = <T>(actor: string, sql: string, args: unknown[] = []) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [
        actor,
      ]);
      await tx.exec("set local role authenticated");
      return (await tx.query<T>(sql, args)).rows;
    });
  const read = (actor: string, edition = f.edition) =>
    as<LedgerSummary>(actor, "select * from partner_ledger($1)", [edition]);
  const details = async (
    actor: string,
    edition = f.edition,
    prospect = f.prospect,
  ) =>
    (
      await as<{ details: LedgerDetails | null }>(
        actor,
        "select partner_ledger_details($1,$2) details",
        [edition, prospect],
      )
    )[0].details;
  const write = async (
    actor: string,
    change: LedgerChange,
    request = crypto.randomUUID(),
    edition = f.edition,
    prospect = f.prospect,
  ) =>
    (
      await as<{ id: string }>(
        actor,
        "select save_partner_ledger($1,$2,$3,$4::jsonb) id",
        [edition, prospect, request, JSON.stringify(change)],
      )
    )[0].id;

  const budget = async (actor: string, edition = f.edition) =>
    (
      await as<{ budget: BudgetItems | null }>(
        actor,
        "select budget_items($1) budget",
        [edition],
      )
    )[0].budget;
  const saveBudget = async (
    actor: string,
    change: BudgetChange,
    {
      id = null,
      version = 0,
      request = crypto.randomUUID(),
      edition = f.edition,
    }: {
      id?: string | null;
      version?: number;
      request?: string;
      edition?: string;
    } = {},
  ) =>
    (
      await as<{ id: string }>(
        actor,
        "select save_budget_item($1,$2,$3,$4,$5::jsonb) id",
        [edition, id, version, request, JSON.stringify(change)],
      )
    )[0].id;

  return { db, as, read, details, write, budget, saveBudget };
}
