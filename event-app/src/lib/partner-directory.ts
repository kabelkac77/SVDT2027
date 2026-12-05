import { normalized, statusLabel } from "./model";

// Trvalý adresář Partnerů. Částky jsou řetězce celých haléřů a nikdy se nesčítají.

export type DirectoryYear = {
  year: number;
  category: string;
  status: string;
  cooperation: boolean;
  source: "edition" | "legacy";
  finance: boolean;
  cash: string | null;
  barter: { note: string; amount: string | null }[];
  note: string;
  fulfillment: string;
};

export type DirectoryEntry = {
  id: string;
  name: string;
  registration: string;
  prospect: string | null;
  status: string;
  decision: "review" | "skip" | "blocked";
  version: number;
  owner: string | null;
  years: DirectoryYear[];
};

export type DirectoryAction = "add" | "skip" | "block" | "review";

export type DirectoryOwner = { user_id: string; display_name: string };
export type DirectoryView = "all" | "review";
export type DirectoryFilters = {
  view: DirectoryView;
  query: string;
  cooperation: string;
};
/** id firmy -> klíč stavu v okamžiku výběru. */
export type DirectorySelection = ReadonlyMap<string, string>;

export const directoryActions: readonly DirectoryAction[] = [
  "add",
  "skip",
  "block",
  "review",
];

export const actionLabels: Record<DirectoryAction, string> = {
  add: "Přidat jako Neoslovený",
  skip: "Letos vynechat",
  block: "Trvale neoslovovat",
  review: "Vrátit k projití",
};

const NBSP = String.fromCharCode(160);

/** Popisek uloženého klíče stavu. Prázdný klíč je neznámý stav. */
export function directoryStatusLabel(status: string) {
  if (!status.trim()) return "Neznámý";
  if (status === "neosloven") return "Neoslovený";
  return statusLabel(status);
}

export function firmCount(n: number) {
  const word = n === 1 ? "firma" : n >= 2 && n <= 4 ? "firmy" : "firem";
  return `${n} ${word}`;
}

/** Každá firma právě jednou (první výskyt), seřazeno podle češtiny. */
export function uniqueEntries(entries: DirectoryEntry[]) {
  const seen = new Set<string>();
  const out: DirectoryEntry[] = [];
  for (const entry of entries) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(entry);
  }
  return out.sort(
    (a, b) =>
      a.name.localeCompare(b.name, "cs") ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

export function isToReview(entry: DirectoryEntry) {
  return !entry.prospect && entry.decision === "review";
}

/** Poslední rok se skutečnou spoluprací. Samotná kandidatura se nepočítá. */
export function lastCooperationYear(years: DirectoryYear[]): number | null {
  let last: number | null = null;
  for (const y of years)
    if (y.cooperation && (last === null || y.year > last)) last = y.year;
  return last;
}

/** Nejnovější rok nahoře, v rámci roku nejprve ročník, potom starší podklad. */
export function sortedYears(years: DirectoryYear[]) {
  return years
    .map((y, index) => ({ y, index }))
    .sort(
      (a, b) =>
        b.y.year - a.y.year ||
        (a.y.source === b.y.source ? 0 : a.y.source === "edition" ? -1 : 1) ||
        a.index - b.index,
    )
    .map(({ y }) => y);
}

type CooperationFilter =
  | { kind: "all" }
  | { kind: "none" }
  | { kind: "year" | "before"; year: number };

function parseCooperation(value: string): CooperationFilter {
  if (value === "none") return { kind: "none" };
  const [prefix, raw] = value.split(":");
  const year = Number(raw);
  if (raw && Number.isInteger(year) && (prefix === "y" || prefix === "lt"))
    return { kind: prefix === "y" ? "year" : "before", year };
  return { kind: "all" };
}

export function cooperationFilterLabel(value: string) {
  if (value.startsWith("record:")) return "Evidováno v roce " + value.slice(7);
  const f = parseCooperation(value);
  if (f.kind === "all") return "Všechny firmy";
  if (f.kind === "none") return "Bez záznamu spolupráce";
  return f.kind === "year" ? `Naposledy ${f.year}` : `Naposledy před ${f.year}`;
}

/** Volby filtru: nejnovější roky, starší a bez záznamu. Aktuální volba nikdy nezmizí. */
export function cooperationOptions(
  entries: DirectoryEntry[],
  current = "all",
  recent = 3,
) {
  const years = [
    ...new Set(
      entries
        .map((e) => lastCooperationYear(e.years))
        .filter((y): y is number => y !== null),
    ),
  ].sort((a, b) => b - a);
  const shown = years.slice(0, recent);
  const options = [
    { value: "all", label: cooperationFilterLabel("all") },
    ...shown.map((y) => ({
      value: `y:${y}`,
      label: cooperationFilterLabel(`y:${y}`),
    })),
  ];
  if (years.length > shown.length) {
    const edge = shown[shown.length - 1];
    options.push({
      value: `lt:${edge}`,
      label: cooperationFilterLabel(`lt:${edge}`),
    });
  }
  options.push({ value: "none", label: cooperationFilterLabel("none") });
  for (const year of [
    ...new Set(entries.flatMap((e) => e.years.map((y) => y.year))),
  ].sort((a, b) => b - a)) {
    const value = "record:" + year;
    options.push({ value, label: cooperationFilterLabel(value) });
  }
  if (!options.some((o) => o.value === current))
    options.push({ value: current, label: cooperationFilterLabel(current) });
  return options;
}

export function matchesCooperation(entry: DirectoryEntry, value: string) {
  if (value.startsWith("record:"))
    return entry.years.some((y) => value === "record:" + y.year);
  const f = parseCooperation(value);
  if (f.kind === "all") return true;
  const last = lastCooperationYear(entry.years);
  if (f.kind === "none") return last === null;
  if (last === null) return false;
  return f.kind === "year" ? last === f.year : last < f.year;
}

/** Hledání bez diakritiky v názvu a IČO. */
export function matchesQuery(entry: DirectoryEntry, query: string) {
  const q = normalized(query.trim());
  if (!q) return true;
  return normalized(`${entry.name} ${entry.registration}`).includes(q);
}

export function filterEntries(
  entries: DirectoryEntry[],
  filters: DirectoryFilters,
) {
  return entries.filter(
    (e) =>
      (filters.view === "all" || isToReview(e)) &&
      matchesQuery(e, filters.query) &&
      matchesCooperation(e, filters.cooperation),
  );
}

export function entryStateLabel(entry: DirectoryEntry, year: number) {
  if (entry.decision === "blocked") return "Trvale neoslovovat";
  if (entry.prospect)
    return `V ročníku ${year}: ${directoryStatusLabel(entry.status)}`;
  if (entry.decision === "skip") return `Letos vynecháno (${year})`;
  return "K projití";
}

/** Celé haléře jako text v Kč. Vrací null pro neplatný údaj. Nesčítá. */
export function formatHalere(value: string): string | null {
  const text = value.trim();
  if (!/^-?[0-9]+$/.test(text)) return null;
  const negative = text.startsWith("-");
  let digits = (negative ? text.slice(1) : text).replace(/^0+/, "");
  const zero = digits === "";
  digits = digits.padStart(3, "0");
  const whole = digits.slice(0, -2);
  const fraction = digits.slice(-2);
  let grouped = "";
  for (let i = 0; i < whole.length; i++) {
    if (i > 0 && (whole.length - i) % 3 === 0) grouped += NBSP;
    grouped += whole[i];
  }
  return `${negative && !zero ? "−" : ""}${grouped},${fraction}${NBSP}Kč`;
}

export type YearView = {
  key: string;
  year: number;
  source: "edition" | "legacy";
  sourceLabel: string;
  category: string;
  status: string;
  cooperation: boolean;
  cooperationText: string;
  cashLabel: string;
  /** null = finanční údaje nejsou k dispozici (finance=false). */
  cash: string | null;
  /** amount null = bez zobrazení částky (finance=false). */
  barter: { note: string; amount: string | null }[];
  note: string;
  fulfillment: string;
};

export function describeYear(y: DirectoryYear, index = 0): YearView {
  const legacy = y.source === "legacy";
  const money = (amount: string | null, empty: string) =>
    amount === null ? empty : (formatHalere(amount) ?? "Neplatná částka");
  return {
    key: `${y.source}-${y.year}-${index}`,
    year: y.year,
    source: y.source,
    sourceLabel: legacy ? "Starší podklad" : "Ročník",
    category: y.category.trim() || "Bez kategorie",
    status: directoryStatusLabel(y.status),
    cooperation: y.cooperation,
    cooperationText: y.cooperation ? "Spolupráce" : "Spolupráce nedoložena",
    cashLabel: legacy
      ? "Částka z podkladu (platba neověřena)"
      : "Přijato po vratkách",
    cash: y.finance ? money(y.cash, "Bez částky") : null,
    barter: y.barter.map((b) => ({
      note: b.note.trim() || "Bez popisu",
      amount: y.finance ? money(b.amount, "Bez ocenění") : null,
    })),
    note: y.note.trim(),
    fulfillment: y.fulfillment.trim(),
  };
}

/** Klíč stavu: změna verze, stavu, rozhodnutí či prospectu zneplatní výběr. */
export function entryKey(entry: DirectoryEntry) {
  return JSON.stringify([
    entry.id,
    entry.version,
    entry.status,
    entry.decision,
    entry.prospect,
    entry.owner,
  ]);
}

export function canApply(
  action: DirectoryAction,
  entry: DirectoryEntry,
  admin: boolean,
) {
  if (entry.prospect) return false;
  switch (action) {
    case "add":
      return entry.decision !== "blocked";
    case "skip":
      return entry.decision === "review";
    case "block":
      return admin && entry.decision !== "blocked";
    case "review":
      return (
        entry.decision === "skip" || (admin && entry.decision === "blocked")
      );
  }
}

export function isSelectable(entry: DirectoryEntry, admin: boolean) {
  return directoryActions.some((a) => canApply(a, entry, admin));
}

export function toggleSelection(
  selection: DirectorySelection,
  entry: DirectoryEntry,
): DirectorySelection {
  const next = new Map(selection);
  if (next.has(entry.id)) next.delete(entry.id);
  else next.set(entry.id, entryKey(entry));
  return next;
}

/** Přidá do výběru všechny viditelné firmy, se kterými lze něco udělat. */
export function selectVisible(
  selection: DirectorySelection,
  visible: DirectoryEntry[],
  admin: boolean,
): DirectorySelection {
  const next = new Map(selection);
  for (const e of visible)
    if (isSelectable(e, admin)) next.set(e.id, entryKey(e));
  return next;
}

/** Ponechá jen zadaná id (např. viditelné po změně filtru). */
export function keepOnly(
  selection: DirectorySelection,
  ids: ReadonlySet<string>,
) {
  const next = new Map<string, string>();
  for (const [id, key] of selection) if (ids.has(id)) next.set(id, key);
  return {
    selection: next as DirectorySelection,
    removed: selection.size - next.size,
  };
}

/** Odebere výběr firem, které zmizely nebo změnily verzi či stav. */
export function pruneStale(
  selection: DirectorySelection,
  entries: DirectoryEntry[],
) {
  const current = new Map(entries.map((e) => [e.id, entryKey(e)]));
  const next = new Map<string, string>();
  for (const [id, key] of selection)
    if (current.get(id) === key) next.set(id, key);
  return {
    selection: next as DirectorySelection,
    removed: selection.size - next.size,
  };
}

/** Platný výběr: jen nezměněné a viditelné firmy. */
export function selectedEntries(
  selection: DirectorySelection,
  entries: DirectoryEntry[],
  visibleIds: ReadonlySet<string>,
) {
  return entries.filter(
    (e) => visibleIds.has(e.id) && selection.get(e.id) === entryKey(e),
  );
}

export type ActionPlan = {
  action: DirectoryAction;
  entries: DirectoryEntry[];
  skipped: number;
  needsOwner: boolean;
  ownerValid: boolean;
  fallback: string;
  ready: boolean;
};

/** Co akce skutečně provede. Owner firmy se zachová, fallback jen pro firmy bez ownera. */
export function planAction(
  action: DirectoryAction,
  selected: DirectoryEntry[],
  options: { admin: boolean; owners: DirectoryOwner[]; fallback: string },
): ActionPlan {
  const list = selected.filter((e) => canApply(action, e, options.admin));
  const needsOwner = action === "add" && list.some((e) => !e.owner);
  const ownerValid =
    !needsOwner || options.owners.some((o) => o.user_id === options.fallback);
  return {
    action,
    entries: list,
    skipped: selected.length - list.length,
    needsOwner,
    ownerValid,
    fallback: needsOwner && ownerValid ? options.fallback : "",
    ready: list.length > 0 && ownerValid,
  };
}
