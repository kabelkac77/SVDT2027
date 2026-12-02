"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  shiftDays,
  writeStaffing,
  type StaffingArea,
  type StaffingEdit,
} from "@/lib/crew-staffing";

const headings = {
  assign: "Přiřadit člověka",
  confirm: "Změnit potvrzení",
  remove: "Odebrat člověka ze směny",
};

const knownErrors: Record<string, string> = {
  STAFFING_CONFLICT:
    "Záznam se mezitím změnil. Zavři formulář a otevři novou verzi.",
  STAFFING_INVALID: "Zkontroluj název, časy a potřebný počet míst.",
  STAFFING_PERSON_INVALID: "Osoba už není dostupná v této skupině.",
  STAFFING_DUPLICATE: "Tento člověk je už na směně přiřazený.",
  STAFFING_REQUEST_REUSED:
    "Záznam se nepodařilo uložit. Zavři formulář a otevři novou verzi.",
};

export function StaffingEditor({
  edit,
  area,
  edition,
  unavailable,
  onClose,
  onReload,
  onSaved,
  onDenied,
}: {
  edit: StaffingEdit;
  area: StaffingArea;
  edition: string;
  unavailable: boolean;
  onClose: () => void;
  onReload: () => void;
  onSaved: () => void;
  onDenied: () => void;
}) {
  const shift = edit.shift;
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const pending = useRef<Parameters<typeof writeStaffing>[1] | null>(null);
  const [saving, setSaving] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || unavailable || conflict) return;
    if (!pending.current) {
      const fields = new FormData(event.currentTarget);
      function value(key: string) {
        return String(fields.get(key) ?? "").trim();
      }
      let payload: Record<string, unknown>;
      if (edit.kind === "shift") {
        if (!value("title")) {
          setError("Doplň název směny.");
          return;
        }
        payload = {
          id: shift?.id ?? null,
          version: shift?.version ?? 0,
          category_id: area.id,
          title: value("title"),
          day: shift?.day ?? value("day"),
          starts_at: value("start") || null,
          ends_at: value("end") || null,
          place: value("place"),
          contact: value("contact"),
          instructions: value("instructions"),
          required_count:
            value("required") === "" ? null : Number(value("required")),
        };
      } else if (edit.kind === "assign") {
        payload = {
          version: 0,
          shift_id: edit.shift.id,
          roster_id: value("person"),
          confirmed: false,
        };
      } else {
        payload = {
          id: edit.assignment.id,
          version: edit.assignment.version,
          shift_id: edit.shift.id,
        };
        if (edit.kind === "confirm") {
          payload.roster_id = edit.assignment.roster_id;
          payload.confirmed = !edit.assignment.confirmed;
        }
      }
      const kind =
        edit.kind === "assign" || edit.kind === "confirm"
          ? "assignment"
          : edit.kind;
      pending.current = { kind, payload, id: crypto.randomUUID() };
    }

    lock.current = true;
    setSaving(true);
    setError("");
    try {
      await writeStaffing(edition, pending.current);
      onSaved();
    } catch (failure) {
      const { message } = failure as { message?: string };
      if (message === "STAFFING_ACCESS_DENIED") onDenied();
      else if (message && Object.hasOwn(knownErrors, message)) {
        pending.current = null;
        setUncertain(false);
        setError(knownErrors[message]);
        if (
          message === "STAFFING_CONFLICT" ||
          message === "STAFFING_REQUEST_REUSED"
        ) {
          setConflict(true);
          onReload();
        }
      } else {
        setUncertain(true);
        setError(
          "Zápis se nepodařilo ověřit. Tlačítko Zkusit znovu zopakuje stejný požadavek.",
        );
      }
    } finally {
      setSaving(false);
      lock.current = false;
    }
  }

  const title =
    edit.kind === "shift"
      ? shift
        ? "Upravit směnu"
        : "Nová směna"
      : headings[edit.kind];
  const assigned = new Set(shift?.assignments.map((a) => a.roster_id));

  return (
    <dialog
      className="staffing-dialog panel"
      ref={dialog}
      aria-labelledby="crew-shift-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!lock.current && !uncertain) onClose();
      }}
    >
      <h2 id="crew-shift-editor-title">{title}</h2>
      <form onSubmit={submit}>
        <fieldset
          hidden={unavailable}
          disabled={saving || uncertain || unavailable || conflict}
        >
          {edit.kind === "shift" ? (
            <>
              <label>
                Název
                <input
                  name="title"
                  defaultValue={shift?.title}
                  maxLength={200}
                  required
                />
              </label>
              <label>
                Den
                <select
                  name="day"
                  defaultValue={shift?.day ?? "saturday"}
                  disabled={!!shift}
                >
                  {Object.entries(shiftDays).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="staffing-times">
                <label>
                  Od
                  <input
                    type="time"
                    name="start"
                    defaultValue={shift?.starts_at?.slice(0, 5)}
                  />
                </label>
                <label>
                  Do
                  <input
                    type="time"
                    name="end"
                    defaultValue={shift?.ends_at?.slice(0, 5)}
                  />
                </label>
              </div>
              <label>
                Místo srazu
                <input
                  name="place"
                  defaultValue={shift?.place}
                  maxLength={300}
                />
              </label>
              <label>
                Pracovní kontakt
                <input
                  name="contact"
                  defaultValue={shift?.contact}
                  maxLength={300}
                />
              </label>
              <label>
                Pokyny
                <textarea
                  name="instructions"
                  defaultValue={shift?.instructions}
                  maxLength={2000}
                  rows={2}
                />
              </label>
              <label>
                Potřebný počet
                <input
                  type="number"
                  name="required"
                  min={0}
                  max={10000}
                  step={1}
                  defaultValue={shift?.required_count ?? ""}
                />
              </label>
            </>
          ) : edit.kind === "assign" ? (
            <label>
              Osoba
              <select name="person" defaultValue="" required>
                <option value="">Vyber člověka</option>
                {area.people
                  .filter((person) => !assigned.has(person.id))
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
              </select>
            </label>
          ) : (
            <p>
              {edit.assignment.name} · {edit.shift.title} ·{" "}
              {shiftDays[edit.shift.day]}
            </p>
          )}
        </fieldset>
        {unavailable && <p role="status">Směny se nepodařilo načíst.</p>}
        {error && (
          <p role="alert" className="crew-error">
            {error}
          </p>
        )}
        <div className="form-actions">
          {unavailable && (
            <button type="button" onClick={onReload}>
              Načíst znovu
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
            {uncertain
              ? "Zkusit znovu"
              : edit.kind === "remove"
                ? "Odebrat"
                : "Uložit"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
