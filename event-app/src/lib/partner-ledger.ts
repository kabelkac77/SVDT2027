import type { SupabaseClient } from "@supabase/supabase-js";
import { czk } from "./finance";
import { dateLabel } from "./model";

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

const ledgerAmountLimit = 100000000000;

// Ledger-only Czech amount in haléře; the shared Finance parser stays unchanged.
export function parseLedgerAmount(value: string, allowZero = false): number {
  const text = value.replace(/\s/g, " ").trim().replace(/ ?Kč$/i, "");
  const match = /^([0-9]{1,3}(?: [0-9]{3})+|[0-9]+)(?:[.,]([0-9]{1,2}))?$/.exec(
    text,
  );
  if (!match)
    throw Error(
      "Zadej částku v Kč, například 1 600,25. Tisíce odděl mezerou, haléře čárkou nebo tečkou (nejvýše dvě desetinná místa).",
    );
  const minor =
    Number(match[1].replace(/ /g, "")) * 100 +
    Number((match[2] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(minor) || minor > ledgerAmountLimit)
    throw Error("Částka je příliš vysoká.");
  if (!allowZero && minor === 0) throw Error("Zadej kladnou částku.");
  return minor;
}

export function ledgerAmountInput(minor: number) {
  const whole = Math.trunc(minor / 100);
  const cents = Math.abs(minor % 100);
  return cents ? `${whole},${String(cents).padStart(2, "0")}` : String(whole);
}

// Posted movements already happened: the date may not be after Prague today.
export function ledgerDateError(
  kind: "payment" | "refund" | "barter",
  date: string,
  today: string,
) {
  const parsed = new Date(date + "T00:00:00Z");
  if (
    !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  )
    return "Zadej platné datum.";
  if (date <= today) return "";
  const when =
    kind === "payment"
      ? "Platbu zapiš až po jejím přijetí"
      : kind === "refund"
        ? "Vratku zapiš až po jejím odeslání"
        : "Barter zapiš až po jeho převzetí";
  return `Datum nesmí být v budoucnosti. ${when}, nejpozději k dnešku (${dateLabel(today)}).`;
}

// Refunds are not allocations; an unknown remainder is never shown as zero.
export function paymentAllocationStatus(
  payment: Movement,
  movements: Movement[],
) {
  const allocated = payment.allocations.reduce(
    (sum, a) => sum + Math.max(a.amount_minor, 0),
    0,
  );
  const prefix = allocated ? `Přiřazeno ${czk(allocated)} · ` : "";
  const available = payment.available_minor;
  if (payment.amount_minor === null || available === null)
    return prefix + "Zbývá k přiřazení: neurčeno";
  if (available === 0 && allocated === payment.amount_minor)
    return "Celá platba přiřazena";
  const refunds = movements.filter(
    (m) => m.kind === "refund" && m.reverses_id === payment.id,
  );
  const refunded = refunds.reduce((sum, m) => sum + (m.amount_minor ?? 0), 0);
  if (
    available === 0 &&
    refunded > 0 &&
    refunds.every((m) => m.amount_minor !== null) &&
    allocated + refunded === payment.amount_minor
  )
    return `${prefix}Vráceno ${czk(refunded)} · nic dalšího k přiřazení`;
  return `${prefix}K přiřazení ${czk(available)}`;
}
