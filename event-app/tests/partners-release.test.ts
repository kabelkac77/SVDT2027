import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { ledgerMigrations, paymentRecoveryMigration } from "./fixtures/partner-ledger-db";

test("Partners release needs neither Crew nor manual budget. Verify catalog check and old-client limits", async () => {
  const db = new PGlite();
  try {
    const sql = await readFile(
      new URL("../supabase/partners-preflight-readonly.sql", import.meta.url),
      "utf8",
    );
    type Report = {
      chybi_tabulky: string[];
      chybi_funkce: string[];
      bez_rls: string[];
      anonym_tabulky: string[];
      primy_zapis: string[];
      anonym_funkce: string[];
      bez_spusteni_pro_prihlasene: string[];
      ochrana_prirazeni_partneru: boolean;
      ochrana_stare_verze: boolean;
      sloupec_dalsi_krok: boolean;
      obe_role: boolean;
    };
    const check = () =>
      db.transaction(async (tx) => {
        await tx.exec("set transaction read only");
        const result = await tx.query<{ kontrola_partneru: Report }>(sql);
        assert.equal(result.rows.length, 1);
        return result.rows[0].kontrola_partneru;
      });
    const empty = await check();
    assert.equal(empty.obe_role, false);
    assert.equal(empty.ochrana_prirazeni_partneru, false);
    assert.equal(empty.chybi_funkce.length, 15);
    await db.exec(`create schema auth; create table auth.users(id uuid primary key);
 create role authenticated; create role anon;
 grant usage on schema public,auth to authenticated;
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;`);
    const files = [
      ...ledgerMigrations.filter((name) => name.includes("_partner")),
      "202612051500_partner_directory.sql",
      "202612091410_partner_owner_policy.sql",
      paymentRecoveryMigration,
    ];
    assert.equal(files.length, 10);
    async function migrate(name: string) {
      await db.exec(
        await readFile(
          new URL("../supabase/migrations/" + name, import.meta.url),
          "utf8",
        ),
      );
    }
    for (const file of files.slice(0, 2)) await migrate(file);
    const oldSchema = await check();
    assert.equal(oldSchema.chybi_funkce.length, 13);
    assert.equal(oldSchema.sloupec_dalsi_krok, false);
    const user = randomUUID(),
      event = randomUUID(),
      year = randomUUID();
    await db.exec(`insert into auth.users values ('${user}');
 insert into events values ('${event}','Test');
 insert into editions values ('${year}','${event}',2027,'Test',false);
 insert into edition_members values ('${year}','${user}','Správce','admin');`);
    const save = (payload: object) =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
          user,
        ]);
        await tx.exec("set local role authenticated");
        return (
          await tx.query<{ id: string }>(
            "select public.save_partner($1,$2::jsonb) as id",
            [year, JSON.stringify(payload)],
          )
        ).rows[0].id;
      });
    const original = {
      name: "Fiktivní kontrola",
      country_code: "CZ",
      registration_id: "",
      website: "",
      contact_name: "",
      contact_email: "",
      contact_phone: "",
      owner_id: user,
      status: "osloven",
      internal_note: "Před změnou",
      next_contact_on: "",
    };
    const id = await save(original);
    for (const file of files.slice(2, -2)) await migrate(file);
    assert.equal((await check()).ochrana_prirazeni_partneru, false);
    await migrate(files[files.length - 2]);
    assert.deepEqual((await check()).chybi_funkce, [
      "public.partner_payment_receipt(uuid,uuid,uuid,uuid)",
      "public.save_partner_payment_attempt(uuid,uuid,uuid,uuid,jsonb)",
    ]);
    await migrate(files[files.length - 1]);
    const ready = await check();
    assert.equal(ready.ochrana_prirazeni_partneru, true);
    assert.ok(
      ready.obe_role && ready.sloupec_dalsi_krok && ready.ochrana_stare_verze,
    );
    for (const list of [
      ready.chybi_tabulky,
      ready.chybi_funkce,
      ready.bez_rls,
      ready.anonym_tabulky,
      ready.primy_zapis,
      ready.anonym_funkce,
      ready.bez_spusteni_pro_prihlasene,
    ])
      assert.deepEqual(list, []);
    const row = async () =>
      (
        await db.query<{
          version: number;
          organization_id: string;
          organization_version: number;
          status: string;
          internal_note: string;
          next_step: string;
        }>(
          "select p.*,o.version organization_version from partner_prospects p join organizations o on o.id=p.organization_id where p.id=$1",
          [id],
        )
      ).rows[0];
    const legacy = async () => {
      const p = await row();
      return {
        ...original,
        id,
        version: p.version,
        organization_id: p.organization_id,
        organization_version: p.organization_version,
        status: p.status,
      };
    };
    assert.equal((await row()).internal_note, original.internal_note);
    const stale = await legacy();
    const current = async (status: string) => ({
      ...(await legacy()),
      status,
      scope: "edition",
      request_id: randomUUID(),
      next_step: "Dohodnout termín",
    });
    const update = await current("osloven");
    await save(update);
    await save(update);
    assert.equal((await row()).version, stale.version + 1);
    await assert.rejects(save(stale), /VERSION_CONFLICT/);
    await save({ ...(await legacy()), internal_note: "Starší formulář" });
    assert.equal((await row()).next_step, update.next_step);
    for (const status of ["řeší se", "uzavřeno"]) {
      await save(await current(status));
      const before = await row();
      await assert.rejects(
        save({ ...(await legacy()), status: "osloven" }),
        /PARTNER_CLIENT_OUTDATED/,
      );
      assert.deepEqual(await row(), before);
    }
  } finally {
    await db.close();
  }
});
