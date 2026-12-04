"use client";

import {
  type Data,
  type Deliverable,
  dateLabel,
  normalized,
} from "@/lib/model";

export type FulfillmentMode = "open" | "all" | "done";
export type FulfillmentFilter = { mode: FulfillmentMode; search: string };
export type FulfillmentRow = {
  deliverable: Deliverable;
  prospectId: string;
  organization: string;
  owner: string;
  open: boolean;
  overdue: boolean;
};

// Same source as the partner detail: deliverables of the edition's partnerships.
export function fulfillmentRows(
  data: Data,
  editionId: string,
  today: string,
): FulfillmentRow[] {
  const rows: FulfillmentRow[] = [];
  for (const deliverable of data.deliverables) {
    if (deliverable.edition_id !== editionId) continue;
    const partnership = data.partnerships.find(
      (s) => s.id === deliverable.partnership_id && s.edition_id === editionId,
    );
    const prospect =
      partnership &&
      data.prospects.find(
        (p) => p.id === partnership.prospect_id && p.edition_id === editionId,
      );
    const organization =
      prospect &&
      data.organizations.find((o) => o.id === prospect.organization_id);
    if (!prospect || !organization) continue;
    const open = deliverable.status !== "splněno";
    rows.push({
      deliverable,
      prospectId: prospect.id,
      organization: organization.name,
      owner:
        data.members.find(
          (m) => m.edition_id === editionId && m.user_id === prospect.owner_id,
        )?.display_name || "Nepřiřazeno",
      open,
      // Today is not overdue yet.
      overdue: open && !!deliverable.due_on && deliverable.due_on < today,
    });
  }
  return rows.sort(
    (a, b) =>
      Number(b.open) - Number(a.open) ||
      Number(!a.deliverable.due_on) - Number(!b.deliverable.due_on) ||
      (a.deliverable.due_on ?? "").localeCompare(b.deliverable.due_on ?? "") ||
      a.organization.localeCompare(b.organization, "cs") ||
      a.deliverable.title.localeCompare(b.deliverable.title, "cs"),
  );
}

export function PartnerFulfillments({
  rows,
  year,
  filter,
  onFilter,
  onOpen,
}: {
  rows: FulfillmentRow[];
  year: number;
  filter: FulfillmentFilter;
  onFilter: (filter: FulfillmentFilter) => void;
  onOpen: (prospectId: string, deliverableId: string) => void;
}) {
  const open = rows.filter((row) => row.open).length;
  const overdue = rows.filter((row) => row.overdue).length;
  const term = normalized(filter.search.trim());
  const visible = rows.filter(
    (row) =>
      (filter.mode === "all" || (filter.mode === "open") === row.open) &&
      (!term ||
        normalized(`${row.organization} ${row.deliverable.title}`).includes(
          term,
        )),
  );
  const modes: [FulfillmentMode, string, number][] = [
    ["open", "Otevřená", open],
    ["all", "Všechna", rows.length],
    ["done", "Splněná", rows.length - open],
  ];
  const empty = !rows.length
    ? [
        "V ročníku zatím nejsou domluvená plnění.",
        "Plnění se zakládají v detailu potvrzeného partnera.",
      ]
    : filter.mode === "open" && !open && !term
      ? ["Všechna plnění jsou splněná.", "Nic otevřeného nezbývá."]
      : ["Nic neodpovídá filtru.", "Zkus jiný text nebo zobraz všechna plnění."];
  return (
    <section className="partner-fulfillments">
      <div className="partner-fulfillments-head">
        <div>
          <p className="eyebrow">Partneři / {year}</p>
          <h1>Plnění</h1>
        </div>
        <p className="partner-fulfillment-summary">
          <strong>{open}</strong> otevřených ·{" "}
          <strong className={overdue ? "partner-overdue-label" : undefined}>
            {overdue}
          </strong>{" "}
          po termínu
        </p>
      </div>
      <section className="list-panel">
        <div className="partner-fulfillment-tools">
          <div
            className="partner-fulfillment-modes"
            role="group"
            aria-label="Zobrazit plnění"
          >
            {modes.map(([mode, label, count]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={filter.mode === mode}
                onClick={() => onFilter({ ...filter, mode })}
              >
                {label} ({count})
              </button>
            ))}
          </div>
          <label>
            Hledat firmu nebo plnění
            <input
              type="search"
              value={filter.search}
              onChange={(e) => onFilter({ ...filter, search: e.target.value })}
            />
          </label>
        </div>
        {visible.length ? (
          <ul className="partner-fulfillment-list">
            {visible.map((row) => {
              const d = row.deliverable;
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    className="partner-fulfillment-open"
                    onClick={() => onOpen(row.prospectId, d.id)}
                  >
                    <span>{row.organization}</span>
                    <strong>{d.title}</strong>
                  </button>
                  <dl>
                    <div>
                      <dt>Stav</dt>
                      <dd>{d.status}</dd>
                    </div>
                    <div>
                      <dt>Termín</dt>
                      <dd>
                        {dateLabel(d.due_on)}
                        {row.overdue && (
                          <strong className="partner-overdue-label">
                            {" "}
                            · Po termínu
                          </strong>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Řeší firmu</dt>
                      <dd>{row.owner}</dd>
                    </div>
                  </dl>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="empty">
            <h2>{empty[0]}</h2>
            <p>{empty[1]}</p>
            {rows.length > 0 && (term || filter.mode !== "open" || open) ? (
              <button
                type="button"
                onClick={() => onFilter({ mode: "all", search: "" })}
              >
                Zobrazit všechna plnění
              </button>
            ) : null}
          </div>
        )}
      </section>
    </section>
  );
}
