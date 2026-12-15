"use client";

import { retrySessionReadsEvent } from "@/lib/session-recovery";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { supabase } from "@/lib/backend";
import { czk } from "@/lib/finance";
import { dateLabel, todayPrague } from "@/lib/model";
import {
  barterLabel,
  ledgerAmountInput,
  ledgerDateError,
  parseLedgerAmount,
  paymentAllocationStatus,
  readLedgerDetails,
  writeLedger,
  type LedgerChange,
  type LedgerDetails,
  type LedgerSummary,
  type Movement,
} from "@/lib/partner-ledger";

import {
  keepPaymentAttempt,
  paymentAttemptKey,
  PaymentAttemptUnavailable,
  readPaymentAttempt,
  readPaymentReceipt,
  savePaymentAttempt,
} from "@/lib/partner-payment-attempt";

type Action =
  | { kind: "payment"; attempt: string | null; resume?: false }
  | { kind: "payment"; attempt: string; resume: true }
  | { kind: "barter" }
  | { kind: "refund" | "allocation"; payment: Movement };

type PaymentConfirmation = { request: string; movement: string };
type LedgerNotice = { message: string; error?: boolean };
type PaymentRecovery =
  | { kind: "checking" | "unavailable" | "empty" }
  | { kind: "unfinished"; request: string }
  | ({ kind: "saved"; acknowledged: boolean } & PaymentConfirmation);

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
  REQUEST_REUSED: "Tento požadavek už byl použit. Otevři formulář znovu.",
};

function LedgerForm({
  action,
  details,
  actor,
  edition,
  prospect,
  onClose,
  onReload,
  onSaved,
  onAccessChange,
  onPaymentChanged,
}: {
  action: Action;
  details: LedgerDetails | undefined;
  actor: string;
  edition: string;
  prospect: string;
  onClose: () => void;
  onReload: () => Promise<LedgerDetails | null | undefined>;
  onSaved: (payment?: PaymentConfirmation) => void;
  onAccessChange: () => void;
  onPaymentChanged: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const pending = useRef<{ id: string; change: LedgerChange } | null>(null);
  const formerAttempt = useRef(
    action.kind === "payment" ? action.attempt : null,
  );
  const paymentId = useRef(
    action.kind === "payment" && action.resume ? action.attempt : null,
  );
  const [saving, setSaving] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayPrague);
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState(
    "payment" in action ? action.payment : null,
  );
  const [allocationConflict, setAllocationConflict] = useState(false);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const invoices =
    action.kind === "allocation"
      ? (details?.invoices.filter(
          (invoice) =>
            invoice.status === "issued" ||
            payment?.allocations.some(
              (a) => a.invoice_id === invoice.id && a.amount_minor > 0,
            ),
        ) ?? [])
      : [];
  const selectedInvoice = invoices.find((invoice) => invoice.id === invoiceId);
  const priorMinor =
    payment?.allocations.find((a) => a.invoice_id === invoiceId)
      ?.amount_minor ?? 0;
  const allocationHint =
    !selectedInvoice || !payment
      ? ""
      : [
          `K této faktuře je z platby přiřazeno ${czk(priorMinor)}.`,
          selectedInvoice.status === "void"
            ? "U stornované faktury lze přiřazení jen snížit."
            : payment.available_minor === null
              ? "Volný zbytek platby není určen."
              : `Celkem lze zadat nejvýše ${czk(priorMinor + Math.max(payment.available_minor, 0))} z této platby.`,
          selectedInvoice.remaining_minor === null
            ? "Zůstatek faktury neurčen."
            : `Zůstatek faktury ${czk(selectedInvoice.remaining_minor)}.`,
        ].join(" ");
  async function refreshAllocation() {
    const current = await onReload();
    const next = current?.movements.find(
      (movement) => movement.id === payment?.id,
    );
    if (!next?.allocations || !current?.can_write) {
      setError(
        "Přiřazení se mezitím změnilo. Aktuální přiřazení se nepodařilo načíst.",
      );
      return;
    }
    const prior = next.allocations.find((a) => a.invoice_id === invoiceId);
    setPayment(next);
    setAmount(prior ? ledgerAmountInput(prior.amount_minor) : "");
    setAllocationConflict(false);
    setError(
      "Přiřazení se mezitím změnilo. Načetla se aktuální částka. Zkontroluj ji před dalším uložením.",
    );
  }
  async function retryRead() {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    try {
      if (allocationConflict) await refreshAllocation();
      else await onReload();
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || !details?.can_write || allocationConflict) return;
    if (!pending.current) {
      const description = note.trim();
      try {
        let change: LedgerChange;
        if (action.kind === "allocation") {
          const prior = payment?.allocations.find(
            (a) => a.invoice_id === invoiceId,
          );
          change = {
            kind: "allocation",
            amount_minor: parseLedgerAmount(amount, true),
            invoice_id: invoiceId,
            payment_id: action.payment.id,
            version: prior?.version ?? 0,
          };
        } else {
          const dateProblem = ledgerDateError(action.kind, date, todayPrague());
          if (dateProblem) throw Error(dateProblem);
          if (action.kind === "barter") {
            change = {
              kind: "barter",
              amount_minor: amount.trim()
                ? parseLedgerAmount(amount, true)
                : null,
              note: description,
              posted_on: date,
            };
          } else {
            const minor = parseLedgerAmount(amount);
            change =
              action.kind === "refund"
                ? {
                    kind: "refund",
                    amount_minor: minor,
                    note: description,
                    posted_on: date,
                    payment_id: action.payment.id,
                  }
                : {
                    kind: "payment",
                    amount_minor: minor,
                    note: description,
                    posted_on: date,
                  };
          }
        }
        pending.current = {
          id: paymentId.current ?? crypto.randomUUID(),
          change,
        };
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
      if (request.change.kind === "payment") {
        const scope = { actor, edition, prospect };
        await keepPaymentAttempt(
          paymentAttemptKey(scope),
          formerAttempt.current,
          request.id,
        );
        formerAttempt.current = request.id;
        paymentId.current = request.id;
        const movement = await savePaymentAttempt(
          supabase()!,
          scope,
          request.id,
          request.change,
        );
        onSaved({ request: request.id, movement });
      } else {
        await writeLedger(
          supabase()!,
          edition,
          prospect,
          request.id,
          request.change,
        );
        onSaved();
      }
    } catch (cause) {
      if (cause instanceof PaymentAttemptUnavailable) {
        if (cause.changed) onPaymentChanged(cause.message);
        else {
          if (!uncertain) pending.current = null;
          setError(cause.message);
        }
        return;
      }
      const failure = cause as { code?: string; message?: string };
      if (failure.code === "42501") {
        onAccessChange();
      } else if (
        action.kind === "payment" &&
        failure.message === "REQUEST_REUSED"
      ) {
        onPaymentChanged(
          "Server už eviduje původní pokus s jinými údaji. Zkontroluj uloženou platbu.",
        );
      } else if (
        failure.message === "VERSION_CONFLICT" &&
        action.kind === "allocation"
      ) {
        pending.current = null;
        setUncertain(false);
        setAllocationConflict(true);
        await refreshAllocation();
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
      <h2 id="ledger-form-title">
        {action.kind === "payment" && action.resume
          ? "Dokončit původní platbu"
          : actionLabel(action.kind)}
      </h2>
      {action.kind === "payment" && action.resume && (
        <p>
          Platbu se zatím nepodařilo potvrdit. Zadej stejné datum, částku a
          poznámku jako při prvním pokusu.
        </p>
      )}
      <form onSubmit={submit}>
        {details ? (
          <fieldset disabled={saving || uncertain || allocationConflict}>
            {action.kind === "allocation" ? (
              <label>
                Faktura
                <select
                  value={invoiceId}
                  onChange={(event) => {
                    const id = event.target.value;
                    setInvoiceId(id);
                    const prior = payment?.allocations.find(
                      (a) => a.invoice_id === id,
                    );
                    setAmount(
                      prior ? ledgerAmountInput(prior.amount_minor) : "",
                    );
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
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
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
              <>
                <p className="muted small">
                  Zadej celkovou část této platby pro vybranou fakturu. Nulou
                  přiřazení odebereš.
                </p>
                {payment && (
                  <p className="small">
                    {paymentAllocationStatus(payment, details.movements)}
                  </p>
                )}
                {allocationHint && (
                  <p className="muted small">{allocationHint}</p>
                )}
              </>
            ) : (
              <label>
                {action.kind === "barter" ? "Popis" : "Poznámka"}
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  maxLength={2000}
                  rows={2}
                  required={action.kind === "barter"}
                />
              </label>
            )}
          </fieldset>
        ) : (
          <p role="status">Pohyby se nepodařilo načíst.</p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="form-actions">
          {(!details || allocationConflict) && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void retryRead()}
            >
              {allocationConflict
                ? "Načíst aktuální přiřazení"
                : "Načíst znovu"}
            </button>
          )}
          <button
            type="button"
            disabled={saving || uncertain}
            onClick={onClose}
          >
            Zrušit
          </button>
          <button
            type="submit"
            className="primary"
            disabled={saving || !details || allocationConflict}
          >
            {uncertain ? "Zkusit znovu" : "Uložit"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function PartnerLedger({
  actor,
  edition,
  row,
  summaryUnavailable = false,
  onChange,
  onPartner,
}: {
  actor: string;
  edition: string;
  row: LedgerSummary;
  summaryUnavailable?: boolean;
  onChange: () => void;
  onPartner?: () => void;
}) {
  const [details, setDetails] = useState<LedgerDetails | null>();
  const [failed, setFailed] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState<LedgerNotice | null>(null);
  const detailRequest = useRef(0);
  const paymentCheck = useRef(0);
  const knownPaymentAttempt = useRef<string | null>(null);
  const acknowledgedPayment = useRef<PaymentConfirmation | null>(null);
  const [paymentRecovery, setPaymentRecovery] = useState<PaymentRecovery>({
    kind: "checking",
  });
  const prospect = row.prospect_id;
  const paymentKey = paymentAttemptKey({ actor, edition, prospect });
  const refreshPayment = useCallback(async () => {
    const check = ++paymentCheck.current;
    try {
      const request = readPaymentAttempt(paymentKey);
      if (!request) {
        setPaymentRecovery({
          kind: knownPaymentAttempt.current ? "unavailable" : "empty",
        });
        return;
      }
      knownPaymentAttempt.current = request;
      const acknowledged = acknowledgedPayment.current;
      if (acknowledged?.request === request) {
        setPaymentRecovery({
          kind: "saved",
          ...acknowledged,
          acknowledged: true,
        });
        return;
      }
      setPaymentRecovery((previous) =>
        previous.kind === "saved" && previous.request === request
          ? previous
          : { kind: "checking" },
      );
      const movement = await readPaymentReceipt(
        supabase()!,
        { actor, edition, prospect },
        request,
      );
      if (
        check !== paymentCheck.current ||
        readPaymentAttempt(paymentKey) !== request
      )
        return;
      setPaymentRecovery(
        movement
          ? { kind: "saved", request, movement, acknowledged: false }
          : { kind: "unfinished", request },
      );
    } catch {
      if (check === paymentCheck.current)
        setPaymentRecovery({ kind: "unavailable" });
    }
  }, [actor, edition, prospect, paymentKey]);

  useEffect(() => {
    if (!row.can_write) return;
    function refresh() {
      void refreshPayment();
    }
    function sync(event: StorageEvent) {
      if (event.key === null || event.key === paymentKey) refresh();
    }
    refresh();
    window.addEventListener("storage", sync);
    window.addEventListener("focus", refresh);
    window.addEventListener(retrySessionReadsEvent, refresh);
    return () => {
      paymentCheck.current += 1;
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(retrySessionReadsEvent, refresh);
    };
  }, [paymentKey, refreshPayment, row.can_write]);

  const budgetView = !!onPartner;
  const refreshDetails = useCallback(async () => {
    const request = ++detailRequest.current;
    try {
      const next = await readLedgerDetails(
        supabase()!,
        edition,
        row.prospect_id,
      );
      if (request !== detailRequest.current) return;
      setDetails(next);
      setFailed(false);
      if (!next?.can_write) setAction(null);
      return next;
    } catch {
      if (request !== detailRequest.current) return;
      setDetails(undefined);
      setFailed(true);
    }
  }, [edition, row.prospect_id]);
  useEffect(() => {
    let pending = false;
    async function read() {
      if (pending) return;
      pending = true;
      await refreshDetails();
      pending = false;
    }
    void read();
    if (!budgetView) window.addEventListener("focus", read);
    window.addEventListener(retrySessionReadsEvent, read);
    const timer = budgetView ? window.setInterval(read, 5000) : undefined;
    return () => {
      detailRequest.current += 1;
      window.removeEventListener("focus", read);
      window.removeEventListener(retrySessionReadsEvent, read);
      window.clearInterval(timer);
    };
  }, [
    budgetView,
    refreshDetails,
    row.received_minor,
    row.barter_minor,
    row.unpriced_barters,
    row.can_write,
  ]);
  useEffect(() => {
    if (!row.can_write) setAction(null);
  }, [row.can_write]);
  useEffect(() => {
    if (details === null) onChange();
  }, [details, onChange]);

  function reload() {
    if (summaryUnavailable) onChange();
    return refreshDetails();
  }

  function finish(saved: boolean, payment?: PaymentConfirmation) {
    if (payment) {
      const acknowledged = action?.kind === "payment" && !action.resume;
      if (acknowledged) acknowledgedPayment.current = payment;
      knownPaymentAttempt.current = payment.request;
      paymentCheck.current += 1;
      setPaymentRecovery({ ...payment, kind: "saved", acknowledged });
      void refreshPayment();
    } else if (!saved) void refreshPayment();
    setAction(null);
    setNotice(saved ? { message: "Zápis byl uložen." } : null);
    if (!saved) setDetails(undefined);
    void refreshDetails();
    onChange();
  }

  return (
    <>
      {action &&
        row.can_write &&
        details !== null &&
        details?.can_write !== false && (
          <LedgerForm
            action={action}
            details={summaryUnavailable ? undefined : details}
            actor={actor}
            edition={edition}
            prospect={row.prospect_id}
            onClose={() => setAction(null)}
            onReload={reload}
            onSaved={(payment) => finish(true, payment)}
            onAccessChange={() => finish(false)}
            onPaymentChanged={(message) => {
              setAction(null);
              setNotice({ message, error: true });
              void refreshPayment();
              void refreshDetails();
              onChange();
            }}
          />
        )}
      {summaryUnavailable && budgetView ? null : summaryUnavailable ||
        failed ? (
        <p role="status">
          Pohyby se nepodařilo načíst.{" "}
          <button onClick={() => void reload()}>Načíst znovu</button>
        </p>
      ) : details === undefined ? (
        <p role="status">Načítám pohyby…</p>
      ) : !details ? (
        <p role="status">Finanční údaje nejsou dostupné.</p>
      ) : (
        <LedgerContent
          details={details}
          row={row}
          notice={notice}
          paymentRecovery={paymentRecovery}
          onCheckPayment={() => {
            onChange();
            void refreshDetails();
            void refreshPayment();
          }}
          onAction={setAction}
          onPartner={onPartner}
        />
      )}
    </>
  );
}

function PaymentActions({
  recovery,
  movement,
  waiting,
  onCheck,
  onAction,
}: {
  recovery: PaymentRecovery;
  movement?: Movement;
  waiting: boolean;
  onCheck: () => void;
  onAction: (action: Action) => void;
}) {
  if (recovery.kind === "checking")
    return <p role="status">Ověřuji pokus o platbu…</p>;
  if (recovery.kind === "unavailable")
    return (
      <div>
        <p role="status">
          Výsledek pokusu o platbu teď nelze ověřit. Zápis je pozastaven.
        </p>
        <button type="button" onClick={onCheck}>
          Ověřit stav platby
        </button>
      </div>
    );
  if (recovery.kind === "unfinished")
    return (
      <div>
        <p role="status">Databáze původní pokus o platbu zatím nepotvrdila.</p>
        <div className="ledger-actions">
          <button
            type="button"
            className="primary"
            onClick={() =>
              onAction({
                kind: "payment",
                attempt: recovery.request,
                resume: true,
              })
            }
          >
            Dokončit původní platbu
          </button>
          <button type="button" onClick={onCheck}>
            Ověřit stav platby
          </button>
        </div>
      </div>
    );
  if (waiting)
    return (
      <div>
        <p role="status">
          Server potvrdil uložení platby. Čekám na aktuální přehled.
        </p>
        <button type="button" onClick={onCheck}>
          Obnovit přehled platby
        </button>
      </div>
    );
  const previous = recovery.kind === "saved" ? recovery : null;
  const recovered = previous && !previous.acknowledged;
  return (
    <div>
      {recovered && (
        <p role="status" className="success">
          Původní platba je uložená.
          {movement
            ? " " +
              dateLabel(movement.posted_on) +
              " · " +
              czk(movement.amount_minor!) +
              "."
            : ""}
        </p>
      )}
      <button
        type="button"
        className="primary"
        onClick={() =>
          onAction({ kind: "payment", attempt: previous?.request ?? null })
        }
      >
        {recovered ? "Zapsat další platbu" : "Zapsat platbu"}
      </button>
    </div>
  );
}

function LedgerContent({
  details,
  row,
  notice,
  paymentRecovery,
  onCheckPayment,
  onAction,
  onPartner,
}: {
  details: LedgerDetails;
  row: LedgerSummary;
  notice: LedgerNotice | null;
  paymentRecovery: PaymentRecovery;
  onCheckPayment: () => void;
  onAction: (action: Action) => void;
  onPartner?: () => void;
}) {
  const canWrite = row.can_write && details.can_write;
  const cashDetail = details.movements.reduce((sum, movement) => {
    const amount = movement.amount_minor ?? 0;
    if (movement.kind === "payment") return sum + amount;
    if (movement.kind === "refund") return sum - amount;
    return sum;
  }, 0);
  const payment =
    paymentRecovery.kind === "saved"
      ? details.movements.find(
          (movement) =>
            movement.kind === "payment" &&
            movement.id === paymentRecovery.movement,
        )
      : undefined;
  const waitingForPayment =
    paymentRecovery.kind === "saved" &&
    (!payment || cashDetail !== row.received_minor);
  const balance =
    waitingForPayment || row.confirmed_minor === null
      ? null
      : row.confirmed_minor - row.received_minor;
  return (
    <section className="panel ledger-panel" aria-label="Platby a barter">
      <dl className="ledger-totals">
        <div>
          <dt>Přijato v Kč</dt>
          <dd>
            {waitingForPayment ? "Načítám přehled…" : czk(row.received_minor)}
          </dd>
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
          <PaymentActions
            recovery={paymentRecovery}
            movement={payment}
            waiting={waitingForPayment}
            onCheck={onCheckPayment}
            onAction={onAction}
          />
          <button type="button" onClick={() => onAction({ kind: "barter" })}>
            Zapsat barter
          </button>
        </div>
      )}
      {notice && (
        <p
          role={notice.error ? "alert" : "status"}
          className={notice.error ? "error" : "success"}
        >
          {notice.message}
        </p>
      )}
      <h2>Pohyby</h2>
      {details.movements.length === 0 && !waitingForPayment && (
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
                <p>{paymentAllocationStatus(movement, details.movements)}</p>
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
                      onAction({ kind: "allocation", payment: movement })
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
                        onAction({ kind: "refund", payment: movement })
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
    </section>
  );
}
