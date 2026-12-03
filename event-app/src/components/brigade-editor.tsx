"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  brigadeReplies,
  brigadeScheduleLabel,
  parseBrigadeHours,
  writeBrigade,
  type BrigadeArea,
  type BrigadeEdit,
  type BrigadeReply,
  type BrigadeRequest,
} from "@/lib/brigades";

const messages: Record<string, string> = {
  BRIGADE_INVALID: "Zkontroluj datum, časy a odpracované hodiny.",
  BRIGADE_DUPLICATE: "Tento člověk je už u termínu zapsaný.",
  BRIGADE_CONFLICT:
    "Záznam se mezitím změnil. Zavři formulář a otevři novou verzi.",
  BRIGADE_RESCHEDULED:
    "Termín se mezitím změnil. Zavři formulář a před uložením zkontroluj nové datum a čas.",
  BRIGADE_ATTENDANCE_RECORDED:
    "Termín už má zapsanou účast nebo hodiny. Pro jiné datum nebo čas založ novou brigádu.",
  BRIGADE_REQUEST_REUSED: "Zavři formulář a otevři novou verzi.",
};

function retainTime(input: string, saved?: string | null) {
  return input === saved?.slice(0, 5) ? saved : input || null;
}

function ReplyField({ value }: { value?: BrigadeReply | null }) {
  return (
    <label>
      Odpověď
      <select name="reply" defaultValue={value ?? ""}>
        <option value="">Bez odpovědi</option>
        {Object.entries(brigadeReplies).map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function BrigadeEditor({
  edition,
  edit,
  areas,
  unavailable,
  onClose,
  onReload,
  onSaved,
  onDenied,
  onRemove,
}: {
  edition: string;
  edit: BrigadeEdit;
  areas: BrigadeArea[];
  unavailable: boolean;
  onClose: () => void;
  onReload: () => void;
  onSaved: () => void;
  onDenied: () => void;
  onRemove?: () => void;
}) {
  const { term } = edit;
  const person =
    edit.kind === "participant" || edit.kind === "remove"
      ? edit.person
      : undefined;
  const availablePeople =
    edit.kind === "participant" && !person
      ? (areas
          .find((area) => area.id === edit.term.category_id)
          ?.people.filter(
            (p) =>
              !edit.term.participants.some(
                (existing) => existing.person_id === p.id,
              ),
          ) ?? [])
      : [];
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const pending = useRef<BrigadeRequest | null>(null);
  const [attended, setAttended] = useState(
    person?.attended == null ? "" : String(person.attended),
  );
  const [hours, setHours] = useState(
    person?.hours_minor == null ? "" : String(person.hours_minor / 100),
  );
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
      const value = (key: string) => String(fields.get(key) ?? "").trim();
      let payload: Record<string, unknown>;
      try {
        switch (edit.kind) {
          case "term":
            payload = {
              version: edit.term?.version ?? 0,
              category_id: edit.term?.category_id ?? value("area"),
              work_date: value("date"),
              starts_at: retainTime(value("start"), edit.term?.starts_at),
              ends_at: retainTime(value("end"), edit.term?.ends_at),
              place: value("place"),
              work: value("work"),
              note: value("note"),
            };
            break;
          case "participant":
            payload = {
              id: person?.id ?? null,
              version: person?.version ?? 0,
              schedule_version: edit.term.schedule_version,
              person_id: person?.person_id ?? value("person"),
              reply: value("reply") || null,
              agreement: value("agreement"),
              attended: attended === "" ? null : attended === "true",
              hours_minor:
                attended === "true" ? parseBrigadeHours(hours) : null,
            };
            break;
          case "response":
            payload = {
              id: edit.term.participation.id,
              version: edit.term.participation.version,
              schedule_version: edit.term.schedule_version,
              reply: value("reply") || null,
            };
            break;
          case "remove":
            payload = {
              id: edit.person.id,
              version: edit.person.version,
              schedule_version: edit.term.schedule_version,
            };
            break;
        }
      } catch (failure) {
        setError((failure as Error).message);
        return;
      }
      pending.current = {
        kind: edit.kind,
        term: term?.id ?? null,
        payload,
        request: crypto.randomUUID(),
      };
    }

    lock.current = true;
    setSaving(true);
    setError("");
    try {
      await writeBrigade(edition, pending.current);
      onSaved();
    } catch (failure) {
      const { message } = failure as { message?: string };
      if (message === "BRIGADE_DENIED") onDenied();
      else if (message && Object.hasOwn(messages, message)) {
        pending.current = null;
        setUncertain(false);
        setError(messages[message]);
        if (
          message === "BRIGADE_CONFLICT" ||
          message === "BRIGADE_RESCHEDULED" ||
          message === "BRIGADE_REQUEST_REUSED"
        ) {
          setConflict(true);
          onReload();
        }
      } else {
        setUncertain(true);
        setError(
          "Uložení se nepodařilo ověřit. Tlačítko Zkusit znovu zopakuje stejný požadavek.",
        );
      }
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  const title =
    edit.kind === "term"
      ? term
        ? "Upravit termín"
        : "Nová brigáda"
      : edit.kind === "participant"
        ? person
          ? person.name
          : "Přidat člověka"
        : edit.kind === "response"
          ? "Moje odpověď"
          : "Odebrat člověka";

  return (
    <dialog
      className="staffing-dialog panel"
      ref={dialog}
      aria-labelledby="brigade-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!lock.current && !uncertain) onClose();
      }}
    >
      <h2 id="brigade-editor-title">{title}</h2>
      <form onSubmit={submit}>
        <fieldset
          hidden={unavailable}
          disabled={saving || uncertain || unavailable || conflict}
        >
          {edit.kind !== "term" && <p>{brigadeScheduleLabel(edit.term)}</p>}
          {edit.kind === "term" ? (
            <>
              {!edit.term && (
                <label>
                  Oblast
                  <select
                    name="area"
                    required
                    defaultValue={areas.length === 1 ? areas[0].id : ""}
                  >
                    <option value="">Vyber oblast</option>
                    {areas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Datum
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={term?.work_date}
                />
              </label>
              <div className="staffing-times">
                <label>
                  Od
                  <input
                    name="start"
                    type="time"
                    defaultValue={term?.starts_at?.slice(0, 5)}
                  />
                </label>
                <label>
                  Do
                  <input
                    name="end"
                    type="time"
                    defaultValue={term?.ends_at?.slice(0, 5)}
                  />
                </label>
              </div>
              <label>
                Místo
                <input
                  name="place"
                  maxLength={300}
                  defaultValue={term?.place}
                />
              </label>
              <label>
                Popis práce
                <textarea
                  name="work"
                  rows={2}
                  maxLength={2000}
                  defaultValue={term?.work}
                />
              </label>
              <label>
                Poznámka k termínu
                <textarea
                  name="note"
                  rows={2}
                  maxLength={2000}
                  defaultValue={term?.note}
                />
              </label>
            </>
          ) : edit.kind === "participant" ? (
            <>
              {!person && (
                <label>
                  Osoba
                  <select name="person" required defaultValue="">
                    <option value="">Vyber člověka</option>
                    {availablePeople.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <ReplyField value={person?.reply} />
              <label>
                Časová domluva
                <textarea
                  name="agreement"
                  rows={2}
                  maxLength={500}
                  defaultValue={person?.agreement}
                />
              </label>
              <label>
                Skutečná účast
                <select
                  value={attended}
                  onChange={(event) => {
                    setAttended(event.target.value);
                    if (event.target.value !== "true") setHours("");
                  }}
                >
                  <option value="">Nezapsaná</option>
                  <option value="true">Dorazil/a</option>
                  <option value="false">Nedorazil/a</option>
                </select>
              </label>
              <label>
                Odpracované hodiny
                <input
                  inputMode="decimal"
                  disabled={attended !== "true"}
                  value={hours}
                  onChange={(event) => setHours(event.target.value)}
                />
              </label>
            </>
          ) : edit.kind === "response" ? (
            <ReplyField value={edit.term.participation.reply} />
          ) : (
            <p>
              {edit.person.name} zmizí z tohoto termínu včetně zaznamenané
              účasti. Změna se zapíše do historie.
            </p>
          )}
        </fieldset>
        {unavailable && <p role="status">Brigády se nepodařilo načíst.</p>}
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
          {onRemove && !unavailable && (
            <button
              type="button"
              onClick={onRemove}
              disabled={saving || uncertain || conflict}
            >
              Odebrat člověka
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
