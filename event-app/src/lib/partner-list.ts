import {
  historicalAmount,
  normalized,
  statusLabel,
  statuses,
  todayPrague,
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
// Main table columns: existing sort keys plus the step and the agreed amount.
export const partnerMainColumns = [
  ["name", "Partner"],
  ["status", "Stav"],
  ["owner", "Odpovídá"],
  ["step", "Další krok"],
  ["next_contact", "Termín"],
  ["note", "Poznámka"],
  ["fulfillment", "Plnění"],
  ["agreement", "Dohoda"],
  ["received", "Přijato"],
  ["barter", "Barter"],
] as const;
export type PartnerSort = {
  column:
    (typeof partnerColumns)[number][0] | (typeof partnerMainColumns)[number][0];
  direction: "asc" | "desc";
};
export type MultiSelection = string[] | null;
export type PartnerFacet = "status" | "owner" | "due";
export type PartnerFilters = { search: string } & Record<
  PartnerFacet,
  MultiSelection
>;
export const defaultPartnerStatuses = statuses.filter(
  (status) => status !== "zamítnut",
);
export const partnerDueOptions = [
  { value: "overdue", label: "Po termínu" },
  { value: "today", label: "Dnes" },
  { value: "week", label: "Do 7 dní" },
  { value: "later", label: "Později" },
  { value: "none", label: "Bez aktivního termínu" },
];
// Sorting choices for the Filters panel: main table columns with the same
// names, then the remaining real keys of the full table, without duplicates.
export const partnerSortColumns: (readonly [PartnerSort["column"], string])[] =
  [
    ...partnerMainColumns.map(
      ([column, label]): readonly [PartnerSort["column"], string] => [
        column,
        column === "next_contact" ? "Termín dalšího kontaktu" : label,
      ],
    ),
    ...partnerColumns.filter(
      ([column]) =>
        column !== "materials" &&
        column !== "kind" &&
        !partnerMainColumns.some(([main]) => main === column),
    ),
  ];
export function matchesSelection(
  selected: MultiSelection,
  value: string,
): boolean {
  return selected === null || selected.includes(value);
}
export function isDefaultStatus(selected: MultiSelection): boolean {
  return (
    selected !== null &&
    selected.length === defaultPartnerStatuses.length &&
    defaultPartnerStatuses.every((status) => selected.includes(status))
  );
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
// Today in Prague is not overdue; closed and declined partners have no active term.
export function contactTerm(p: Prospect, today: string): string {
  if (!p.next_contact_on || p.status === "zamítnut" || p.status === "uzavřeno")
    return "none";
  return p.next_contact_on < today
    ? "overdue"
    : p.next_contact_on === today
      ? "today"
      : "upcoming";
}
// Calendar shift on plain YYYY-MM-DD values, so a DST change never moves a day.
function addDays(day: string, days: number): string {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
// Finer period for filters and counts only; contactTerm stays the general
// classifier. Upcoming terms split into the next 7 calendar days (inclusive)
// counted from Prague today, and later ones.
export function dueBucket(p: Prospect, today: string): string {
  const term = contactTerm(p, today);
  if (term !== "upcoming" || !p.next_contact_on) return term;
  return p.next_contact_on <= addDays(today, 7) ? "week" : "later";
}
function facetValue(p: Prospect, facet: PartnerFacet, today: string) {
  return facet === "status"
    ? p.status
    : facet === "owner"
      ? p.owner_id
      : dueBucket(p, today);
}
export function partnerSearchText(p: Prospect, data: Data): string {
  const organization = data.organizations.find(
    (o) => o.id === p.organization_id,
  );
  const contact = data.people.find(
    (c) => c.id === organization?.primary_contact_id,
  );
  return normalized(
    [
      organization?.name,
      organization?.registration_id,
      contact?.name,
      contact?.email,
      contact?.phone,
      p.next_step,
    ].join(" "),
  );
}
const facets: PartnerFacet[] = ["status", "owner", "due"];
export function filterPartners(
  records: Prospect[],
  data: Data,
  filters: PartnerFilters,
  today = todayPrague(),
  skip?: PartnerFacet,
): Prospect[] {
  const term = normalized(filters.search.trim());
  return records.filter(
    (p) =>
      facets.every(
        (facet) =>
          facet === skip ||
          matchesSelection(filters[facet], facetValue(p, facet, today)),
      ) &&
      (!term || partnerSearchText(p, data).includes(term)),
  );
}
// Counts for one facet respect the search and the other facets.
export function facetCounts(
  records: Prospect[],
  data: Data,
  filters: PartnerFilters,
  facet: PartnerFacet,
  today = todayPrague(),
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of filterPartners(records, data, filters, today, facet)) {
    const value = facetValue(p, facet, today);
    counts[value] = (counts[value] ?? 0) + 1;
  }
  return counts;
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
  today = todayPrague(),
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
        // Nearest terms first including overdue ones; inactive terms go last.
        return contactTerm(p, today) === "none" ? null : p.next_contact_on;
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
      case "step":
        return p.next_step?.trim() || null;
      case "agreement": {
        const row = amounts?.[p.id];
        return row?.confirmed_minor ?? row?.planned_minor ?? null;
      }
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
