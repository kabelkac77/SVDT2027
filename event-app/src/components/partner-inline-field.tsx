"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { message } from "@/lib/model";
import type { PartnerFieldEdit } from "@/lib/partner-field-edit";
import { InlineTextarea } from "./inline-textarea";
import { NotePreview } from "./note-preview";

export type PartnerField = {
  label: string;
  type?: "text" | "email" | "tel" | "url" | "date";
  format?: "note";
  noteTarget?: string;
  options?: { label: string; value: string }[];
  required?: boolean;
  maxLength?: number;
  // Plain Enter saves the note-format field, Shift+Enter keeps a new line.
  enterSaves?: boolean;
};

type Finish = (value: string | null, edit: PartnerFieldEdit) => Promise<void>;

// Czech accusative for labels that need it; the rest (e.g. a company name
// after the colon) keeps its case. Other labels stay as before.
const accusative: [RegExp, string][] = [
  [/^poznámka(?=$|[\s:])/iu, "poznámku"],
  [/^odpovědná osoba(?=$|[\s:])/iu, "odpovědnou osobu"],
];
function editLabelOf(label: string) {
  for (const [pattern, target] of accusative)
    if (pattern.test(label)) return `Upravit ${label.replace(pattern, target)}`;
  return `Upravit ${label.toLocaleLowerCase("cs")}`;
}

export function PartnerInlineField({
  field,
  value,
  formatted,
  onFinish,
  canOpen,
}: {
  field: PartnerField;
  value: string;
  formatted?: ReactNode;
  onFinish?: Finish;
  // Lets the list refuse a second editor while another one is open.
  canOpen?: () => boolean;
}) {
  const {
    label,
    type,
    format,
    noteTarget,
    options,
    required,
    maxLength,
    enterSaves,
  } = field;
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState<"saving" | "checking" | null>(null);
  const [error, setError] = useState("");
  const edit = useRef<PartnerFieldEdit | null>(null);
  const locked = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  const hintId = useId();

  function close() {
    setDraft(null);
    edit.current = null;
    setError("");
    requestAnimationFrame(() => trigger.current?.focus());
  }

  async function finish(value: string | null) {
    if (!onFinish || !edit.current || locked.current) return;
    if (value === null && !edit.current.pending) {
      close();
      return;
    }
    locked.current = true;
    setBusy(value === null ? "checking" : "saving");
    setError("");
    try {
      await onFinish(value, edit.current);
      close();
    } catch (failure) {
      setError(message(failure));
      if (value === null)
        requestAnimationFrame(() => cancelButton.current?.focus());
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft !== null) void finish(draft);
  }

  if (onFinish && draft !== null) {
    return (
      <form
        className="partner-inline-editor"
        // Unchanged, idle and without an unresolved error: safe to close.
        data-clean={draft === value && !busy && !error ? "" : undefined}
        onSubmit={submit}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            void finish(null);
            return;
          }
          // Same as Uložit, never an automatic retry. IME composition keeps Enter.
          if (
            enterSaves &&
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing &&
            event.keyCode !== 229 &&
            event.target instanceof HTMLTextAreaElement
          ) {
            event.preventDefault();
            if (!busy && draft !== null) void finish(draft);
          }
        }}
      >
        <label className="sr-only" htmlFor={inputId}>
          {label}
        </label>
        {options ? (
          <select
            id={inputId}
            autoFocus
            disabled={!!busy}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            required={required}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : format === "note" ? (
          <>
            <InlineTextarea
              id={inputId}
              autoFocus
              disabled={!!busy}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={maxLength}
              aria-describedby={enterSaves ? hintId : undefined}
            />
            {enterSaves && (
              <p id={hintId} className="partner-inline-hint muted">
                Enter uloží, Shift+Enter přidá nový řádek.
              </p>
            )}
          </>
        ) : (
          <input
            id={inputId}
            autoFocus
            type={type ?? "text"}
            disabled={!!busy}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            required={required}
            maxLength={maxLength}
          />
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {busy === "checking" && <p role="status">Ověřuji aktuální hodnotu…</p>}
        <div className="partner-inline-actions">
          <button type="submit" disabled={!!busy}>
            {busy === "saving" ? "Ukládám…" : "Uložit"}
          </button>
          <button
            ref={cancelButton}
            type="button"
            onClick={() => void finish(null)}
            disabled={!!busy}
          >
            Zrušit
          </button>
        </div>
      </form>
    );
  }

  const shown = formatted ?? value;
  const editLabel = editLabelOf(label);
  const editButton = (content: ReactNode) => (
    <button
      ref={trigger}
      type="button"
      className={`partner-inline-trigger${type === "date" ? " partner-inline-date" : ""}`}
      aria-label={editLabel}
      aria-description={
        format !== "note" && typeof shown === "string"
          ? shown || "Neuvedeno"
          : undefined
      }
      onClick={() => {
        if (canOpen && !canOpen()) return;
        edit.current = { expected: value };
        setDraft(value);
      }}
    >
      {content} <span aria-hidden="true">✎</span>
    </button>
  );
  if (format === "note")
    return (
      <>
        {value && <NotePreview text={value} />}
        {onFinish
          ? editButton(
              [value ? "Upravit" : "Doplnit", noteTarget]
                .filter(Boolean)
                .join(" "),
            )
          : !value && "—"}
      </>
    );
  return onFinish ? editButton(shown || "Doplnit") : shown || "—";
}
