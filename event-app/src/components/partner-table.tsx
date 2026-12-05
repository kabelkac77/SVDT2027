"use client";
import "./partner-table.css";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  dateLabel,
  statusLabel,
  statuses,
  type Data,
  type Organization,
  type PartnerInput,
  type Prospect,
} from "@/lib/model";
import { czk } from "@/lib/finance";
import type { AmountIndex, PartnerAmounts } from "@/lib/partner-amounts";
import type { LedgerIndex, LedgerSummary } from "@/lib/partner-ledger";
import type {
  PartnerFieldEdit,
  PartnerFieldKey,
} from "@/lib/partner-field-edit";
import {
  contactTerm,
  partnerMainColumns,
  type PartnerSort,
} from "@/lib/partner-list";
import { PartnerInlineField, type PartnerField } from "./partner-inline-field";

// Whole crowns without decimals; haléře only when the amount has them.
function money(minor: Parameters<typeof czk>[0]) {
  const value = Number(minor);
  return new Intl.NumberFormat("cs-CZ", {
    style: "currency",
    currency: "CZK",
    minimumFractionDigits: value % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value / 100);
}

// Barter in whole crowns like the other amounts; the unpriced part stays named.
function barterText(row: LedgerSummary) {
  const known = row.barter_minor === null ? "" : money(row.barter_minor);
  if (!row.unpriced_barters) return known || "—";
  return known ? known + " + bez ocenění" : "Bez ocenění";
}

// A whole amount with Kč never wraps inside; a line may break around it.
function Amount({ minor }: { minor: number }) {
  return <span className="pt-amount">{money(minor)}</span>;
}

// Display twin of barterText: the known amount stays whole.
function barterContent(row: LedgerSummary): ReactNode {
  if (row.barter_minor === null)
    return row.unpriced_barters ? "Bez ocenění" : "—";
  const known = <Amount minor={row.barter_minor} />;
  return row.unpriced_barters ? <>{known} + bez ocenění</> : known;
}

const wideQuery = "(min-width: 900px)";
const numeric = new Set<string>([
  "fulfillment",
  "agreement",
  "received",
  "barter",
]);

// Table from 900 px, cards below. An open editor or an unsaved inline change
// keeps the current layout, so a width change never discards work.
export function usePartnerLayout(
  root: RefObject<HTMLElement | null>,
  dirty: boolean,
): "table" | "cards" {
  const [wide, setWide] = useState(
    () => typeof window === "undefined" || window.matchMedia(wideQuery).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(wideQuery);
    let timer = 0;
    function sync() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!dirty && !root.current?.querySelector("form, dialog[open]"))
          setWide(media.matches);
      });
    }
    sync();
    media.addEventListener("change", sync);
    document.addEventListener("focusin", sync);
    document.addEventListener("pointerup", sync);
    return () => {
      window.clearTimeout(timer);
      media.removeEventListener("change", sync);
      document.removeEventListener("focusin", sync);
      document.removeEventListener("pointerup", sync);
    };
  }, [root, dirty]);
  return wide ? "table" : "cards";
}

export type ListPosition = {
  id: string;
  top: number;
  left: number;
  y: number;
} | null;
const scrollSelector = "[data-partner-scroll]";
export function listPosition(id: string): ListPosition {
  const scroller = document.querySelector<HTMLElement>(scrollSelector);
  return {
    id,
    top: scroller?.scrollTop ?? 0,
    left: scroller?.scrollLeft ?? 0,
    y: window.scrollY,
  };
}
export function restoreListPosition(position: ListPosition) {
  if (!position) return;
  requestAnimationFrame(() => {
    const scroller = document.querySelector<HTMLElement>(scrollSelector);
    if (scroller) {
      scroller.scrollTop = position.top;
      scroller.scrollLeft = position.left;
    }
    window.scrollTo(0, position.y);
    const row = document.querySelector<HTMLElement>(
      `[data-partner-row="${CSS.escape(position.id)}"]`,
    );
    row
      ?.querySelector<HTMLElement>(".pt-name, .partner-link")
      ?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
}

type ListProps = {
  rows: Prospect[];
  data: Data;
  editionId: string;
  year: number;
  today: string;
  canEdit: boolean;
  demo: boolean;
  busy: boolean;
  saving: string | null;
  edits: Record<string, Partial<PartnerInput>>;
  amounts: AmountIndex | null | undefined;
  ledger: LedgerIndex | null | undefined;
  onOpen: (id: string, finance?: boolean) => void;
  onSaveInline: (p: Prospect, patch: Partial<PartnerInput>) => Promise<boolean>;
  onFinish?: (
    id: string,
    key: PartnerFieldKey,
    value: string | null,
    edit: PartnerFieldEdit,
  ) => Promise<void>;
  amountEditor: (p: Prospect, o: Organization) => ReactNode;
  // False while another list editor is open (one editor at a time).
  canStart?: () => boolean;
};

function field(
  l: ListProps,
  p: Prospect,
  key: PartnerFieldKey,
  spec: PartnerField,
  value: string,
  formatted?: ReactNode,
) {
  const finish = l.onFinish;
  return (
    <PartnerInlineField
      field={spec}
      canOpen={l.canStart}
      value={value}
      formatted={formatted}
      onFinish={
        finish ? (next, edit) => finish(p.id, key, next, edit) : undefined
      }
    />
  );
}

function rowFacts(data: Data, p: Prospect) {
  const o = data.organizations.find((o) => o.id === p.organization_id)!;
  const c = data.people.find((c) => c.id === o.primary_contact_id);
  const s = data.partnerships.find((s) => s.prospect_id === p.id);
  const ds = s
    ? data.deliverables.filter((d) => d.partnership_id === s.id)
    : [];
  const done = ds.filter((d) => d.status === "splněno").length;
  return { o, c, fulfillment: s ? `${done} / ${ds.length}` : null };
}

function StatusControl({
  p,
  name,
  l,
}: {
  p: Prospect;
  name: string;
  l: ListProps;
}) {
  if (!l.canEdit)
    return (
      <span className="badge pt-badge" data-partner-status={p.status}>
        {statusLabel(p.status)}
      </span>
    );
  return (
    <select
      className="pt-select pt-status"
      aria-label={`Stav: ${name}`}
      data-partner-status={l.edits[p.id]?.status ?? p.status}
      value={l.edits[p.id]?.status ?? p.status}
      disabled={l.busy}
      onChange={(event) =>
        void l.onSaveInline(p, {
          status: event.target.value as PartnerInput["status"],
        })
      }
    >
      {statuses.map((value) => (
        <option key={value} value={value}>
          {statusLabel(value)}
        </option>
      ))}
    </select>
  );
}

function OwnerControl({
  p,
  name,
  l,
}: {
  p: Prospect;
  name: string;
  l: ListProps;
}) {
  const members = l.data.members.filter((m) => m.edition_id === l.editionId);
  if (!l.canEdit)
    return (
      <span>
        {members.find((m) => m.user_id === p.owner_id)?.display_name || "—"}
      </span>
    );
  return (
    <select
      className="pt-select"
      aria-label={`Odpovídá: ${name}`}
      value={l.edits[p.id]?.owner_id ?? p.owner_id}
      disabled={l.busy}
      onChange={(event) =>
        void l.onSaveInline(p, { owner_id: event.target.value })
      }
    >
      {members
        .filter((m) => m.role !== "viewer" || m.user_id === p.owner_id)
        .map((m) => (
          <option key={m.user_id} value={m.user_id}>
            {m.display_name}
          </option>
        ))}
    </select>
  );
}

function Term({ p, name, l }: { p: Prospect; name: string; l: ListProps }) {
  const term = contactTerm(p, l.today);
  return (
    <div className={term === "overdue" ? "pt-term overdue" : "pt-term"}>
      {field(
        l,
        p,
        "next_contact_on",
        { label: `Další kontakt: ${name}`, type: "date" },
        p.next_contact_on ?? "",
        dateLabel(p.next_contact_on),
      )}
      {term === "overdue" && <small className="pt-due">Po termínu</small>}
      {term === "today" && <small className="pt-due">Dnes</small>}
    </div>
  );
}

function Money({
  p,
  name,
  l,
  kind,
}: {
  p: Prospect;
  name: string;
  l: ListProps;
  kind: "received" | "barter";
}) {
  const row = l.ledger?.[p.id];
  if (!row)
    return (
      <span
        title={l.ledger === null ? "Pohyby se nepodařilo načíst" : undefined}
      >
        —
      </span>
    );
  const label = kind === "received" ? "Přijato" : "Barter";
  const text =
    kind === "received" ? money(row.received_minor) : barterText(row);
  return (
    <button
      type="button"
      className="pt-value"
      aria-label={`${label}: ${name}`}
      aria-description={text}
      onClick={() => l.onOpen(p.id, true)}
    >
      {kind === "received" ? (
        <Amount minor={row.received_minor} />
      ) : (
        barterContent(row)
      )}
    </button>
  );
}

// Confirmed amount, otherwise a labelled estimate. Opens the existing editors.
function Agreement({
  row,
  state,
  name,
  editable,
  editor,
}: {
  row?: PartnerAmounts;
  state: AmountIndex | null | undefined;
  name: string;
  editable: boolean;
  editor: () => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [hint, setHint] = useState("");
  useEffect(() => {
    if (open) box.current?.querySelector<HTMLElement>("button, input")?.focus();
  }, [open]);
  if (!row)
    return (
      <span
        title={
          state === undefined
            ? "Načítám částky"
            : state === null
              ? "Částky se nepodařilo načíst"
              : "Bez finančního přístupu"
        }
      >
        {state === undefined ? "…" : "—"}
      </span>
    );
  const text =
    row.confirmed_minor !== null
      ? money(row.confirmed_minor)
      : row.planned_minor !== null
        ? `odhad ${money(row.planned_minor)}`
        : editable
          ? "Doplnit"
          : "Neuvedeno";
  function close() {
    // An open amount form, also after an unverified save, stays until
    // the user saves or cancels it.
    if (box.current?.querySelector("form")) {
      setHint(
        "Částku nejprve ulož, nebo úpravu zruš. Potom lze Dohodu zavřít.",
      );
      return;
    }
    setHint("");
    setOpen(false);
    requestAnimationFrame(() => toggle.current?.focus());
  }
  return (
    <>
      <button
        ref={toggle}
        type="button"
        className="pt-value"
        aria-label={`Dohoda: ${name}`}
        aria-description={text}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {row.confirmed_minor !== null ? (
          <Amount minor={row.confirmed_minor} />
        ) : row.planned_minor !== null ? (
          <>
            odhad <Amount minor={row.planned_minor} />
          </>
        ) : (
          text
        )}
        {editable && (
          <>
            {" "}
            <span className="pt-pencil" aria-hidden="true">
              ✎
            </span>
          </>
        )}
      </button>
      {open && (
        <div
          ref={box}
          className="pt-amounts"
          role="group"
          aria-label={`Dohoda: ${name}`}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !box.current?.querySelector("form"))
              close();
          }}
        >
          {editor()}
          {hint && (
            <p className="error small" role="alert">
              {hint}
            </p>
          )}
          <button type="button" className="pt-value" onClick={close}>
            Hotovo
          </button>
        </div>
      )}
    </>
  );
}

export function PartnerTable({
  sort,
  onSort,
  ...l
}: ListProps & { sort: PartnerSort; onSort: (sort: PartnerSort) => void }) {
  const scroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = scroll.current;
    if (!element) return;
    const measure = () => {
      element.style.setProperty(
        "--pt-top",
        `${Math.round(element.getBoundingClientRect().top + window.scrollY)}px`,
      );
      // Amount columns grow to their widest whole amount; the table then
      // widens inside this scroller instead of wrapping digits or Kč.
      for (const column of ["agreement", "received", "barter"]) {
        let widest = 0;
        element
          .querySelectorAll<HTMLElement>(
            `td[data-amount="${column}"] .pt-amount`,
          )
          .forEach((amount) => {
            widest = Math.max(widest, amount.getBoundingClientRect().width);
          });
        element.style.setProperty(
          `--pt-need-${column}`,
          widest ? `${Math.ceil(widest) + 18}px` : "0px",
        );
      }
    };
    measure();
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) measure();
    });
    window.addEventListener("resize", measure);
    return () => {
      live = false;
      window.removeEventListener("resize", measure);
    };
  });
  return (
    <div className="pt-scroll" ref={scroll} data-partner-scroll>
      <table className="pt-table">
        <thead>
          <tr>
            {partnerMainColumns.map(([column, label]) => {
              const active = sort.column === column;
              return (
                <th
                  key={column}
                  scope="col"
                  data-col={column}
                  className={numeric.has(column) ? "pt-num" : undefined}
                  aria-sort={
                    active
                      ? sort.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    type="button"
                    className="pt-sort"
                    disabled={l.busy}
                    onClick={() =>
                      onSort({
                        column,
                        direction:
                          active && sort.direction === "asc" ? "desc" : "asc",
                      })
                    }
                  >
                    {column === "note" ? `${label} ${l.year}` : label}
                    <span aria-hidden="true">
                      {active ? (sort.direction === "asc" ? "↑" : "↓") : ""}
                    </span>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {l.rows.map((p) => {
            const { o, c, fulfillment } = rowFacts(l.data, p);
            const phone =
              c?.phone && /^[+\d\s().-]+$/.test(c.phone)
                ? c.phone.replace(/[^+\d]/g, "")
                : "";
            return (
              <tr
                key={p.id}
                data-partner-row={p.id}
                data-partner-status={p.status}
                aria-busy={l.saving === p.id}
              >
                <td>
                  <button
                    type="button"
                    className="pt-name"
                    onClick={() => l.onOpen(p.id)}
                  >
                    {o.name}
                  </button>
                  {p.directory_blocked && <strong>Trvale neoslovovat</strong>}
                  <small className="pt-sub">
                    {c?.name || "Bez kontaktu"}
                    {phone && (
                      <>
                        {" · "}
                        <a
                          href={`tel:${phone}`}
                          aria-label={`Volat ${c?.name || o.name}`}
                        >
                          Volat
                        </a>
                      </>
                    )}
                  </small>
                  {l.edits[p.id] && (
                    <button
                      type="button"
                      className="pt-value"
                      disabled={l.busy}
                      aria-label={`Uložit změny: ${o.name}`}
                      onClick={() => void l.onSaveInline(p, {})}
                    >
                      Uložit změny
                    </button>
                  )}
                </td>
                <td>
                  <StatusControl p={p} name={o.name} l={l} />
                </td>
                <td>
                  <OwnerControl p={p} name={o.name} l={l} />
                </td>
                <td>
                  <div className="pt-field">
                    {field(
                      l,
                      p,
                      "next_step",
                      {
                        label: `Další krok: ${o.name}`,
                        format: "note",
                        maxLength: 300,
                        enterSaves: true,
                      },
                      p.next_step ?? "",
                    )}
                  </div>
                </td>
                <td>
                  <Term p={p} name={o.name} l={l} />
                </td>
                <td>
                  <div className="pt-field">
                    {field(
                      l,
                      p,
                      "internal_note",
                      { label: `Poznámka: ${o.name}`, format: "note" },
                      p.internal_note,
                    )}
                  </div>
                </td>
                <td className="pt-num">{fulfillment ?? "—"}</td>
                <td className="pt-num pt-agreement" data-amount="agreement">
                  <Agreement
                    row={l.amounts?.[p.id]}
                    state={l.amounts}
                    name={o.name}
                    editable={
                      !!l.amounts?.[p.id]?.can_write || (l.demo && l.canEdit)
                    }
                    editor={() => l.amountEditor(p, o)}
                  />
                </td>
                <td className="pt-num" data-amount="received">
                  <Money p={p} name={o.name} l={l} kind="received" />
                </td>
                <td className="pt-num" data-amount="barter">
                  <Money p={p} name={o.name} l={l} kind="barter" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function PartnerCards(l: ListProps) {
  return (
    <ul className="pt-cards" aria-label="Partneři">
      {l.rows.map((p) => {
        const { o, fulfillment } = rowFacts(l.data, p);
        const amount = l.amounts?.[p.id];
        const payments = l.ledger?.[p.id];
        const owner = l.data.members.find(
          (m) => m.edition_id === l.editionId && m.user_id === p.owner_id,
        )?.display_name;
        return (
          <li
            key={p.id}
            className="pt-card"
            data-partner-row={p.id}
            data-partner-status={p.status}
            aria-busy={l.saving === p.id}
          >
            <div className="pt-card-head">
              <button
                type="button"
                className="pt-name"
                onClick={() => l.onOpen(p.id)}
              >
                {o.name}
              </button>
              <StatusControl p={p} name={o.name} l={l} />
            </div>
            {p.directory_blocked && <strong>Trvale neoslovovat</strong>}
            {/* Step text stays on top; its edit button joins Detail at the bottom. */}
            <div className="pt-card-step">
              {l.onFinish || p.next_step ? (
                field(
                  l,
                  p,
                  "next_step",
                  {
                    label: `Další krok: ${o.name}`,
                    format: "note",
                    noteTarget: "krok",
                    maxLength: 300,
                    enterSaves: true,
                  },
                  p.next_step ?? "",
                )
              ) : (
                <span className="pt-card-empty">Bez dalšího kroku</span>
              )}
            </div>
            <div className="pt-card-meta">
              <Term p={p} name={o.name} l={l} />
              <span className="pt-card-owner">
                <span aria-hidden="true">· </span>
                {owner ? `odpovídá ${owner}` : "bez odpovědné osoby"}
              </span>
            </div>
            {(amount || payments) && (
              <div className="pt-card-money">
                {amount && (
                  <span>
                    <small>Dohoda</small>
                    <Agreement
                      row={amount}
                      state={l.amounts}
                      name={o.name}
                      editable={amount.can_write || (l.demo && l.canEdit)}
                      editor={() => l.amountEditor(p, o)}
                    />
                  </span>
                )}
                {payments && (
                  <>
                    <span>
                      <small>Přijato</small>
                      <Money p={p} name={o.name} l={l} kind="received" />
                    </span>
                    <span>
                      <small>Barter</small>
                      <Money p={p} name={o.name} l={l} kind="barter" />
                    </span>
                  </>
                )}
              </div>
            )}
            {(fulfillment || p.internal_note || l.onFinish) && (
              <div
                className="pt-card-note"
                data-empty={!fulfillment && !p.internal_note ? "" : undefined}
              >
                {fulfillment && (
                  <span className="pt-card-fulfillment">
                    Plnění {fulfillment}
                  </span>
                )}
                {(p.internal_note || l.onFinish) && (
                  <div
                    className={p.internal_note ? "pt-field" : "pt-card-addnote"}
                  >
                    {field(
                      l,
                      p,
                      "internal_note",
                      {
                        label: `Poznámka: ${o.name}`,
                        format: "note",
                        noteTarget: "poznámku",
                      },
                      p.internal_note,
                    )}
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              className="pt-detail"
              aria-label={`Detail: ${o.name}`}
              onClick={() => l.onOpen(p.id)}
            >
              Detail
            </button>
          </li>
        );
      })}
    </ul>
  );
}
