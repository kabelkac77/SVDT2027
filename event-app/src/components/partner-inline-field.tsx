"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { message } from "@/lib/model";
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
};

type Save = (value: string, request: string) => Promise<void>;

export function PartnerInlineField({
  field,
  value,
  formatted,
  onSave,
}: {
  field: PartnerField;
  value: string;
  formatted?: ReactNode;
  onSave?: Save;
}) {
  const { label, type, format, noteTarget, options, required, maxLength } =
    field;
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const initialSave = useRef<Save | undefined>(undefined);
  const request = useRef<{ value: string; id: string } | null>(null);
  const locked = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const inputId = useId();

  function close() {
    setDraft(null);
    initialSave.current = undefined;
    request.current = null;
    setError("");
    requestAnimationFrame(() => trigger.current?.focus());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onSave || !initialSave.current || locked.current || draft === null)
      return;
    if (!request.current || request.current.value !== draft)
      request.current = { value: draft, id: crypto.randomUUID() };
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await initialSave.current(draft, request.current.id);
      close();
    } catch (failure) {
      setError(message(failure));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  if (onSave && draft !== null) {
    return (
      <form
        className="partner-inline-editor"
        onSubmit={submit}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !locked.current) {
            event.preventDefault();
            close();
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
            disabled={busy}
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
          <InlineTextarea
            id={inputId}
            autoFocus
            disabled={busy}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={maxLength}
          />
        ) : (
          <input
            id={inputId}
            autoFocus
            type={type ?? "text"}
            disabled={busy}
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
        <div className="partner-inline-actions">
          <button type="submit" disabled={busy}>
            {busy ? "Ukládám…" : "Uložit"}
          </button>
          <button type="button" onClick={close} disabled={busy}>
            Zrušit
          </button>
        </div>
      </form>
    );
  }

  const shown = formatted ?? value;
  const editLabel = `Upravit ${label.toLocaleLowerCase("cs")}`;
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
        initialSave.current = onSave;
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
        {onSave
          ? editButton(
              [value ? "Upravit" : "Doplnit", noteTarget]
                .filter(Boolean)
                .join(" "),
            )
          : !value && "—"}
      </>
    );
  return onSave ? editButton(shown || "Doplnit") : shown || "—";
}
