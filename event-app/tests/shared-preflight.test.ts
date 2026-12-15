import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const script = await readFile(
  new URL("../supabase/preflight-readonly.sql", import.meta.url),
  "utf8",
);
const deploymentPlan = JSON.parse(await readFile(
  new URL("../../event-app-zadani/shared-deployment-plan.json", import.meta.url),
  "utf8",
)) as { migrations: { name: string }[] };
function resultSets(result: any[]) {
  return result.map((r) => r.rows).filter((rows) => rows?.length);
}
async function setup() {
  const db = new PGlite();
  await db.exec(
    `create schema auth;create table auth.users(id uuid primary key,email text);create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;grant usage on schema public,auth to authenticated;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`,
  );
  for (const { name } of deploymentPlan.migrations)
    await db.exec(
      await readFile(
        new URL("../supabase/migrations/" + name, import.meta.url),
        "utf8",
      ),
    );
  await db.exec(
    `insert into events(id,name) values('10000000-0000-0000-0000-000000000001','PRIVATE-SYNTHETIC-EVENT');insert into auth.users values('00000000-0000-0000-0000-000000000001','PRIVATE-SYNTHETIC-EMAIL');`,
  );
  return db;
}

const APPLICATION_SCHEMAS = ["public", "svdt_partners", "svdt_finance"];
const PLATFORM_SCHEMAS = ["auth", "storage"];

type InventoryRow = {
  name: string;
  scope: "application" | "platform";
  present: unknown;
};

function inventoryRows(sets: any[][]): InventoryRow[] {
  const candidates = sets.filter((rows) =>
    rows.every(
      (r: any) =>
        r !== null &&
        typeof r === "object" &&
        typeof r.name === "string" &&
        (r.scope === "application" || r.scope === "platform") &&
        "present" in r,
    ),
  );
  assert.equal(
    candidates.length,
    1,
    "výstup kontroly musí obsahovat právě jednu sadu inventáře (name, scope, present)",
  );
  return candidates[0] as InventoryRow[];
}

async function catalogTables(db: PGlite): Promise<string[]> {
  const { rows } = await db.query<{ name: string }>(
    `select n.nspname || '.' || c.relname as name
       from pg_catalog.pg_class c
       join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p')
        and n.nspname = any($1::text[])`,
    [APPLICATION_SCHEMAS],
  );
  return rows.map((r) => r.name);
}

function verifyInventory(actual: string[], listed: string[]): void {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const name of listed) (seen.has(name) ? repeated : seen).add(name);
  const actualSet = new Set(actual);
  const problems = (
    [
      ["V inventáři chybí", actual.filter((n) => !seen.has(n))],
      ["V inventáři přebývá", [...seen].filter((n) => !actualSet.has(n))],
      ["V inventáři se opakuje", [...repeated]],
    ] as const
  )
    .filter(([, names]) => names.length)
    .map(([label, names]) => `${label}: ${[...names].sort().join(", ")}`);
  if (problems.length) throw new Error(problems.join("\n"));
}

async function checkRestoreInventory(db: PGlite): Promise<InventoryRow[]> {
  const rows = inventoryRows(resultSets(await db.exec(script)));
  verifyInventory(
    await catalogTables(db),
    rows.filter((r) => r.scope === "application").map((r) => r.name),
  );
  return rows;
}

test("catalog preflight reports absent objects on an empty database without assuming an applied migration", async () => {
  const db = new PGlite();
  try {
    const rows = resultSets(await db.exec(script));
    assert.equal(rows[0][0].transaction_read_only, "on");
    const tables = rows.find((r) =>
      r.some((x: any) => x.name === "public.crew_roster"),
    )!;
    assert.ok(tables.every((r: any) => r.present === false));
    const functions = rows.find((r) =>
      r.some((x: any) => x.signature?.includes("crew_write")),
    )!;
    assert.ok(functions.every((r: any) => r.present === false));
    assert.deepEqual(rows.flat().find((r) => r.trigger_name), {
      trigger_name: "crew_shift_reconfirm_after_time_change",
      present: false,
      fires_on_normal_writes: null,
    });
  } finally {
    await db.close();
  }
});
test("catalog preflight checks RLS and RPC permissions without reading or changing business rows", async () => {
  const db = await setup();
  try {
    const before = await db.query("select * from events");
    const result = await db.exec(script);
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE-SYNTHETIC/);
    const rows = resultSets(result);
    const tables = rows.find((r) =>
      r.some((x: any) => x.name === "public.crew_roster"),
    )!;
    for (const name of [
      "public.crew_roster",
      "public.crew_shifts",
      "public.crew_shift_assignments",
      "public.crew_shift_leads",
      "public.crew_shift_audit",
      "public.crew_brigades",
      "public.crew_brigade_participants",
      "public.crew_brigade_organizers",
      "public.crew_brigade_audit",
      "svdt_finance.budget_grants",
      "svdt_finance.movements",
      "public.operations_registrations",
      "public.crew_transfer_packages",
      "public.crew_transfer_links",
      "public.crew_import_approvals",
      "public.crew_import_revocations",
      "public.crew_import_requests",
      "public.crew_import_source_rows",
    ]) {
      const row = tables.find((r: any) => r.name === name);
      assert.equal(row.present, true);
      assert.equal(row.rls_enabled, true);
      assert.equal(row.authenticated_direct_mutation, false);
      assert.equal(row.anon_table_access, false);
    }
    const rpc = rows.find((r) =>
      r.some((x: any) => x.signature?.includes("crew_write")),
    )!;
    for (const name of [
      "crew_role", "crew_write", "operations_write", "crew_staffing",
      "crew_shift_names", "write_crew_staffing", "crew_brigades_board",
      "write_crew_brigade", "partner_amounts", "save_partner_amount",
      "partner_invoices", "save_partner_invoice", "partner_ledger",
      "partner_ledger_details", "save_partner_ledger", "partner_payment_receipt",
      "save_partner_payment_attempt", "budget_items", "save_budget_item",
    ]) {
      const row = rpc.find((r: { signature: string }) =>
        r.signature.startsWith(`public.${name}(`),
      );
      assert.equal(row?.present, true, name);
      assert.equal(row.authenticated_execute, true);
      assert.equal(row.anon_execute, false);
      assert.equal(row.public_execute, false);
    }
    assert.deepEqual(rows.flat().find((r) => r.trigger_name), {
      trigger_name: "crew_shift_reconfirm_after_time_change",
      present: true,
      fires_on_normal_writes: true,
    });
    for (const row of rpc.filter(
      (r: any) =>
        r.signature.includes("crew_transfer_") &&
        !r.signature.includes("target_snapshot") &&
        !r.signature.includes("history_"),
    )) {
      assert.equal(row.authenticated_execute, false);
      assert.equal(row.anon_execute, false);
      assert.equal(row.public_execute, false);
    }
    for (const row of rpc.filter((r: any) =>
      r.signature.includes("crew_import_"),
    )) {
      assert.equal(row.present, true);
      assert.equal(
        row.authenticated_execute,
        /crew_import_(target_preview|apply)\(/.test(row.signature),
      );
      assert.equal(row.anon_execute, false);
      assert.equal(row.public_execute, false);
    }
    for (const row of rpc.filter((r: any) =>
      r.signature.includes("crew_transfer_history_"),
    )) {
      assert.equal(row.present, true);
      assert.equal(row.authenticated_execute, true);
      assert.equal(row.anon_execute, false);
      assert.equal(row.public_execute, false);
    }
    const targetRpc = rpc.find((r: any) =>
      r.signature.includes("crew_transfer_target_snapshot"),
    );
    assert.equal(targetRpc.authenticated_execute, true);
    assert.equal(targetRpc.anon_execute, false);
    assert.equal(targetRpc.public_execute, false);
    assert.deepEqual(
      (await db.query("select * from events")).rows,
      before.rows,
    );
    assert.equal(
      (
        await db.query<any>(
          "select current_setting('transaction_read_only') value",
        )
      ).rows[0].value,
      "off",
    );
  } finally {
    await db.close();
  }
});
test("read-only diagnostics also work for an unprivileged authenticated role without elevating it", async () => {
  const db = await setup();
  try {
    await db.exec("set role authenticated");
    const result = await db.exec(script);
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE-SYNTHETIC/);
    assert.equal(
      (await db.query<any>("select current_user value")).rows[0].value,
      "authenticated",
    );
    assert.equal(
      (
        await db.query<any>(
          "select count(*)::integer n from public.crew_roster",
        )
      ).rows[0].n,
      0,
    );
  } finally {
    await db.close();
  }
});
test("restore inventory lists exactly the application tables present in the catalog after all planned migrations", async () => {
  const db = await setup();
  try {
    const rows = await checkRestoreInventory(db);
    for (const row of rows) {
      if (row.scope === "application") {
        assert.equal(row.present, true, row.name);
      } else {
        assert.ok(
          PLATFORM_SCHEMAS.includes(row.name.split(".")[0]),
          `Platformní položka mimo Auth a Storage: ${row.name}`,
        );
      }
    }
  } finally {
    await db.close();
  }
});
test("restore inventory check fails and names new synthetic tables omitted from the inventory", async () => {
  const db = await setup();
  try {
    await db.exec(
      `create table public.zz_synthetic_untracked_table(id integer primary key);
       create table svdt_finance.zz_synthetic_untracked_partitioned(id integer not null) partition by range (id);`,
    );
    await assert.rejects(checkRestoreInventory(db), {
      message:
        "V inventáři chybí: public.zz_synthetic_untracked_table, svdt_finance.zz_synthetic_untracked_partitioned",
    });
  } finally {
    await db.close();
  }
});
test("restore inventory check reports missing, extra and duplicate entries by table name only", () => {
  assert.throws(
    () =>
      verifyInventory(
        ["public.synthetic_a", "public.synthetic_b", "svdt_partners.synthetic_c"],
        [
          "public.synthetic_a",
          "public.synthetic_a",
          "svdt_partners.synthetic_c",
          "svdt_finance.synthetic_gone",
        ],
      ),
    {
      message: [
        "V inventáři chybí: public.synthetic_b",
        "V inventáři přebývá: svdt_finance.synthetic_gone",
        "V inventáři se opakuje: public.synthetic_a",
      ].join("\n"),
    },
  );
  assert.doesNotThrow(() =>
    verifyInventory(["public.synthetic_a"], ["public.synthetic_a"]),
  );
});
