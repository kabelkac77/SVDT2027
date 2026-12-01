"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/lib/backend";
import { czk, money } from "@/lib/finance";
import { dateLabel, todayPrague } from "@/lib/model";
import {
  barterLabel,
  readLedgerDetails,
  writeLedger,
  type LedgerChange,
  type LedgerDetails,
  type LedgerSummary,
  type Movement,
} from "@/lib/partner-ledger";

type Action =
  | { kind: "payment" | "barter" }
  | { kind: "refund" | "allocation"; payment: Movement };

function actionLabel(kind: Action["kind"]) {
  switch (kind) {
    case "payment":
      return "Zapsat platbu";
    case "barter":
      return "Zapsat barter";
    case "refund":
      return "Zapsat vratku";
    case "allocation":
      return "Přiřadit k faktuře";
  }
}

const errors: Record<string, string> = {
  INVALID_MOVEMENT: "Zkontroluj datum, částku a popis.",
  INVALID_ALLOCATION: "Zkontroluj přiřazovanou částku.",
  PAYMENT_ALLOCATION_LIMIT: "Na platbě nezbývá tolik k přiřazení.",
  INVOICE_ALLOCATION_LIMIT: "Částka překračuje zbývající hodnotu faktury.",
  INVOICE_VOID: "U stornované faktury lze přiřazení pouze snížit.",
  REFUND_LIMIT:
    "Vratka musí následovat po platbě a vejít se do nepřiřazené částky. Přiřazení lze nejprve snížit.",
  INVOICE_NOT_FOUND: "Faktura už není k dispozici.",
  PAYMENT_NOT_FOUND: "Platba už není k dispozici.",
  VERSION_CONFLICT: "Přiřazení se mezitím změnilo. Otevři formulář znovu.",
  REQUEST_REUSED: "Tento požadavek už byl použit. Otevři formulář znovu.",
};

function LedgerForm({
  action,
  details,
  edition,
  prospect,
  onClose,
  onSaved,
  onAccessChange,
}: {
  action: Action;
  details: LedgerDetails;
  edition: string;
  prospect: string;
  onClose: () => void;
  onSaved: () => void;
  onAccessChange: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const pending = useRef<{ id: string; change: LedgerChange } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const invoices =
    action.kind === "allocation"
      ? details.invoices.filter(
          (invoice) =>
            invoice.status === "issued" ||
            action.payment.allocations.some(
              (a) => a.invoice_id === invoice.id && a.amount_minor > 0,
            ),
        )
      : [];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    if (!pending.current) {
      const fields = new FormData(event.currentTarget);
      const note = String(fields.get("note") ?? "").trim();
      const posted_on = String(fields.get("date") ?? "");
      try {
        let change: LedgerChange;
        if (action.kind === "allocation") {
          const prior = action.payment.allocations.find(
            (a) => a.invoice_id === invoiceId,
          );
          change = {
            kind: "allocation",
            amount_minor: money(amount),
            invoice_id: invoiceId,
            payment_id: action.payment.id,
            version: prior?.version ?? 0,
          };
        } else if (action.kind === "barter") {
          change = {
            kind: "barter",
            amount_minor: amount.trim() ? money(amount) : null,
            note,
            posted_on,
          };
        } else {
          const minor = money(amount);
          if (!minor) throw Error("Zadej kladnou částku.");
          change =
            action.kind === "refund"
              ? {
                  kind: "refund",
                  amount_minor: minor,
                  note,
                  posted_on,
                  payment_id: action.payment.id,
                }
              : { kind: "payment", amount_minor: minor, note, posted_on };
        }
        pending.current = { id: crypto.randomUUID(), change };
      } catch (cause) {
        setError((cause as Error).message);
        return;
      }
    }
    const request = pending.current;
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      await writeLedger(
        supabase()!,
        edition,
        prospect,
        request.id,
        request.change,
      );
      onSaved();
    } catch (cause) {
      const failure = cause as { code?: string; message?: string };
      if (failure.code === "42501") {
        onAccessChange();
      } else if (failure.message && Object.hasOwn(errors, failure.message)) {
        pending.current = null;
        setUncertain(false);
        setError(errors[failure.message]);
      } else {
        setUncertain(true);
        setError(
          "Uložení se nepodařilo ověřit. Tlačítkem Zkusit znovu odešleš stejný zápis.",
        );
      }
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="partner-invoice-dialog ledger-dialog"
      aria-labelledby="ledger-form-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!lock.current && !uncertain) onClose();
      }}
    >
      <h2 id="ledger-form-title">{actionLabel(action.kind)}</h2>
      <form onSubmit={submit}>
        <fieldset disabled={saving || uncertain}>
          {action.kind === "allocation" ? (
            <label>
              Faktura
              <select
                value={invoiceId}
                onChange={(event) => {
                  const id = event.target.value;
                  setInvoiceId(id);
                  const prior = action.payment.allocations.find(
                    (a) => a.invoice_id === id,
                  );
                  setAmount(prior ? String(prior.amount_minor / 100) : "");
                }}
                required
              >
                <option value="">Vyber fakturu</option>
                {invoices.map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.reference}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              Datum
              <input
                name="date"
                type="date"
                defaultValue={todayPrague()}
                required
              />
            </label>
          )}
          <label>
            {action.kind === "barter"
              ? "Ocenění (Kč)"
              : action.kind === "allocation"
                ? "Přiřazená částka (Kč)"
                : "Částka (Kč)"}
            <input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required={action.kind !== "barter"}
            />
          </label>
          {action.kind === "allocation" ? (
            <p className="muted small">
              Zadej celkovou část této platby pro vybranou fakturu. Nulou
              přiřazení odebereš.
            </p>
          ) : (
            <label>
              {action.kind === "barter" ? "Popis" : "Poznámka"}
              <textarea
                name="note"
                maxLength={2000}
                rows={2}
                required={action.kind === "barter"}
              />
            </label>
          )}
        </fieldset>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            disabled={saving || uncertain}
            onClick={onClose}
          >
            Zrušit
          </button>
          <button type="submit" className="primary" disabled={saving}>
            {uncertain ? "Zkusit znovu" : "Uložit"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function PartnerLedger({
  edition,
  row,
  onChange,
  onPartner,
}: {
  edition: string;
  row: LedgerSummary;
  onChange: () => void;
  onPartner?: () => void;
}) {
  const [details, setDetails] = useState<LedgerDetails | null>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState("");
  const budgetView = !!onPartner;
  useEffect(() => {
    let current = true;
    let pending = false;
    async function read() {
      if (pending) return;
      pending = true;
      try {
        const next = await readLedgerDetails(
          supabase()!,
          edition,
          row.prospect_id,
        );
        if (current) {
          setDetails(next);
          setFailed(false);
        }
      } catch {
        if (current) {
          setDetails(null);
          setFailed(true);
        }
      } finally {
        pending = false;
      }
    }
    void read();
    const timer = budgetView ? window.setInterval(read, 5000) : undefined;
    return () => {
      current = false;
      window.clearInterval(timer);
    };
  }, [
    budgetView,
    edition,
    row.prospect_id,
    revision,
    row.received_minor,
    row.barter_minor,
    row.unpriced_barters,
    row.can_write,
  ]);

  function finish(saved: boolean) {
    setAction(null);
    setRevision((n) => n + 1);
    setNotice(saved ? "Zápis byl uložen." : "");
    if (!saved) setDetails(undefined);
    onChange();
  }

  if (failed)
    return (
      <p role="status">
        Pohyby se nepodařilo načíst.{" "}
        <button onClick={() => setRevision((n) => n + 1)}>Načíst znovu</button>
      </p>
    );
  if (details === undefined) return <p role="status">Načítám pohyby…</p>;
  if (!details) return <p role="status">Finanční údaje nejsou dostupné.</p>;

  const canWrite = row.can_write && details.can_write;
  const balance =
    row.confirmed_minor === null
      ? null
      : row.confirmed_minor - row.received_minor;
  return (
    <section className="panel ledger-panel" aria-label="Platby a barter">
      <dl className="ledger-totals">
        <div>
          <dt>Přijato v Kč</dt>
          <dd>{czk(row.received_minor)}</dd>
        </div>
        <div>
          <dt>Bartr</dt>
          <dd>{barterLabel(row)}</dd>
        </div>
        <div>
          <dt>
            {balance !== null && balance < 0 ? "Nad dohodu" : "Zbývá z dohody"}
          </dt>
          <dd>{balance === null ? "—" : czk(Math.abs(balance))}</dd>
        </div>
      </dl>
      {canWrite && (
        <div className="ledger-actions">
          <button
            type="button"
            className="primary"
            onClick={() => setAction({ kind: "payment" })}
          >
            Zapsat platbu
          </button>
          <button type="button" onClick={() => setAction({ kind: "barter" })}>
            Zapsat barter
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="success">
          {notice}
        </p>
      )}
      <h2>Pohyby</h2>
      {details.movements.length === 0 && (
        <p className="muted">Žádné evidované pohyby.</p>
      )}
      <ul className="ledger-rows">
        {details.movements.map((movement) => {
          const original =
            movement.reverses_id &&
            details.movements.find((m) => m.id === movement.reverses_id);
          const isPayment = movement.kind === "payment";
          const assigned = movement.allocations.filter(
            (a) => a.amount_minor > 0,
          );
          return (
            <li key={movement.id}>
              <strong>
                {movement.kind === "payment"
                  ? "Platba"
                  : movement.kind === "refund"
                    ? "Vratka"
                    : "Bartr"}
              </strong>
              {" · "}
              {dateLabel(movement.posted_on)}
              {" · "}
              {movement.amount_minor === null
                ? "Bez ocenění"
                : czk(
                    movement.kind === "refund"
                      ? -movement.amount_minor
                      : movement.amount_minor,
                  )}
              {movement.note && <p className="preserve">{movement.note}</p>}
              {original && (
                <p className="muted small">
                  K platbě z {dateLabel(original.posted_on)} ·{" "}
                  {czk(original.amount_minor!)}
                </p>
              )}
              {isPayment && (
                <p>K přiřazení {czk(movement.available_minor ?? 0)}</p>
              )}
              {assigned.map((a) => (
                <p key={a.invoice_id} className="muted small">
                  {
                    details.invoices.find((i) => i.id === a.invoice_id)
                      ?.reference
                  }{" "}
                  · {czk(a.amount_minor)}
                </p>
              ))}
              <div className="ledger-actions">
                {onPartner && (
                  <button type="button" onClick={onPartner}>
                    Otevřít partnera
                  </button>
                )}
                {isPayment && canWrite && details.invoices.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setAction({ kind: "allocation", payment: movement })
                    }
                  >
                    Přiřadit k faktuře
                  </button>
                )}
                {isPayment &&
                  canWrite &&
                  (movement.available_minor ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setAction({ kind: "refund", payment: movement })
                      }
                    >
                      Zapsat vratku
                    </button>
                  )}
              </div>
            </li>
          );
        })}
      </ul>
      {details.invoices.length > 0 && <h2>Faktury a úhrady</h2>}
      <ul className="ledger-rows">
        {details.invoices.map((invoice) => (
          <li key={invoice.id}>
            <strong>{invoice.reference}</strong>
            {invoice.status === "void" && " · Stornovaná"}
            <p>
              Doklad{" "}
              {invoice.amount_minor === null
                ? "bez částky"
                : czk(invoice.amount_minor)}{" "}
              · Uhrazeno {czk(invoice.allocated_minor)}
            </p>
            <p>
              {invoice.remaining_minor === null
                ? "Zůstatek neurčen"
                : invoice.remaining_minor < 0
                  ? `Nad částku dokladu ${czk(-invoice.remaining_minor)}`
                  : `Zůstatek ${czk(invoice.remaining_minor)}`}
            </p>
          </li>
        ))}
      </ul>
      {action && canWrite && (
        <LedgerForm
          action={action}
          details={details}
          edition={edition}
          prospect={row.prospect_id}
          onClose={() => setAction(null)}
          onSaved={() => finish(true)}
          onAccessChange={() => finish(false)}
        />
      )}
    </section>
  );
}
