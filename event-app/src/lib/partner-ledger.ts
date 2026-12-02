import type { SupabaseClient } from "@supabase/supabase-js";
import { czk } from "./finance";

export type LedgerSummary = {
  prospect_id: string;
  can_write: boolean;
  confirmed_minor: number | null;
  received_minor: number;
  barter_minor: number | null;
  unpriced_barters: number;
};
export type LedgerIndex = Record<string, LedgerSummary>;

export type Allocation = {
  invoice_id: string;
  amount_minor: number;
  version: number;
};

export type Movement = {
  id: string;
  kind: "payment" | "refund" | "barter";
  posted_on: string;
  amount_minor: number | null;
  note: string;
  reverses_id: string | null;
  available_minor: number | null;
  allocations: Allocation[];
};

export type LedgerInvoice = {
  id: string;
  reference: string;
  status: "issued" | "void";
  amount_minor: number | null;
  allocated_minor: number;
  remaining_minor: number | null;
};

export type LedgerDetails = {
  can_write: boolean;
  movements: Movement[];
  invoices: LedgerInvoice[];
};

type NewMovement = {
  posted_on: string;
  note: string;
};
export type LedgerChange =
  | (NewMovement & { kind: "payment"; amount_minor: number })
  | (NewMovement & { kind: "barter"; amount_minor: number | null })
  | (NewMovement & { kind: "refund"; amount_minor: number; payment_id: string })
  | ({ kind: "allocation"; amount_minor: number; payment_id: string } & Omit<
      Allocation,
      "amount_minor"
    >);

export function barterLabel(row: LedgerSummary) {
  const known = row.barter_minor === null ? "" : czk(row.barter_minor);
  if (!row.unpriced_barters) return known || "—";
  return known ? known + " + bez ocenění" : "Bez ocenění";
}

export async function readLedger(db: SupabaseClient, edition: string) {
  const rows: LedgerIndex = {};
  for (let from = 0; ;) {
    const { data, error, count, status } = await db
      .rpc("partner_ledger", { p_edition: edition }, { count: "exact" })
      .order("prospect_id")
      .range(from, from + 499);
    if (status === 401 || status === 403 || error?.code === "42501") return {};
    if (error || !Array.isArray(data)) return null;
    for (const row of data as LedgerSummary[]) rows[row.prospect_id] = row;
    from += data.length;
    if (!data.length || (count !== null ? from >= count : data.length < 500))
      return rows;
  }
}

export async function readLedgerDetails(
  db: SupabaseClient,
  edition: string,
  prospect: string,
) {
  const { data, error, status } = await db.rpc("partner_ledger_details", {
    p_edition: edition,
    p_prospect: prospect,
  });
  if (status === 401 || status === 403 || error?.code === "42501") return null;
  if (error) throw error;
  return data as LedgerDetails | null;
}

export async function writeLedger(
  db: SupabaseClient,
  edition: string,
  prospect: string,
  request: string,
  change: LedgerChange,
) {
  const { error } = await db.rpc("save_partner_ledger", {
    p_edition: edition,
    p_prospect: prospect,
    p_request: request,
    p_change: change,
  });
  if (error) throw error;
}
