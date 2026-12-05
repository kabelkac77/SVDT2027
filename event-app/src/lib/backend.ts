import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { createSessionRecovery } from "./session-recovery";
import {
  Data,
  PartnerInput,
  type PartnerWriteScope,
  partnerPayload,
  partnerWriteScope,
  DeliverableInput,
  validatePartner,
  validateDeliverable,
} from "./model";

export class PartnerWriteRejected extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}
let client: SupabaseClient | null = null;
export const sessionRecovery = createSessionRecovery(() => client?.auth);
export function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  if (!client) {
    client = createClient(url, key, {
      global: { fetch: sessionRecovery.fetchFor(url) },
    });
    client.auth.onAuthStateChange(sessionRecovery.observe);
  }
  return client;
}
async function allRows(table: string) {
  const rows: unknown[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabase()!
      .from(table)
      .select(table === "partner_prospects" ? "*,directory_blocked" : "*")
      .order(table === "edition_members" ? "user_id" : "id")
      .range(from, from + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
export async function loadData(): Promise<Data> {
  const names = [
    "editions",
    "edition_members",
    "organizations",
    "people",
    "partner_prospects",
    "edition_partnerships",
    "partner_deliverables",
    "partner_historical_records",
    "audit_log",
  ];
  const values = await Promise.all(names.map(allRows));
  return Object.fromEntries(
    [
      "editions",
      "members",
      "organizations",
      "people",
      "prospects",
      "partnerships",
      "deliverables",
      "partnerHistory",
      "audit",
    ].map((k, i) => [k, values[i]]),
  ) as Data;
}
export async function savePartner(
  edition: string,
  input: PartnerInput,
  scope: PartnerWriteScope,
  requestId: string,
) {
  validatePartner(input, scope);
  const { data, error, status } = await supabase()!.rpc("save_partner", {
    e: edition,
    payload: { ...partnerPayload(input, scope), request_id: requestId },
  });
  if (
    error &&
    error.code &&
    status >= 400 &&
    status < 500 &&
    ![408, 425, 429].includes(status)
  )
    throw new PartnerWriteRejected(error.message, error.code);
  if (error && status === 0)
    throw Error(
      "Uložení se nepodařilo potvrdit. Po obnovení spojení zkus tutéž změnu uložit znovu.",
    );
  if (error) throw error;
  return data as string;
}

type PartnerDraftWrite = {
  input: PartnerInput;
  scope: PartnerWriteScope;
  requestId: string;
  savedId?: string;
};

// This state belongs to one open creation form, including any edits after a lost response.
export type PartnerCreation = {
  write?: PartnerDraftWrite;
};

export async function saveNewPartnerDraft(
  edition: string,
  draft: PartnerInput,
  creation: PartnerCreation,
) {
  validatePartner(draft);
  let previous = creation.write;
  let input = draft;
  let scope: PartnerWriteScope = "both";
  if (previous) {
    // Replay the exact request. It may still be in flight, so a read alone
    // cannot tell us whether the original insert will commit.
    try {
      previous.savedId ??= await savePartner(
        edition,
        previous.input,
        previous.scope,
        previous.requestId,
      );
    } catch (error) {
      const rejected = previous.input;
      if (
        rejected.id ||
        rejected.organization_id ||
        !(error instanceof PartnerWriteRejected) ||
        error.code !== "23505" ||
        !error.message.includes(
          "organizations_country_code_registration_id_key",
        )
      )
        throw error;

      // The RPC checks for a successful receipt before inserting the organization.
      // This constraint violation confirms the original creation did not commit.
      creation.write = undefined;
      previous = undefined;
      if (
        rejected.registration_id.trim() === draft.registration_id.trim() &&
        rejected.country_code.toUpperCase() === draft.country_code.toUpperCase()
      )
        throw error;
    }
  }
  if (previous) {
    const id = previous.savedId;
    if (!id) throw Error("Výsledek původního uložení se nepodařilo ověřit.");
    const saved = previous.input;
    const change = partnerWriteScope({ ...saved, id }, draft);
    if (!change) return id;
    scope = change;

    let organizationId = saved.organization_id;
    if (!organizationId) {
      const { data, error } = await supabase()!
        .from("partner_prospects")
        .select("organization_id")
        .eq("edition_id", edition)
        .eq("id", id)
        .single();
      if (error) throw error;
      organizationId = data.organization_id as string;
    }

    // Inserts start at version 1. Use the versions produced by this write
    // so a change made by another editor after it still causes a conflict.
    input = {
      ...draft,
      id,
      organization_id: organizationId,
      version: saved.id
        ? saved.version! + (previous.scope === "profile" ? 0 : 1)
        : 1,
      organization_version: saved.organization_id
        ? saved.organization_version! + (previous.scope === "edition" ? 0 : 1)
        : 1,
    };
  }

  const requestId = crypto.randomUUID();
  creation.write = { input, scope, requestId };
  try {
    return await savePartner(edition, input, scope, requestId);
  } catch (error) {
    // Keep an ambiguous attempt. A definitive rejection restores the preceding write.
    if (error instanceof PartnerWriteRejected) creation.write = previous;
    throw error;
  }
}

export async function saveDeliverable(
  edition: string,
  payload: DeliverableInput,
) {
  validateDeliverable(payload);
  const { data, error } = await supabase()!.rpc("save_deliverable", {
    e: edition,
    payload,
  });
  if (error) throw error;
  return data as string;
}
