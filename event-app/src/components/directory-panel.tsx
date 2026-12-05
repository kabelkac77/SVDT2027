"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Data, Edition, Member, Prospect } from "@/lib/model";
import { message } from "@/lib/model";
import {
  directoryChange,
  directoryRead,
  openYear,
  type Change,
} from "@/lib/directory-store";
import type { DirectoryEntry } from "@/lib/partner-directory";
import { retrySessionReadsEvent } from "@/lib/session-recovery";
import { DirectoryHistory, PartnerDirectory } from "./partner-directory";

type Props = {
  demo: boolean;
  edition: Edition;
  member?: Member;
  members: Member[];
  contacts: Pick<Data, "organizations" | "people">;
  prospect?: Prospect;
  refresh: () => Promise<Data | null>;
  onYear?: (id: string) => void;
  onBack?: () => void;
  onOpen?: (id: string) => void;
};
export function DirectoryPanel({
  demo,
  edition,
  member,
  members,
  contacts,
  prospect,
  refresh,
  onYear,
  onBack,
  onOpen,
}: Props) {
  const e = edition.id,
    org = prospect?.organization_id;
  const [entries, setEntries] = useState<DirectoryEntry[] | null>(null);
  const [readError, setReadError] = useState(false),
    [feedback, setFeedback] = useState(""),
    [failure, setFailure] = useState("");
  const [pending, setPending] = useState<Change | null>(null),
    [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<{ value: string; version: number } | null>(
    null,
  );
  const lock = useRef(false),
    seq = useRef(0);
  const admin = member?.role === "admin",
    edit = !!member && member.role !== "viewer" && !edition.archived;
  const load = useCallback(async () => {
    const ticket = ++seq.current;
    try {
      const fresh = await directoryRead(demo, e, org);
      if (ticket === seq.current) {
        setEntries(fresh);
        setReadError(false);
      }
    } catch {
      if (ticket === seq.current) {
        setEntries(null);
        setReadError(true);
      }
    }
  }, [demo, e, org]);
  useEffect(() => {
    const read = () => {
      void load();
    };
    read();
    window.addEventListener(retrySessionReadsEvent, read);
    window.addEventListener("focus", read);
    const timer = window.setInterval(() => {
      if (!document.hidden) read();
    }, 30000);
    return () => {
      window.clearInterval(timer);
      seq.current++;
      window.removeEventListener(retrySessionReadsEvent, read);
      window.removeEventListener("focus", read);
    };
  }, [load]);
  async function send(cmd: Change) {
    if (lock.current || !edit) return;
    lock.current = true;
    setBusy(true);
    setFailure("");
    setFeedback("");
    setPending(cmd);
    try {
      await directoryChange(demo, cmd);
      setPending(null);
      setDraft(null);
      setFeedback(
        cmd.p_action === "add"
          ? "Přidáno do ročníku " + edition.year + " · " + cmd.p_rows.length
          : "Uloženo.",
      );
    } catch (err) {
      const text = err instanceof Error ? err.message : "";
      if (demo || (err as { rejected?: boolean })?.rejected) {
        setPending(null);
        setFailure(
          text.includes("DIRECTORY_BLOCKED")
            ? "Firma je označená jako trvale neoslovovaná. Změnit to může správce."
            : text.includes("INVALID_OWNER")
              ? "Vyber odpovědnou osobu s právem upravovat tento ročník."
              : message(err),
        );
      } else
        setFailure(
          "Výsledek zápisu není ověřený. Zkus znovu stejný požadavek. Nevytvoří druhý záznam.",
        );
    } finally {
      await Promise.all([load(), refresh()]);
      lock.current = false;
      setBusy(false);
    }
  }
  const yearRequest = useRef<string | null>(null);
  async function newYear() {
    if (!onYear || lock.current || !admin || pending) return;
    if (
      !window.confirm(
        "Založit společný ročník " +
          (edition.year + 1) +
          "? Budeš jeho prvním správcem i pro moduly, které tuto roli přebírají. Ostatní přístupy a finance se nepřenesou. Dosavadní ročník zůstane beze změny.",
      )
    )
      return;
    lock.current = true;
    setBusy(true);
    setFailure("");
    setFeedback("");
    try {
      const id = await openYear(
        demo,
        e,
        (yearRequest.current ??= crypto.randomUUID()),
      );
      const latest = await refresh();
      if (!latest?.editions.some((x) => x.id === id)) throw Error("RELOAD");
      onYear(id);
    } catch (err) {
      setFailure(
        (err as { message?: string })?.message?.includes("YEAR_EXISTS")
          ? "Další ročník už existuje. Obnov seznam ročníků."
          : "Založení se nepodařilo ověřit. Zkontroluj práva správce a seznam ročníků. Opakování ze stejné stránky je bezpečné.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const entry = entries?.[0];
  const previous =
    entry?.years.filter(
      (y) =>
        y.year < edition.year &&
        y.category.trim() &&
        y.category.trim().length <= 100,
    ) ?? [];
  const suggestions = [
    ...new Set(
      previous
        .filter((y) => y.year === previous[0]?.year)
        .map((y) => y.category.trim()),
    ),
  ];
  function contact(id: string) {
    const key = contacts.organizations.find(
      (o) => o.id === id,
    )?.primary_contact_id;
    const person = contacts.people.find((p) => p.id === key);
    if (!person) return null;
    return (
      <details className="pd-contact">
        <summary>Aktuální kontakt firmy · společný pro všechny roky</summary>
        <p>{person.name}</p>
        <p>{person.phone}</p>
        <p>{person.email}</p>
      </details>
    );
  }
  return (
    <section
      aria-label={org ? "Historie spolupráce" : "Adresář partnerů"}
      data-directory-pending={busy || pending || draft ? "true" : undefined}
    >
      {feedback && (
        <p className="success" role="status">
          {feedback}
        </p>
      )}
      {failure && (
        <p role="alert" className="error">
          {failure}
        </p>
      )}
      {pending && !busy && (
        <button disabled={!edit} onClick={() => void send(pending)}>
          Zkusit znovu
        </button>
      )}
      {readError ? (
        <p role="alert" className="error">
          Adresář se nepodařilo načíst. Zkontroluj připojení, přístup a
          nastavení databáze.{" "}
          <button onClick={() => void load()}>Načíst znovu</button>
        </p>
      ) : !entries ? (
        <p role="status">Načítám adresář…</p>
      ) : null}
      {prospect && (
        <section className="panel">
          <h2>Kategorie · {edition.year}</h2>
          {draft ? (
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                if (!pending)
                  void send({
                    p_edition: e,
                    p_request: crypto.randomUUID(),
                    p_action: "category",
                    p_rows: [
                      {
                        id: prospect.organization_id,
                        version: draft.version,
                        category: draft.value.trim(),
                      },
                    ],
                  });
              }}
            >
              <label>
                Kategorie partnera
                <input
                  maxLength={100}
                  value={draft.value}
                  placeholder="Např. hlavní partner"
                  disabled={busy || !!pending || !edit}
                  onChange={(ev) =>
                    setDraft({ ...draft, value: ev.target.value })
                  }
                />
              </label>
              {suggestions.map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={busy || !!pending || !edit}
                  onClick={() => setDraft({ ...draft, value })}
                >
                  Použít z roku {previous[0].year} · {value}
                </button>
              ))}
              {suggestions.length > 0 && (
                <p>Uloženou kategorii uvidí čtenáři tohoto ročníku.</p>
              )}
              {draft.version !== prospect.version && !pending && (
                <p role="alert">
                  Firma se mezitím změnila. Zkopíruj si rozpracovaný text a
                  otevři úpravu znovu.
                </p>
              )}
              <button
                disabled={
                  busy ||
                  !!pending ||
                  !edit ||
                  draft.version !== prospect.version
                }
              >
                Uložit kategorii
              </button>
              <button
                type="button"
                disabled={busy || !!pending}
                onClick={() => {
                  setDraft(null);
                  setFailure("");
                }}
              >
                Zrušit
              </button>
            </form>
          ) : (
            <>
              <p>{prospect.category || "Zatím bez kategorie"}</p>
              {edit && entry && !pending && !busy && (
                <button
                  onClick={() =>
                    setDraft({
                      value: prospect.category || "",
                      version: prospect.version,
                    })
                  }
                >
                  Upravit kategorii
                </button>
              )}
            </>
          )}
        </section>
      )}
      {entry && prospect && edit && admin && !draft && (
        <button
          disabled={busy || !!pending}
          onClick={() => {
            const blocked = entry.decision === "blocked";
            if (
              !window.confirm(
                blocked
                  ? "Znovu povolit nabízení firmy v dalších ročnících?"
                  : "Trvale neoslovovat tuto firmu napříč ročníky? Dosavadní záznamy zůstanou zachované.",
              )
            )
              return;
            void send({
              p_edition: e,
              p_request: crypto.randomUUID(),
              p_action: blocked ? "review" : "block",
              p_rows: [{ id: entry.id, version: entry.version }],
            });
          }}
        >
          {entry.decision === "blocked"
            ? "Znovu povolit oslovení"
            : "Trvale neoslovovat"}
        </button>
      )}
      {entries && prospect && entry && (
        <section className="panel partner-directory">
          <h2>Historie spolupráce</h2>
          {contact(prospect.organization_id)}
          <DirectoryHistory years={entry.years} />
        </section>
      )}
      {entries && !prospect && onOpen && onBack && (
        <PartnerDirectory
          newYear={admin && onYear ? () => void newYear() : undefined}
          contact={contact}
          entries={entries}
          year={edition.year}
          edit={edit}
          admin={admin}
          busy={busy || !!pending}
          owners={members.filter(
            (m) => m.edition_id === e && m.role !== "viewer",
          )}
          onBack={onBack}
          onOpen={onOpen}
          onApply={(action, selected, fallback) => {
            if (!pending)
              void send({
                p_edition: e,
                p_request: crypto.randomUUID(),
                p_action: action,
                p_rows: selected.map((x) => ({
                  id: x.id,
                  version: x.version,
                  owner: x.owner,
                  fallback: fallback || null,
                })),
              });
          }}
        />
      )}
    </section>
  );
}
