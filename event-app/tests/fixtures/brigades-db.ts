import { readFile } from "node:fs/promises";
import type { Brigades, BrigadeRequest } from "../../src/lib/brigades";
import {
  setupStaffingDatabase,
  staffingFixture as f,
} from "./crew-staffing-db";

export async function setupBrigadesDatabase() {
  const staffing = await setupStaffingDatabase();
  const { db, as } = staffing;
  try {
    for (const migration of [
      "202611291950_partner_amounts.sql",
      "202611300930_partner_invoices.sql",
      "202612011830_partner_ledger.sql",
      "202612021000_manual_budget.sql",
      "202612031000_crew_brigades.sql",
      "202612031100_crew_brigade_reconfirmation.sql",
    ])
      await db.exec(
        await readFile(
          new URL(`../../supabase/migrations/${migration}`, import.meta.url),
          "utf8",
        ),
      );
    await db.query(
      "insert into public.crew_brigade_organizers values ($1,$2,$3)",
      [f.edition, f.registration, f.lead],
    );
    const [anna] = (
      await db.query<{ person_id: string }>(
        "select person_id from crew_roster where id=$1",
        [staffing.anna.id],
      )
    ).rows;
    const [petr] = (
      await db.query<{ person_id: string }>(
        "select person_id from crew_roster where id=$1",
        [staffing.peer.id],
      )
    ).rows;
    const board = async (actor: string, edition = f.edition) =>
      (
        await as<{ value: Brigades | null }>(
          actor,
          "select crew_brigades_board($1) value",
          [edition],
        )
      )[0].value;
    const write = async (
      actor: string,
      kind: BrigadeRequest["kind"],
      term: string | null,
      change: object,
      edition = f.edition,
      request = crypto.randomUUID(),
    ) =>
      (
        await as<{ value: { id: string } }>(
          actor,
          "select write_crew_brigade($1,$2,$3,$4::jsonb,$5) value",
          [edition, term, kind, JSON.stringify(change), request],
        )
      )[0].value;
    const finance = async () =>
      (
        await db.query(
          `select (select jsonb_agg(to_jsonb(c) order by c.roster_id) from crew_compensation c) crew,
         (select count(*)::int from svdt_finance.items) items,
         (select count(*)::int from svdt_finance.movements) payments`,
        )
      ).rows[0];
    return {
      ...staffing,
      brigades: { board, write, finance },
      person: anna.person_id,
      colleague: petr.person_id,
    };
  } catch (error) {
    await db.close();
    throw error;
  }
}
