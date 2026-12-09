import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ledgerFixture as f, setupLedgerDatabase } from "./fixtures/partner-ledger-db";
import {
  emptyPartner,
  message,
  partnerPayload,
  type PartnerInput,
  type Status,
} from "../src/lib/model";

const extraAdmin = "10000000-0000-4000-8000-000000000005";

type Row = {
  id: string;
  organization_id: string;
  owner_id: string;
  version: number;
  internal_note: string | null;
  status: Status;
  next_contact_on: string | null;
  next_step: string;
};

async function setup() {
  const ctx = await setupLedgerDatabase();
  try {
    await ctx.db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/202612091410_partner_owner_policy.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await ctx.db.exec(`
      insert into auth.users values ('${extraAdmin}');
      insert into edition_members values
        ('${f.edition}','${extraAdmin}','Další správce','admin'),
        ('${f.archive}','${f.member}','Správce archivu','admin');
    `);
  } catch (error) {
    await ctx.db.close();
    throw error;
  }
  const row = async (id: string) =>
    (
      await ctx.db.query<Row>(
        `select id, organization_id, owner_id, version, internal_note, status,
                next_contact_on::text, next_step
         from public.partner_prospects where id = $1`,
        [id],
      )
    ).rows[0];
  const audits = async (id: string) =>
    (
      await ctx.db.query<{ n: number }>(
        "select count(*)::int n from public.audit_log where entity_id = $1",
        [id],
      )
    ).rows[0].n;
  // The one standard application operation: the save_partner RPC with the client payload.
  const save = async (actor: string, current: Row, changes: Partial<PartnerInput>) => {
    const input: PartnerInput = {
      ...emptyPartner(),
      id: current.id,
      organization_id: current.organization_id,
      version: current.version,
      owner_id: current.owner_id,
      status: current.status,
      internal_note: current.internal_note ?? "",
      next_contact_on: current.next_contact_on ?? "",
      next_step: current.next_step,
      ...changes,
    };
    const payload = {
      ...partnerPayload(input, "edition"),
      request_id: crypto.randomUUID(),
    };
    return ctx.as<{ id: string }>(
      actor,
      "select save_partner($1,$2::jsonb) id",
      [f.edition, JSON.stringify(payload)],
    );
  };
  return { ...ctx, row, audits, save };
}

test("admin of another edition cannot confirm a protected transfer in this edition", async () => {
  const t = await setup();
  try {
    const before = await t.row(f.prospect);
    const auditBefore = await t.audits(f.prospect);
    await assert.rejects(
      t.save(f.member, before, { owner_id: f.vojta }),
      (error: unknown) => {
        const e = error as { message?: string; code?: string };
        assert.match(e.message ?? "", /PARTNER_OWNER_ADMIN_REQUIRED/);
        assert.equal(e.code, "42501");
        assert.match(message(error), /správce ročníku/);
        return true;
      },
    );
    assert.deepEqual(await t.row(f.prospect), before);
    assert.equal(await t.audits(f.prospect), auditBefore);
  } finally {
    await t.db.close();
  }
});

test("assignment into an owner-scoped grant also requires edition admin", async () => {
  const t = await setup();
  try {
    const before = await t.row(f.other);
    await assert.rejects(t.save(f.member, before, { owner_id: f.vlasta }), {
      message: "PARTNER_OWNER_ADMIN_REQUIRED",
      code: "42501",
    });
    assert.deepEqual(await t.row(f.other), before);
  } finally {
    await t.db.close();
  }
});

test("edition admin can confirm the owner change", async () => {
  const t = await setup();
  try {
    const before = await t.row(f.prospect);
    await t.save(f.vojta, before, { owner_id: f.vojta });
    const after = await t.row(f.prospect);
    assert.equal(after.owner_id, f.vojta);
    assert.ok(after.version > before.version);
  } finally {
    await t.db.close();
  }
});

test("saving an unrelated field without changing the owner is not restricted", async () => {
  const t = await setup();
  try {
    const before = await t.row(f.prospect);
    await t.save(f.member, before, { internal_note: "Nová poznámka" });
    const after = await t.row(f.prospect);
    assert.equal(after.owner_id, before.owner_id);
    assert.equal(after.internal_note, "Nová poznámka");
    assert.ok(after.version > before.version);
  } finally {
    await t.db.close();
  }
});

test("ordinary handover outside the restricted grant follows existing roles", async () => {
  const t = await setup();
  try {
    const before = await t.row(f.other);
    assert.equal(before.owner_id, f.vojta);
    await t.save(f.member, before, { owner_id: extraAdmin });
    assert.equal((await t.row(f.other)).owner_id, extraAdmin);
  } finally {
    await t.db.close();
  }
});
