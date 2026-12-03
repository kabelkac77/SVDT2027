"use client";

import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { SessionWorkspaceAvailable } from "./session-recovery";
import { czk } from "@/lib/finance";
import { dateLabel } from "@/lib/model";
import { parsePartnerAmount } from "@/lib/partner-amounts";
import {
  invoiceSummary,
  type InvoiceChange,
  type InvoiceGroup,
  type PartnerInvoice,
} from "@/lib/partner-invoices";

function draftFor(invoice?: PartnerInvoice) {
  return {
    id: invoice?.invoice_id ?? crypto.randomUUID(),
    version: invoice?.version ?? 0,
    reference: invoice?.reference ?? "",
    issued: invoice?.issued_on ?? "",
    due: invoice?.due_on ?? "",
    amount:
      invoice?.amount_minor == null
        ? ""
        : String(invoice.amount_minor / 100).replace(".", ","),
    status: invoice?.status ?? "issued",
    request: crypto.randomUUID(),
  };
}

type Props = {
  edition: string;
  prospect: string;
  name: string;
  group?: InvoiceGroup;
  verified: boolean;
  hint?: string;
  onSave: (change: InvoiceChange) => Promise<void>;
  onReload: (notice?: string) => void;
  onAccessChange: () => void;
};

export function PartnerInvoiceCell(props: Props) {
  const [open, setOpen] = useState(false);
  const { group, hint, name, verified } = props;
  const accessLost = verified && !group;
  useEffect(() => {
    if (accessLost) setOpen(false);
  }, [accessLost]);
  return (
    <td>
      {group ? (
        <button
          type="button"
          className="quiet"
          aria-label={"Fakturace: " + name}
          aria-description={invoiceSummary(group) ?? "Žádná evidovaná faktura"}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          {invoiceSummary(group) ??
            (group.can_write ? "Přidat fakturu" : "Bez faktur")}
        </button>
      ) : (
        <span title={hint ?? "Bez finančního přístupu"}>—</span>
      )}
      {open && !accessLost && (
        <InvoiceDialog {...props} onClose={() => setOpen(false)} />
      )}
    </td>
  );
}

function InvoiceDialog({
  group,
  edition,
  prospect,
  name,
  hint,
  onSave,
  onReload,
  onAccessChange,
  onClose,
}: Props & { onClose: () => void }) {
  const workspaceAvailable = useContext(SessionWorkspaceAvailable);
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<ReturnType<typeof draftFor> | null>(() =>
    group?.can_write && !group.documents.length ? draftFor() : null,
  );
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  useLayoutEffect(() => {
    if (!workspaceAvailable) return;
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, [workspaceAvailable]);
  const readOnly = group?.can_write === false;
  useEffect(() => {
    if (readOnly) {
      setDraft(null);
      setUncertain(false);
      setError("");
    }
  }, [readOnly]);
  function edit(invoice?: PartnerInvoice) {
    setDraft(draftFor(invoice));
    setError("");
    setUncertain(false);
  }
  function close() {
    if (lock.current) return;
    dialog.current?.close();
    onClose();
    if (uncertain) onReload();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!workspaceAvailable || !draft || !group?.can_write || lock.current)
      return;
    let minor: number | null;
    try {
      minor = parsePartnerAmount(draft.amount);
    } catch (cause) {
      setError((cause as Error).message);
      return;
    }
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      await onSave({
        p_edition: edition,
        p_prospect: prospect,
        p_invoice: draft.id,
        p_reference: draft.reference.trim(),
        p_issued_on: draft.issued || null,
        p_due_on: draft.due || null,
        p_amount_minor: minor,
        p_status: draft.status,
        p_version: draft.version,
        p_request: draft.request,
      });
      onClose();
      onReload("Faktura byla uložena.");
    } catch (cause) {
      const failure = cause as { code?: string; message?: string };
      if (failure.code === "42501") {
        onClose();
        onAccessChange();
      } else if (failure.message === "VERSION_CONFLICT") {
        setError("Fakturu mezitím někdo změnil. Načti uložené údaje.");
      } else if (failure.message === "INVOICE_DUPLICATE") {
        setError("Stejná faktura už je u této spolupráce zaevidovaná.");
      } else if (failure.message === "INVALID_INVOICE") {
        setError("Zkontroluj číslo faktury a částku.");
      } else {
        setUncertain(true);
        setError("Uložení se nepodařilo ověřit. Můžeš ho zopakovat.");
        if (failure.code === "SVDT_SESSION_RETRY") onReload();
      }
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="partner-invoice-dialog"
      aria-label={"Fakturace · " + name}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {workspaceAvailable && (
        <>
          <header>
            <h2>Fakturace · {name}</h2>
            <button
              type="button"
              className="quiet"
              disabled={saving}
              onClick={close}
            >
              Zavřít
            </button>
          </header>
          {!group ? (
            <p role="status">
              {hint ?? "Ověřuji přístup k fakturaci."}{" "}
              <button
                type="button"
                className="quiet"
                onClick={() => onReload()}
              >
                Načíst faktury znovu
              </button>
            </p>
          ) : draft && group.can_write ? (
            <form onSubmit={submit}>
              <fieldset disabled={saving || uncertain}>
                <legend>
                  {draft.version ? "Upravit fakturu" : "Přidat fakturu"}
                </legend>
                <label>
                  Číslo faktury
                  <input
                    autoFocus
                    required
                    maxLength={100}
                    value={draft.reference}
                    onChange={(e) =>
                      setDraft({ ...draft, reference: e.target.value })
                    }
                  />
                </label>
                <label>
                  Datum vystavení
                  <input
                    type="date"
                    value={draft.issued}
                    onChange={(e) =>
                      setDraft({ ...draft, issued: e.target.value })
                    }
                  />
                </label>
                <label>
                  Splatnost
                  <input
                    type="date"
                    value={draft.due}
                    onChange={(e) =>
                      setDraft({ ...draft, due: e.target.value })
                    }
                  />
                </label>
                <label>
                  Částka faktury (Kč)
                  <input
                    inputMode="decimal"
                    placeholder="Neuvedeno"
                    value={draft.amount}
                    onChange={(e) =>
                      setDraft({ ...draft, amount: e.target.value })
                    }
                  />
                </label>
                <label>
                  Stav dokladu
                  <select
                    value={draft.status}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        status: e.target.value as PartnerInvoice["status"],
                      })
                    }
                  >
                    <option value="issued">Vystavená</option>
                    <option value="void">Stornovaná</option>
                  </select>
                </label>
              </fieldset>
              {error && (
                <p role="alert">
                  {error}{" "}
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => {
                      onClose();
                      onReload();
                    }}
                  >
                    Načíst uložené
                  </button>
                </p>
              )}
              <button
                className="primary"
                disabled={saving || !draft.reference.trim()}
              >
                {saving ? "Ukládám…" : "Uložit fakturu"}
              </button>
            </form>
          ) : (
            <>
              {!group.documents.length && <p>Žádná evidovaná faktura.</p>}
              <ul>
                {group.documents.map((doc) => (
                  <li key={doc.invoice_id}>
                    <strong>{doc.reference}</strong> ·{" "}
                    {doc.status === "issued" ? "Vystavená" : "Stornovaná"}
                    <small>
                      {[
                        doc.issued_on &&
                          "Vystaveno " + dateLabel(doc.issued_on),
                        doc.due_on && "Splatnost " + dateLabel(doc.due_on),
                        doc.amount_minor == null
                          ? "Částka neuvedena"
                          : czk(doc.amount_minor),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    {group.can_write && (
                      <button
                        type="button"
                        className="quiet"
                        aria-label={"Upravit " + doc.reference}
                        onClick={() => edit(doc)}
                      >
                        Upravit
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {group.can_write && (
                <button type="button" onClick={() => edit()}>
                  Přidat fakturu
                </button>
              )}
            </>
          )}
        </>
      )}
    </dialog>
  );
}
