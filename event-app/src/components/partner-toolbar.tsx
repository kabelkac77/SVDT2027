"use client";
import "./partner-toolbar.css";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import {
  statusLabel,
  statuses,
  todayPrague,
  type Data,
  type Prospect,
} from "@/lib/model";
import {
  defaultPartnerStatuses,
  facetCounts,
  isDefaultStatus,
  matchesSelection,
  partnerColumns,
  partnerDueOptions,
  partnerSortColumns,
  toggleSelection,
  type MultiSelection,
  type PartnerFacet,
  type PartnerFilters,
  type PartnerSort,
} from "@/lib/partner-list";

type Option = { value: string; label: string };
type Facet = { key: PartnerFacet; label: string; options: Option[] };

const phoneQuery = "(max-width: 639px)";

// Closes a disclosure on an outside pointer or on Escape from inside it.
function useDismiss(ref: RefObject<HTMLDetailsElement | null>) {
  useEffect(() => {
    function outside(event: PointerEvent) {
      const element = ref.current;
      if (element?.open && !element.contains(event.target as Node))
        element.open = false;
    }
    function escape(event: KeyboardEvent) {
      const element = ref.current;
      if (
        event.key !== "Escape" ||
        !element?.open ||
        !element.contains(document.activeElement)
      )
        return;
      element.open = false;
      element.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [ref]);
}

// Phones fold the legend and the column choice into one menu.
function usePhone() {
  const [phone, setPhone] = useState(
    () =>
      typeof window !== "undefined" && window.matchMedia(phoneQuery).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(phoneQuery);
    const sync = () => setPhone(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return phone;
}

function selectionLabel(facet: Facet, selected: MultiSelection) {
  if (selected === null)
    return facet.key === "status" ? "všechny včetně odmítnutých" : "vše";
  if (!selected.length) return "nic";
  return facet.options
    .filter((option) => selected.includes(option.value))
    .map((option) => option.label)
    .join(", ");
}

// Czech preposition before a number read aloud: "2 ze 3", "5 z 8".
function fromWord(total: number) {
  const ze = (digit: number) => [3, 4, 6, 7].includes(digit);
  if (total < 20) return ze(total % 10) ? "ze" : "z";
  if (total < 100) return ze(Math.floor(total / 10)) ? "ze" : "z";
  if (total < 1000) {
    const hundreds = Math.floor(total / 100);
    return hundreds === 1 || ze(hundreds) ? "ze" : "z";
  }
  return "z";
}

// "Zobrazit 1 firmu", "2 firmy", "5 firem".
function firmsWord(count: number) {
  if (count === 1) return "firmu";
  if (count >= 2 && count <= 4) return "firmy";
  return "firem";
}

function hiddenDeclined(count: number) {
  if (count === 1) return "1 odmítnutá skrytá";
  if (count < 5) return `${count} odmítnuté skryté`;
  return `${count} odmítnutých skrytých`;
}

export function PartnerToolbar({
  year,
  data,
  editionId,
  prospects,
  shown,
  filters,
  onSearch,
  onSelect,
  onReset,
  sort,
  onSort,
  disabled,
  fullTable,
  onFullTable,
  onAdd,
  adding,
}: {
  year: number;
  data: Data;
  editionId: string;
  prospects: Prospect[];
  shown: number;
  filters: PartnerFilters;
  onSearch: (value: string) => void;
  onSelect: (facet: PartnerFacet, value: MultiSelection) => void;
  onReset: () => void;
  sort: PartnerSort;
  onSort: (sort: PartnerSort) => void;
  disabled: boolean;
  fullTable: boolean;
  onFullTable: () => void;
  onAdd?: () => void;
  adding: boolean;
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLDetailsElement>(null);
  const moreRef = useRef<HTMLDetailsElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const phone = usePhone();
  useDismiss(legendRef);
  useDismiss(moreRef);
  useEffect(() => {
    if (filtersOpen) panelRef.current?.focus({ preventScroll: true });
  }, [filtersOpen]);
  const today = todayPrague();
  // The panel always shows the real current sort, also one chosen in the table.
  const sortOptions: (readonly [PartnerSort["column"], string])[] = [
    ...partnerSortColumns,
    ...partnerColumns.filter(
      ([column]) =>
        column === sort.column &&
        !partnerSortColumns.some(([known]) => known === column),
    ),
  ];
  const facets: Facet[] = [
    {
      key: "status",
      label: "Stav",
      options: statuses.map((value) => ({ value, label: statusLabel(value) })),
    },
    {
      key: "owner",
      label: "Odpovídá",
      options: data.members
        .filter((member) => member.edition_id === editionId)
        .map((member) => ({
          value: member.user_id,
          label: member.display_name,
        })),
    },
    { key: "due", label: "Termín", options: partnerDueOptions },
  ];
  const active = facets.filter((facet) =>
    facet.key === "status"
      ? !isDefaultStatus(filters.status)
      : filters[facet.key] !== null,
  );
  const statusCounts = facetCounts(prospects, data, filters, "status", today);
  const declined = statusCounts["zamítnut"] ?? 0;
  const declinedShown = matchesSelection(filters.status, "zamítnut");
  const defaultStatus = isDefaultStatus(filters.status);
  function toggleDeclined() {
    onSelect(
      "status",
      toggleSelection(filters.status, "zamítnut", [...statuses]),
    );
  }
  function clearFacet(facet: PartnerFacet) {
    onSelect(facet, facet === "status" ? [...defaultPartnerStatuses] : null);
    searchRef.current?.focus();
  }
  function closeFilters() {
    setFiltersOpen(false);
    requestAnimationFrame(() => toggleRef.current?.focus());
  }
  const legend = (
    <>
      <ul className="pv9-legend-list">
        {statuses.map((value) => (
          <li key={value}>
            <span
              className="pv9-swatch"
              data-partner-status={value}
              aria-hidden="true"
            />
            {statusLabel(value)}
          </li>
        ))}
      </ul>
      <p>
        Po termínu: datum dalšího kontaktu je před dneškem podle pražského času.
        Dnešní termín po termínu není.
      </p>
      <p>
        Uzavření a odmítnutí partneři nemají aktivní termín. Výchozí řazení dává
        nejbližší termíny nahoru včetně prošlých, bez termínu na konec.
      </p>
      <p>
        Odmítnuté výchozí filtr skrývá; jejich počet je u počtu firem. Kontakt
        firmy je společný pro všechny ročníky; stav, odpovědná osoba, další krok
        a termín patří k roku {year}.
      </p>
    </>
  );
  const columnsButton = (
    <button
      type="button"
      aria-pressed={fullTable}
      onClick={() => {
        if (moreRef.current) moreRef.current.open = false;
        onFullTable();
      }}
    >
      Všechny sloupce
    </button>
  );
  return (
    <>
      <div className="pv9-toolbar">
        <h1 className="pv9-title">
          Partneři <span>{year}</span>
        </h1>
        <label className="pv9-search">
          <span className="sr-only">Hledat firmu, kontakt nebo další krok</span>
          <input
            ref={searchRef}
            type="search"
            value={filters.search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Hledat firmu, kontakt, krok…"
          />
        </label>
        <button
          ref={toggleRef}
          type="button"
          className="pv9-filter-toggle"
          aria-expanded={filtersOpen}
          aria-controls={filtersOpen ? panelId : undefined}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          Filtry
          {active.length > 0 && (
            <span className="pv9-badge">
              {active.length}
              <span className="sr-only"> aktivní</span>
            </span>
          )}
          <span className="pv9-caret" aria-hidden="true">
            ▾
          </span>
        </button>
        <div className="pv9-meta">
          <p className="pv9-shown" aria-live="polite">
            {shown} {fromWord(prospects.length)} {prospects.length}{" "}
            {prospects.length === 1 ? "firmy" : "firem"}
          </p>
          {declined > 0 && defaultStatus && !declinedShown && (
            <button
              type="button"
              className="pv9-reveal"
              title="Zobrazit odmítnuté"
              disabled={disabled}
              onClick={toggleDeclined}
            >
              <span aria-hidden="true">·</span>
              {hiddenDeclined(declined)}
              <span className="sr-only"> výchozím filtrem, zobrazit</span>
            </button>
          )}
          {declined > 0 && declinedShown && (
            <button
              type="button"
              className="pv9-reveal"
              disabled={disabled}
              onClick={toggleDeclined}
            >
              Skrýt odmítnuté
            </button>
          )}
          {phone ? (
            <details className="pv9-pop pv9-more" ref={moreRef}>
              <summary>
                <span aria-hidden="true">⋯</span>
                <span className="sr-only">Vysvětlivky a sloupce</span>
              </summary>
              <div className="pv9-panel">
                {columnsButton}
                <h2 className="pv9-panel-title">Vysvětlivky</h2>
                {legend}
              </div>
            </details>
          ) : (
            <>
              <details className="pv9-pop pv9-legend" ref={legendRef}>
                <summary>Vysvětlivky</summary>
                <div className="pv9-panel">{legend}</div>
              </details>
              {columnsButton}
            </>
          )}
        </div>
        {onAdd && (
          <button
            type="button"
            className="pv9-add"
            aria-expanded={adding}
            aria-controls={adding ? "partner-quick" : undefined}
            onClick={onAdd}
          >
            + Partner
          </button>
        )}
      </div>
      {filtersOpen && (
        <div
          ref={panelRef}
          id={panelId}
          className="pv9-filters"
          role="group"
          aria-label="Filtry a řazení"
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            closeFilters();
          }}
        >
          <fieldset className="pv9-panel-body" disabled={disabled}>
            <fieldset className="pv9-facet pv9-sort">
              <legend>Řazení</legend>
              <div className="pv9-sort-row">
                <label>
                  Podle
                  <select
                    value={sort.column}
                    onChange={(event) =>
                      onSort({
                        ...sort,
                        column: event.target.value as PartnerSort["column"],
                      })
                    }
                  >
                    {sortOptions.map(([column, label]) => (
                      <option key={column} value={column}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Směr
                  <select
                    value={sort.direction}
                    onChange={(event) =>
                      onSort({
                        ...sort,
                        direction: event.target
                          .value as PartnerSort["direction"],
                      })
                    }
                  >
                    <option value="asc">Vzestupně</option>
                    <option value="desc">Sestupně</option>
                  </select>
                </label>
              </div>
            </fieldset>
            {facets.map((facet) => {
              const counts = facetCounts(
                prospects,
                data,
                filters,
                facet.key,
                today,
              );
              const selected = filters[facet.key];
              const values = facet.options.map((option) => option.value);
              return (
                <fieldset className="pv9-facet" key={facet.key}>
                  <legend>{facet.label}</legend>
                  <div className="pv9-chip-row">
                    {facet.options.map((option) => (
                      <label className="pv9-option" key={option.value}>
                        <input
                          type="checkbox"
                          checked={matchesSelection(selected, option.value)}
                          onChange={() =>
                            onSelect(
                              facet.key,
                              toggleSelection(selected, option.value, values),
                            )
                          }
                        />
                        {option.label}
                        <span className="pv9-option-count">
                          {counts[option.value] ?? 0}
                        </span>
                      </label>
                    ))}
                    <span className="pv9-facet-actions">
                      <button
                        type="button"
                        aria-label={`${facet.label}: vybrat vše`}
                        onClick={() => onSelect(facet.key, null)}
                      >
                        Vše
                      </button>
                      <button
                        type="button"
                        aria-label={`${facet.label}: zrušit výběr`}
                        onClick={() => onSelect(facet.key, [])}
                      >
                        Nic
                      </button>
                    </span>
                  </div>
                </fieldset>
              );
            })}
          </fieldset>
          <div className="pv9-panel-actions">
            <button type="button" disabled={disabled} onClick={onReset}>
              Výchozí filtry
            </button>
            <button type="button" onClick={closeFilters}>
              Zobrazit {shown} {firmsWord(shown)}
            </button>
          </div>
        </div>
      )}
      {(filters.search || active.length > 0) && (
        <div className="pv9-chips">
          <ul aria-label="Aktivní filtry">
            {filters.search && (
              <li>
                <button
                  type="button"
                  aria-label={`Odebrat hledání: ${filters.search}`}
                  onClick={() => {
                    onSearch("");
                    searchRef.current?.focus();
                  }}
                >
                  Hledání: {filters.search} <span aria-hidden="true">×</span>
                </button>
              </li>
            )}
            {active.map((facet) => {
              const label = `${facet.label}: ${selectionLabel(facet, filters[facet.key])}`;
              return (
                <li key={facet.key}>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Odebrat filtr ${label}`}
                    onClick={() => clearFacet(facet.key)}
                  >
                    {label} <span aria-hidden="true">×</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className="pv9-reset-all"
            disabled={disabled}
            onClick={() => {
              onReset();
              searchRef.current?.focus();
            }}
          >
            Zrušit filtry
          </button>
        </div>
      )}
    </>
  );
}
