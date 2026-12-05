import { supabase } from "./backend";
import { readDemo, demoKey, demoUser } from "./demo";
import type { Data } from "./model";
import type {
  DirectoryAction,
  DirectoryEntry,
  DirectoryYear,
} from "./partner-directory";
type Decision = { version: number; blocked: boolean; skipped: string[] };
type Demo = Data & {
  directory?: Record<string, Decision>;
  directoryReceipts?: string[];
};
export type Change = {
  p_edition: string;
  p_request: string;
  p_action: DirectoryAction | "category";
  p_rows: {
    id: string;
    version: number;
    owner?: string | null;
    fallback?: string | null;
    category?: string;
  }[];
};
const initial = (): Decision => ({ version: 0, blocked: false, skipped: [] });

function demoEntries(d: Demo, e: string): DirectoryEntry[] {
  const year = d.editions.find((x) => x.id === e)!.year;
  return d.organizations.map((o) => {
    const state = d.directory?.[o.id] ?? initial();
    const rows = d.prospects.filter((p) => p.organization_id === o.id);
    const now = rows.find((p) => p.edition_id === e);
    const prior = rows
      .map((p) => ({
        p,
        y: d.editions.find((x) => x.id === p.edition_id)!.year,
      }))
      .filter((x) => x.y < year)
      .sort((a, b) => b.y - a.y)[0]?.p;
    const years: DirectoryYear[] = rows.map((p) => ({
      year: d.editions.find((x) => x.id === p.edition_id)!.year,
      category: p.category ?? "",
      status: p.status,
      cooperation: ["potvrzen", "uzavřeno"].includes(p.status),
      source: "edition",
      finance: false,
      cash: null,
      barter: [],
      note: p.internal_note,
      fulfillment: d.deliverables
        .filter(
          (x) =>
            x.partnership_id ===
            d.partnerships.find((b) => b.prospect_id === p.id)?.id,
        )
        .map((x) => x.title + " (" + x.status + ")")
        .join("; "),
    }));
    for (const h of d.partnerHistory.filter((h) => h.organization_id === o.id))
      years.push({
        year: h.year,
        category: h.position,
        status: "",
        cooperation: false,
        source: "legacy",
        finance: true,
        cash:
          h.cash_amount_czk === null
            ? null
            : String(BigInt(h.cash_amount_czk) * 100n),
        barter: [],
        note: "",
        fulfillment: h.fulfillment,
      });
    return {
      id: o.id,
      name: o.name,
      registration: o.registration_id ?? "",
      prospect: now?.id ?? null,
      status: now?.status ?? "",
      version: state.version,
      owner: d.members.some(
        (m) =>
          m.edition_id === e &&
          m.role !== "viewer" &&
          m.user_id === prior?.owner_id,
      )
        ? prior!.owner_id
        : null,
      decision: state.blocked
        ? "blocked"
        : state.skipped.includes(e)
          ? "skip"
          : "review",
      years: years.sort((a, b) => b.year - a.year),
    };
  });
}
export async function directoryRead(
  demo: boolean,
  e: string,
  org?: string,
): Promise<DirectoryEntry[]> {
  if (demo)
    return demoEntries(readDemo(), e).filter((x) => !org || x.id === org);
  const { data, error } = await supabase()!.rpc("partner_directory", {
    p_edition: e,
    p_org: org ?? null,
  });
  if (error) throw error;
  if (!Array.isArray(data)) throw Error("DIRECTORY_READ");
  return data;
}
export async function directoryChange(demo: boolean, change: Change) {
  if (!demo) {
    const { data, error, status } = await supabase()!.rpc(
      "change_partner_directory",
      change,
    );
    if (error)
      throw Object.assign(new Error(error.message), {
        code: error.code,
        rejected:
          status >= 400 &&
          status < 500 &&
          ![401, 408, 425, 429].includes(status),
      });
    if (data !== change.p_rows.length) throw Error("DIRECTORY_RESULT");
    return;
  }
  const d: Demo = readDemo(),
    { p_edition: e, p_action: action, p_request: request } = change;
  if (d.directoryReceipts?.includes(request)) return;
  if (!d.editions.some((x) => x.id === e && !x.archived))
    throw Error("EDITION_ARCHIVED");
  for (const row of change.p_rows) {
    const entry = demoEntries(d, e).find((x) => x.id === row.id)!;
    const state = ((d.directory ??= {})[row.id] ??= initial());
    let id = entry.prospect,
      old: unknown = { decision: entry.decision },
      next: unknown = { action };
    if (action === "category") {
      const p = d.prospects.find((x) => x.id === id)!;
      if (p.version !== row.version) throw Error("VERSION_CONFLICT");
      old = { category: p.category ?? "" };
      p.category = row.category;
      p.version++;
      next = { category: p.category };
    } else {
      if (
        entry.version !== row.version ||
        (entry.decision === "blocked" && action !== "review")
      )
        throw Error("VERSION_CONFLICT");
      state.version++;
      state.blocked = action === "block";
      state.skipped = state.skipped.filter((x) => x !== e);
      if (action === "skip") state.skipped.push(e);
      if (action === "add") {
        if (id) throw Error("VERSION_CONFLICT");
        const owner_id = entry.owner ?? row.fallback;
        if (
          !owner_id ||
          !d.members.some(
            (m) =>
              m.edition_id === e &&
              m.user_id === owner_id &&
              m.role !== "viewer",
          )
        )
          throw Error("INVALID_OWNER");
        id = crypto.randomUUID();
        const p = {
          id,
          organization_id: row.id,
          edition_id: e,
          owner_id,
          status: "neosloven" as const,
          version: 1,
          internal_note: "",
          next_step: "",
          next_contact_on: null,
        };
        d.prospects.push(p);
        next = { prospect: p };
      }
    }
    d.audit.push({
      id: crypto.randomUUID(),
      edition_id: e,
      entity:
        action === "category" || action === "add"
          ? "partner"
          : "partner_directory",
      entity_id:
        (action === "category" || action === "add" ? id : null) ?? row.id,
      actor_id: demoUser,
      action: action === "add" ? "created" : action,
      old_data: old,
      new_data: next,
      created_at: new Date().toISOString(),
    });
  }
  (d.directoryReceipts ??= []).push(request);
  localStorage.setItem(demoKey, JSON.stringify(d));
}

export async function openYear(
  demo: boolean,
  edition: string,
  request: string,
): Promise<string> {
  if (!demo) {
    const { data, error } = await supabase()!.rpc("open_partner_year", {
      p_edition: edition,
      p_request: request,
    });
    if (error) throw error;
    if (typeof data !== "string" || !data) throw Error("DIRECTORY_RESULT");
    return data;
  }
  const d = readDemo(),
    src = d.editions.find((x) => x.id === edition);
  if (!src) throw Error("EDITION_ARCHIVED");
  const year = src.year + 1,
    id = String(year);
  if (d.editions.some((x) => x.id === id)) return id;
  d.editions.push({ id, year, archived: false, name: "SVDT " + year });
  d.members.push({
    edition_id: id,
    user_id: demoUser,
    role: "admin",
    display_name: "Ukázkový správce",
  });
  localStorage.setItem(demoKey, JSON.stringify(d));
  return id;
}
