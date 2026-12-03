import {
  historicalAmount,
  statusLabel,
  statuses,
  type Data,
  type Prospect,
} from "./model";
import type { AmountIndex } from "./partner-amounts";
import { invoiceSummary, type InvoiceIndex } from "./partner-invoices";
import type { LedgerIndex } from "./partner-ledger";
export const partnerColumns = [
  ["name", "Partner"],
  ["next_contact", "Další krok"],
  ["status", "Stav"],
  ["invoice", "Fakturace"],
  ["confirmed", "Kč potvrzené"],
  ["estimate", "Kč odhad"],
  ["received", "Kč"],
  ["barter", "Bartr"],
  ["history", "Kč z 2025"],
  ["note", "Poznámka"],
  ["materials", "Logo / podklady"],
  ["kind", "Druh partnerství"],
  ["owner", "Owner"],
  ["contact", "Kontakt"],
  ["fulfillment", "Plnění"],
] as const;
export type PartnerSort = {
  column: (typeof partnerColumns)[number][0];
  direction: "asc" | "desc";
};
export type MultiSelection = string[] | null;
export const defaultPartnerStatuses = statuses.filter(
  (status) => status !== "zamítnut",
);
export function matchesSelection(
  selected: MultiSelection,
  value: string,
): boolean {
  return selected === null || selected.includes(value);
}
export function toggleSelection(
  selected: MultiSelection,
  value: string,
  options: string[],
): MultiSelection {
  const current = selected ?? options;
  const next = current.includes(value)
    ? current.filter((x) => x !== value)
    : [...current, value];
  return next.length === options.length &&
    options.every((x) => next.includes(x))
    ? null
    : next;
}
export function contactTerm(p: Prospect, today: string): string {
  if (!p.next_contact_on || p.status === "zamítnut" || p.status === "uzavřeno")
    return "none";
  return p.next_contact_on < today
    ? "overdue"
    : p.next_contact_on === today
      ? "today"
      : "upcoming";
}
const collator = new Intl.Collator("cs", {
  numeric: true,
  sensitivity: "base",
});
export function sortPartners(
  records: Prospect[],
  data: Data,
  sort: PartnerSort,
  amounts?: AmountIndex | null,
  invoices?: InvoiceIndex | null,
  ledger?: LedgerIndex | null,
): Prospect[] {
  function value(
    p: Prospect,
    column: PartnerSort["column"],
  ): string | number | null {
    const organization = data.organizations.find(
      (o) => o.id === p.organization_id,
    );
    switch (column) {
      case "name":
        return organization?.name || null;
      case "next_contact":
        return p.next_contact_on;
      case "status":
        return statusLabel(p.status);
      case "invoice":
        return invoiceSummary(invoices?.[p.id]);
      case "estimate":
        return amounts?.[p.id]?.planned_minor ?? null;
      case "confirmed":
        return amounts?.[p.id]?.confirmed_minor ?? null;
      case "received":
        return ledger?.[p.id]?.received_minor ?? null;
      case "barter":
        return ledger?.[p.id]?.barter_minor ?? null;
      case "history":
        return historicalAmount(
          data.partnerHistory.filter(
            (r) =>
              r.organization_id === p.organization_id &&
              r.year === 2025 &&
              r.event_name === "SVDT",
          ),
        );
      case "note":
        return p.internal_note || null;
      case "owner":
        return (
          data.members.find(
            (m) => m.edition_id === p.edition_id && m.user_id === p.owner_id,
          )?.display_name || null
        );
      case "contact": {
        const contact = data.people.find(
          (c) => c.id === organization?.primary_contact_id,
        );
        return contact
          ? [contact.name, contact.phone, contact.email]
              .filter(Boolean)
              .join(" ") || null
          : null;
      }
      case "fulfillment": {
        const partnership = data.partnerships.find(
          (s) => s.prospect_id === p.id,
        );
        const items = data.deliverables.filter(
          (d) => d.partnership_id === partnership?.id,
        );
        return items.length
          ? items.filter((d) => d.status === "splněno").length / items.length
          : null;
      }
      default:
        return null; // These visible columns have no stored value yet. Keep missing values last.
    }
  }
  return records.toSorted((a, b) => {
    const av = value(a, sort.column),
      bv = value(b, sort.column);
    if (av === null && bv !== null) return 1;
    if (bv === null && av !== null) return -1;
    const comparison =
      av === null || bv === null
        ? 0
        : typeof av === "number" && typeof bv === "number"
          ? av - bv
          : collator.compare(String(av), String(bv));
    return (
      comparison * (sort.direction === "asc" ? 1 : -1) ||
      collator.compare(
        String(value(a, "name") ?? ""),
        String(value(b, "name") ?? ""),
      ) ||
      a.id.localeCompare(b.id)
    );
  });
}
