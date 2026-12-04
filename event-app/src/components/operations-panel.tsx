"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { CrewData } from "../lib/crew-model";
import type { Edition } from "../lib/model";
import {
  OperationsData,
  ownAssignments,
  registrationLabels,
  taskLabels,
} from "../lib/operations-model";
import { OperationsEditor } from "./operations-forms";
import { OperationsViews, OperationView } from "./operations-views";
import { useOperationsWorkspace } from "./use-operations-workspace";
import { CrewStaffingPanel } from "./crew-staffing-panel";

const TABS: { id: OperationView; label: string }[] = [
  { id: "tasks", label: "Úkoly" },
  { id: "timeline", label: "Harmonogram" },
  { id: "zones", label: "Zóny a plán" },
  { id: "service", label: "Moje služba" },
  { id: "registrations", label: "Registrace" },
];

function newDraftHeading(kind: "zone" | "task" | "registration"): string {
  if (kind === "zone") return "Nová zóna";
  if (kind === "task") return "Nový úkol";
  return "Nová registrace";
}

function kindList(
  data: OperationsData,
  kind: "zone" | "task" | "registration",
) {
  if (kind === "zone") return data.zones;
  if (kind === "task") return data.tasks;
  return data.registrations;
}

export function OperationsPanel({
  edition,
  crew,
  userId,
  onGuardChange,
  crewReadAt,
  crewFailed = false,
  onRefreshCrew,
  onServiceViewChange,
}: {
  edition: Edition;
  crew: CrewData;
  userId: string;
  onGuardChange: (guard: () => boolean) => void;
  crewReadAt?: number | null;
  crewFailed?: boolean;
  onRefreshCrew?: () => Promise<boolean>;
  onServiceViewChange?: (active: boolean) => void;
}) {
  const {
    data,
    loading,
    saving,
    error,
    notice,
    selection,
    view,
    filters,
    canEdit,
    canRegister,
    changeView,
    changeFilters,
    open,
    create,
    openGrant,
    change,
    cancel,
    reload,
    save,
    readAt,
    readFailed,
    refreshData,
  } = useOperationsWorkspace({ edition, crew, userId, onGuardChange });

  const root = useRef<HTMLElement>(null);
  const origin = useRef<HTMLElement | SVGElement | null>(null);
  const pendingOrigin = useRef<HTMLElement | SVGElement | null>(null);
  const fieldName = useRef<string | null>(null);
  const previous = useRef({ identity: "", version: "" });
  const identity = selection
    ? `${selection.kind}:${selection.kind === "registration_grant" ? selection.value.user_id : selection.value.id}`
    : "";
  const version = selection ? `${identity}:${selection.value.version}` : "";
  const serviceBusy = useRef(false);
  const serviceButton = useRef<HTMLButtonElement>(null);
  const staffingRefresh = useRef<(() => Promise<boolean>) | null>(null);
  const hadServiceFailure = useRef(false);
  const [staffingRead, setStaffingRead] = useState<{
    at: number | null;
    failed: boolean;
    own: number;
  }>({ at: null, failed: false, own: 0 });
  const bindStaffing = useCallback(
    (refresh: (() => Promise<boolean>) | null) => {
      staffingRefresh.current = refresh;
    },
    [],
  );
  const onStaffingRead = useCallback((own: number | null) => {
    setStaffingRead((previous) =>
      own === null
        ? { ...previous, failed: true }
        : { at: Date.now(), failed: false, own },
    );
  }, []);
  const serviceFailures = [
    staffingRead.failed && "směny",
    readFailed && "úkoly a zóny",
    crewFailed && "údaje Crew",
  ].filter((part): part is string => typeof part === "string");
  const failureKey = serviceFailures.join("|");
  const readTimes = [
    staffingRead.at,
    readAt,
    ...(crewReadAt === undefined ? [] : [crewReadAt]),
  ];
  const fullAt = readTimes.every((time) => time !== null)
    ? Math.min(...(readTimes as number[]))
    : null;
  const fullTime =
    fullAt === null ? null : new Date(fullAt).toLocaleTimeString("cs-CZ");

  useEffect(() => {
    const failed = failureKey !== "";
    if (
      hadServiceFailure.current &&
      !failed &&
      document.activeElement === document.body
    )
      serviceButton.current?.focus();
    hadServiceFailure.current = failed;
  }, [failureKey]);

  useEffect(() => {
    onServiceViewChange?.(view === "service");
  }, [view, onServiceViewChange]);

  useEffect(
    () => () => onServiceViewChange?.(false),
    [onServiceViewChange],
  );

  async function refreshService() {
    if (serviceBusy.current) return;
    const operations = refreshData();
    if (!operations) return;
    serviceBusy.current = true;
    try {
      await Promise.all([
        operations,
        staffingRefresh.current?.() ?? Promise.resolve(false),
        onRefreshCrew?.() ?? Promise.resolve(true),
      ]);
    } finally {
      serviceBusy.current = false;
    }
  }

  function rememberOpen(action: () => void, source?: HTMLElement | SVGElement) {
    const active = source ?? document.activeElement;
    pendingOrigin.current =
      active instanceof HTMLElement || active instanceof SVGElement
        ? active
        : null;
    action();
  }

  useEffect(() => {
    const panel = root.current;
    if (!panel) return;
    if (version && version !== previous.current.version) {
      if (identity !== previous.current.identity) {
        origin.current = pendingOrigin.current;
        fieldName.current = null;
      }
      const editor = panel.querySelector<HTMLElement>("[data-ops-editor]");
      if (editor) {
        const fields = [
          ...editor.querySelectorAll<
            HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
          >(
            "input:not(:disabled), select:not(:disabled), textarea:not(:disabled)",
          ),
        ];
        const target = editor.dataset.opsReadonly
          ? editor
          : (fields.find((el) => el.name === fieldName.current) ??
            fields[0] ??
            editor);
        target.focus();
      }
    } else if (
      !version &&
      previous.current.version &&
      document.activeElement === document.body
    ) {
      const target =
        panel.querySelector<HTMLElement>('[role="alert"]') ??
        (origin.current?.isConnected ? origin.current : null) ??
        panel.querySelector<HTMLElement>('.ops-tabs [aria-pressed="true"]') ??
        panel.querySelector<HTMLElement>("h1");
      target?.focus();
    }
    previous.current = { identity, version };
  }, [identity, version]);

  useEffect(() => {
    if (error)
      root.current?.querySelector<HTMLElement>('[role="alert"]')?.focus();
  }, [error]);

  function detailLabel(value: typeof selection): string {
    if (!value) return "Detail";
    const record = value.value;
    return `Detail: ${"title" in record ? record.title : "full_name" in record ? record.full_name : "name" in record ? record.name : "Přístup k registracím"}`;
  }

  if (!["admin", "coordinator", "member"].includes(crew.role ?? ""))
    return <p role="alert">K této oblasti nemáš oprávnění.</p>;

  const sanitizedCrew: CrewData = {
    role: crew.role,
    canFinance: false,
    categories: crew.categories.filter((c) => c.edition_id === edition.id),
    entries:
      crew.role === "member"
        ? ownAssignments(crew.entries, edition.id, userId)
        : crew.entries.filter((e) => e.edition_id === edition.id),
    compensation: [],
    members:
      crew.role === "admin"
        ? crew.members.filter((m) => m.edition_id === edition.id)
        : [],
  };

  const editionZones = (data?.zones ?? []).filter(
    (z) => z.edition_id === edition.id,
  );

  function renderDetail(
    kind: "task" | "zone" | "registration",
    id: string,
  ): ReactNode {
    if (
      !data ||
      !selection ||
      selection.kind === "registration_grant" ||
      selection.value.edition_id !== edition.id
    )
      return null;
    if (kind === "registration" && !data.canRegistration) return null;
    if (selection.kind !== kind || selection.value.id !== id) return null;
    return (
      <div
        data-ops-editor
        tabIndex={-1}
        role="group"
        aria-label={detailLabel(selection)}
        data-ops-readonly={
          (selection.kind === "registration" ? !canRegister : !canEdit) ||
          undefined
        }
      >
        <OperationsEditor
          key={`${selection.kind}:${selection.value.id}:${selection.value.version}`}
          kind={selection.kind}
          draft={selection.value}
          crew={sanitizedCrew}
          zones={editionZones}
          onChange={change}
          onSave={save}
          onCancel={cancel}
          disabled={saving}
          readOnly={selection.kind === "registration" ? !canRegister : !canEdit}
        />
      </div>
    );
  }

  const newDraft =
    selection &&
    selection.kind !== "registration_grant" &&
    selection.value.version === 0 &&
    selection.value.edition_id === edition.id &&
    (selection.kind === "registration"
      ? Boolean(data?.canRegistration) && canRegister
      : canEdit)
      ? selection
      : null;
  const newDraftIsUnsaved =
    newDraft !== null &&
    (!data ||
      !kindList(data, newDraft.kind).some(
        (item) => item.id === newDraft.value.id,
      ));

  const tabs = TABS.filter(
    (t) => t.id !== "registrations" || data?.canRegistration,
  );

  const showStatusFilter =
    view === "tasks" || view === "timeline" || view === "registrations";
  const statusLabelsForView =
    view === "registrations" ? registrationLabels : taskLabels;
  const canArchiveFilter = crew.role === "admin" || crew.role === "coordinator";

  let newButtonKind: "task" | "zone" | "registration" | null = null;
  let newButtonLabel: string | null = null;
  if ((view === "tasks" || view === "timeline") && canEdit) {
    newButtonKind = "task";
    newButtonLabel = "Nový úkol";
  } else if (view === "zones" && canEdit) {
    newButtonKind = "zone";
    newButtonLabel = "Nová zóna";
  } else if (view === "registrations" && canRegister) {
    newButtonKind = "registration";
    newButtonLabel = "Nová registrace";
  }

  const grantAccountLabel =
    selection?.kind === "registration_grant"
      ? sanitizedCrew.members.find((m) => m.user_id === selection.value.user_id)
          ?.email || "Účet bez e-mailu"
      : null;

  return (
    <section
      className="ops-panel panel"
      data-view={view}
      ref={root}
      onFocusCapture={(event) => {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          target.closest("[data-ops-editor]") &&
          target.getAttribute("name")
        )
          fieldName.current = target.getAttribute("name");
      }}
    >
      <div className="section-heading compact">
        <h1 tabIndex={-1}>Provoz závodu</h1>
      </div>
      <div className="ops-tabs" role="group" aria-label="Provozní pohledy">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className="ops-tab"
            aria-pressed={view === tab.id}
            disabled={saving}
            onClick={() => changeView(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {view === "service" && (
        <>
          <CrewStaffingPanel
            edition={edition.id}
            ownOnly
            bindRefresh={bindStaffing}
            onRead={onStaffingRead}
          />
          <div className="ops-service-refresh">
            {serviceFailures.length > 0 && (
              <div role="alert" tabIndex={-1} className="error">
                <p>
                  {`${serviceFailures.join(", ").replace(/^./, (c) => c.toUpperCase())} se nepodařilo načíst. Zobrazené údaje nemusí být aktuální.${fullTime ? ` Celá služba byla naposledy načtena v ${fullTime}.` : ""}`}
                </p>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void refreshService()}
                >
                  Načíst znovu
                </button>
              </div>
            )}
            {serviceFailures.length === 0 && (
              <p className="ops-service-stamp">
                {fullTime
                  ? `Celá služba načtena v ${fullTime} – směny, pokyny, úkoly i údaje Crew.`
                  : "Služba se načítá…"}
              </p>
            )}
            <button
              ref={serviceButton}
              type="button"
              disabled={saving}
              onClick={() => void refreshService()}
            >
              Obnovit celou službu
            </button>
          </div>
        </>
      )}
      {view !== "service" && (
      <div className="ops-toolbar">
        <label>
          Hledat
          <input
            type="search"
            name="operations-search"
            maxLength={200}
            value={filters.search}
            disabled={saving}
            onChange={(e) => changeFilters({ search: e.target.value })}
          />
        </label>
        {showStatusFilter && (
          <label>
            Stav
            <select
              value={filters.status}
              disabled={saving}
              onChange={(e) => changeFilters({ status: e.target.value })}
            >
              <option value="all">Vše</option>
              {Object.entries(statusLabelsForView).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {canArchiveFilter && (
          <label>
            <input
              type="checkbox"
              checked={filters.includeArchived}
              disabled={saving}
              onChange={(e) =>
                changeFilters({ includeArchived: e.target.checked })
              }
            />
            Zobrazit archivované
          </label>
        )}
        {newButtonKind && newButtonLabel && (
          <button
            type="button"
            disabled={saving || !data}
            onClick={(e) =>
              rememberOpen(() => create(newButtonKind!), e.currentTarget)
            }
          >
            {newButtonLabel}
          </button>
        )}
        <button type="button" disabled={saving} onClick={reload}>
          Obnovit
        </button>
      </div>
      )}

      {loading && <p role="status">Načítání…</p>}
      {error && !(view === "service" && readFailed) && (
        <div role="alert" className="error" tabIndex={-1}>
          <p>{error}</p>
          <button
            type="button"
            disabled={saving}
            onClick={view === "service" ? () => void refreshService() : reload}
          >
            Zkusit načíst znovu
          </button>
        </div>
      )}
      {notice && !error && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}

      {data && (
        <>
          {view !== "service" && (
            <p className="notice">
              Zobrazen je uložený snímek dat bez automatického obnovování v
              reálném čase a bez offline režimu; změny ostatních lidí se objeví
              až po Obnovit.
            </p>
          )}

          {newDraft && newDraftIsUnsaved && (
            <div
              className="ops-detail panel"
              data-ops-editor
              tabIndex={-1}
              role="group"
              aria-label={detailLabel(newDraft)}
            >
              <h3>{newDraftHeading(newDraft.kind)}</h3>
              <OperationsEditor
                key={`${newDraft.kind}:${newDraft.value.id}:0`}
                kind={newDraft.kind}
                draft={newDraft.value}
                crew={sanitizedCrew}
                zones={editionZones}
                onChange={change}
                onSave={save}
                onCancel={cancel}
                disabled={saving}
                readOnly={
                  newDraft.kind === "registration" ? !canRegister : !canEdit
                }
              />
            </div>
          )}

          <OperationsViews
            edition={edition}
            crew={sanitizedCrew}
            userId={userId}
            data={data}
            view={view}
            search={filters.search}
            status={filters.status}
            includeArchived={filters.includeArchived}
            onOpen={(kind, id, source) =>
              rememberOpen(() => open(kind, id), source)
            }
            renderDetail={renderDetail}
            structuredService={staffingRead.own > 0}
          />

          {crew.role === "admin" && (
            <details className="ops-detail panel">
              <summary>Správa přístupu k registracím</summary>
              <p className="notice">
                Přístup k registracím je samostatné oprávnění nezávislé na roli
                crew. Kdo ho má, vidí a upravuje osobní údaje účastníků (jméno,
                kontakt, platby) — uděl ho jen těm, kdo registrace skutečně
                zpracovávají.
              </p>
              {sanitizedCrew.members.length === 0 && (
                <p>Žádné účty crew pro tento ročník.</p>
              )}
              <ul className="ops-list">
                {sanitizedCrew.members.map((m) => (
                  <li key={m.user_id}>
                    <button
                      type="button"
                      disabled={saving}
                      aria-expanded={
                        selection?.kind === "registration_grant" &&
                        selection.value.user_id === m.user_id
                      }
                      onClick={(e) =>
                        rememberOpen(
                          () => openGrant(m.user_id),
                          e.currentTarget,
                        )
                      }
                    >
                      {m.email || "Účet bez e-mailu"}
                    </button>
                  </li>
                ))}
              </ul>
              {selection?.kind === "registration_grant" &&
                selection.value.edition_id === edition.id &&
                sanitizedCrew.members.some(
                  (m) => m.user_id === selection.value.user_id,
                ) && (
                  <form
                    data-ops-editor
                    tabIndex={-1}
                    aria-label="Detail: Přístup k registracím"
                    className="crew-form-grid"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!saving) void save(selection.value);
                    }}
                  >
                    <fieldset disabled={saving}>
                      <p>Přístup pro: {grantAccountLabel}</p>
                      <label>
                        <input
                          type="checkbox"
                          name="can_registration"
                          checked={selection.value.can_registration}
                          onChange={(e) =>
                            change({
                              ...selection.value,
                              can_registration: e.target.checked,
                            })
                          }
                        />
                        Může správovat registrace
                      </label>
                    </fieldset>
                    <div>
                      <button type="submit" disabled={saving}>
                        Uložit
                      </button>
                      <button type="button" disabled={saving} onClick={cancel}>
                        Zrušit
                      </button>
                    </div>
                  </form>
                )}
            </details>
          )}
        </>
      )}
    </section>
  );
}
