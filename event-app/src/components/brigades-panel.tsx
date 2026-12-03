"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  attendanceLabel,
  brigadeHours,
  hoursLabel,
  readBrigades,
  replyLabel,
  type Brigade,
  type BrigadeDetails,
  type BrigadeEdit,
  type BrigadeParticipant,
  type Brigades,
  type OwnBrigade,
  type Participation,
} from "@/lib/brigades";
import { dateLabel, todayPrague } from "@/lib/model";
import { BrigadeEditor } from "./brigade-editor";

function termTitle(term: BrigadeDetails) {
  return term.work || `Brigáda ${dateLabel(term.work_date)}`;
}

function TermDetails({ term }: { term: BrigadeDetails }) {
  const start = term.starts_at?.slice(0, 5);
  const end = term.ends_at?.slice(0, 5);
  const time =
    start && end
      ? `${start}–${end}`
      : start
        ? `od ${start}`
        : end
          ? `do ${end}`
          : "";
  return (
    <>
      <p>
        {dateLabel(term.work_date)}
        {time && ` · ${time}`}
        {term.place && ` · ${term.place}`}
      </p>
      {term.note && <p className="brigades-note">{term.note}</p>}
    </>
  );
}

function ParticipationDetails({ person }: { person: Participation }) {
  return (
    <>
      <span>{replyLabel(person.reply)}</span>
      {person.agreement && (
        <small className="brigades-note">{person.agreement}</small>
      )}
      <small>
        {attendanceLabel(person.attended)}
        {person.hours_minor !== null && ` · ${hoursLabel(person.hours_minor)}`}
      </small>
    </>
  );
}

function OwnBrigades({
  mine,
  editable,
  onEdit,
}: {
  mine: OwnBrigade[];
  editable: boolean;
  onEdit: (edit: BrigadeEdit) => void;
}) {
  const today = todayPrague();
  const future = mine.filter((term) => term.work_date >= today);
  const past = mine.filter((term) => term.work_date < today);
  const card = (term: OwnBrigade) => (
    <article
      key={term.participation.id}
      className="panel brigade-card"
      aria-label={termTitle(term)}
    >
      <h3>{termTitle(term)}</h3>
      <TermDetails term={term} />
      <div className="brigade-participation">
        <ParticipationDetails person={term.participation} />
      </div>
      {editable && (
        <button
          type="button"
          onClick={() => onEdit({ kind: "response", term })}
        >
          Upravit odpověď
        </button>
      )}
    </article>
  );

  return (
    <section aria-label="Moje brigády" className="own-brigades">
      <h2>Moje brigády</h2>
      {future.length ? (
        future.map(card)
      ) : (
        <p>Nemáš žádnou nadcházející brigádu.</p>
      )}
      {past.length > 0 && (
        <details>
          <summary>Uplynulé brigády</summary>
          {[...past].reverse().map(card)}
        </details>
      )}
    </section>
  );
}

function BrigadeTable({
  data,
  onEdit,
}: {
  data: Brigades;
  onEdit: (edit: BrigadeEdit) => void;
}) {
  const columns = new Map<
    string,
    { name: string; entries: BrigadeParticipant[] }
  >();
  for (const term of data.terms) {
    for (const person of term.participants) {
      const current = columns.get(person.person_id);
      if (current) current.entries.push(person);
      else
        columns.set(person.person_id, { name: person.name, entries: [person] });
    }
  }
  const people = [...columns].sort((a, b) =>
    a[1].name.localeCompare(b[1].name, "cs"),
  );
  const areaFor = new Map(data.areas.map((area) => [area.id, area]));
  return (
    <section aria-label="Přehled termínů" className="brigade-board">
      <div className="section-heading compact">
        <h2>Přehled termínů</h2>
        {data.can_manage && data.areas.length > 0 && (
          <button
            type="button"
            className="primary"
            onClick={() => onEdit({ kind: "term" })}
          >
            Nová brigáda
          </button>
        )}
      </div>
      {data.terms.length ? (
        <div
          className="brigade-scroll"
          role="region"
          aria-label="Tabulka brigád"
          tabIndex={0}
        >
          <table className="brigade-table" aria-label="Termíny a účastníci">
            <thead>
              <tr>
                <th scope="col">Termín</th>
                <th scope="col">Hodiny termínu</th>
                {people.map(([id, person]) => (
                  <th key={id} scope="col">
                    {person.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.terms.map((term) => {
                const participants = new Map(
                  term.participants.map((p) => [p.person_id, p]),
                );
                const area = areaFor.get(term.category_id);
                return (
                  <tr key={term.id}>
                    <th scope="row">
                      <strong>{termTitle(term)}</strong>
                      <TermDetails term={term} />
                      {area && <small>{area.name}</small>}
                      {data.can_manage && (
                        <div className="staffing-actions">
                          <button
                            type="button"
                            onClick={() => onEdit({ kind: "term", term })}
                          >
                            Upravit termín
                          </button>
                          {area?.people.some(
                            (p) => !participants.has(p.id),
                          ) && (
                            <button
                              type="button"
                              onClick={() =>
                                onEdit({ kind: "participant", term })
                              }
                            >
                              Přidat člověka
                            </button>
                          )}
                        </div>
                      )}
                    </th>
                    <td>{hoursLabel(brigadeHours(term.participants))}</td>
                    {people.map(([id]) => {
                      const person = participants.get(id);
                      return (
                        <td key={id}>
                          {person ? (
                            <div className="brigade-participation">
                              <ParticipationDetails person={person} />
                              {data.can_manage && (
                                <button
                                  type="button"
                                  aria-label={`Upravit účast: ${person.name}`}
                                  onClick={() =>
                                    onEdit({
                                      kind: "participant",
                                      term,
                                      person,
                                    })
                                  }
                                >
                                  Upravit
                                </button>
                              )}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Hodiny podle osoby</th>
                <td>—</td>
                {people.map(([id, person]) => (
                  <td key={id}>{hoursLabel(brigadeHours(person.entries))}</td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <p>Zatím nejsou žádné termíny.</p>
      )}
    </section>
  );
}

function mayEdit(data: Brigades | null | undefined, edit: BrigadeEdit) {
  if (!data) return false;
  if (edit.kind === "response")
    return (
      data.can_reply &&
      data.mine.some(
        (term) => term.participation.id === edit.term.participation.id,
      )
    );
  if (!data.can_manage) return false;
  if (!edit.term) return data.areas.length > 0;
  const term = data.terms.find((row) => row.id === edit.term?.id);
  if (!term) return false;
  return (
    edit.kind === "term" ||
    !edit.person ||
    term.participants.some((p) => p.id === edit.person?.id)
  );
}

export function BrigadesPanel({ edition }: { edition: string }) {
  const [data, setData] = useState<Brigades | null>();
  const [unavailable, setUnavailable] = useState(false);
  const [editing, setEditing] = useState<BrigadeEdit | null>(null);
  const readId = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++readId.current;
    try {
      const current = await readBrigades(edition);
      if (request !== readId.current) return;
      setData(current);
      setUnavailable(false);
      setEditing((previous) =>
        previous && mayEdit(current, previous) ? previous : null,
      );
    } catch {
      if (request === readId.current) setUnavailable(true);
    }
  }, [edition]);

  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      readId.current += 1;
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  const removable =
    editing?.kind === "participant" && editing.person
      ? { kind: "remove" as const, term: editing.term, person: editing.person }
      : null;

  return (
    <section className="brigades-panel">
      <div className="section-heading compact">
        <h1>Brigády</h1>
      </div>
      {editing && mayEdit(data, editing) && (
        <BrigadeEditor
          key={editing.kind}
          edition={edition}
          edit={editing}
          areas={data?.areas ?? []}
          unavailable={unavailable}
          onClose={() => setEditing(null)}
          onReload={() => void refresh()}
          onSaved={() => {
            setEditing(null);
            void refresh();
          }}
          onDenied={() => {
            setEditing(null);
            setUnavailable(true);
            void refresh();
          }}
          onRemove={removable ? () => setEditing(removable) : undefined}
        />
      )}
      {unavailable ? (
        <p role="status">
          Brigády se nepodařilo načíst.{" "}
          <button type="button" onClick={() => void refresh()}>
            Načíst znovu
          </button>
        </p>
      ) : data === undefined ? (
        <p role="status">Načítám brigády…</p>
      ) : data === null ? (
        <p>K brigádám tohoto ročníku nemáš přístup.</p>
      ) : (
        <>
          {(data.mine.length > 0 || data.areas.length === 0) && (
            <OwnBrigades
              mine={data.mine}
              editable={data.can_reply}
              onEdit={setEditing}
            />
          )}
          {data.areas.length > 0 && (
            <BrigadeTable data={data} onEdit={setEditing} />
          )}
        </>
      )}
    </section>
  );
}
