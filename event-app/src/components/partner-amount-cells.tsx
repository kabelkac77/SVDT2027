"use client";
import { useRef, useState, type FormEvent } from "react";
import { czk } from "@/lib/finance";
import {
  parsePartnerAmount,
  type AmountChange,
  type AmountField,
  type PartnerAmounts,
} from "@/lib/partner-amounts";

const fields = [
  ["confirmed_minor", "Kč potvrzené"],
  ["planned_minor", "Kč odhad"],
] as const;

type Draft = {
  field: AmountField;
  text: string;
  version: number;
  request: string;
};

export function PartnerAmountCells({
  row,
  edition,
  name,
  disabled,
  readHint,
  onSave,
  onReload,
  onAccessChange,
  onDemoEdit,
  canStart,
}: {
  row?: PartnerAmounts;
  edition: string;
  name: string;
  disabled: boolean;
  readHint?: string;
  onSave: (change: AmountChange) => Promise<void>;
  onReload: () => void;
  onAccessChange: () => void;
  onDemoEdit?: () => void;
  canStart?: () => boolean;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  function edit(field: AmountField) {
    if (!row || (canStart && !canStart())) return;
    const amount = row[field];
    setError("");
    setDraft({
      field,
      text: amount === null ? "" : String(amount / 100).replace(".", ","),
      version: row.version,
      request: crypto.randomUUID(),
    });
  }
  function cancel() {
    setDraft(null);
    setUncertain(false);
    setError("");
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || !row || lock.current) return;
    let minor: number | null;
    try {
      minor = parsePartnerAmount(draft.text);
    } catch (cause) {
      setError((cause as Error).message);
      return;
    }
    if (
      !uncertain &&
      row.version === draft.version &&
      minor === row[draft.field]
    ) {
      cancel();
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await onSave({
        p_edition: edition,
        p_prospect: row.prospect_id,
        p_field: draft.field,
        p_minor: minor,
        p_version: draft.version,
        p_request: draft.request,
      });
      cancel();
    } catch (cause) {
      const failure = cause as { code?: string; message?: string };
      if (failure.code === "42501") {
        cancel();
        onAccessChange();
      } else if (failure.message === "VERSION_CONFLICT") {
        setError("Částka se mezitím změnila. Načti uloženou hodnotu.");
      } else {
        setUncertain(true);
        setError("Uložení se nepodařilo ověřit. Můžeš ho zopakovat.");
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      {fields.map(([field, label]) => {
        const value = row?.[field];
        const display = value == null ? "—" : czk(value);
        return (
          <td className="amount-cell" key={field}>
            {draft?.field === field && row?.can_write ? (
              <form className="partner-amount-form" onSubmit={submit}>
                <input
                  className="cell-control"
                  aria-label={label + ": " + name}
                  inputMode="decimal"
                  autoFocus
                  value={draft.text}
                  disabled={busy || disabled || uncertain}
                  placeholder="Neuvedeno"
                  onChange={(e) => {
                    setDraft({
                      ...draft,
                      text: e.target.value,
                      request: crypto.randomUUID(),
                    });
                    setError("");
                  }}
                />
                <button className="quiet" disabled={busy || disabled}>
                  {busy ? "Ukládám…" : "Uložit"}
                </button>
                <button
                  className="quiet"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    cancel();
                    if (uncertain) onReload();
                  }}
                >
                  Zrušit
                </button>
                {error && (
                  <div role="alert">
                    {error}{" "}
                    <button
                      className="quiet"
                      type="button"
                      onClick={() => {
                        cancel();
                        onReload();
                      }}
                    >
                      Načíst uložené
                    </button>
                  </div>
                )}
              </form>
            ) : row?.can_write || onDemoEdit ? (
              <button
                type="button"
                className="quiet"
                aria-label={label + ": " + name}
                aria-description={[
                  value == null ? "Neuvedeno" : display,
                  onDemoEdit ? "Otevřít ukázkové Finance" : "",
                ]
                  .filter(Boolean)
                  .join(". ")}
                disabled={busy || disabled || draft !== null}
                onClick={() => (onDemoEdit ? onDemoEdit() : edit(field))}
              >
                {value == null ? "Doplnit" : display}
              </button>
            ) : (
              <span
                title={
                  readHint ??
                  (!row
                    ? "Bez finančního přístupu"
                    : value == null
                      ? "Neuvedeno"
                      : undefined)
                }
              >
                {display}
              </span>
            )}
          </td>
        );
      })}
    </>
  );
}
