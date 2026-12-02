"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  type BudgetChange,
  type BudgetItem,
  type BudgetItems,
  writeBudgetItem,
} from "@/lib/budget-items";
import { czk, money } from "@/lib/finance";
import { supabase } from "@/lib/backend";

const directionLabel = { income: "Příjem", expense: "Výdaj" };

type Editing = { direction: BudgetChange["direction"]; item?: BudgetItem };

function draftFor(item?: BudgetItem) {
  return {
    title: item?.title ?? "",
    category: item?.category ?? "",
    note: item?.note ?? "",
    planned:
      item?.planned_minor == null ? "" : String(item.planned_minor / 100),
    confirmed:
      item?.confirmed_minor == null ? "" : String(item.confirmed_minor / 100),
  };
}

function BudgetEditor({
  editing,
  current,
  edition,
  unavailable,
  onReload,
  onClose,
  onSaved,
  onAccessChange,
}: {
  editing: Editing;
  current?: BudgetItem;
  edition: string;
  unavailable: boolean;
  onReload: () => void;
  onClose: () => void;
  onSaved: () => void;
  onAccessChange: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const pending = useRef<{
    id: string;
    version: number;
    change: BudgetChange;
  } | null>(null);
  const [values, setValues] = useState(() => draftFor(editing.item));
  const [version, setVersion] = useState(editing.item?.version ?? 0);
  const [saving, setSaving] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const latest = current && current.version !== version ? current : undefined;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function loadLatest() {
    if (!latest || unavailable) {
      onReload();
      return;
    }
    setValues(draftFor(latest));
    setVersion(latest.version);
    setConflict(false);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || unavailable || conflict) return;
    if (!pending.current) {
      try {
        const title = values.title.trim();
        if (!title) throw new Error("Doplň název položky.");
        pending.current = {
          id: crypto.randomUUID(),
          version,
          change: {
            direction: editing.direction,
            title,
            category: values.category.trim(),
            note: values.note.trim(),
            planned_minor: values.planned.trim() ? money(values.planned) : null,
            confirmed_minor: values.confirmed.trim()
              ? money(values.confirmed)
              : null,
          },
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
      await writeBudgetItem(
        supabase()!,
        edition,
        editing.item?.id ?? null,
        request.version,
        request.id,
        request.change,
      );
      onSaved();
    } catch (cause) {
      const { message } = cause as { message?: string };
      if (message === "ACCESS_DENIED") {
        onAccessChange();
      } else if (
        message === "VERSION_CONFLICT" ||
        message === "INVALID_BUDGET_ITEM"
      ) {
        pending.current = null;
        setUncertain(false);
        if (message === "VERSION_CONFLICT") {
          setConflict(true);
          setError(
            "Položku mezitím někdo upravil. Načti uložené údaje před další úpravou.",
          );
          onReload();
        } else {
          setError("Zkontroluj název a částky rozpočtové položky.");
        }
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
      aria-labelledby="budget-item-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!lock.current && !uncertain) onClose();
      }}
    >
      <h2 id="budget-item-title">
        {editing.item
          ? "Upravit položku"
          : editing.direction === "income"
            ? "Přidat příjem"
            : "Přidat výdaj"}
      </h2>
      <form onSubmit={submit}>
        {unavailable ? (
          <p role="status">Rozpočtové položky se nepodařilo načíst.</p>
        ) : (
          <fieldset disabled={saving || uncertain || conflict}>
            <label>
              Název
              <input
                required
                maxLength={200}
                value={values.title}
                onChange={(e) =>
                  setValues({ ...values, title: e.target.value })
                }
              />
            </label>
            <label>
              Kategorie
              <input
                maxLength={120}
                value={values.category}
                onChange={(e) =>
                  setValues({ ...values, category: e.target.value })
                }
              />
            </label>
            <label>
              Plán (Kč)
              <input
                inputMode="decimal"
                value={values.planned}
                onChange={(e) =>
                  setValues({ ...values, planned: e.target.value })
                }
              />
            </label>
            <label>
              Domluveno (Kč)
              <input
                inputMode="decimal"
                value={values.confirmed}
                onChange={(e) =>
                  setValues({ ...values, confirmed: e.target.value })
                }
              />
            </label>
            <label>
              Poznámka
              <textarea
                rows={2}
                maxLength={2000}
                value={values.note}
                onChange={(e) => setValues({ ...values, note: e.target.value })}
              />
            </label>
          </fieldset>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="form-actions">
          {unavailable && (
            <button type="button" onClick={onReload}>
              Načíst znovu
            </button>
          )}
          {conflict && !unavailable && (
            <button type="button" onClick={loadLatest}>
              {latest ? "Převzít uložené údaje" : "Načíst znovu"}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uncertain}
          >
            Zrušit
          </button>
          <button
            type="submit"
            className="primary"
            disabled={saving || unavailable || conflict}
          >
            {uncertain ? "Zkusit znovu" : "Uložit"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function ManualBudget({
  data,
  edition,
  unavailable,
  onReload,
}: {
  data?: BudgetItems;
  edition: string;
  unavailable: boolean;
  onReload: () => void;
}) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!data?.can_write) setEditing(null);
  }, [data?.can_write]);

  return (
    <section className="panel ledger-panel" aria-label="Samostatné položky">
      {editing && data?.can_write && (
        <BudgetEditor
          editing={editing}
          current={data.items.find((item) => item.id === editing.item?.id)}
          edition={edition}
          unavailable={unavailable}
          onReload={onReload}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice("Položka byla uložena.");
            onReload();
          }}
          onAccessChange={() => {
            setNotice("");
            setEditing(null);
            onReload();
          }}
        />
      )}
      <h2>Samostatné položky</h2>
      {unavailable ? (
        <p role="status">
          Rozpočtové položky se nepodařilo načíst.{" "}
          <button type="button" onClick={onReload}>
            Načíst znovu
          </button>
        </p>
      ) : data ? (
        <>
          {notice && (
            <p role="status" className="success">
              {notice}
            </p>
          )}
          {data.can_write && (
            <div className="ledger-actions">
              <button
                type="button"
                className="primary"
                onClick={() => setEditing({ direction: "income" })}
              >
                Přidat příjem
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => setEditing({ direction: "expense" })}
              >
                Přidat výdaj
              </button>
            </div>
          )}
          {data.items.length ? (
            <div className="table-scroll">
              <table className="manual-budget-table">
                <thead>
                  <tr>
                    <th>Položka</th>
                    <th>Směr</th>
                    <th>Plán</th>
                    <th>Domluveno</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        {data.can_write ? (
                          <button
                            type="button"
                            className="partner-link"
                            onClick={() =>
                              setEditing({ direction: item.direction, item })
                            }
                          >
                            {item.title}
                          </button>
                        ) : (
                          <strong>{item.title}</strong>
                        )}
                        {item.category && <small>{item.category}</small>}
                        {item.note && <small>{item.note}</small>}
                      </td>
                      <td data-label="Směr">
                        {directionLabel[item.direction]}
                      </td>
                      <td data-label="Plán">
                        {item.planned_minor === null
                          ? "—"
                          : czk(item.planned_minor)}
                      </td>
                      <td data-label="Domluveno">
                        {item.confirmed_minor === null
                          ? "—"
                          : czk(item.confirmed_minor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">Žádné samostatné rozpočtové položky.</p>
          )}
        </>
      ) : null}
    </section>
  );
}
