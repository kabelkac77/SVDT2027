import type { SupabaseClient } from "@supabase/supabase-js";

export type BudgetChange = {
  direction: "income" | "expense";
  title: string;
  category: string;
  note: string;
  planned_minor: number | null;
  confirmed_minor: number | null;
};

export type BudgetItem = BudgetChange & { id: string; version: number };
export type BudgetItems = { can_write: boolean; items: BudgetItem[] };

export async function readBudgetItems(db: SupabaseClient, edition: string) {
  const { data, error, status } = await db.rpc("budget_items", {
    p_edition: edition,
  });
  if (status === 401 || status === 403 || error?.code === "42501") return null;
  if (error) throw error;
  return data as BudgetItems | null;
}

export async function writeBudgetItem(
  db: SupabaseClient,
  edition: string,
  item: string | null,
  version: number,
  request: string,
  change: BudgetChange,
) {
  const { data, error, status } = await db.rpc("save_budget_item", {
    p_edition: edition,
    p_item: item,
    p_version: version,
    p_request: request,
    p_change: change,
  });
  if (status === 401 || status === 403 || error?.code === "42501")
    throw new Error("ACCESS_DENIED");
  if (error) throw error;
  if (typeof data !== "string") throw new Error("RESULT_UNAVAILABLE");
  return data;
}
