import { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./backend";
import { Edition } from "./model";
import {
  historyError,
  historyUuid,
  CrewHistoryError,
  parseHistoryIndex,
  parseHistoryRow,
  type HistorySource,
} from "./crew-history";
import {
  CrewCategory,
  CrewCompensation,
  CrewData,
  CrewEntry,
  CrewMembership,
  CrewRole,
  CrewWriteKind,
} from "./crew-model";

function requireClient(): SupabaseClient {
  const client = supabase();
  if (!client) throw Error("CREW_CONFIG_MISSING");
  return client;
}

export async function loadCrewHistoryIndex(
  editionId: string,
  rosterId: string,
  signal?: AbortSignal,
) {
  try {
    if (!historyUuid(editionId) || !historyUuid(rosterId))
      throw new CrewHistoryError("invalid");
    const request = requireClient().rpc("crew_transfer_history_index", {
      e: editionId,
      r: rosterId,
    });
    const { data, error, status } = await (signal
      ? request.abortSignal(signal)
      : request);
    if (error)
      throw status === 401 || status === 403
        ? new CrewHistoryError("denied")
        : error;
    return parseHistoryIndex(data, editionId, rosterId);
  } catch (error) {
    throw historyError(error);
  }
}

export async function loadCrewHistoryRow(
  editionId: string,
  rosterId: string,
  source: HistorySource,
  signal?: AbortSignal,
) {
  try {
    if (
      !historyUuid(editionId) ||
      !historyUuid(rosterId) ||
      !historyUuid(source.packageId)
    )
      throw new CrewHistoryError("invalid");
    const request = requireClient().rpc("crew_transfer_history_row", {
      e: editionId,
      r: rosterId,
      p_id: source.packageId,
    });
    const { data, error, status } = await (signal
      ? request.abortSignal(signal)
      : request);
    if (error)
      throw status === 401 || status === 403
        ? new CrewHistoryError("denied")
        : error;
    return parseHistoryRow(data, editionId, rosterId, source);
  } catch (error) {
    throw historyError(error);
  }
}

function crewFailure(error: unknown, status: number, write = false): unknown {
  const detail = error as { code?: unknown; message?: unknown } | null;
  const code = detail?.code;
  // These deliberate write protections are readable domain errors, not a lost session.
  if (
    write &&
    status !== 401 &&
    (status === 403 || code === "42501") &&
    typeof detail?.message === "string" &&
    [
      "CREW_EDITION_ARCHIVED",
      "CREW_LAST_ADMIN",
      "CREW_INHERITED_ADMIN",
    ].includes(detail.message)
  )
    return Error(detail.message);
  if (status === 401 || status === 403 || code === "42501")
    return Error("CREW_ACCESS_DENIED");
  if (
    (status === 404 && (code === "PGRST202" || code === "PGRST205")) ||
    code === "42P01" ||
    code === "42883"
  )
    return Error("CREW_SERVICE_NOT_READY");
  return error;
}

async function loadAllEditions(client: SupabaseClient): Promise<Edition[]> {
  const rows: Edition[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error, status } = await client
      .from("editions")
      .select("*")
      .order("year", { ascending: false })
      .order("id")
      .range(from, from + 499);
    if (error) throw crewFailure(error, status);
    rows.push(...((data ?? []) as Edition[]));
    if (!data || data.length < 500) return rows;
  }
}

export async function loadCrewEditions(): Promise<Edition[]> {
  const client = requireClient();
  const editions = await loadAllEditions(client);
  const withRole = await Promise.all(
    editions.map(async (edition) => {
      const { data, error, status } = await client.rpc("crew_role", {
        e: edition.id,
      });
      if (error) throw crewFailure(error, status);
      return data ? edition : null;
    }),
  );
  return withRole.filter((edition): edition is Edition => edition !== null);
}

async function allCrewRows<T>(
  client: SupabaseClient,
  table: string,
  editionId: string,
): Promise<T[]> {
  const order =
    table === "crew_members"
      ? "user_id"
      : table === "crew_compensation"
        ? "roster_id"
        : "id";
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error, status } = await client
      .from(table)
      .select("*")
      .eq("edition_id", editionId)
      .order(order)
      .range(from, from + 499);
    if (error) throw crewFailure(error, status);
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < 500) return rows;
  }
}

export async function loadCrew(editionId: string): Promise<CrewData> {
  const client = requireClient();
  const {
    data: roleData,
    error: roleError,
    status: roleStatus,
  } = await client.rpc("crew_role", {
    e: editionId,
  });
  if (roleError) throw crewFailure(roleError, roleStatus);
  const role = (roleData ?? null) as CrewRole | null;
  if (!role) throw Error("CREW_ACCESS_DENIED");
  const {
    data: financeData,
    error: financeError,
    status: financeStatus,
  } = await client.rpc("crew_finance", { e: editionId });
  if (financeError) throw crewFailure(financeError, financeStatus);
  const canFinance = Boolean(financeData);
  const categories = await allCrewRows<CrewCategory>(
    client,
    "crew_categories",
    editionId,
  );
  const entries = await allCrewRows<CrewEntry>(
    client,
    "crew_roster",
    editionId,
  );
  let members: CrewMembership[];
  if (role === "admin") {
    members = [];
    for (let from = 0; ; from += 500) {
      const result = await client
        .rpc("crew_member_directory", { e: editionId })
        .order("user_id")
        .range(from, from + 499);
      if (result.error) throw crewFailure(result.error, result.status);
      members.push(...((result.data ?? []) as CrewMembership[]));
      if (!result.data || result.data.length < 500) break;
    }
  } else
    members = await allCrewRows<CrewMembership>(
      client,
      "crew_members",
      editionId,
    );
  const compensation = canFinance
    ? await allCrewRows<CrewCompensation>(
        client,
        "crew_compensation",
        editionId,
      )
    : [];
  return { role, canFinance, categories, entries, compensation, members };
}

export async function writeCrew(
  editionId: string,
  kind: CrewWriteKind,
  payload: Record<string, unknown>,
  requestId: string,
): Promise<unknown> {
  const client = requireClient();
  const { data, error, status } = await client.rpc("crew_write", {
    e: editionId,
    k: kind,
    p: payload,
    request_id: requestId,
  });
  if (error) throw crewFailure(error, status, true);
  return data;
}
