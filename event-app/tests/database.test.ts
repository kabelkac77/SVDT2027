import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const sql = await readFile(
  new URL("../supabase/migrations/202609280001_partners.sql", import.meta.url),
  "utf8",
);
const historySql = await readFile(
  new URL(
    "../supabase/migrations/202609290001_partner_history.sql",
    import.meta.url,
  ),
  "utf8",
);
const user = "00000000-0000-0000-0000-000000000001",
  viewer = "00000000-0000-0000-0000-000000000002",
  outsider = "00000000-0000-0000-0000-000000000003";
const event = "10000000-0000-0000-0000-000000000001",
  e1 = "20000000-0000-0000-0000-000000000001",
  e2 = "20000000-0000-0000-0000-000000000002";
async function setup() {
  const db = new PGlite();
  await db.exec(
    `create schema auth;create table auth.users(id uuid primary key);create role anon nologin;create role authenticated nologin;grant usage on schema public,auth to authenticated;create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;`,
  );
  await db.exec(sql);
  await db.exec(historySql);
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/202611291318_partner_write_scope.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.exec(
    `insert into auth.users values('${user}'),('${viewer}'),('${outsider}');insert into events(id,name) values('${event}','Test');insert into editions(id,event_id,year,name) values('${e1}','${event}',2027,'2027'),('${e2}','${event}',2028,'2028');insert into edition_members values('${e1}','${user}','Admin','admin'),('${e1}','${viewer}','Viewer','viewer'),('${e2}','${user}','Admin','admin');`,
  );
  return db;
}
async function as(db: PGlite, id: string) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
  await db.exec("set role authenticated");
}
const input = () => ({
  name: "Test partner",
  country_code: "CZ",
  registration_id: "00001234",
  website: "https://example.com",
  contact_name: "Kontakt",
  contact_email: "a@example.com",
  contact_phone: "",
  owner_id: user,
  status: "osloven",
  internal_note: "Secret",
  next_contact_on: "2027-01-02",
});
async function save(db: PGlite, p: object, e = e1) {
  return (
    await db.query<{ id: string }>("select save_partner($1,$2::jsonb) id", [
      e,
      JSON.stringify(p),
    ])
  ).rows[0].id;
}
async function editInput(db: PGlite, id: string) {
  const p = (
    await db.query<any>("select * from partner_prospects where id=$1", [id])
  ).rows[0];
  const o = (
    await db.query<any>("select * from organizations where id=$1", [
      p.organization_id,
    ])
  ).rows[0];
  return {
    ...input(),
    id,
    organization_id: o.id,
    version: p.version,
    organization_version: o.version,
    status: p.status,
  };
}

test("confirmation is idempotent; status corrections preserve partnership; stale save rolls back profile/contact", async () => {
  const db = await setup();
  try {
    await as(db, user);
    const id = await save(db, input());
    assert.equal(
      (await db.query("select * from edition_partnerships")).rows.length,
      0,
    );
    const old = await editInput(db, id);
    await save(db, { ...old, status: "potvrzen" });
    const partner = (await db.query<any>("select * from edition_partnerships"))
      .rows[0];
    await assert.rejects(
      () =>
        save(db, { ...old, name: "Stale name", contact_name: "Stale contact" }),
      /VERSION_CONFLICT/,
    );
    assert.equal(
      (await db.query<any>("select name from organizations")).rows[0].name,
      "Test partner",
    );
    assert.equal(
      (await db.query<any>("select name from people")).rows[0].name,
      "Kontakt",
    );
    await save(db, { ...(await editInput(db, id)), status: "zamítnut" });
    await save(db, { ...(await editInput(db, id)), status: "potvrzen" });
    assert.equal(
      (await db.query<any>("select id from edition_partnerships")).rows[0].id,
      partner.id,
    );
    assert.equal(
      (await db.query("select * from edition_partnerships")).rows.length,
      1,
    );
    assert.equal((await db.query("select * from audit_log")).rows.length, 4);
  } finally {
    await db.close();
  }
});

test("RLS denies outsiders; viewer cannot mutate; browser cannot write tables or audit", async () => {
  const db = await setup();
  try {
    await as(db, user);
    const id = await save(db, input());
    await as(db, outsider);
    for (const table of [
      "editions",
      "events",
      "edition_members",
      "organizations",
      "people",
      "partner_prospects",
      "edition_partnerships",
      "audit_log",
    ])
      assert.equal(
        (await db.query(`select * from ${table}`)).rows.length,
        0,
        table,
      );
    await assert.rejects(() => save(db, input()), /ACCESS_DENIED/);
    await as(db, viewer);
    assert.equal(
      (await db.query("select * from partner_prospects")).rows.length,
      1,
    );
    await assert.rejects(() => save(db, input()), /ACCESS_DENIED/);
    await as(db, user);
    await assert.rejects(
      () =>
        db.exec(
          `update partner_prospects set internal_note='tamper' where id='${id}'`,
        ),
      /permission denied/,
    );
    await assert.rejects(
      () => db.exec("delete from audit_log"),
      /permission denied/,
    );
    await db.exec("reset role;set role anon");
    await assert.rejects(() => save(db, input()), /permission denied/);
  } finally {
    await db.close();
  }
});

test("editions isolate state; global organization is reused; archive blocks writes; duplicates roll back", async () => {
  const db = await setup();
  try {
    await as(db, user);
    const id = await save(db, { ...input(), status: "potvrzen" });
    let current = await editInput(db, id);
    const { id: _, version: __, ...newEdition } = current;
    const p2 = await save(db, { ...newEdition, status: "osloven" }, e2);
    assert.equal(
      (await db.query("select * from organizations")).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query<any>(
          "select status from partner_prospects where id=$1",
          [p2],
        )
      ).rows[0].status,
      "osloven",
    );
    current = await editInput(db, id);
    await assert.rejects(() => save(db, { ...input() }), /duplicate key/);
    assert.equal((await db.query("select * from people")).rows.length, 1);
    await db.exec(
      `reset role;update editions set archived=true where id='${e1}'`,
    );
    await as(db, user);
    await assert.rejects(() => save(db, current), /EDITION_ARCHIVED/);
    assert.equal(
      (await db.query("select * from partner_prospects")).rows.length,
      2,
    );
  } finally {
    await db.close();
  }
});

test("deliverables validate edition, owner, status, URL and version; audit actor is authenticated identity", async () => {
  const db = await setup();
  try {
    await as(db, user);
    await assert.rejects(
      () => save(db, { ...input(), owner_id: viewer }),
      /INVALID_OWNER/,
    );
    const id = await save(db, { ...input(), status: "potvrzen" });
    const s = (await db.query<any>("select id from edition_partnerships"))
      .rows[0].id;
    const call = (payload: object, e = e1) =>
      db.query<any>("select save_deliverable($1,$2::jsonb) id", [
        e,
        JSON.stringify(payload),
      ]);
    const d = {
      partnership_id: s,
      title: "Logo",
      status: "nesplněno",
      evidence_url: "",
      due_on: "",
    };
    await assert.rejects(() => call(d, e2), /PARTNERSHIP_NOT_CONFIRMED/);
    await assert.rejects(
      () => call({ ...d, evidence_url: "javascript:alert(1)" }),
      /check constraint/,
    );
    const did = (await call(d)).rows[0].id;
    await call({
      ...d,
      id: did,
      version: 1,
      status: "splněno",
      evidence_url: "https://example.com/proof",
    });
    await assert.rejects(
      () => call({ ...d, id: did, version: 1 }),
      /VERSION_CONFLICT/,
    );
    await save(db, { ...(await editInput(db, id)), status: "zamítnut" });
    await assert.rejects(
      () => call({ ...d, id: did, version: 2 }),
      /PARTNERSHIP_NOT_CONFIRMED/,
    );
    const audit = (await db.query<any>("select * from audit_log")).rows;
    assert(audit.every((a) => a.actor_id === user));
    assert.equal(audit.length, 4);
  } finally {
    await db.close();
  }
});

test("uncontacted prospects and historical evidence stay separate; history is read-only and RLS protected", async () => {
  const db = await setup();
  try {
    await as(db, user);
    const id = await save(db, { ...input(), status: "neosloven" });
    const p = await editInput(db, id);
    assert.equal(
      (await db.query("select * from edition_partnerships")).rows.length,
      0,
    );
    await db.exec("reset role");
    await db.query(
      `insert into partner_historical_records(organization_id, year, cash_amount_czk, source_ref)
      values($1,2025,null,'fixture:1'),($1,2026,0,'fixture:2')`,
      [p.organization_id],
    );
    for (const identity of [user, viewer]) {
      await as(db, identity);
      const rows = (
        await db.query<{ cash_amount_czk: number | null }>(
          "select * from partner_historical_records order by year",
        )
      ).rows;
      assert.equal(rows.length, 2);
      assert.equal(rows[0].cash_amount_czk, null);
      assert.equal(Number(rows[1].cash_amount_czk), 0);
      await assert.rejects(
        () => db.exec("delete from partner_historical_records"),
        /permission denied/,
      );
    }
    await as(db, outsider);
    assert.equal(
      (await db.query("select * from partner_historical_records")).rows.length,
      0,
    );
    await db.exec("reset role;set role anon");
    await assert.rejects(
      () => db.exec("select * from partner_historical_records"),
      /permission denied/,
    );
    await as(db, user);
    await save(db, { ...p, status: "potvrzen" });
    await save(db, { ...(await editInput(db, id)), status: "neosloven" });
    assert.equal(
      (await db.query("select * from edition_partnerships")).rows.length,
      1,
    );
    await db.exec(
      `reset role;update editions set archived=true where id='${e1}'`,
    );
    await as(db, user);
    await assert.rejects(
      () => save(db, { ...p, version: 3 }),
      /EDITION_ARCHIVED/,
    );
  } finally {
    await db.close();
  }
});

test("partner edits in two editions keep profile and edition versions independent", async () => {
  const db = await setup();
  try {
    await as(db, user);
    const first = await save(db, input());
    const firstForm = await editInput(db, first);
    const second = await save(
      db,
      {
        ...input(),
        organization_id: firstForm.organization_id,
        organization_version: firstForm.organization_version,
      },
      e2,
    );
    const a = await editInput(db, first);
    const b = await editInput(db, second);
    const yearEdit = (form: typeof a, note: string) => ({
      scope: "edition",
      id: form.id,
      organization_id: form.organization_id,
      version: form.version,
      status: "potvrzen",
      owner_id: user,
      next_contact_on: "2027-03-01",
      internal_note: note,
    });
    const profile = {
      scope: "profile",
      id: first,
      organization_id: a.organization_id,
      organization_version: a.organization_version,
      name: a.name,
      country_code: a.country_code,
      registration_id: a.registration_id,
      website: a.website,
      contact_name: "Aktuální kontakt",
      contact_email: "",
      contact_phone: "",
    };
    await save(db, yearEdit(a, "První ročník"));
    await save(db, profile);
    await save(db, yearEdit(b, "Druhý ročník"), e2);
    await assert.rejects(
      () => save(db, yearEdit(a, "Zastaralá poznámka")),
      /VERSION_CONFLICT/,
    );
    await assert.rejects(
      () => save(db, { ...profile, contact_name: "Zastaralý kontakt" }),
      /VERSION_CONFLICT/,
    );
    const full = await editInput(db, first);
    await assert.rejects(
      () =>
        save(db, { ...full, contact_name: "Vrácená změna", owner_id: viewer }),
      /INVALID_OWNER/,
    );
    const rows = (
      await db.query<{ id: string; internal_note: string; version: number }>(
        "select id,internal_note,version from partner_prospects",
      )
    ).rows;
    assert.deepEqual(
      rows.find((row) => row.id === first),
      { id: first, internal_note: "První ročník", version: a.version + 1 },
    );
    assert.deepEqual(
      rows.find((row) => row.id === second),
      { id: second, internal_note: "Druhý ročník", version: b.version + 1 },
    );
    assert.deepEqual((await db.query("select name from people")).rows, [
      { name: "Aktuální kontakt" },
    ]);
    assert.deepEqual(
      (await db.query("select version from organizations")).rows,
      [{ version: a.organization_version + 1 }],
    );
    assert.equal(
      (await db.query("select id from edition_partnerships")).rows.length,
      2,
    );
    const audit = (
      await db.query<{ new_data: Record<string, unknown> }>(
        "select new_data from audit_log where action='updated'",
      )
    ).rows;
    assert.deepEqual(
      audit.map((row) => Object.keys(row.new_data).sort().join(",")).sort(),
      ["contact,organization", "prospect", "prospect"],
    );
    await as(db, viewer);
    await assert.rejects(
      () => save(db, yearEdit(a, "Cizí zápis")),
      /ACCESS_DENIED/,
    );
    await as(db, user);
    await assert.rejects(
      () => save(db, yearEdit(a, "Jiný ročník"), e2),
      /ACCESS_DENIED/,
    );
  } finally {
    await db.close();
  }
});

test("partner budget amounts require a scoped grant, preserve unknowns and commit one audit per request", async () => {
  const db = await setup();
  try {
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/202611291950_partner_amounts.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await as(db, user);
    const p = await save(db, input());
    const read = (year = e1) =>
      db.query<{
        planned_minor: number | null;
        confirmed_minor: number | null;
        version: number;
        can_write: boolean;
      }>(
        "select planned_minor::int,confirmed_minor::int,version,can_write from partner_amounts($1)",
        [year],
      );
    const write = (
      field: string,
      amount: number | null,
      version: number,
      request = crypto.randomUUID(),
    ) =>
      db.query<{ saved: number }>(
        "select save_partner_amount($1,$2,$3,$4,$5,$6) saved",
        [e1, p, field, amount, version, request],
      );
    assert.deepEqual((await read()).rows, []);
    await assert.rejects(() => write("planned_minor", 0, 0), /ACCESS_DENIED/);
    await db.exec("reset role");
    await db.query(
      "insert into svdt_finance.partner_grants values ($1,$2,'owned','write'),($1,$3,'all_partners','read')",
      [e1, user, viewer],
    );
    await as(db, user);
    assert.deepEqual((await read()).rows, [
      {
        planned_minor: null,
        confirmed_minor: null,
        version: 0,
        can_write: true,
      },
    ]);
    const request = crypto.randomUUID();
    assert.equal(
      (await write("planned_minor", 150050, 0, request)).rows[0].saved,
      1,
    );
    await write("confirmed_minor", 0, 1);
    assert.equal(
      (await write("planned_minor", 150050, 0, request)).rows[0].saved,
      1,
    );
    await assert.rejects(
      () => write("planned_minor", 1, 0, request),
      /REQUEST_REUSED/,
    );
    await assert.rejects(
      () => write("confirmed_minor", 10000, 1),
      /VERSION_CONFLICT/,
    );
    await assert.rejects(
      () => write("planned_minor", -1, 2),
      /INVALID_AMOUNT_CHANGE/,
    );
    assert.deepEqual((await read()).rows, [
      {
        planned_minor: 150050,
        confirmed_minor: 0,
        version: 2,
        can_write: true,
      },
    ]);
    await write("confirmed_minor", null, 2);
    await as(db, viewer);
    assert.deepEqual((await read()).rows, [
      {
        planned_minor: 150050,
        confirmed_minor: null,
        version: 3,
        can_write: false,
      },
    ]);
    await assert.rejects(() => write("confirmed_minor", 0, 3), /ACCESS_DENIED/);
    await assert.rejects(
      () => db.query("select * from svdt_finance.partner_amount_changes"),
      /permission denied/,
    );
    await db.exec("reset role");
    await db.query("update public.editions set archived=true where id=$1", [
      e1,
    ]);
    await as(db, user);
    assert.equal((await read()).rows[0].can_write, false);
    await assert.rejects(
      () => write("planned_minor", 1, 3),
      /EDITION_ARCHIVED/,
    );
    assert.deepEqual((await read(e2)).rows, []);
    await db.exec("reset role");
    await db.query(
      "update public.partner_prospects set owner_id=$1 where id=$2",
      [viewer, p],
    );
    await as(db, user);
    assert.deepEqual((await read()).rows, []);
    await assert.rejects(
      () => write("planned_minor", 150050, 0, request),
      /ACCESS_DENIED/,
    );
    await db.exec("reset role");
    assert.deepEqual(
      (
        await db.query(
          "select actor_id,old_minor::int,new_minor::int from svdt_finance.partner_amount_changes order by saved_version",
        )
      ).rows,
      [
        { actor_id: user, old_minor: null, new_minor: 150050 },
        { actor_id: user, old_minor: null, new_minor: 0 },
        { actor_id: user, old_minor: 0, new_minor: null },
      ],
    );
    assert.equal((await db.query("select id from audit_log")).rows.length, 1);
    assert.equal(
      (
        await db.query<{ version: number }>(
          "select version from partner_prospects",
        )
      ).rows[0].version,
      1,
    );
  } finally {
    await db.close();
  }
});

test("invoice-first partner income supports multiple documents, scoped access and independent amount versions", async () => {
  const db = await setup();
  try {
    for (const migration of [
      "202611291950_partner_amounts.sql",
      "202611300930_partner_invoices.sql",
    ]) {
      await db.exec(
        await readFile(
          new URL("../supabase/migrations/" + migration, import.meta.url),
          "utf8",
        ),
      );
    }
    await as(db, user);
    const prospect = await save(db, input());
    const invoice = crypto.randomUUID(),
      second = crypto.randomUUID(),
      request = crypto.randomUUID();
    const write = (
      id: string,
      ref: string,
      version = 0,
      status = "issued",
      amount: number | null = null,
      key = crypto.randomUUID(),
    ) =>
      db.query<{ version: number }>(
        "select save_partner_invoice($1,$2,$3,$4,'2027-01-01',null,$5,$6,$7,$8) as version",
        [e1, prospect, id, ref, amount, status, version, key],
      );
    const read = (edition = e1) =>
      db.query<{
        reference: string;
        amount_minor: number | null;
        status: string;
        version: number;
        can_write: boolean;
      }>(
        "select reference,amount_minor::int,status,version,can_write from partner_invoices($1) order by reference",
        [edition],
      );
    assert.deepEqual((await read()).rows, []);
    await assert.rejects(() => write(invoice, "F-01"), /ACCESS_DENIED/);
    await db.exec("reset role");
    await db.query(
      "insert into svdt_finance.partner_grants values ($1,$2,'owned','write'),($1,$3,'all_partners','read')",
      [e1, user, viewer],
    );
    await as(db, user);
    const firstWrite = () =>
      write(invoice, " F-01 ", 0, "issued", null, request);
    await firstWrite();
    await write(second, "F-02", 0, "issued", 0);
    await assert.rejects(
      () => write(crypto.randomUUID(), "f-01"),
      /INVOICE_DUPLICATE/,
    );
    await assert.rejects(
      () => write(invoice, "F-01", 0, "issued", 1, request),
      /REQUEST_REUSED/,
    );
    await assert.rejects(
      () => write(second, "F-02", 1, "issued", -1),
      /INVALID_INVOICE/,
    );
    assert.deepEqual(
      (
        await db.query(
          "select planned_minor,confirmed_minor,version from partner_amounts($1)",
          [e1],
        )
      ).rows,
      [{ planned_minor: null, confirmed_minor: null, version: 0 }],
    );
    await db.query(
      "select save_partner_amount($1,$2,'planned_minor',10000,0,$3)",
      [e1, prospect, crypto.randomUUID()],
    );
    await write(invoice, "F-01", 1, "void");
    assert.equal((await firstWrite()).rows[0].version, 1);
    await assert.rejects(() => write(invoice, "F-01", 1), /VERSION_CONFLICT/);
    await as(db, viewer);
    assert.deepEqual((await read()).rows, [
      {
        reference: "F-01",
        amount_minor: null,
        status: "void",
        version: 2,
        can_write: false,
      },
      {
        reference: "F-02",
        amount_minor: 0,
        status: "issued",
        version: 1,
        can_write: false,
      },
    ]);
    assert.deepEqual((await read(e2)).rows, []);
    await assert.rejects(() => write(invoice, "F-01", 2), /ACCESS_DENIED/);
    await assert.rejects(
      () => db.query("select * from svdt_finance.invoice_changes"),
      /permission denied/,
    );
    await db.exec("reset role");
    await db.query("update editions set archived=true where id=$1", [e1]);
    await as(db, user);
    assert.equal((await read()).rows[0].can_write, false);
    await assert.rejects(() => write(invoice, "F-01", 2), /EDITION_ARCHIVED/);
    await db.exec("reset role");
    await db.query("update partner_prospects set owner_id=$1 where id=$2", [
      viewer,
      prospect,
    ]);
    await as(db, user);
    assert.deepEqual((await read()).rows, []);
    await assert.rejects(firstWrite, /ACCESS_DENIED/);
    await db.exec("reset role");
    assert.deepEqual(
      (
        await db.query(
          "select actor_id,old_data->>'status' as before,new_data->>'status' as after from svdt_finance.invoice_changes where invoice_id=$1 order by (new_data->>'version')::int",
          [invoice],
        )
      ).rows,
      [
        { actor_id: user, before: null, after: "issued" },
        { actor_id: user, before: "issued", after: "void" },
      ],
    );
    assert.deepEqual(
      (
        await db.query(
          "select planned_minor::int,confirmed_minor,version from svdt_finance.items",
        )
      ).rows,
      [{ planned_minor: 10000, confirmed_minor: null, version: 1 }],
    );
    assert.equal(
      (await db.query("select 1 from svdt_finance.invoice_changes")).rows
        .length,
      3,
    );
    assert.equal((await db.query("select 1 from audit_log")).rows.length, 1);
  } finally {
    await db.close();
  }
});

test("partner status upgrade preserves old audit, scopes writes and retries, and keeps closed commitments and money", async () => {
  const db = await setup();
  const deliverable = (payload: object, edition = e1) =>
    db
      .query<{ id: string }>("select save_deliverable($1,$2::jsonb) id", [
        edition,
        JSON.stringify(payload),
      ])
      .then(({ rows }) => rows[0].id);
  const partnerAudit = (id: string) =>
    db
      .query<{ actor_id: string; old_data: unknown; new_data: unknown }>(
        "select actor_id, old_data, new_data from audit_log where entity_id=$1 order by created_at",
        [id],
      )
      .then(({ rows }) => rows);
  try {
    await as(db, user);
    const id = await save(db, { ...input(), status: "potvrzen" });
    const oldClient = await editInput(db, id);
    const otherYear = await save(
      db,
      { ...oldClient, id: undefined, status: "neosloven" },
      e2,
    );
    const partnership = (
      await db.query<{ id: string }>(
        "select id from edition_partnerships where prospect_id=$1",
        [id],
      )
    ).rows[0].id;
    const agreement = {
      partnership_id: partnership,
      title: "Testovací banner",
      status: "v řešení",
    };
    const agreementId = await deliverable(agreement);
    const before = await partnerAudit(id);
    const legacyAtV1 = await editInput(db, id);

    await db.exec("reset role");
    for (const migration of [
      "202611291950_partner_amounts.sql",
      "202611300930_partner_invoices.sql",
      "202612011520_partner_statuses.sql",
    ]) {
      await db.exec(
        await readFile(
          new URL("../supabase/migrations/" + migration, import.meta.url),
          "utf8",
        ),
      );
    }
    await db.query(
      "insert into svdt_finance.partner_grants values ($1,$2,'all_partners','write')",
      [e1, user],
    );
    await as(db, user);
    assert.deepEqual(await partnerAudit(id), before);
    await db.query(
      "select save_partner_amount($1,$2,'confirmed_minor',3000000,0,$3)",
      [e1, id, crypto.randomUUID()],
    );
    const invoice = crypto.randomUUID();
    await db.query(
      "select save_partner_invoice($1,$2,$3,'TEST-V1',null,null,1200000,'issued',0,$4)",
      [e1, id, invoice, crypto.randomUUID()],
    );
    const finance = () =>
      db
        .query(
          "select a.confirmed_minor, a.version, i.invoice_id, i.amount_minor, i.status from partner_amounts($1) a join partner_invoices($1) i using (prospect_id)",
          [e1],
        )
        .then(({ rows }) => rows);
    const beforeFinance = await finance();
    assert.equal(beforeFinance.length, 1);

    const close = {
      ...legacyAtV1,
      scope: "edition",
      status: "uzavřeno",
      next_step: "Vyžádat fotku",
      next_contact_on: "",
      request_id: crypto.randomUUID(),
    };
    assert.equal(await save(db, close), id);
    assert.equal(await save(db, close), id);
    await assert.rejects(
      () => save(db, { ...close, status: "řeší se" }),
      /REQUEST_REUSED/,
    );
    await assert.rejects(() => save(db, legacyAtV1), /VERSION_CONFLICT/);
    const freshClosed = await editInput(db, id);
    await assert.rejects(
      () => save(db, { ...freshClosed, status: "potvrzen" }),
      /PARTNER_CLIENT_OUTDATED/,
    );
    assert.equal((await partnerAudit(id)).length, 2);
    assert.equal((await editInput(db, id)).status, "uzavřeno");
    assert.equal((await editInput(db, otherYear)).status, "neosloven");
    assert.deepEqual(await finance(), beforeFinance);

    await assert.rejects(
      () => deliverable({ ...agreement, title: "Nový závazek" }),
      /PARTNERSHIP_CLOSED/,
    );
    await assert.rejects(
      () =>
        deliverable({
          ...agreement,
          id: agreementId,
          version: 1,
          title: "Jiný závazek",
        }),
      /PARTNERSHIP_CLOSED/,
    );
    assert.equal(
      await deliverable({
        ...agreement,
        id: agreementId,
        version: 1,
        status: "splněno",
        evidence_url: "https://example.com/banner",
      }),
      agreementId,
    );
    await assert.rejects(
      () => deliverable({ ...agreement, id: agreementId, version: 1 }),
      /VERSION_CONFLICT/,
    );

    await as(db, viewer);
    assert.equal((await editInput(db, id)).status, "uzavřeno");
    await assert.rejects(
      () => save(db, { ...close, version: freshClosed.version }),
      /ACCESS_DENIED/,
    );
    await assert.rejects(
      () => deliverable({ ...agreement, id: agreementId, version: 2 }),
      /ACCESS_DENIED/,
    );
    await assert.rejects(
      () => db.query("select * from svdt_partners.save_receipts"),
      /permission denied/,
    );

    await as(db, user);
    await save(db, {
      ...freshClosed,
      status: "potvrzen",
      next_contact_on: "",
      request_id: crypto.randomUUID(),
    });
    assert.ok(await deliverable({ ...agreement, title: "Nový závazek" }));
    const current = await editInput(db, id);
    await save(db, {
      ...current,
      internal_note: "Starší klient nad původním stavem",
      next_contact_on: "",
    });
    const rows = await db.query(
      "select next_step, next_contact_on from partner_prospects where id=$1",
      [id],
    );
    assert.deepEqual(rows.rows, [
      { next_step: "Vyžádat fotku", next_contact_on: null },
    ]);
    assert.deepEqual(await finance(), beforeFinance);
    await db.exec("reset role");
    await db.query("update editions set archived=true where id=$1", [e1]);
    await as(db, user);
    await assert.rejects(() => save(db, close), /EDITION_ARCHIVED/);
    await assert.rejects(
      () => deliverable({ ...agreement, id: agreementId, version: 2 }),
      /EDITION_ARCHIVED/,
    );
    const audit = await partnerAudit(id);
    assert.equal(audit.length, 4);
    assert.ok(audit.every((row) => row.actor_id === user));
  } finally {
    await db.close();
  }
});
