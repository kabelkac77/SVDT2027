import { useId, useMemo, useState, type ReactNode } from "react";
import {
  actionLabels,
  cooperationOptions,
  describeYear,
  directoryActions,
  entryKey,
  entryStateLabel,
  filterEntries,
  firmCount,
  isSelectable,
  isToReview,
  keepOnly,
  lastCooperationYear,
  planAction,
  pruneStale,
  selectVisible,
  selectedEntries,
  sortedYears,
  toggleSelection,
  uniqueEntries,
  type ActionPlan,
  type DirectoryAction,
  type DirectoryEntry,
  type DirectoryFilters,
  type DirectoryOwner,
  type DirectorySelection,
  type DirectoryYear,
} from "../lib/partner-directory";
import "./partner-directory.css";

export function DirectoryHistory({ years }: { years: DirectoryYear[] }) {
  const rows = sortedYears(years).map(describeYear);
  if (rows.length === 0)
    return <p className="pd-empty">Bez záznamu historie spolupráce.</p>;
  return (
    <ol className="pd-history">
      {rows.map((row) => (
        <li key={row.key} className="pd-history-year" data-source={row.source}>
          <div className="pd-history-head">
            <strong className="pd-history-number">{row.year}</strong>
            <span className="pd-tag" data-source={row.source}>
              {row.sourceLabel}
            </span>
            {row.source === "edition" && (
              <span className="pd-history-status">{row.status}</span>
            )}
            <span
              className="pd-coop"
              data-cooperation={row.cooperation ? "yes" : "no"}
            >
              {row.cooperationText}
            </span>
          </div>
          <dl className="pd-facts">
            <div>
              <dt>Kategorie</dt>
              <dd>{row.category}</dd>
            </div>
            <div>
              <dt>{row.cashLabel}</dt>
              <dd className="pd-amount">
                {row.cash ?? "Finanční údaje nejsou k dispozici"}
              </dd>
            </div>
            <div>
              <dt>Barter</dt>
              <dd>
                {row.barter.length === 0 ? (
                  row.cash === null ? (
                    "Údaj není přístupný"
                  ) : (
                    "Bez záznamu"
                  )
                ) : (
                  <ul className="pd-barter">
                    {row.barter.map((b, i) => (
                      <li key={i}>
                        {b.note}
                        {b.amount !== null && (
                          <>
                            {" · "}
                            <span className="pd-amount">{b.amount}</span>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
          </dl>
          {(row.fulfillment || row.note) && (
            <details className="pd-more">
              <summary>Plnění a poznámky</summary>
              <dl className="pd-facts">
                <div>
                  <dt>Plnění</dt>
                  <dd>{row.fulfillment || "Bez záznamu"}</dd>
                </div>
                <div>
                  <dt>Poznámka</dt>
                  <dd>{row.note || "Bez poznámky"}</dd>
                </div>
              </dl>
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}

type PartnerDirectoryProps = {
  newYear?: () => void;
  contact: (id: string) => ReactNode;
  entries: DirectoryEntry[];
  year: number;
  edit: boolean;
  admin: boolean;
  busy: boolean;
  owners: DirectoryOwner[];
  onApply: (
    action: DirectoryAction,
    selected: DirectoryEntry[],
    fallback: string,
  ) => void;
  onOpen: (prospect: string) => void;
  onBack: () => void;
};

const initialFilters: DirectoryFilters = {
  view: "all",
  query: "",
  cooperation: "all",
};

export function PartnerDirectory({
  newYear,
  contact,
  entries,
  year,
  edit,
  admin,
  busy,
  owners,
  onApply,
  onOpen,
  onBack,
}: PartnerDirectoryProps) {
  const uid = useId();
  const unique = useMemo(() => uniqueEntries(entries), [entries]);
  const [filters, setFilters] = useState<DirectoryFilters>(initialFilters);
  const [selection, setSelection] = useState<DirectorySelection>(
    () => new Map(),
  );
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [fallback, setFallback] = useState("");
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const [notice, setNotice] = useState("");
  const [seen, setSeen] = useState(unique);

  // Props jsou zdroj pravdy: změněné firmy nesmí zůstat ve starém výběru.
  if (seen !== unique) {
    setSeen(unique);
    const pruned = pruneStale(selection, unique);
    const current = new Set(unique.map(entryKey));
    const confirmStale =
      confirm !== null && confirm.some((key) => !current.has(key));
    if (pruned.removed > 0) setSelection(pruned.selection);
    if (confirmStale) setConfirm(null);
    if (pruned.removed > 0 || confirmStale)
      setNotice(
        `Data se mezitím změnila. Z výběru odebráno: ${firmCount(pruned.removed)}. Zkontroluj výběr znovu.`,
      );
  }

  const locked = !edit || busy;
  const reviewCount = unique.filter(isToReview).length;
  const visible = useMemo(
    () => filterEntries(unique, filters),
    [unique, filters],
  );
  const visibleIds = useMemo(
    () => new Set(visible.map((e) => e.id)),
    [visible],
  );
  const selected = selectedEntries(selection, unique, visibleIds);
  const selectableVisible = visible.filter((e) => isSelectable(e, admin));
  const options = cooperationOptions(unique, filters.cooperation);
  const plans = {} as Record<DirectoryAction, ActionPlan>;
  for (const action of directoryActions)
    plans[action] = planAction(action, selected, { admin, owners, fallback });
  const ownerNames = new Map(owners.map((o) => [o.user_id, o.display_name]));
  const blockedHint =
    !admin && visible.some((e) => !e.prospect && e.decision === "blocked");

  function updateFilters(next: Partial<DirectoryFilters>) {
    const merged = { ...filters, ...next };
    setFilters(merged);
    setConfirm(null);
    const ids = new Set(filterEntries(unique, merged).map((e) => e.id));
    const kept = keepOnly(selection, ids);
    if (kept.removed > 0) {
      setSelection(kept.selection);
      setNotice(
        `Filtr skryl část výběru. Z výběru odebráno: ${firmCount(kept.removed)}.`,
      );
    }
  }

  function toggle(entry: DirectoryEntry) {
    if (locked || !isSelectable(entry, admin)) return;
    setSelection((s) => toggleSelection(s, entry));
    setConfirm(null);
  }

  function toggleHistory(id: string) {
    setExpanded((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function send(plan: ActionPlan) {
    onApply(plan.action, plan.entries, plan.fallback);
    setSelection(new Map());
    setConfirm(null);
    setNotice(
      `${actionLabels[plan.action]}: odesláno ${firmCount(plan.entries.length)}.`,
    );
  }

  function apply(action: DirectoryAction) {
    if (locked) return;
    const plan = plans[action];
    if (!plan.ready) return;
    if (action === "block") {
      setConfirm(plan.entries.map(entryKey));
      setNotice("");
      return;
    }
    send(plan);
  }

  function confirmBlock() {
    if (locked || !confirm) return;
    const plan = plans.block;
    const keys = plan.entries.map(entryKey);
    const same =
      plan.ready &&
      keys.length === confirm.length &&
      keys.every((key, i) => key === confirm[i]);
    if (!same) {
      setConfirm(null);
      setNotice("Výběr se mezitím změnil. Zkontroluj ho a potvrď znovu.");
      return;
    }
    send(plan);
  }

  return (
    <section className="partner-directory" aria-labelledby={`${uid}-title`}>
      <header className="pd-head">
        <div className="pd-year-actions">
          <button type="button" className="pd-button pd-back" onClick={onBack}>
            ← Zpět na ročník {year}
          </button>
          {newYear && (
            <button className="pd-button" disabled={busy} onClick={newYear}>
              Založit ročník {year + 1}
            </button>
          )}
        </div>
        <h1 id={`${uid}-title`}>Adresář partnerů</h1>
        <p className="pd-lead">
          {edit ? (
            <>
              Vyber firmy pro rok {year}. V přehledu K projití najdeš i ty,
              které několik let vynechaly.
            </>
          ) : (
            <>Dostupné firmy a jejich historie napříč ročníky.</>
          )}
        </p>
      </header>

      <div className="pd-views" role="group" aria-label="Zobrazení adresáře">
        <button
          type="button"
          aria-pressed={filters.view === "all"}
          onClick={() => updateFilters({ view: "all" })}
        >
          Adresář <span className="pd-count">{unique.length}</span>
        </button>
        <button
          type="button"
          aria-pressed={filters.view === "review"}
          onClick={() => updateFilters({ view: "review" })}
        >
          K projití <span className="pd-count">{reviewCount}</span>
        </button>
      </div>

      <div className="pd-filters">
        <label>
          <span>Hledat firmu nebo IČO</span>
          <input
            type="search"
            value={filters.query}
            autoComplete="off"
            onChange={(e) => updateFilters({ query: e.target.value })}
          />
        </label>
        <label>
          <span>Spolupráce nebo rok evidence</span>
          <select
            value={filters.cooperation}
            onChange={(e) => updateFilters({ cooperation: e.target.value })}
          >
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="pd-notice" role="status" aria-live="polite">
        {busy ? "Dokonči zápis podle zprávy nad adresářem." : notice}
      </p>

      {edit && (selectableVisible.length > 1 || selected.length > 0) && (
        <div
          id={uid + "-tools"}
          tabIndex={-1}
          className="pd-toolbar"
          role="group"
          aria-label="Hromadný výběr"
        >
          <div className="pd-selection">
            {selected.length > 0 && (
              <strong>Vybráno · {selected.length}</strong>
            )}
            <button
              type="button"
              className="pd-button"
              disabled={busy || selectableVisible.length === 0}
              onClick={() => {
                setSelection((s) => selectVisible(s, selectableVisible, admin));
                setConfirm(null);
              }}
            >
              Vybrat viditelné ({selectableVisible.length})
            </button>
            {selection.size > 0 && (
              <button
                type="button"
                className="pd-button"
                disabled={busy}
                onClick={() => {
                  setSelection(new Map());
                  setConfirm(null);
                  setNotice("Výběr byl zrušen.");
                }}
              >
                Zrušit výběr
              </button>
            )}
          </div>

          {plans.add.needsOwner && (
            <label className="pd-owner">
              <span>Kdo převezme firmy bez dostupného vlastníka?</span>
              <select
                value={fallback}
                disabled={busy}
                onChange={(e) => setFallback(e.target.value)}
              >
                <option value="">Vyber odpovědnou osobu</option>
                {owners.map((o) => (
                  <option key={o.user_id} value={o.user_id}>
                    {o.display_name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {selected.length > 0 && (
            <div className="pd-actions">
              {directoryActions
                .filter(
                  (a) =>
                    (a !== "block" || admin) && plans[a].entries.length > 0,
                )
                .map((a) => (
                  <button
                    key={a}
                    type="button"
                    className={
                      a === "block" ? "pd-button pd-danger" : "pd-button"
                    }
                    disabled={busy || confirm !== null || !plans[a].ready}
                    onClick={() => apply(a)}
                  >
                    {actionLabels[a]} ({plans[a].entries.length})
                  </button>
                ))}
            </div>
          )}
          {selected.length > 0 && (
            <p className="pd-hint">
              Akce se použije jen na vybrané firmy, pro které je povolena. Počet
              je uveden u tlačítka. Existující partnery ročníku nelze přidat
              znovu.
            </p>
          )}
          {plans.add.needsOwner && !plans.add.ownerValid && (
            <p className="pd-hint">Vyber, kdo za tyto firmy letos odpovídá.</p>
          )}
          {blockedHint && (
            <p className="pd-hint">
              Trvale neoslovované firmy může vrátit k projití jen správce.
            </p>
          )}
        </div>
      )}

      {edit && confirm && (
        <div
          className="pd-confirm"
          role="group"
          aria-labelledby={`${uid}-confirm`}
        >
          <p id={`${uid}-confirm`}>
            <strong>Trvale neoslovovat {firmCount(confirm.length)}?</strong>{" "}
            Firmy zůstanou označené, ve všech ročnících, dokud je správce
            nevrátí k projití.
          </p>
          <div className="pd-actions">
            <button
              type="button"
              className="pd-button pd-danger"
              disabled={busy}
              onClick={confirmBlock}
            >
              Potvrdit trvalé neoslovování
            </button>
            <button
              type="button"
              className="pd-button"
              onClick={() => setConfirm(null)}
            >
              Zpět bez změny
            </button>
          </div>
        </div>
      )}

      {edit && selected.length > 0 && (
        <button
          className="pd-button pd-jump"
          type="button"
          onClick={() => {
            const toolbar = document.getElementById(uid + "-tools");
            toolbar?.focus({ preventScroll: true });
            toolbar?.scrollIntoView({ block: "start" });
          }}
        >
          Akce pro výběr ({selected.length}) ↑
        </button>
      )}
      <p className="pd-result">
        Zobrazeno {visible.length} z {unique.length}
      </p>

      {visible.length === 0 ? (
        <div className="pd-empty">
          <p>Žádná firma neodpovídá filtru.</p>
          <button
            type="button"
            className="pd-button"
            onClick={() => updateFilters({ query: "", cooperation: "all" })}
          >
            Zrušit filtr
          </button>
        </div>
      ) : (
        <ul className="pd-list">
          {visible.map((entry, index) => {
            const nameId = `${uid}-name-${index}`;
            const checkId = `${uid}-check-${index}`;
            const historyId = `${uid}-history-${index}`;
            const open = expanded.has(entry.id);
            const checked = selection.get(entry.id) === entryKey(entry);
            const last = lastCooperationYear(entry.years);
            const ownerName = entry.prospect
              ? null
              : entry.owner
                ? (ownerNames.get(entry.owner) ?? "Mimo tento ročník")
                : null;
            return (
              <li
                key={entry.id}
                className="pd-entry"
                data-selected={checked || undefined}
              >
                <div
                  className={edit ? "pd-entry-main" : "pd-entry-main pd-plain"}
                >
                  {edit && (
                    <input
                      id={checkId}
                      type="checkbox"
                      className="pd-check"
                      checked={checked}
                      disabled={locked || !isSelectable(entry, admin)}
                      onChange={() => toggle(entry)}
                    />
                  )}
                  <div className="pd-entry-text">
                    {edit ? (
                      <label id={nameId} htmlFor={checkId} className="pd-name">
                        {entry.name}
                      </label>
                    ) : (
                      <strong id={nameId} className="pd-name">
                        {entry.name}
                      </strong>
                    )}
                    <p className="pd-meta">
                      {entry.registration && (
                        <span>IČO {entry.registration}</span>
                      )}
                      {last !== null && (
                        <span>Poslední spolupráce · {last}</span>
                      )}
                      {entry.years.some((y) => y.source === "legacy") && (
                        <span>
                          Starší podklady ·{" "}
                          {[
                            ...new Set(
                              entry.years
                                .filter((y) => y.source === "legacy")
                                .map((y) => y.year),
                            ),
                          ].join(", ")}
                        </span>
                      )}
                      {ownerName && <span>Odpovídá · {ownerName}</span>}
                    </p>
                    <p className="pd-state">
                      <span
                        className="pd-badge"
                        data-state={
                          entry.decision === "blocked"
                            ? "blocked"
                            : entry.prospect
                              ? "edition"
                              : entry.decision
                        }
                      >
                        {entryStateLabel(entry, year)}
                      </span>
                    </p>
                  </div>
                  <div className="pd-entry-actions">
                    {entry.prospect && (
                      <button
                        type="button"
                        className="pd-button"
                        aria-describedby={nameId}
                        onClick={() => onOpen(entry.prospect as string)}
                      >
                        Otevřít v ročníku {year}
                      </button>
                    )}
                    <button
                      type="button"
                      className="pd-button"
                      aria-expanded={open}
                      aria-controls={historyId}
                      aria-describedby={nameId}
                      onClick={() => toggleHistory(entry.id)}
                    >
                      Historie ({entry.years.length})
                    </button>
                  </div>
                </div>
                {open && (
                  <div id={historyId} className="pd-entry-history">
                    {contact(entry.id)}
                    <DirectoryHistory years={entry.years} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
