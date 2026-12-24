"use client";
import { DirectoryPanel } from "./directory-panel";
import { ThemeSwitch } from "@/components/theme-switch";
import "./partner-navigation.css";
import {
  PartnerFulfillments,
  fulfillmentRows,
  type FulfillmentFilter,
} from "./partner-fulfillments";
import { SessionRecovery, SessionWorkspaceAvailable } from "./session-recovery";
import { retryAuthRead, retrySessionReadsEvent } from "@/lib/session-recovery";
import { appPath } from "@/lib/app-path";

import {
  FormEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  Data,
  Deliverable,
  DeliverableInput,
  Edition,
  fulfillmentStatuses,
  PartnerInput,
  type PartnerWriteScope,
  partnerWriteScope,
  partnerPayload,
  partnerAuditSnapshot,
  Prospect,
  dateLabel,
  emptyPartner,
  message,
  partnerOwnerAdminRequired,
  partnerInput,
  statuses,
  statusLabel,
  todayPrague,
  isHttpUrl,
  historicalAmount,
  normalized,
} from "@/lib/model";
import {
  loadData,
  PartnerWriteRejected,
  saveDeliverable,
  savePartner,
  saveNewPartnerDraft,
  sessionRecovery,
  type PartnerCreation,
  supabase,
} from "@/lib/backend";
import {
  demoUser,
  readDemo,
  resetDemo,
  writeDemoDeliverable,
  writeDemoPartner,
} from "@/lib/demo";
import { Intake } from "./intake";
import { InlineTextarea } from "./inline-textarea";
import { NotePreview } from "./note-preview";
import { PartnerInlineField, type PartnerField } from "./partner-inline-field";
import {
  cancelPartnerFieldEdit,
  savePartnerFieldEdit,
  type PartnerFieldEdit,
  type PartnerFieldKey,
} from "@/lib/partner-field-edit";
import { Finance } from "./finance";
import { ManualBudget } from "./manual-budget";
import { readBudgetItems, type BudgetItems } from "@/lib/budget-items";
import { PartnerBudget } from "./partner-budget";
import { PartnerLedger } from "./partner-ledger";
import {
  barterLabel,
  readLedger,
  type LedgerIndex,
} from "@/lib/partner-ledger";
import { czk } from "@/lib/finance";
import { SocialLogin } from "./social-login";
import { routeRecoveryCallback } from "@/lib/password-recovery";
import { PartnerToolbar } from "./partner-toolbar";
import {
  PartnerCards,
  PartnerTable,
  listPosition,
  restoreListPosition,
  usePartnerLayout,
  type ListPosition,
} from "./partner-table";
import {
  partnerColumns,
  sortPartners,
  filterPartners,
  contactTerm,
  defaultPartnerStatuses,
  type MultiSelection,
  type PartnerSort,
} from "@/lib/partner-list";
import { PartnerInvoiceCell } from "./partner-invoice-cell";
import {
  readPartnerInvoices,
  writePartnerInvoice,
  type InvoiceIndex,
} from "@/lib/partner-invoices";
import { PartnerAmountCells } from "./partner-amount-cells";
import {
  demoPartnerAmounts,
  readPartnerAmounts,
  writePartnerAmount,
  type AmountIndex,
} from "@/lib/partner-amounts";
import { financeKey } from "@/lib/finance";

function Badge({ value }: { value: string }) {
  return (
    <span
      className={`badge ${value === "potvrzen" || value === "splněno" ? "positive" : value === "zamítnut" ? "negative" : ""}`}
    >
      {statusLabel(value)}
    </span>
  );
}
// Actions that would unmount these editors wait until the user saves or cancels.
// An unchanged inline editor (data-clean) is closed instead of blocking.
const unfinishedSelector =
  "#content [data-directory-pending], #content .partner-inline-editor:not([data-clean]), #content .partner-amount-form, #content .pt-panel form:not([data-clean])";
// Any open list editor, also an unchanged one: the list allows only one.
const listEditorSelector = "#content .pt-panel form";
const unfinishedHint =
  "Rozepsanou úpravu nejprve ulož, nebo ji zruš (Uložit / Zrušit). Do té doby nelze měnit zobrazení, filtry, ročník ani přejít jinam.";
// A quick creation that is running or whose result is not verified yet.
// Closing it would drop the original request and a new attempt could create
// a second firm, so it stays open until Založit resolves it.
const creatingSelector = "#content [data-partner-creating]";
const creationHint =
  "Založení partnera zatím není ověřené. Stiskni Založit – nejprve se ověří původní požadavek a druhá firma nevznikne. Do té doby nelze rychlé založení zavřít ani přejít jinam.";
// Cancelled quick-create values, kept only in memory (no browser storage).
type QuickRestore = { values: PartnerInput; expanded: boolean };
// Separate Partners release: the manual Budget screen and budget_items stay
// out of this build. Permissions are still enforced by the database.
const partnersOnly = process.env.NEXT_PUBLIC_PARTNERS_ONLY === "true";
const themeKey = "svdt-color-theme";
function subscribeTheme(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}
// Same stored theme choice as ThemeSwitch, shown as one compact icon toggle.
function PartnerThemeToggle() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.dataset.theme,
    () => undefined,
  );
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className="pv9-icon-button pv9-theme"
      aria-pressed={dark}
      title="Přepnout světlý / tmavý režim"
      onClick={() => {
        const value = dark ? "light" : "dark";
        const root = document.documentElement;
        root.dataset.theme = value;
        root.dataset.themeChoice = value;
        try {
          localStorage.setItem(themeKey, value);
        } catch {
          // The current page still uses the selected theme.
        }
      }}
    >
      <span className="sr-only">Tmavý režim</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {dark ? (
          <path
            d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : (
          <>
            <circle
              cx="12"
              cy="12"
              r="4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
    </button>
  );
}
function AccountIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle
        cx="12"
        cy="8"
        r="4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M4 21a8 8 0 0 1 16 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
function Field({
  label,
  name,
  type = "text",
  defaultValue = "",
  required = false,
  maxLength,
  readOnly,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string;
  required?: boolean;
  maxLength?: number;
  readOnly?: boolean;
}) {
  return (
    <label>
      {label}
      {required ? " *" : ""}
      <input
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        maxLength={maxLength}
        readOnly={readOnly}
      />
    </label>
  );
}

export function PartnersApp({ demo = false }: { demo?: boolean }) {
  const [user, setUser] = useState<string | null>(demo ? demoUser : null);
  const [checking, setChecking] = useState(!demo);
  const [authAttempt, setAuthAttempt] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    if (demo) return;
    if (routeRecoveryCallback()) return;
    const callback = new URL(window.location.href);
    const fragment = new URLSearchParams(callback.hash.slice(1));
    if (callback.searchParams.has("error") || fragment.has("error")) {
      setError(
        "Přihlášení nebylo dokončeno. Zkus to znovu nebo použij jiný způsob přihlášení.",
      );
      for (const key of ["error", "error_code", "error_description"]) {
        callback.searchParams.delete(key);
        fragment.delete(key);
      }
      callback.hash = fragment.toString();
      window.history.replaceState(
        null,
        "",
        callback.pathname + callback.search + callback.hash,
      );
    }
    const db = supabase();
    if (!db) {
      setChecking(false);
      return;
    }
    let alive = true;
    let sessionChanged = false;
    retryAuthRead(() => db.auth.getUser())
      .then(({ data, error }) => {
        if (alive && !sessionChanged) {
          setUser(data.user?.id || null);
          setChecking(false);
          if (error && error.name !== "AuthSessionMissingError")
            setError("Přihlášení se nepodařilo ověřit. Přihlas se znovu.");
        }
      })
      .catch(() => {
        if (!alive || sessionChanged) return;
        setChecking(false);
        setError("Přihlášení se nepodařilo ověřit. Zkus to znovu.");
      });
    const { data: subscription } = db.auth.onAuthStateChange(
      (event, session) => {
        if (!alive || event === "INITIAL_SESSION") return;
        sessionChanged = true;
        setUser(
          (previous) =>
            session?.user.id ??
            (sessionRecovery.keepWorkspace(previous) ? previous : null),
        );
        setError("");
        setChecking(false);
      },
    );
    return () => {
      alive = false;
      subscription.subscription.unsubscribe();
    };
  }, [demo, authAttempt]);
  if (checking)
    return (
      <main className="auth">
        <ThemeSwitch />
        <p role="status">Ověřuji přihlášení…</p>
      </main>
    );
  if (!user)
    return (
      <Login
        error={error}
        onRetry={
          error
            ? () => {
                setError("");
                setChecking(true);
                setAuthAttempt((attempt) => attempt + 1);
              }
            : undefined
        }
      />
    );
  if (demo) return <PartnersWorkspace key={user} demo user={user} />;
  return (
    <SessionRecovery key={user} userId={user} loginPath="/">
      <PartnersWorkspace demo={false} user={user} />
    </SessionRecovery>
  );
}

function PartnersWorkspace({ demo, user }: { demo: boolean; user: string }) {
  const [data, setData] = useState<Data | null>(null);
  const latestData = useRef<Data | null>(null);
  const [editionId, setEditionId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [partnerFinance, setPartnerFinance] = useState(false);
  const [budgetPartner, setBudgetPartner] = useState<string | null>(null);
  const [financeOrganization, setFinanceOrganization] = useState("");
  const [draft, setDraft] = useState<PartnerInput | null>(null);
  const [quickCreate, setQuickCreate] = useState(false);
  // Last cancelled quick creation: only in memory for this login and edition.
  const [quickStash, setQuickStash] = useState<
    (QuickRestore & { edition: string; start: PartnerInput }) | null
  >(null);
  const [quickRestore, setQuickRestore] = useState<QuickRestore | null>(null);
  const [view, setView] = useState<
    "partners" | "directory" | "fulfillments" | "intake" | "finance"
  >("partners");
  const [fulfillmentFilter, setFulfillmentFilter] = useState<FulfillmentFilter>(
    {
      mode: "open",
      search: "",
    },
  );
  const [focusDeliverable, setFocusDeliverable] = useState<string | null>(null);
  const [fromFulfillments, setFromFulfillments] = useState(false);
  const [fromDirectory, setFromDirectory] = useState(false);
  const detailEditing = useRef(false);
  const setDetailEditing = useCallback((editing: boolean) => {
    detailEditing.current = editing;
  }, []);
  const [ledgerSnapshot, setLedgerSnapshot] = useState<{
    edition: string;
    rows?: LedgerIndex;
    unavailable: boolean;
  }>();
  const [ledgerRevision, setLedgerRevision] = useState(0);
  const currentLedger =
    ledgerSnapshot?.edition === editionId ? ledgerSnapshot : undefined;
  const ledger = currentLedger?.unavailable ? null : currentLedger?.rows;
  const reloadLedger = useCallback(() => setLedgerRevision((n) => n + 1), []);
  useEffect(() => {
    if (demo || !data || !editionId) return;
    const snapshot = data;
    let active = true;
    let pending = false;
    async function read() {
      if (pending) return;
      pending = true;
      let rows: LedgerIndex | null;
      try {
        rows = await readLedger(supabase()!, editionId);
        if (active && rows && view === "finance") {
          const organizations = new Set(
            snapshot.organizations.map((organization) => organization.id),
          );
          const known = new Set(
            snapshot.prospects
              .filter((prospect) => organizations.has(prospect.organization_id))
              .map((prospect) => prospect.id),
          );
          if (Object.keys(rows).some((prospect) => !known.has(prospect))) {
            try {
              const latest = await loadData();
              const available = new Set(
                latest.organizations.map((organization) => organization.id),
              );
              if (
                active &&
                latest.prospects.some(
                  (prospect) =>
                    rows?.[prospect.id] &&
                    !known.has(prospect.id) &&
                    available.has(prospect.organization_id),
                )
              ) {
                latestData.current = latest;
                setData(latest);
              }
            } catch {
              // Keep the available rows and try missing partner metadata on the next poll.
            }
          }
        }
      } catch {
        rows = null;
      } finally {
        pending = false;
      }
      if (active) {
        setLedgerSnapshot((previous) => ({
          edition: editionId,
          // A transient failure must leave the selected payment editor mounted.
          rows:
            rows ??
            (previous?.edition === editionId ? previous.rows : undefined),
          unavailable: rows === null,
        }));
      }
    }
    void read();
    window.addEventListener("focus", read);
    const timer =
      view === "finance" ? window.setInterval(read, 5000) : undefined;
    return () => {
      active = false;
      window.removeEventListener("focus", read);
      window.clearInterval(timer);
    };
  }, [demo, data, editionId, view, ledgerRevision]);

  const [budgetSnapshot, setBudgetSnapshot] = useState<{
    edition: string;
    // undefined means access is unknown, null means the server denied access.
    data: BudgetItems | null | undefined;
    unavailable: boolean;
  }>();
  const manualBudget =
    budgetSnapshot?.edition === editionId && budgetSnapshot.data !== null
      ? budgetSnapshot
      : undefined;
  const [budgetRevision, setBudgetRevision] = useState(0);
  const reloadBudget = () => setBudgetRevision((revision) => revision + 1);
  useEffect(() => {
    if (demo || partnersOnly || !editionId) return;
    let active = true;
    let pending = false;
    async function read() {
      if (pending) return;
      pending = true;
      try {
        const result = await readBudgetItems(supabase()!, editionId);
        if (active)
          setBudgetSnapshot({
            edition: editionId,
            data: result,
            unavailable: false,
          });
      } catch {
        if (active)
          setBudgetSnapshot((previous) => ({
            edition: editionId,
            data: previous?.edition === editionId ? previous.data : undefined,
            unavailable: true,
          }));
      } finally {
        pending = false;
      }
    }
    void read();
    window.addEventListener("focus", read);
    const timer =
      view === "finance" ? window.setInterval(read, 5000) : undefined;
    return () => {
      active = false;
      window.removeEventListener("focus", read);
      window.clearInterval(timer);
    };
  }, [demo, editionId, view, budgetRevision]);

  const [amounts, setAmounts] = useState<AmountIndex | null>();
  const [amountRevision, setAmountRevision] = useState(0);
  function reloadAmounts() {
    setAmounts(undefined);
    setAmountRevision((n) => n + 1);
  }
  useEffect(() => {
    let current = true;
    setAmounts(undefined);
    if (data && editionId && view === "partners") {
      async function loadAmounts(snapshot: Data) {
        try {
          const next = demo
            ? demoPartnerAmounts(snapshot)
            : await readPartnerAmounts(supabase()!, editionId);
          if (current) setAmounts(next);
        } catch {
          if (current) setAmounts(null);
        }
      }
      void loadAmounts(data);
    }
    return () => {
      current = false;
    };
  }, [data, demo, editionId, view, amountRevision]);
  const [invoices, setInvoices] = useState<InvoiceIndex | null>();
  const [invoiceRevision, setInvoiceRevision] = useState(0);
  const [waitingForInvoiceRefresh, setWaitingForInvoiceRefresh] = useState(false);
  const sessionAvailable = useContext(SessionWorkspaceAvailable);
  useLayoutEffect(() => {
    if (!sessionAvailable) setInvoices(undefined);
  }, [sessionAvailable]);
  function reloadInvoices(message?: string) {
    if (message) setNotice(message);
    setInvoices(undefined);
    setInvoiceRevision((n) => n + 1);
  }
  useEffect(() => {
    let current = true;
    setInvoices(undefined);
    if (
      sessionAvailable &&
      !waitingForInvoiceRefresh &&
      !demo &&
      data &&
      editionId &&
      view === "partners"
    ) {
      readPartnerInvoices(supabase()!, editionId).then(
        (next) => {
          if (current) setInvoices(next);
        },
        () => {
          if (current) setInvoices(null);
        },
      );
    }
    return () => {
      current = false;
    };
  }, [data, demo, editionId, view, invoiceRevision, sessionAvailable, waitingForInvoiceRefresh]);
  function reloadFinancialAccess() {
    reloadAmounts();
    reloadLedger();
    reloadInvoices("Finanční přístup nebo stav ročníku se změnil.");
  }
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<MultiSelection>(defaultPartnerStatuses);
  const [showFullTable, setShowFullTable] = useState(false);
  const pendingWrite = useRef<{ fingerprint: string; id: string } | null>(null);
  const [owner, setOwner] = useState<MultiSelection>(null);
  const [due, setDue] = useState<MultiSelection>(null);
  const [sort, setSort] = useState<PartnerSort>({
    column: "next_contact",
    direction: "asc",
  });
  const [inlineEdits, setInlineEdits] = useState<
    Record<string, Partial<PartnerInput>>
  >({});
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [inlineSaving, setInlineSaving] = useState<string | null>(null);
  const inlineLock = useRef(false);
  const generation = useRef(0);
  const listRef = useRef<HTMLElement>(null);
  const listReturn = useRef<ListPosition>(null);
  const hasInlineEdits = Object.keys(inlineEdits).length > 0;
  const layout = usePartnerLayout(listRef, hasInlineEdits);
  useEffect(() => {
    // Back from the detail: same list position and focus on the partner.
    if (view !== "partners" || selected || !data || !listReturn.current) return;
    restoreListPosition(listReturn.current);
    listReturn.current = null;
  }, [view, selected, data]);
  const refresh = useCallback(async () => {
    const ticket = ++generation.current;
    setLoading(true);
    setError("");
    try {
      const d = demo ? readDemo() : await loadData();
      if (ticket !== generation.current) return null;
      latestData.current = d;
      setData(d);
      const byYear = d.editions.toSorted((a, b) => b.year - a.year);
      setEditionId((id) =>
        d.editions.some((e) => e.id === id)
          ? id
          : byYear.find((e) => !e.archived)?.id || byYear[0]?.id || "",
      );
      return d;
    } catch (e) {
      if (ticket === generation.current) setError(message(e));
      return null;
    } finally {
      if (ticket === generation.current) {
        setLoading(false);
        setWaitingForInvoiceRefresh(false);
      }
    }
  }, [demo]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (demo) return;
    function retryReads() {
      // The session and the refreshed partner list would otherwise start two
      // invoice reads. The later one can replace a manual retry mid-click.
      setWaitingForInvoiceRefresh(true);
      void refresh();
      setLedgerRevision((n) => n + 1);
      setBudgetRevision((n) => n + 1);
      setAmountRevision((n) => n + 1);
      setInvoices(undefined);
    }
    window.addEventListener(retrySessionReadsEvent, retryReads);
    return () => window.removeEventListener(retrySessionReadsEvent, retryReads);
  }, [demo, refresh]);
  const edition = data?.editions.find((e) => e.id === editionId);
  const member = data?.members.find(
    (m) => m.edition_id === editionId && m.user_id === user,
  );
  const canEdit = !!member && member.role !== "viewer" && !edition?.archived;
  const prospects =
    data?.prospects.filter((p) => p.edition_id === editionId) || [];
  const p = prospects.find((p) => p.id === selected);
  const selectedLedger = p && currentLedger?.rows?.[p.id];
  const records = data
    ? filterPartners(
        prospects,
        data,
        { search, status, owner, due },
        todayPrague(),
      )
    : prospects;
  const sortedRecords = data
    ? sortPartners(records, data, sort, amounts, invoices, ledger)
    : records;
  async function logout() {
    sessionRecovery.abandon();
    const { error } = await supabase()!.auth.signOut();
    if (error) setError(message(error));
  }
  async function persistPartner(
    input: PartnerInput,
    scope: PartnerWriteScope,
    creation?: PartnerCreation,
  ) {
    if (demo) return writeDemoPartner(editionId, input, scope);
    if (creation) return saveNewPartnerDraft(editionId, input, creation);
    const fingerprint = JSON.stringify([
      editionId,
      partnerPayload(input, scope),
    ]);
    if (pendingWrite.current?.fingerprint !== fingerprint)
      pendingWrite.current = { fingerprint, id: crypto.randomUUID() };
    const request = pendingWrite.current;
    const id = await savePartner(editionId, input, scope, request.id);
    if (pendingWrite.current === request) pendingWrite.current = null;
    return id;
  }
  async function savedPartner(
    input: PartnerInput,
    scope: PartnerWriteScope | null,
    creation?: PartnerCreation,
  ) {
    // Quick create opens the new firm; an open list editor must not be lost.
    if (quick && openWork()) {
      setWorkHint(unfinishedHint);
      throw Error(unfinishedHint);
    }
    const id = scope ? await persistPartner(input, scope, creation) : input.id!;
    setDraft(null);
    setSelected(id);
    setNotice("Partner byl uložen.");
    await refresh();
  }
  async function finishPartnerField(
    prospectId: string,
    key: PartnerFieldKey,
    value: string | null,
    edit: PartnerFieldEdit,
  ) {
    if (inlineLock.current)
      throw Error("Probíhá ukládání jiného údaje. Zkus to znovu.");
    function findCurrent(data: Data | null) {
      const current = data?.prospects.find(
        (row) => row.id === prospectId && row.edition_id === editionId,
      );
      if (!data || !current)
        throw Error(
          value === null
            ? "Aktuální hodnotu se nepodařilo ověřit. Zkus Zrušit znovu."
            : "Aktuální údaje se nepodařilo načíst. Zkus Uložit znovu.",
        );
      const record = data.editions.find((row) => row.id === editionId);
      const role = data.members.find(
        (row) => row.edition_id === editionId && row.user_id === user,
      )?.role;
      if (!record || record.archived) throw Error("EDITION_ARCHIVED");
      if (!role || role === "viewer") throw Error("ACCESS_DENIED");
      return partnerInput(data, current);
    }
    inlineLock.current = true;
    setInlineSaving(prospectId);
    setNotice("");
    try {
      const read = async () => findCurrent(await refresh());
      if (value === null) {
        await cancelPartnerFieldEdit(edit, read);
        return;
      }
      await savePartnerFieldEdit({
        current: findCurrent(latestData.current),
        key,
        value,
        edit,
        write: async ({ input, scope, requestId }) => {
          if (!demo) return savePartner(editionId, input, scope, requestId);
          try {
            return writeDemoPartner(editionId, input, scope);
          } catch (error) {
            throw new PartnerWriteRejected(message(error), "DEMO_REJECTED");
          }
        },
        read,
      });
      setNotice("Partner byl uložen.");
    } catch (error) {
      if ((error as Error).message?.includes("VERSION_CONFLICT"))
        await refresh();
      throw error;
    } finally {
      inlineLock.current = false;
      setInlineSaving(null);
    }
  }
  function nextStep(record: Prospect, name: string) {
    return (
      <PartnerInlineField
        field={{
          label: `Další krok: ${name}`,
          format: "note",
          noteTarget: "krok",
          maxLength: 300,
          enterSaves: true,
        }}
        value={record.next_step ?? ""}
        canOpen={() => !keepListWork()}
        onFinish={
          canEdit
            ? (value, edit) =>
                finishPartnerField(record.id, "next_step", value, edit)
            : undefined
        }
      />
    );
  }
  async function savedDeliverable(input: DeliverableInput) {
    if (demo) writeDemoDeliverable(editionId, input);
    else await saveDeliverable(editionId, input);
    setNotice("Plnění bylo uloženo.");
    await refresh();
  }
  function editInline(prospect: Prospect, patch: Partial<PartnerInput>) {
    if (!data) return;
    const next = {
      version: prospect.version,
      organization_version: data.organizations.find(
        (o) => o.id === prospect.organization_id,
      )!.version,
      ...inlineEdits[prospect.id],
      ...patch,
    };
    setInlineEdits((edits) => ({ ...edits, [prospect.id]: next }));
    return next;
  }
  async function saveInline(prospect: Prospect, patch: Partial<PartnerInput>) {
    if (!data || inlineLock.current) return false;
    // Refused before anything is written or kept: the control shows the
    // stored value again and the other editor stays mounted.
    if (competingWork(prospect.id, patch)) {
      setWorkHint(unfinishedHint);
      return false;
    }
    const next = editInline(prospect, patch)!;
    inlineLock.current = true;
    setInlineSaving(prospect.id);
    setError("");
    setNotice("");
    try {
      const base = partnerInput(data, prospect);
      const input = { ...base, ...next };
      const scope = partnerWriteScope(base, input);
      if (scope) await persistPartner(input, scope);
      setInlineEdits((edits) => {
        const { [prospect.id]: _, ...rest } = edits;
        return rest;
      });
      setNotice("Řádek byl uložen.");
      await refresh();
      return true;
    } catch (e) {
      if (
        e instanceof PartnerWriteRejected &&
        e.message === partnerOwnerAdminRequired
      ) {
        setInlineEdits((edits) => {
          const { [prospect.id]: rejected, ...rest } = edits;
          if (!rejected) return edits;
          const { owner_id: _, version, organization_version, ...fields } =
            rejected;
          return Object.keys(fields).length
            ? {
                ...rest,
                [prospect.id]: { ...fields, version, organization_version },
              }
            : rest;
        });
      }
      setError(message(e));
      return false;
    } finally {
      inlineLock.current = false;
      setInlineSaving(null);
    }
  }
  function openPartner(id: string, finance = false) {
    if (keepWork()) return;
    if (draft) {
      if (!canLeave()) return;
      setDraft(null);
    }
    if (view === "partners" && !selected) listReturn.current = listPosition(id);
    setEditingNote(null);
    setPartnerFinance(finance);
    setFromFulfillments(false);
    setFocusDeliverable(null);
    setView("partners");
    setSelected(id);
    setNotice("");
  }
  const fulfillmentList =
    data && edition ? fulfillmentRows(data, editionId, todayPrague()) : [];
  const openFulfillments = fulfillmentList.filter((row) => row.open).length;
  const [workHint, setWorkHint] = useState("");
  // Open local editors with changes, unsaved row changes or a running save.
  // A clean note or an unchanged inline editor is not unfinished work.
  function openWork() {
    return (
      hasInlineEdits ||
      !!inlineSaving ||
      !!document.querySelector(unfinishedSelector)
    );
  }
  function creatingWork() {
    return !!document.querySelector(creatingSelector);
  }
  function hintedWork() {
    return (
      openWork() ||
      creatingWork() ||
      !!document.querySelector(listEditorSelector)
    );
  }
  const hintCheck = useRef(hintedWork);
  useLayoutEffect(() => {
    hintCheck.current = hintedWork;
  });
  useEffect(() => {
    if (!workHint) return;
    // The hint disappears as soon as the editor is saved or cancelled.
    function check() {
      if (!hintCheck.current()) setWorkHint("");
    }
    check();
    const root = document.getElementById("content");
    const observer = new MutationObserver(check);
    if (root) observer.observe(root, { childList: true, subtree: true });
    document.addEventListener("focusin", check);
    return () => {
      observer.disconnect();
      document.removeEventListener("focusin", check);
    };
  }, [workHint]);
  // A row change while another list editor is open could filter out or
  // re-render that editor. A field's own pending change may still be saved.
  function competingWork(prospectId: string, patch: Partial<PartnerInput>) {
    if (document.querySelector(listEditorSelector)) return true;
    const own = Object.keys(patch);
    return Object.entries(inlineEdits).some(([id, edit]) =>
      Object.keys(edit).some(
        (key) =>
          key !== "version" &&
          key !== "organization_version" &&
          (id !== prospectId || (own.length > 0 && !own.includes(key))),
      ),
    );
  }
  // Refuses an action that would discard an open editor and says why.
  // Nothing is sent or dropped: the editor keeps its draft and request.
  function keepWork() {
    if (!openWork()) {
      setWorkHint("");
      return false;
    }
    setWorkHint(unfinishedHint);
    return true;
  }
  // The list allows one open editor at a time; the detail may keep several.
  function keepListWork() {
    if (!document.querySelector(listEditorSelector)) return keepWork();
    setWorkHint(unfinishedHint);
    return true;
  }
  function canLeave(includeInline = false) {
    // Logout (includeInline) stays possible and asks below; anything else must
    // not drop a running or unverified quick creation.
    if (!includeInline && creatingWork()) {
      setWorkHint(creationHint);
      return false;
    }
    const dirty =
      !!draft || detailEditing.current || (includeInline && openWork());
    return (
      !dirty ||
      window.confirm("Opustit rozepsané úpravy? Neuložené změny se ztratí.")
    );
  }
  function showSection(
    next: "partners" | "directory" | "fulfillments" | "intake" | "finance",
  ) {
    if (next === "finance" && partnersOnly && !demo) return false;
    if (keepWork() || !canLeave()) return false;
    setEditingNote(null);
    detailEditing.current = false;
    setFromDirectory(false);
    setView(next);
    setDraft(null);
    setSelected(null);
    setFocusDeliverable(null);
    setFromFulfillments(false);
    setNotice("");
    return true;
  }
  function openFulfillment(prospectId: string, deliverableId: string) {
    if (keepWork()) return;
    setPartnerFinance(false);
    setFocusDeliverable(deliverableId);
    setFromFulfillments(true);
    setView("partners");
    setSelected(prospectId);
    setNotice("");
  }
  function resetFilters() {
    setSearch("");
    setStatus(defaultPartnerStatuses);
    setOwner(null);
    setDue(null);
  }
  const quick = quickCreate && !!draft && !draft.id;
  function startQuickCreate() {
    if (quick) {
      document.getElementById("partner-quick-name")?.focus();
      return;
    }
    setNotice("");
    setQuickRestore(null);
    setQuickCreate(true);
    setDraft({
      ...emptyPartner(),
      status: "neosloven",
      owner_id: member && member.role !== "viewer" ? user : "",
    });
  }
  function changeEdition(id: string) {
    setInlineEdits({});
    setQuickStash(null);
    setQuickRestore(null);
    setEditingNote(null);
    setFromDirectory(false);
    setEditionId(id);
    setBudgetPartner(null);
    setSelected(null);
    setDraft(null);
    setNotice("");
    resetFilters();
    setShowFullTable(false);
    detailEditing.current = false;
    setFromFulfillments(false);
    setFocusDeliverable(null);
    setFulfillmentFilter({ mode: "open", search: "" });
    setView((current) => (current === "fulfillments" ? current : "partners"));
  }
  const accountName = demo
    ? "Ukázkový prostor"
    : member?.display_name || "Přihlášený účet";
  // Only facts from the verified session and the current membership.
  const accessLabel = demo
    ? "Fiktivní data"
    : !member
      ? "Bez přístupu k vybranému ročníku"
      : edition?.archived
        ? "Archivovaný ročník · pouze ke čtení"
        : member.role === "viewer"
          ? "Pouze ke čtení"
          : "Může upravovat partnery";
  // Full page navigation from the header would drop every open editor.
  function leavePage(event: ReactMouseEvent<HTMLAnchorElement>) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    if (keepWork() || !canLeave()) event.preventDefault();
  }
  function closeAccount(element: HTMLElement) {
    const menu = element.closest("details");
    if (menu) menu.open = false;
  }
  // Import and crew sit in the top navigation; on phones in the account menu.
  function secondaryLinks(className: string) {
    if (demo) return null;
    return (
      <>
        <button
          type="button"
          className={className}
          aria-current={view === "intake" ? "page" : undefined}
          onClick={(event) => {
            closeAccount(event.currentTarget);
            showSection("intake");
          }}
        >
          Podklady k importu
        </button>
        <a className={className} href={appPath("/crew")} onClick={leavePage}>
          Lidi a crew <span aria-hidden="true">↗</span>
        </a>
      </>
    );
  }
  return (
    <div className="partners-shell partner-v9">
      <a className="skip" href="#content">
        Přejít na obsah
      </a>
      <header className="partner-topbar">
        <a
          className="partner-brand"
          href={appPath(demo ? "/demo" : "/")}
          onClick={leavePage}
        >
          SVDT
        </a>
        <select
          className="partner-edition"
          aria-label="Ročník"
          data-archived={edition?.archived ? "true" : undefined}
          disabled={!!draft || !!inlineSaving}
          value={editionId}
          onChange={(e) => {
            if (!keepWork() && canLeave()) changeEdition(e.target.value);
          }}
        >
          {data?.editions
            .toSorted((a, b) => b.year - a.year)
            .map((e) => (
              <option key={e.id} value={e.id}>
                {e.archived ? `${e.year} · archiv` : e.year}
              </option>
            ))}
        </select>
        <nav className="partner-nav" aria-label="Sekce partnerů">
          <button
            type="button"
            aria-current={view === "partners" ? "page" : undefined}
            onClick={() => showSection("partners")}
          >
            Partneři
          </button>
          <button
            type="button"
            aria-current={view === "directory" ? "page" : undefined}
            onClick={() => showSection("directory")}
          >
            Adresář
          </button>
          <button
            type="button"
            aria-current={view === "fulfillments" ? "page" : undefined}
            onClick={() => showSection("fulfillments")}
          >
            Plnění
            {edition && (
              <span className="partner-nav-count">
                {openFulfillments}
                <span className="sr-only"> otevřených</span>
              </span>
            )}
          </button>
          {demo && (
            <button
              type="button"
              aria-current={view === "finance" ? "page" : undefined}
              onClick={() => {
                if (showSection("finance")) setFinanceOrganization("");
              }}
            >
              Finance
            </button>
          )}
          {!demo &&
            !partnersOnly &&
            (Object.keys(ledger ?? {}).length > 0 ||
              manualBudget ||
              view === "finance") && (
              <button
                type="button"
                aria-current={view === "finance" ? "page" : undefined}
                onClick={() => {
                  if (showSection("finance")) setBudgetPartner(null);
                }}
              >
                Rozpočet
              </button>
            )}
          {secondaryLinks("partner-nav-secondary")}
        </nav>
        <div className="partner-tools">
          <PartnerThemeToggle />
          <details className="partner-account">
            <summary className="pv9-icon-button">
              <AccountIcon />
              <span className="sr-only">Účet: </span>
              <span className="partner-account-name">{accountName}</span>
            </summary>
            <div className="partner-account-menu">
              <p className="partner-account-who">{accountName}</p>
              <p className="muted">{accessLabel}</p>
              {secondaryLinks("partner-menu-secondary")}
              {demo && (
                <a href={appPath("/")} onClick={leavePage}>
                  Skutečná evidence ↗
                </a>
              )}
              {!demo && (
                <button
                  type="button"
                  onClick={(event) => {
                    closeAccount(event.currentTarget);
                    if (canLeave(true)) void logout();
                  }}
                >
                  Odhlásit se
                </button>
              )}
            </div>
          </details>
        </div>
      </header>
      <div className="workspace">
        <main id="content">
          <div className="banners">
            {demo && (
              <div className="notice demo pv9-demo">
                <strong>DEMO</strong>
                <span>Fiktivní data · změny jen v tomto prohlížeči.</span>
                <button
                  className="quiet"
                  disabled={!!inlineSaving}
                  onClick={() => {
                    if (keepWork()) return;
                    setInlineEdits({});
                    setEditingNote(null);
                    resetDemo();
                    localStorage.removeItem(financeKey);
                    setView("partners");
                    setDraft(null);
                    setSelected(null);
                    void refresh();
                  }}
                >
                  Obnovit demo
                </button>
              </div>
            )}
            {edition?.archived && (
              <div className="notice">Archivovaný ročník · pouze ke čtení.</div>
            )}
            {error && (
              <div className="error" role="alert">
                {error}{" "}
                <button
                  disabled={!!inlineSaving}
                  onClick={() => {
                    setInlineEdits({});
                    void refresh();
                  }}
                >
                  {hasInlineEdits
                    ? "Načíst aktuální data a zahodit úpravy"
                    : "Načíst znovu"}
                </button>
              </div>
            )}
            {workHint && (
              <p className="notice pv9-work-hint" role="alert">
                {workHint}
              </p>
            )}
            {notice && (
              <p className="success" role="status">
                {notice}
              </p>
            )}
            {loading && (
              <p role="status" className="muted small">
                Načítám aktuální data…
              </p>
            )}
          </div>
          {data &&
            (!edition ? (
              <div className="empty">
                <h1>Zatím nemáš přístup k ročníku.</h1>
                <p>
                  Správce ti musí přidělit členství. Přihlášení samo o sobě
                  přístup k partnerům nedává.
                </p>
              </div>
            ) : view === "directory" ? (
              <DirectoryPanel
                contacts={data}
                key={editionId}
                demo={demo}
                edition={edition}
                member={member}
                members={data.members}
                refresh={refresh}
                onYear={
                  data.editions.some(
                    (x) =>
                      x.event_id === edition.event_id && x.year > edition.year,
                  )
                    ? undefined
                    : (id) => {
                        changeEdition(id);
                        setView("directory");
                      }
                }
                onBack={() => {
                  if (showSection("partners")) resetFilters();
                }}
                onOpen={async (id) => {
                  if (keepWork()) return;
                  const latest = await refresh();
                  if (
                    !latest?.prospects.some(
                      (p) => p.id === id && p.edition_id === editionId,
                    )
                  ) {
                    setNotice(
                      "Firmu se nepodařilo načíst. Zkontroluj přístup a obnov adresář.",
                    );
                    return;
                  }
                  setFromDirectory(true);
                  openPartner(id);
                }}
              />
            ) : view === "finance" && demo ? (
              <Finance
                key={editionId}
                data={data}
                editionId={editionId}
                organizationId={financeOrganization}
                onPartner={(id) => {
                  setSelected(id);
                  setView("partners");
                }}
              />
            ) : view === "finance" && !partnersOnly ? (
              <PartnerBudget
                actor={user}
                data={data}
                edition={edition}
                ledger={currentLedger?.rows}
                unavailable={currentLedger?.unavailable ?? false}
                selected={budgetPartner}
                onSelect={setBudgetPartner}
                onPartner={(id) => openPartner(id, true)}
                onChange={reloadLedger}
                manualItems={
                  manualBudget && (
                    <ManualBudget
                      key={editionId}
                      edition={editionId}
                      data={manualBudget.data ?? undefined}
                      unavailable={manualBudget.unavailable}
                      onReload={reloadBudget}
                    />
                  )
                }
              />
            ) : draft && !quick ? (
              <PartnerForm
                key={draft.id || draft.organization_id || draft.name || "new"}
                initial={draft}
                data={data}
                edition={edition}
                onSave={savedPartner}
                onCancel={() => setDraft(null)}
                onReload={async () => {
                  setDraft(null);
                  await refresh();
                }}
              />
            ) : view === "fulfillments" ? (
              <PartnerFulfillments
                rows={fulfillmentList}
                year={edition.year}
                filter={fulfillmentFilter}
                onFilter={setFulfillmentFilter}
                onOpen={openFulfillment}
              />
            ) : view === "intake" ? (
              <Intake
                year={edition.year}
                onChoose={
                  canEdit
                    ? (input) => {
                        setQuickCreate(false);
                        setDraft(input);
                        setView("partners");
                      }
                    : undefined
                }
              />
            ) : p ? (
              <>
                {demo && (
                  <button
                    onClick={() => {
                      if (keepWork() || !canLeave()) return;
                      detailEditing.current = false;
                      setFinanceOrganization(p.organization_id);
                      setView("finance");
                    }}
                  >
                    Finance tohoto partnera
                  </button>
                )}
                <PartnerDetail
                  collaboration={
                    <DirectoryPanel
                      contacts={data}
                      key={p.id}
                      demo={demo}
                      edition={edition}
                      member={member}
                      members={data.members}
                      prospect={p}
                      refresh={refresh}
                    />
                  }
                  key={p.id}
                  data={data}
                  prospect={p}
                  canEdit={canEdit}
                  onBack={() => {
                    if (keepWork() || !canLeave()) return;
                    detailEditing.current = false;
                    setSelected(null);
                    setFocusDeliverable(null);
                    if (fromDirectory) {
                      setFromDirectory(false);
                      setView("directory");
                      return;
                    }
                    if (fromFulfillments) {
                      setFromFulfillments(false);
                      setView("fulfillments");
                    }
                  }}
                  onEdit={() => {
                    if (!keepWork()) setDraft(partnerInput(data, p));
                  }}
                  onFinishPartner={finishPartnerField}
                  onSave={savedDeliverable}
                  onReload={async () => {
                    await refresh();
                  }}
                  initialFinance={partnerFinance}
                  focusDeliverable={focusDeliverable}
                  backLabel={
                    fromDirectory
                      ? "← Zpět do adresáře"
                      : fromFulfillments
                        ? "← Zpět na plnění"
                        : undefined
                  }
                  onEditingChange={setDetailEditing}
                  finance={
                    selectedLedger && (
                      <PartnerLedger
                        key={selectedLedger.prospect_id}
                        actor={user}
                        edition={editionId}
                        row={selectedLedger}
                        summaryUnavailable={currentLedger?.unavailable}
                        onChange={reloadLedger}
                      />
                    )
                  }
                />
              </>
            ) : (
              <>
                <PartnerToolbar
                  year={edition.year}
                  data={data}
                  editionId={editionId}
                  prospects={prospects}
                  shown={records.length}
                  filters={{ search, status, owner, due }}
                  onSearch={(value) => {
                    if (!keepWork()) setSearch(value);
                  }}
                  onSelect={(facet, value) => {
                    if (keepWork()) return;
                    (facet === "status"
                      ? setStatus
                      : facet === "owner"
                        ? setOwner
                        : setDue)(value);
                  }}
                  onReset={() => {
                    if (!keepWork()) resetFilters();
                  }}
                  sort={sort}
                  onSort={setSort}
                  disabled={!!inlineSaving || loading}
                  fullTable={showFullTable}
                  onFullTable={() => {
                    if (keepWork()) return;
                    setEditingNote(null);
                    setShowFullTable((shown) => !shown);
                  }}
                  onAdd={canEdit ? startQuickCreate : undefined}
                  adding={quick}
                />
                {!quick && canEdit && quickStash?.edition === editionId && (
                  <div className="pv9-chips">
                    <span role="status">
                      Rozepsaný nový partner byl zavřen.
                    </span>
                    <button
                      type="button"
                      id="partner-quick-undo"
                      onClick={() => {
                        if (!quickStash) return;
                        setNotice("");
                        setQuickRestore(quickStash);
                        setQuickStash(null);
                        setQuickCreate(true);
                        setDraft(quickStash.start);
                      }}
                    >
                      Vrátit
                    </button>
                  </div>
                )}
                {quick && draft && (
                  <PartnerForm
                    key="quick"
                    quick
                    initial={draft}
                    restored={quickRestore ?? undefined}
                    data={data}
                    edition={edition}
                    onSave={savedPartner}
                    onCancel={(restore) => {
                      setQuickRestore(null);
                      if (restore && draft)
                        setQuickStash({
                          ...restore,
                          edition: editionId,
                          start: draft,
                        });
                      setDraft(null);
                      // The form is gone: focus Vrátit, otherwise + Partner.
                      requestAnimationFrame(() =>
                        (
                          document.getElementById("partner-quick-undo") ??
                          document.querySelector<HTMLElement>(
                            "#content .pv9-add",
                          )
                        )?.focus(),
                      );
                    }}
                    onReload={async () => {
                      setDraft(null);
                      await refresh();
                    }}
                  />
                )}
                <section className="list-panel pt-panel" ref={listRef}>
                  {records.length > 0 &&
                    !showFullTable &&
                    (() => {
                      const list = {
                        rows: sortedRecords,
                        data,
                        editionId,
                        year: edition.year,
                        today: todayPrague(),
                        canEdit,
                        demo,
                        busy: !!inlineSaving || loading,
                        saving: inlineSaving,
                        edits: inlineEdits,
                        amounts,
                        ledger,
                        onOpen: openPartner,
                        onSaveInline: saveInline,
                        onFinish: canEdit ? finishPartnerField : undefined,
                        canStart: () => !keepListWork(),
                        amountEditor: (
                          p: Prospect,
                          o: Data["organizations"][number],
                        ) => (
                          <table className="pt-amount-table">
                            <thead>
                              <tr>
                                <th scope="col">Potvrzeno</th>
                                <th scope="col">Odhad</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <PartnerAmountCells
                                  row={amounts?.[p.id]}
                                  edition={editionId}
                                  name={o.name}
                                  readHint={
                                    amounts === null
                                      ? "Částky se nepodařilo načíst"
                                      : amounts === undefined
                                        ? "Načítám částky"
                                        : undefined
                                  }
                                  disabled={!!inlineSaving || loading}
                                  canStart={() => !keepListWork()}
                                  onReload={reloadAmounts}
                                  onAccessChange={reloadFinancialAccess}
                                  onDemoEdit={
                                    demo && amounts?.[p.id] && !edition.archived
                                      ? () => {
                                          if (keepWork()) return;
                                          setFinanceOrganization(o.id);
                                          setView("finance");
                                        }
                                      : undefined
                                  }
                                  onSave={async (change) => {
                                    await writePartnerAmount(
                                      supabase()!,
                                      change,
                                    );
                                    reloadAmounts();
                                    reloadLedger();
                                  }}
                                />
                              </tr>
                            </tbody>
                          </table>
                        ),
                      };
                      return layout === "table" ? (
                        <PartnerTable {...list} sort={sort} onSort={setSort} />
                      ) : (
                        <PartnerCards {...list} />
                      );
                    })()}
                  {records.length ? (
                    showFullTable ? (
                      <div
                        data-partner-scroll
                        className={"table-scroll partner-full-scroll"}
                      >
                        <table className="partners-table">
                          <thead>
                            <tr>
                              {partnerColumns.map(([column, label]) => (
                                <th
                                  key={column}
                                  scope="col"
                                  aria-sort={
                                    sort.column === column
                                      ? sort.direction === "asc"
                                        ? "ascending"
                                        : "descending"
                                      : "none"
                                  }
                                >
                                  <span className="partner-column-heading">
                                    {label}
                                    <span className="partner-sort">
                                      <button
                                        type="button"
                                        aria-label={`${label}: vzestupně`}
                                        aria-pressed={
                                          sort.column === column &&
                                          sort.direction === "asc"
                                        }
                                        disabled={!!inlineSaving || loading}
                                        onClick={() =>
                                          setSort({ column, direction: "asc" })
                                        }
                                      >
                                        ↑
                                      </button>
                                      <button
                                        type="button"
                                        aria-label={`${label}: sestupně`}
                                        aria-pressed={
                                          sort.column === column &&
                                          sort.direction === "desc"
                                        }
                                        disabled={!!inlineSaving || loading}
                                        onClick={() =>
                                          setSort({ column, direction: "desc" })
                                        }
                                      >
                                        ↓
                                      </button>
                                    </span>
                                  </span>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sortedRecords.map((p) => {
                              const o = data.organizations.find(
                                (o) => o.id === p.organization_id,
                              )!;
                              const c = data.people.find(
                                (c) => c.id === o.primary_contact_id,
                              );
                              const s = data.partnerships.find(
                                (s) => s.prospect_id === p.id,
                              );
                              const ds = data.deliverables.filter(
                                (d) => d.partnership_id === s?.id,
                              );
                              const history2025 = data.partnerHistory.filter(
                                (record) =>
                                  record.organization_id === o.id &&
                                  record.year === 2025 &&
                                  record.event_name === "SVDT",
                              );
                              const amount2025 = historicalAmount(history2025);
                              const edit = inlineEdits[p.id] || {};
                              return (
                                <tr
                                  key={p.id}
                                  data-partner-row={p.id}
                                  data-partner-status={p.status}
                                  aria-busy={inlineSaving === p.id}
                                >
                                  <td>
                                    <button
                                      className="partner-link"
                                      onClick={() => openPartner(p.id)}
                                    >
                                      {o.name}
                                      <span>↗</span>
                                    </button>
                                    <small>
                                      {p.directory_blocked && (
                                        <strong>Trvale neoslovovat · </strong>
                                      )}
                                      {c?.name || "Kontakt zatím nedoplněn"}
                                    </small>
                                    {inlineEdits[p.id] && (
                                      <button
                                        disabled={!!inlineSaving || loading}
                                        aria-label={`Uložit změny: ${o.name}`}
                                        onClick={() => void saveInline(p, {})}
                                      >
                                        Uložit změny
                                      </button>
                                    )}
                                  </td>
                                  <td
                                    className={
                                      contactTerm(p, todayPrague()) ===
                                      "overdue"
                                        ? "overdue"
                                        : ""
                                    }
                                  >
                                    {canEdit ? (
                                      <input
                                        className="cell-control cell-date"
                                        aria-label={`Další kontakt: ${o.name}`}
                                        type="date"
                                        value={
                                          edit.next_contact_on ??
                                          p.next_contact_on ??
                                          ""
                                        }
                                        disabled={!!inlineSaving || loading}
                                        onChange={(e) =>
                                          void saveInline(p, {
                                            next_contact_on: e.target.value,
                                          })
                                        }
                                      />
                                    ) : (
                                      dateLabel(p.next_contact_on)
                                    )}
                                    {nextStep(p, o.name)}
                                  </td>
                                  <td>
                                    {canEdit ? (
                                      <select
                                        className="cell-control"
                                        aria-label={`Stav: ${o.name}`}
                                        value={edit.status ?? p.status}
                                        disabled={!!inlineSaving || loading}
                                        onChange={(e) =>
                                          void saveInline(p, {
                                            status: e.target
                                              .value as PartnerInput["status"],
                                          })
                                        }
                                      >
                                        {statuses.map((value) => (
                                          <option key={value} value={value}>
                                            {statusLabel(value)}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <Badge value={p.status} />
                                    )}
                                  </td>
                                  <PartnerInvoiceCell
                                    key={`${editionId}:${p.id}`}
                                    edition={editionId}
                                    prospect={p.id}
                                    name={o.name}
                                    group={invoices?.[p.id]}
                                    verified={!!invoices}
                                    hint={
                                      demo
                                        ? "Faktury se v demu neevidují"
                                        : invoices === undefined
                                          ? "Načítám faktury"
                                          : invoices === null
                                            ? "Fakturace není dostupná"
                                            : undefined
                                    }
                                    onSave={(change) =>
                                      writePartnerInvoice(supabase()!, change)
                                    }
                                    onReload={reloadInvoices}
                                    onAccessChange={reloadFinancialAccess}
                                  />
                                  <PartnerAmountCells
                                    row={amounts?.[p.id]}
                                    edition={editionId}
                                    name={o.name}
                                    readHint={
                                      amounts === null
                                        ? "Částky se nepodařilo načíst"
                                        : amounts === undefined
                                          ? "Načítám částky"
                                          : undefined
                                    }
                                    disabled={!!inlineSaving || loading}
                                    canStart={() => !keepListWork()}
                                    onReload={reloadAmounts}
                                    onAccessChange={reloadFinancialAccess}
                                    onDemoEdit={
                                      demo &&
                                      amounts?.[p.id] &&
                                      !edition.archived
                                        ? () => {
                                            if (keepWork()) return;
                                            setFinanceOrganization(o.id);
                                            setView("finance");
                                          }
                                        : undefined
                                    }
                                    onSave={async (change) => {
                                      await writePartnerAmount(
                                        supabase()!,
                                        change,
                                      );
                                      reloadAmounts();
                                      reloadLedger();
                                    }}
                                  />
                                  <td className="amount-cell">
                                    {ledger?.[p.id] ? (
                                      <button
                                        type="button"
                                        className="quiet"
                                        aria-label={`Kč: ${o.name}`}
                                        onClick={() => openPartner(p.id, true)}
                                      >
                                        {czk(ledger[p.id].received_minor)}
                                      </button>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td className="amount-cell">
                                    {ledger?.[p.id] ? (
                                      <button
                                        type="button"
                                        className="quiet"
                                        aria-label={`Bartr: ${o.name}`}
                                        onClick={() => openPartner(p.id, true)}
                                      >
                                        {barterLabel(ledger[p.id])}
                                      </button>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td className="amount-cell">
                                    {amount2025 !== null
                                      ? new Intl.NumberFormat("cs-CZ", {
                                          style: "currency",
                                          currency: "CZK",
                                          maximumFractionDigits: 0,
                                        }).format(amount2025)
                                      : "—"}
                                  </td>
                                  <td>
                                    {canEdit && editingNote === p.id ? (
                                      <InlineTextarea
                                        className="cell-control note-cell"
                                        aria-label={`Poznámka: ${o.name}`}
                                        autoFocus
                                        value={
                                          edit.internal_note ?? p.internal_note
                                        }
                                        onChange={(event) =>
                                          editInline(p, {
                                            internal_note: event.target.value,
                                          })
                                        }
                                        disabled={!!inlineSaving || loading}
                                        onBlur={async (event) => {
                                          const internal_note =
                                            event.target.value;
                                          if (
                                            internal_note === p.internal_note ||
                                            (await saveInline(p, {
                                              internal_note,
                                            }))
                                          ) {
                                            setEditingNote((id) =>
                                              id === p.id ? null : id,
                                            );
                                          }
                                        }}
                                      />
                                    ) : (
                                      <>
                                        {p.internal_note && (
                                          <NotePreview text={p.internal_note} />
                                        )}
                                        {canEdit && (
                                          <button
                                            type="button"
                                            className="quiet"
                                            aria-label={`Upravit poznámku: ${o.name}`}
                                            onClick={() => {
                                              if (!keepListWork())
                                                setEditingNote(p.id);
                                            }}
                                            disabled={!!inlineSaving || loading}
                                          >
                                            {p.internal_note
                                              ? "Upravit"
                                              : "Doplnit"}
                                          </button>
                                        )}
                                        {!canEdit && !p.internal_note && "—"}
                                      </>
                                    )}
                                  </td>
                                  <td className="empty-cell">—</td>
                                  <td className="empty-cell">—</td>
                                  <td>
                                    {canEdit ? (
                                      <select
                                        className="cell-control"
                                        aria-label={`Owner: ${o.name}`}
                                        value={edit.owner_id ?? p.owner_id}
                                        disabled={!!inlineSaving || loading}
                                        onChange={(e) =>
                                          void saveInline(p, {
                                            owner_id: e.target.value,
                                          })
                                        }
                                      >
                                        {data.members
                                          .filter(
                                            (m) =>
                                              m.edition_id === editionId &&
                                              m.role !== "viewer",
                                          )
                                          .map((m) => (
                                            <option
                                              key={m.user_id}
                                              value={m.user_id}
                                            >
                                              {m.display_name}
                                            </option>
                                          ))}
                                      </select>
                                    ) : (
                                      data.members.find(
                                        (m) =>
                                          m.edition_id === editionId &&
                                          m.user_id === p.owner_id,
                                      )?.display_name
                                    )}
                                  </td>
                                  <td>
                                    {canEdit ? (
                                      <div className="contact-cells">
                                        <InlineTextarea
                                          className="cell-control"
                                          aria-label={`Jméno kontaktu: ${o.name}`}
                                          aria-describedby="partner-contact-scope"
                                          value={
                                            edit.contact_name ?? c?.name ?? ""
                                          }
                                          onChange={(e) =>
                                            editInline(p, {
                                              contact_name: e.target.value,
                                            })
                                          }
                                          placeholder="Jméno"
                                          disabled={!!inlineSaving || loading}
                                          onBlur={(e) => {
                                            if (
                                              e.target.value !== (c?.name || "")
                                            )
                                              void saveInline(p, {
                                                contact_name: e.target.value,
                                              });
                                          }}
                                        />
                                        <input
                                          className="cell-control"
                                          aria-label={`Telefon kontaktu: ${o.name}`}
                                          aria-describedby="partner-contact-scope"
                                          value={
                                            edit.contact_phone ?? c?.phone ?? ""
                                          }
                                          onChange={(e) =>
                                            editInline(p, {
                                              contact_phone: e.target.value,
                                            })
                                          }
                                          placeholder="Telefon"
                                          disabled={!!inlineSaving || loading}
                                          onBlur={(e) => {
                                            if (
                                              e.target.value !==
                                              (c?.phone || "")
                                            )
                                              void saveInline(p, {
                                                contact_phone: e.target.value,
                                              });
                                          }}
                                        />
                                        <input
                                          className="cell-control"
                                          aria-label={`E-mail kontaktu: ${o.name}`}
                                          aria-describedby="partner-contact-scope"
                                          value={
                                            edit.contact_email ?? c?.email ?? ""
                                          }
                                          onChange={(e) =>
                                            editInline(p, {
                                              contact_email: e.target.value,
                                            })
                                          }
                                          placeholder="E-mail"
                                          disabled={!!inlineSaving || loading}
                                          onBlur={(e) => {
                                            if (
                                              e.target.value !==
                                              (c?.email || "")
                                            )
                                              void saveInline(p, {
                                                contact_email: e.target.value,
                                              });
                                          }}
                                        />
                                      </div>
                                    ) : (
                                      <>
                                        <span>{c?.name || "—"}</span>
                                        <small>
                                          {[c?.phone, c?.email]
                                            .filter(Boolean)
                                            .join(" · ")}
                                        </small>
                                      </>
                                    )}
                                  </td>
                                  <td>
                                    {s ? (
                                      <>
                                        <span className="numbers">
                                          {
                                            ds.filter(
                                              (d) => d.status === "splněno",
                                            ).length
                                          }{" "}
                                          / {ds.length}
                                        </span>
                                        <small>splněno</small>
                                      </>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : null
                  ) : (
                    <div className="empty">
                      <h2>
                        {prospects.length
                          ? "Nic neodpovídá filtrům."
                          : "Tady začíná spolupráce."}
                      </h2>
                      <p>
                        {prospects.length
                          ? "Zkus jiný název nebo zruš filtry."
                          : "Přidej prvního partnera nebo použij zkontrolovaný podklad."}
                      </p>
                      {prospects.length ? (
                        <button
                          onClick={() => {
                            resetFilters();
                            setStatus(null);
                          }}
                        >
                          Zobrazit všechny partnery
                        </button>
                      ) : (
                        canEdit && (
                          <button
                            className="primary"
                            onClick={startQuickCreate}
                          >
                            Přidat partnera
                          </button>
                        )
                      )}
                    </div>
                  )}
                  {ledger === null && (
                    <p
                      role="status"
                      className="partner-finance-notice muted small"
                    >
                      Pohyby se nepodařilo načíst.{" "}
                      <button
                        type="button"
                        className="quiet"
                        onClick={reloadLedger}
                      >
                        Načíst pohyby znovu
                      </button>
                    </p>
                  )}
                  {invoices === null && (
                    <p
                      role="status"
                      className="partner-finance-notice muted small"
                    >
                      Fakturaci se nepodařilo načíst.{" "}
                      <button
                        type="button"
                        className="quiet"
                        onClick={() => reloadInvoices()}
                      >
                        Načíst faktury znovu
                      </button>
                    </p>
                  )}
                  {amounts === null && (
                    <p
                      role="status"
                      className="partner-finance-notice muted small"
                    >
                      Partnerské částky se nepodařilo načíst.{" "}
                      <button
                        type="button"
                        className="quiet"
                        onClick={() => reloadAmounts()}
                      >
                        Zkusit znovu
                      </button>
                    </p>
                  )}
                  <footer className="list-footer">
                    {records.length} z {prospects.length} záznamů{" "}
                    <span id="partner-contact-scope">
                      Kontakt firmy je společný pro všechny ročníky. Poznámka,
                      stav, owner a termín patří k roku {edition.year}.
                    </span>
                  </footer>
                </section>
              </>
            ))}
        </main>
      </div>
    </div>
  );
}

function Login({
  error: authError,
  onRetry,
}: {
  error: string;
  onRetry?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const db = supabase();
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      const { error } = await db!.auth.signInWithPassword({
        email: String(f.get("email")),
        password: String(f.get("password")),
      });
      if (error)
        throw Error("Přihlášení se nepodařilo. Zkontroluj e-mail a heslo.");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <ThemeSwitch />
      <a className="wordmark" href={appPath("/")}>
        SVDT<span>ORGANIZACE</span>
      </a>
      <p className="eyebrow">Interní management</p>
      <h1>
        Všechny spolupráce.
        <br />
        Na jednom místě.
      </h1>
      {db ? (
        <>
          <SocialLogin disabled={busy} />
          <form onSubmit={login}>
            <Field label="E-mail" name="email" type="email" required />
            <Field label="Heslo" name="password" type="password" required />
            {(error || authError) && (
              <p className="error" role="alert">
                {error || authError}
                {authError && !error && onRetry && (
                  <button type="button" onClick={onRetry}>
                    Zkusit znovu
                  </button>
                )}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {busy ? "Přihlašuji…" : "Přihlásit se"}
            </button>
            <p className="muted">
              Přístup k jednotlivým částem aplikace přiděluje organizátor.
            </p>
          </form>
          <a href={appPath("/zapomenute-heslo")}>Zapomenuté heslo</a>
        </>
      ) : (
        <div className="panel">
          <h2>Databáze zatím není připojená.</h2>
          <p className="muted">
            Pro skutečnou evidenci je potřeba nastavit Supabase a přístupy týmu.
            UI si můžeš vyzkoušet na fiktivních datech.
          </p>
        </div>
      )}
      <div className="auth-links">
        <a href={appPath("/demo")}>Otevřít demo ↗</a>
        <a href={appPath("/podklady")}>Prohlédnout podklady ↗</a>
      </div>
    </main>
  );
}

function PartnerForm({
  quick = false,
  initial,
  restored,
  data,
  edition,
  onSave,
  onCancel,
  onReload,
}: {
  quick?: boolean;
  initial: PartnerInput;
  data: Data;
  edition: Edition;
  onSave: (
    p: PartnerInput,
    scope: PartnerWriteScope | null,
    creation?: PartnerCreation,
  ) => Promise<void>;
  restored?: QuickRestore;
  onCancel: (restore?: QuickRestore) => void;
  onReload: () => Promise<void>;
}) {
  const [base, setBase] = useState(restored?.values ?? initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [organizationLocked, setOrganizationLocked] = useState(false);
  const saving = useRef(false);
  const creation = useRef<PartnerCreation>({});
  const [expanded, setExpanded] = useState(
    !quick || !initial.owner_id || !!restored?.expanded,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [typedName, setTypedName] = useState(base.name);
  const ownerName = data.members.find(
    (m) => m.edition_id === edition.id && m.user_id === base.owner_id,
  )?.display_name;
  // Hint only: same name among organizations the user can already see,
  // compared without diacritics, case and extra spaces. Never blocks or merges.
  const nameKey = (value: string) =>
    normalized(value).replace(/\s+/g, " ").trim();
  const typedKey = quick && !base.organization_id ? nameKey(typedName) : "";
  const sameName = typedKey
    ? data.organizations.filter((o) => nameKey(o.name) === typedKey).slice(0, 3)
    : [];
  // Zrušit / Esc. A running or unverified creation keeps its original request;
  // typed quick values can come back via Vrátit.
  function cancel() {
    if (!quick) {
      onCancel();
      return;
    }
    if (saving.current) return;
    if (creation.current.write) {
      setError(creationHint);
      return;
    }
    const form = formRef.current;
    const values = {
      ...base,
      ...(form ? Object.fromEntries(new FormData(form).entries()) : {}),
    } as PartnerInput;
    const before = initial as Record<string, unknown>;
    const after = values as Record<string, unknown>;
    const changed = Object.keys({ ...before, ...after }).some(
      (key) => (after[key] ?? "") !== (before[key] ?? ""),
    );
    onCancel(changed ? { values, expanded } : undefined);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving.current) return;
    const f = new FormData(e.currentTarget);
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const input = {
        ...base,
        ...Object.fromEntries(f.entries()),
      } as PartnerInput;
      await onSave(
        input,
        partnerWriteScope(base, input),
        base.id ? undefined : creation.current,
      );
    } catch (e) {
      setError(message(e));
    } finally {
      saving.current = false;
      setOrganizationLocked(Boolean(creation.current.write));
      setBusy(false);
    }
  }
  function selectOrg(id: string) {
    if (!id) {
      setBase(initial);
      setTypedName(initial.name);
      setFormKey((k) => k + 1);
      return;
    }
    const o = data.organizations.find((o) => o.id === id)!;
    const c = data.people.find((c) => c.id === o.primary_contact_id);
    setBase({
      ...initial,
      organization_id: o.id,
      organization_version: o.version,
      name: o.name,
      country_code: o.country_code,
      registration_id: o.registration_id || "",
      website: o.website,
      contact_name: c?.name || "",
      contact_email: c?.email || "",
      contact_phone: c?.phone || "",
    });
    setTypedName(o.name);
    setFormKey((k) => k + 1);
  }
  return (
    <section
      id={quick ? "partner-quick" : undefined}
      className={quick ? "pv9-quick" : undefined}
      aria-labelledby={quick ? "partner-quick-title" : undefined}
      data-partner-creating={
        quick && (busy || organizationLocked) ? "" : undefined
      }
      onKeyDown={(event) => {
        if (quick && event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          cancel();
        }
      }}
    >
      {quick ? (
        <h2 id="partner-quick-title" className="pv9-quick-title">
          Nový partner · {edition.year}
        </h2>
      ) : (
        <>
          <button className="back" onClick={cancel} disabled={busy}>
            ← Zpět
          </button>
          <div className="section-heading">
            <div>
              <p className="eyebrow">{edition.name}</p>
              <h1>{initial.id ? "Upravit partnera" : "Nový partner"}</h1>
            </div>
          </div>
        </>
      )}
      {!initial.id && expanded && (
        <label className="organization-select">
          Organizace napříč dostupnými ročníky
          <select
            value={base.organization_id || ""}
            onChange={(e) => selectOrg(e.target.value)}
            disabled={busy || organizationLocked}
          >
            <option value="">Založit novou organizaci</option>
            {data.organizations
              .filter(
                (o) =>
                  !data.prospects.some(
                    (p) =>
                      p.edition_id === edition.id && p.organization_id === o.id,
                  ),
              )
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {o.registration_id ? ` · ${o.registration_id}` : ""}
                </option>
              ))}
          </select>
        </label>
      )}
      <form
        key={formKey}
        ref={formRef}
        onSubmit={submit}
        className={expanded ? undefined : "pv9-quick-form"}
      >
        <fieldset disabled={busy}>
          {initial.id && (
            <a className="partner-form-jump" href="#partner-edition-fields">
              Přejít na stav a další krok
            </a>
          )}
          <div
            className={
              expanded ? "form-columns partner-form-columns" : "pv9-quick-row"
            }
          >
            <section className={expanded ? "panel" : "pv9-quick-panel"}>
              <div hidden={!expanded}>
                <p className="eyebrow">01 / Společný profil</p>
                <h2>Organizace a kontakt</h2>
                <p className="muted small">
                  Změny profilu uvidíš i v ostatních ročnících.
                </p>
              </div>
              {!expanded && (
                <p className="pv9-quick-owner">
                  Odpovídá {ownerName} · stav {statusLabel(base.status)}
                </p>
              )}
              <label>
                Název organizace *
                <input
                  id={quick ? "partner-quick-name" : undefined}
                  name="name"
                  defaultValue={base.name}
                  required
                  maxLength={200}
                  autoFocus={quick}
                  aria-describedby={
                    sameName.length ? "partner-quick-same" : undefined
                  }
                  onChange={(event) => setTypedName(event.target.value)}
                />
              </label>
              {sameName.length > 0 && (
                <p id="partner-quick-same" className="muted" role="status">
                  Podobně pojmenovaná firma už je v evidenci:{" "}
                  {sameName
                    .map(
                      (o) =>
                        `${o.name} (${
                          data.prospects.some(
                            (p) =>
                              p.edition_id === edition.id &&
                              p.organization_id === o.id,
                          )
                            ? `už je v ročníku ${edition.year}`
                            : expanded
                              ? "lze ji vybrat v nabídce Organizace"
                              : "lze ji vybrat přes Více polí"
                        })`,
                    )
                    .join("; ")}
                  . Založit lze i samostatnou firmu.
                </p>
              )}
              <div hidden={!expanded}>
                <div className="field-row">
                  <Field
                    label="Země (kód)"
                    name="country_code"
                    defaultValue={base.country_code}
                    required
                    maxLength={2}
                  />
                  <Field
                    label="IČO / registrační číslo"
                    name="registration_id"
                    defaultValue={base.registration_id}
                    maxLength={40}
                  />
                </div>
                <Field
                  label="Web"
                  name="website"
                  type="url"
                  defaultValue={base.website}
                  maxLength={2000}
                />
                <hr />
                <Field
                  label="Hlavní kontakt — jméno nebo kontaktní místo"
                  name="contact_name"
                  defaultValue={base.contact_name}
                  maxLength={200}
                />
                <Field
                  label="E-mail hlavního kontaktu"
                  name="contact_email"
                  type="email"
                  defaultValue={base.contact_email}
                  maxLength={320}
                />
                <Field
                  label="Telefon"
                  name="contact_phone"
                  type="tel"
                  defaultValue={base.contact_phone}
                  maxLength={80}
                />
              </div>
            </section>
            <section
              hidden={!expanded}
              id="partner-edition-fields"
              tabIndex={-1}
              className="panel"
            >
              <p className="eyebrow">02 / {edition.year}</p>
              <h2>Spolupráce v ročníku</h2>
              <label>
                Owner *
                <select name="owner_id" defaultValue={base.owner_id} required>
                  <option value="">Vyber ownera</option>
                  {data.members
                    .filter(
                      (m) => m.edition_id === edition.id && m.role !== "viewer",
                    )
                    .map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.display_name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Stav spolupráce *
                <select name="status" defaultValue={base.status} required>
                  <option value="">Vyber stav pro {edition.year}</option>
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {statusLabel(s)}
                    </option>
                  ))}
                </select>
              </label>
              <p className="muted small">
                Potvrzením se zpřístupní evidence plnění. Historické poznámky
                samy o sobě spolupráci nepotvrzují.
              </p>
              <Field
                label="Další krok"
                name="next_step"
                defaultValue={base.next_step}
                maxLength={300}
              />
              <Field
                label="Datum dalšího kontaktu"
                name="next_contact_on"
                type="date"
                defaultValue={base.next_contact_on}
              />
              <label>
                Interní poznámka
                <textarea
                  name="internal_note"
                  defaultValue={base.internal_note}
                  maxLength={10000}
                  rows={12}
                />
              </label>
              <p className="muted small">
                Interní poznámka se partnerovi nezobrazuje.
              </p>
            </section>
          </div>
          {error && (
            <div className="error" role="alert">
              {error}
              {error.includes("mezitím") && (
                <button type="button" onClick={() => void onReload()}>
                  Načíst aktuální data (zahodit rozepsané změny)
                </button>
              )}
            </div>
          )}
          <div className="form-actions">
            {!expanded && (
              <button
                type="button"
                onClick={() => {
                  setExpanded(true);
                  requestAnimationFrame(() => {
                    // The button is gone; a field the user already chose keeps focus.
                    const active = document.activeElement;
                    if (!active || active === document.body)
                      document.getElementById("partner-quick-name")?.focus();
                  });
                }}
              >
                Více polí
              </button>
            )}
            <button type="button" onClick={cancel}>
              Zrušit
            </button>
            <button className="primary" type="submit">
              {busy ? "Ukládám…" : quick ? "Založit" : "Uložit partnera"}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

function PartnerDetail({
  collaboration,
  data,
  prospect: p,
  canEdit,
  onBack,
  onEdit,
  onFinishPartner,
  onSave,
  onReload,
  initialFinance,
  finance,
  focusDeliverable = null,
  backLabel = "← Všichni partneři",
  onEditingChange,
}: {
  data: Data;
  prospect: Prospect;
  collaboration: ReactNode;
  canEdit: boolean;
  onBack: () => void;
  onEdit: () => void;
  onFinishPartner: (
    prospectId: string,
    key: PartnerFieldKey,
    value: string | null,
    edit: PartnerFieldEdit,
  ) => Promise<void>;
  onSave: (d: DeliverableInput) => Promise<void>;
  onReload: () => Promise<void>;
  initialFinance: boolean;
  finance?: ReactNode;
  focusDeliverable?: string | null;
  backLabel?: string;
  onEditingChange?: (editing: boolean) => void;
}) {
  const o = data.organizations.find((o) => o.id === p.organization_id)!;
  const c = data.people.find((c) => c.id === o.primary_contact_id);
  const s = data.partnerships.find((s) => s.prospect_id === p.id);
  const ds = data.deliverables.filter((d) => d.partnership_id === s?.id);
  const [draft, setDraft] = useState<DeliverableInput | null>(() => {
    const target =
      canEdit && (p.status === "potvrzen" || p.status === "uzavřeno")
        ? ds.find((d) => d.id === focusDeliverable)
        : undefined;
    return target ? { ...target, due_on: target.due_on || "" } : null;
  });
  useEffect(() => {
    onEditingChange?.(!!draft);
    return () => onEditingChange?.(false);
  }, [draft, onEditingChange]);
  useEffect(() => {
    if (!focusDeliverable) return;
    const target = document.getElementById(`deliverable-${focusDeliverable}`);
    if (!target) return;
    target.scrollIntoView({ block: "center" });
    (
      target.querySelector<HTMLElement>("input:not([readonly]), select") ??
      target
    ).focus();
  }, [focusDeliverable]);
  const [tab, changeTab] = useState(
    initialFinance && finance ? "finance" : "overview",
  );
  function setTab(next: string) {
    if (
      tab === "collaboration" &&
      document.querySelector("[data-directory-pending]")
    ) {
      setTabWarning(true);
      return;
    }
    setTabWarning(false);
    changeTab(next);
  }
  const [tabWarning, setTabWarning] = useState(false);
  const base = partnerInput(data, p);
  const owners = data.members
    .filter(
      (member) =>
        member.edition_id === p.edition_id && member.role !== "viewer",
    )
    .map((member) => ({ value: member.user_id, label: member.display_name }));
  function detailField(
    key: PartnerFieldKey,
    field: PartnerField,
    formatted?: ReactNode,
  ) {
    return (
      <div key={key}>
        <dt>{field.label}</dt>
        <dd>
          <PartnerInlineField
            field={field}
            value={base[key] ?? ""}
            formatted={formatted}
            onFinish={
              canEdit
                ? (value, edit) => onFinishPartner(p.id, key, value, edit)
                : undefined
            }
          />
        </dd>
      </div>
    );
  }
  const history = data.audit
    .filter(
      (a) =>
        a.edition_id === p.edition_id &&
        (a.entity_id === p.id ||
          (a.entity === "partner_directory" &&
            a.entity_id === p.organization_id) ||
          ds.some((d) => d.id === a.entity_id)),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const closed = p.status === "uzavřeno";
  const editable = canEdit && (p.status === "potvrzen" || closed);
  const edit = (d: Deliverable) => setDraft({ ...d, due_on: d.due_on || "" });
  function deliveryEditor(input: DeliverableInput) {
    return (
      <DeliverableForm
        initial={input}
        closed={closed}
        onCancel={() => setDraft(null)}
        onSave={async (value) => {
          await onSave(value);
          setDraft(null);
        }}
        onReload={async () => {
          setDraft(null);
          await onReload();
        }}
      />
    );
  }
  return (
    <section className="pv9-detail">
      <button className="back" onClick={onBack}>
        {backLabel}
      </button>
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            Partner / {data.editions.find((e) => e.id === p.edition_id)?.name}
          </p>
          <h1>{o.name}</h1>
          {p.directory_blocked && <p role="status">Trvale neoslovovat</p>}
          <Badge value={p.status} />
        </div>
        {canEdit && <button onClick={onEdit}>Upravit partnera</button>}
      </div>
      <div className="tabs">
        <button
          aria-pressed={tab === "overview"}
          onClick={() => setTab("overview")}
        >
          Přehled a plnění
        </button>
        {finance && (
          <button
            aria-pressed={tab === "finance"}
            onClick={() => setTab("finance")}
          >
            Platby a barter
          </button>
        )}
        <button
          aria-pressed={tab === "collaboration"}
          onClick={() => {
            setTab("collaboration");
          }}
        >
          Historie spolupráce
        </button>
        <button
          aria-pressed={tab === "history"}
          onClick={() => setTab("history")}
        >
          Historie změn ({history.length})
        </button>
      </div>
      {tabWarning && (
        <p role="alert">Nejdřív dokonči úpravu v historii spolupráce.</p>
      )}
      {tab === "collaboration" && collaboration}
      {tab === "finance" && finance}
      {tab === "history" && (
        <section className="panel">
          <h2>Historie změn</h2>
          {!history.length && (
            <p className="muted">Zatím nejsou zaznamenané změny.</p>
          )}
          {history.map((a) => (
            <details className="audit" key={a.id}>
              <summary>
                {new Date(a.created_at).toLocaleString("cs-CZ", {
                  timeZone: "Europe/Prague",
                })}{" "}
                ·{" "}
                {a.entity === "partner_directory"
                  ? ((
                      {
                        block: "Trvale neoslovovat",
                        review: "Znovu zařadit",
                        skip: "Letos vynechat",
                      } as Record<string, string>
                    )[a.action] ?? "Změna adresáře")
                  : a.action === "category"
                    ? "Upravena kategorie"
                    : (a.entity === "partner" ? "Partner " : "Plnění ") +
                      (a.action === "created" ? "vytvořen" : "upraven")}{" "}
                ·{" "}
                {data.members.find(
                  (m) =>
                    m.user_id === a.actor_id && m.edition_id === p.edition_id,
                )?.display_name || "Člen týmu"}
              </summary>
              <div className="audit-values">
                <div>
                  <h3>Před změnou</h3>
                  <pre>{partnerAuditSnapshot(a.old_data)}</pre>
                </div>
                <div>
                  <h3>Po změně</h3>
                  <pre>{partnerAuditSnapshot(a.new_data)}</pre>
                </div>
              </div>
            </details>
          ))}
        </section>
      )}
      <div
        hidden={
          tab === "collaboration" ||
          tab === "history" ||
          (tab === "finance" && !!finance)
        }
      >
        <div className="detail-grid">
          <aside>
            <section className="panel">
              <h2>Kontakt</h2>
              {canEdit && (
                <p className="small muted">
                  Firemní údaje a kontakt platí i v dalších ročnících této
                  firmy.
                </p>
              )}
              <dl className="partner-detail-fields">
                {detailField("name", { label: "Název firmy", required: true })}
                {detailField("contact_name", { label: "Kontaktní osoba" })}
                {detailField("contact_phone", {
                  label: "Telefon",
                  type: "tel",
                })}
                {detailField("contact_email", {
                  label: "E-mail",
                  type: "email",
                })}
                {detailField("website", { label: "Web", type: "url" })}
                {detailField("registration_id", { label: "IČO" })}
                {detailField("country_code", {
                  label: "Země",
                  required: true,
                  maxLength: 2,
                })}
              </dl>
              <div className="partner-contact-actions">
                {c?.phone && /^[+\d\s().-]+$/.test(c.phone) && (
                  <a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}>Zavolat</a>
                )}
                {c?.email && <a href={`mailto:${c.email}`}>Napsat e-mail</a>}
                {o.website && isHttpUrl(o.website) && (
                  <a href={o.website} target="_blank" rel="noopener noreferrer">
                    Otevřít web ↗
                  </a>
                )}
              </div>
              <hr />
              <dl className="partner-detail-fields">
                {detailField(
                  "status",
                  {
                    label: "Stav",
                    required: true,
                    options: statuses.map((value) => ({
                      value,
                      label: statusLabel(value),
                    })),
                  },
                  <Badge value={p.status} />,
                )}
                {detailField(
                  "owner_id",
                  { label: "Odpovědná osoba", options: owners, required: true },
                  data.members.find(
                    (member) =>
                      member.edition_id === p.edition_id &&
                      member.user_id === p.owner_id,
                  )?.display_name,
                )}
                {detailField("next_step", {
                  enterSaves: true,
                  label: "Další krok",
                  format: "note",
                  maxLength: 300,
                })}
                {detailField(
                  "next_contact_on",
                  { label: "Datum dalšího kontaktu", type: "date" },
                  dateLabel(p.next_contact_on),
                )}
              </dl>
            </section>
            <section className="panel">
              <p className="eyebrow">Historie</p>
              <h2>Kategorie a spolupráce</h2>
              <p>{p.category || "Kategorie zatím neuvedena"}</p>
              <button
                onClick={() => {
                  setTab("collaboration");
                }}
              >
                Zobrazit roky a kategorii
              </button>
            </section>
            <section className="panel">
              <p className="eyebrow">Pouze interně</p>
              <h2>Poznámka</h2>
              <NotePreview text={p.internal_note || "Bez poznámky."} />
            </section>
          </aside>
          <div>
            <section className="panel">
              <div className="section-heading compact">
                <div>
                  <h2>Domluvená plnění</h2>
                  <p className="muted">
                    {ds.filter((d) => d.status === "splněno").length} z{" "}
                    {ds.length} splněno
                  </p>
                </div>
                {editable && !closed && s && !draft && (
                  <button
                    onClick={() =>
                      setDraft({
                        partnership_id: s.id,
                        title: "",
                        status: "nesplněno",
                        due_on: "",
                        evidence_url: "",
                      })
                    }
                  >
                    + Přidat plnění
                  </button>
                )}
              </div>
              {closed && canEdit && (
                <div className="notice">
                  Domluvená plnění lze dokončit. Pro nový závazek změň stav na
                  Potvrzeno.
                </div>
              )}
              {!closed && p.status !== "potvrzen" && (
                <div className="notice">
                  Plnění lze upravovat po potvrzení spolupráce.
                </div>
              )}
              {ds.map((d) => (
                <article
                  className="deliverable"
                  key={d.id}
                  id={`deliverable-${d.id}`}
                  tabIndex={-1}
                >
                  {draft?.id === d.id && editable ? (
                    deliveryEditor(draft)
                  ) : (
                    <>
                      <div>
                        <h3>
                          {editable && !draft ? (
                            <button
                              type="button"
                              className="partner-inline-trigger"
                              onClick={() => edit(d)}
                              aria-label={`Upravit plnění ${d.title}`}
                            >
                              {d.title} <span aria-hidden="true">✎</span>
                            </button>
                          ) : (
                            d.title
                          )}
                        </h3>
                        <p className="muted small">{dateLabel(d.due_on)}</p>
                        {d.evidence_url && isHttpUrl(d.evidence_url) && (
                          <a
                            href={d.evidence_url}
                            rel="noopener noreferrer"
                            target="_blank"
                          >
                            Otevřít důkaz ↗
                          </a>
                        )}
                      </div>
                      <div className="deliverable-actions">
                        <Badge value={d.status} />
                      </div>
                    </>
                  )}
                </article>
              ))}
              {draft &&
                !draft.id &&
                editable &&
                !closed &&
                deliveryEditor(draft)}
              {!ds.length && !draft && (
                <p className="muted">Zatím bez plnění.</p>
              )}
            </section>
          </div>
        </div>
      </div>
    </section>
  );
}
function DeliverableForm({
  initial,
  closed,
  onSave,
  onCancel,
  onReload,
}: {
  initial: DeliverableInput;
  closed: boolean;
  onSave: (d: DeliverableInput) => Promise<void>;
  onCancel: () => void;
  onReload: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await onSave({
        ...initial,
        ...Object.fromEntries(f.entries()),
      } as DeliverableInput);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="fulfillment-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        <h3>{initial.id ? "Upravit plnění" : "Nové plnění"}</h3>
        <Field
          label="Název plnění"
          name="title"
          defaultValue={initial.title}
          required
          maxLength={300}
          readOnly={closed}
        />
        <div className="field-row">
          <label>
            Stav plnění
            <select name="status" defaultValue={initial.status}>
              {fulfillmentStatuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <Field
            label="Termín"
            name="due_on"
            type="date"
            defaultValue={initial.due_on}
          />
        </div>
        <Field
          label="Důkaz — odkaz"
          name="evidence_url"
          type="url"
          defaultValue={initial.evidence_url}
          maxLength={2000}
        />
        {error && (
          <div role="alert" className="error">
            {error}
            {error.includes("mezitím") && (
              <button type="button" onClick={() => void onReload()}>
                Načíst aktuální data (zahodit rozepsané změny)
              </button>
            )}
          </div>
        )}
        <div className="form-actions">
          <button type="button" onClick={onCancel}>
            Zrušit
          </button>
          <button type="submit" className="primary">
            {busy ? "Ukládám…" : "Uložit plnění"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
