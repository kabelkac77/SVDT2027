import type { SupabaseClient } from "@supabase/supabase-js";
import type { LedgerChange } from "./partner-ledger";

type Scope = { actor: string; edition: string; prospect: string };
type Payment = Extract<LedgerChange, { kind: "payment" }>;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function paymentAttemptKey({ actor, edition, prospect }: Scope) {
  return ["svdt:partner-payment", actor, edition, prospect].join(":");
}

export class PaymentAttemptUnavailable extends Error {
  constructor(readonly changed = false) {
    super(
      changed
        ? "Pokus o platbu se změnil v jiné kartě. Nejdřív ověř jeho výsledek."
        : "Prohlížeč teď nemůže bezpečně uchovat pokus o platbu. Zápis je pozastaven.",
    );
  }
}

export function readPaymentAttempt(key: string) {
  try {
    if (!navigator.locks) throw new PaymentAttemptUnavailable();
    const id = localStorage.getItem(key);
    if (id !== null && !uuid.test(id)) throw new PaymentAttemptUnavailable();
    return id;
  } catch {
    throw new PaymentAttemptUnavailable();
  }
}

export async function keepPaymentAttempt(
  key: string,
  previous: string | null,
  request: string,
) {
  try {
    await navigator.locks.request(key, () => {
      if (readPaymentAttempt(key) !== previous)
        throw new PaymentAttemptUnavailable(true);
      if (previous !== request) localStorage.setItem(key, request);
      if (readPaymentAttempt(key) !== request)
        throw new PaymentAttemptUnavailable();
    });
  } catch (error) {
    if (error instanceof PaymentAttemptUnavailable) throw error;
    throw new PaymentAttemptUnavailable();
  }
}

function rpcArgs({ actor, edition, prospect }: Scope, request: string) {
  return {
    p_actor: actor,
    p_edition: edition,
    p_prospect: prospect,
    p_request: request,
  };
}

export async function readPaymentReceipt(
  db: SupabaseClient,
  scope: Scope,
  request: string,
) {
  const { data, error } = await db
    .rpc("partner_payment_receipt", rpcArgs(scope, request))
    .abortSignal(AbortSignal.timeout(10000));
  if (error) throw error;
  if (data === null || (typeof data === "string" && uuid.test(data)))
    return data;
  throw Error("Neplatný výsledek ověření platby.");
}

export async function savePaymentAttempt(
  db: SupabaseClient,
  scope: Scope,
  request: string,
  change: Payment,
) {
  const { data, error } = await db.rpc("save_partner_payment_attempt", {
    ...rpcArgs(scope, request),
    p_change: change,
  });
  if (error) throw error;
  if (typeof data === "string" && uuid.test(data)) return data;
  throw Error("Neplatné potvrzení platby.");
}
