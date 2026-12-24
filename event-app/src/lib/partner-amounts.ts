import { readPartnerPages } from "./partner-pages";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Data } from "./model";
import { money, readFinance } from "./finance";

export type AmountField = "planned_minor" | "confirmed_minor";
export type PartnerAmounts = {
  prospect_id: string;
  planned_minor: number | null;
  confirmed_minor: number | null;
  version: number;
  can_write: boolean;
};
export type AmountIndex = Record<string, PartnerAmounts>;
export type AmountChange = {
  p_edition: string;
  p_prospect: string;
  p_field: AmountField;
  p_minor: number | null;
  p_version: number;
  p_request: string;
};

export function parsePartnerAmount(text: string) {
  return text.trim() === "" ? null : money(text);
}
export async function readPartnerAmounts(
  db: SupabaseClient,
  edition: string,
): Promise<AmountIndex | null> {
  const rows = await readPartnerPages<PartnerAmounts>(
    (from, to) =>
      db
        .rpc("partner_amounts", { p_edition: edition }, { count: "exact" })
        .order("prospect_id")
        .range(from, to),
    (row) => row.prospect_id,
  );
  if (!rows) return null;
  return Object.fromEntries(rows.map((row) => [row.prospect_id, row]));
}
export async function writePartnerAmount(
  db: SupabaseClient,
  change: AmountChange,
) {
  const result = await db.rpc("save_partner_amount", change);
  if (result.error) throw result.error;
}
export function demoPartnerAmounts(data: Data): AmountIndex {
  const { items } = readFinance();
  const index: AmountIndex = {};
  for (const prospect of data.prospects) {
    const income = items.filter(
      (i) =>
        i.edition_id === prospect.edition_id &&
        i.organization_id === prospect.organization_id &&
        i.direction === "income",
    );
    index[prospect.id] = {
      prospect_id: prospect.id,
      planned_minor: income.length
        ? income.reduce((sum, i) => sum + i.planned, 0)
        : null,
      confirmed_minor:
        income.length && income.every((i) => i.actual !== null)
          ? income.reduce((sum, i) => sum + (i.actual ?? 0), 0)
          : null,
      version: 0,
      can_write: false,
    };
  }
  return index;
}
