import { readPartnerPages } from "./partner-pages";
import type { SupabaseClient } from "@supabase/supabase-js";

export type PartnerInvoice = {
  invoice_id: string;
  reference: string;
  issued_on: string | null;
  due_on: string | null;
  amount_minor: number | null;
  status: "issued" | "void";
  version: number;
};
export type InvoiceGroup = { can_write: boolean; documents: PartnerInvoice[] };
export type InvoiceIndex = Record<string, InvoiceGroup>;

export function invoiceSummary(group?: InvoiceGroup) {
  if (!group?.documents.length) return null;
  const [first, ...others] = group.documents;
  const status = first.status === "void" ? "Stornovaná" : "Vystavená";
  return (
    status +
    " · " +
    first.reference +
    (others.length ? " (+" + others.length + ")" : "")
  );
}

export async function readPartnerInvoices(
  db: SupabaseClient,
  edition: string,
): Promise<InvoiceIndex | null> {
  const rows = await readPartnerPages<
    PartnerInvoice & { prospect_id: string; can_write: boolean }
  >(
    (from, to) =>
      db
        .rpc("partner_invoices", { p_edition: edition }, { count: "exact" })
        .order("prospect_id")
        .order("issued_on", { ascending: false, nullsFirst: false })
        .order("invoice_id")
        .range(from, to),
    (row) =>
      row.prospect_id && (row.invoice_id === null || row.invoice_id)
        ? JSON.stringify([row.prospect_id, row.invoice_id])
        : "",
    true,
  );
  if (!rows) return null;
  const index: InvoiceIndex = {};
  for (const { prospect_id, can_write, ...document } of rows) {
    const group = (index[prospect_id] ??= { can_write, documents: [] });
    if (group.can_write !== can_write) return null;
    if (document.invoice_id) group.documents.push(document);
  }
  return index;
}

export type InvoiceChange = {
  p_edition: string;
  p_prospect: string;
  p_invoice: string;
  p_reference: string;
  p_issued_on: string | null;
  p_due_on: string | null;
  p_amount_minor: number | null;
  p_status: PartnerInvoice["status"];
  p_version: number;
  p_request: string;
};

export async function writePartnerInvoice(
  db: SupabaseClient,
  change: InvoiceChange,
) {
  const { error, status } = await db.rpc("save_partner_invoice", change);
  if (status === 401 || status === 403) throw { ...error, code: "42501" };
  if (error) throw error;
}
