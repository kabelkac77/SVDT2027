import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import type { Staffing } from "../../src/lib/crew-staffing";

const uid = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const staffingFixture = {
  admin: uid(1),
  otherAdmin: uid(2),
  lead: uid(3),
  member: uid(4),
  outsider: uid(5),
  edition: uid(10),
  archive: uid(11),
  next: uid(12),
  event: uid(20),
  registration: uid(30),
  vip: uid(31),
  name: "Fiktivní Anna",
  peer: "Fiktivní Petr",
  privateName: "Fiktivní člověk VIP",
};

export async function setupStaffingDatabase() {
  const db = new PGlite();
  const f = staffingFixture;
  const as = <T>(actor: string, sql: string, args: unknown[] = []) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        actor,
      ]);
      await tx.exec("set local role authenticated");
      return (await tx.query<T>(sql, args)).rows;
    });
  const crew = async (
    actor: string,
    kind: string,
    payload: object,
    edition = f.edition,
    request = crypto.randomUUID(),
  ) =>
    (
      await as<{ value: { id: string; version: number } }>(
        actor,
        "select crew_write($1,$2,$3::jsonb,$4) value",
        [edition, kind, JSON.stringify(payload), request],
      )
    )[0].value;
  try {
    await db.exec(`
      create schema auth;
      create table auth.users(id uuid primary key,email text);
      create role anon nologin;
      create role authenticated nologin;
      grant usage on schema public,auth to authenticated;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
    `);
    for (const migration of [
      "202609280001_partners.sql",
      "202609290001_partner_history.sql",
      "202611020001_crew.sql",
      "202611020002_operations.sql",
      "202612021300_crew_staffing.sql",
      "202612021400_crew_shift_reconfirmation.sql",
    ]) {
      await db.exec(
        await readFile(
          new URL(`../../supabase/migrations/${migration}`, import.meta.url),
          "utf8",
        ),
      );
    }
    await db.exec(`
      insert into auth.users values
        ('${f.admin}', 'admin@example.invalid'), ('${f.otherAdmin}', 'other-admin@example.invalid'),
        ('${f.lead}', 'lead@example.invalid'), ('${f.member}', 'member@example.invalid'),
        ('${f.outsider}', 'outside@example.invalid');
      insert into events(id,name) values ('${f.event}','Fiktivní SVDT');
      insert into editions(id,event_id,year,name,archived) values
        ('${f.edition}','${f.event}',2027,'Fiktivní ročník',false),
        ('${f.archive}','${f.event}',2026,'Fiktivní archiv',true),
        ('${f.next}','${f.event}',2028,'Fiktivní další ročník',false);
      insert into edition_members values
        ('${f.edition}','${f.admin}','Vojta','admin'),
        ('${f.edition}','${f.otherAdmin}','Vlasta','admin'),
        ('${f.archive}','${f.admin}','Vojta','admin'),
        ('${f.next}','${f.otherAdmin}','Vlasta','admin');
      insert into crew_members values
        ('${f.edition}','${f.lead}','member',true,false,1),
        ('${f.edition}','${f.member}','member',true,false,1);
    `);
    for (const [id, name] of [
      [f.registration, "Registrace"],
      [f.vip, "VIP"],
    ]) {
      await crew(f.admin, "category", { id, version: 0, name });
    }
    const anna = await crew(f.admin, "roster", {
      version: 0,
      category_id: f.registration,
      kind: "person",
      linked_user_id: f.member,
      name: f.name,
      status: "confirmed",
      term: "Loňská domluva",
    });
    const peer = await crew(f.admin, "roster", {
      version: 0,
      category_id: f.registration,
      kind: "person",
      name: f.peer,
    });
    const visitor = await crew(f.admin, "roster", {
      version: 0,
      category_id: f.vip,
      kind: "person",
      name: f.privateName,
    });
    await crew(f.admin, "compensation", {
      id: anna.id,
      version: 0,
      agreed: 499900,
      merch: "Soukromá odměna",
    });
    await db.query("insert into public.crew_shift_leads values ($1,$2,$3)", [
      f.edition,
      f.registration,
      f.lead,
    ]);

    const board = async (actor: string, edition = f.edition) =>
      (
        await as<{ value: Staffing | null }>(
          actor,
          "select crew_staffing($1) value",
          [edition],
        )
      )[0].value;
    const names = async (actor: string, shift: string, edition = f.edition) =>
      (
        await as<{ value: string[] }>(
          actor,
          "select crew_shift_names($1,$2) value",
          [edition, shift],
        )
      )[0].value;
    const write = async (
      actor: string,
      kind: string,
      change: object,
      edition = f.edition,
      request = crypto.randomUUID(),
    ) =>
      (
        await as<{ value: { id: string; version: number } }>(
          actor,
          "select write_crew_staffing($1,$2,$3::jsonb,$4) value",
          [edition, kind, JSON.stringify(change), request],
        )
      )[0].value;
    return { db, as, crew, board, names, write, anna, peer, visitor };
  } catch (error) {
    await db.close();
    throw error;
  }
}
