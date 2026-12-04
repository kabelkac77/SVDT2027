"use client";

import { retrySessionReadsEvent } from "@/lib/session-recovery";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  readShiftNames,
  readStaffing,
  shiftDays,
  shiftTime,
  type OwnShift,
  type Staffing,
  type StaffingEdit,
} from "@/lib/crew-staffing";
import { StaffingEditor } from "./staffing-editor";

type CoworkerRead =
  | { refreshId: number; status: "loading" | "failed" }
  | { refreshId: number; status: "loaded"; names: string[] };

function OwnShiftCard({
  edition,
  shift,
  refreshId,
  stale,
}: {
  edition: string;
  shift: OwnShift;
  refreshId: number;
  stale: boolean;
}) {
  const [coworkers, setCoworkers] = useState<CoworkerRead>();
  const current = coworkers?.refreshId === refreshId ? coworkers : undefined;
  const names = current?.status === "loaded" ? current.names : null;

  async function loadNames() {
    const request = { refreshId, status: "loading" } as const;
    setCoworkers(request);
    try {
      const names = await readShiftNames(edition, shift.id);
      setCoworkers((previous) =>
        previous === request
          ? { refreshId, status: "loaded", names }
          : previous,
      );
    } catch {
      setCoworkers((previous) =>
        previous === request ? { refreshId, status: "failed" } : previous,
      );
    }
  }

  return (
    <article
      className={`staffing-shift${shift.confirmed ? "" : " staffing-pending"}${stale ? " staffing-stale" : ""}`}
      aria-label={shift.title}
    >
      <h3>{shift.title}</h3>
      <p>
        <strong>{shiftDays[shift.day]}</strong> ·{" "}
        {stale ? `naposledy známý čas ${shiftTime(shift)}` : shiftTime(shift)} ·{" "}
        <strong className="staffing-state">
          {stale
            ? "Stav neověřen"
            : shift.confirmed
              ? "Potvrzeno"
              : "Čeká na potvrzení"}
        </strong>
      </p>
      <p>Místo srazu: {shift.place || "zatím není známé"}</p>
      {shift.contact && <p>Pracovní kontakt: {shift.contact}</p>}
      {shift.instructions && (
        <p className="staffing-instructions">{shift.instructions}</p>
      )}
      {shift.confirmed && !stale && (
        <>
          <button
            type="button"
            disabled={current?.status === "loading"}
            onClick={() => (names ? setCoworkers(undefined) : void loadNames())}
            aria-expanded={names !== null}
          >
            {names ? "Skrýt spolupracovníky" : "Kdo je se mnou na směně"}
          </button>
          {current?.status === "failed" && (
            <p role="status">Jména se nepodařilo načíst. Zkus to znovu.</p>
          )}
          {names &&
            (names.length ? (
              <ul>
                {names.map((name, i) => (
                  <li key={i}>{name}</li>
                ))}
              </ul>
            ) : (
              <p>Další potvrzení spolupracovníci nejsou k dispozici.</p>
            ))}
        </>
      )}
    </article>
  );
}

export function CrewStaffingPanel({
  edition,
  ownOnly = false,
  bindRefresh,
  onRead,
}: {
  edition: string;
  ownOnly?: boolean;
  bindRefresh?: (refresh: (() => Promise<boolean>) | null) => void;
  onRead?: (ownCount: number | null) => void;
}) {
  const [data, setData] = useState<Staffing | null>();
  const [unavailable, setUnavailable] = useState(false);
  const [editing, setEditing] = useState<StaffingEdit | null>(null);
  const [notice, setNotice] = useState("");
  const readId = useRef(0);
  const [refreshId, setRefreshId] = useState(0);
  const onReadRef = useRef(onRead);

  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  const refresh = useCallback(async () => {
    const request = ++readId.current;
    setRefreshId(request);
    try {
      const current = await readStaffing(edition);
      if (request !== readId.current) return false;
      setData(current);
      setUnavailable(false);
      setEditing((previous) =>
        previous &&
        current?.areas.some((area) => area.id === previous.area) &&
        (previous.kind === "shift" ? current.can_manage : current.can_assign)
          ? previous
          : null,
      );
      onReadRef.current?.(current?.mine.length ?? 0);
      return true;
    } catch {
      if (request !== readId.current) return false;
      setUnavailable(true);
      onReadRef.current?.(null);
      return false;
    }
  }, [edition]);

  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener(retrySessionReadsEvent, refresh);
    return () => {
      readId.current += 1;
      window.removeEventListener("focus", refresh);
      window.removeEventListener(retrySessionReadsEvent, refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!bindRefresh) return;
    bindRefresh(refresh);
    return () => bindRefresh(null);
  }, [bindRefresh, refresh]);

  const area = data?.areas.find((category) => category.id === editing?.area);
  const alerts = unavailable ? (
    <p role="status">
      Směny se nepodařilo načíst.{" "}
      <button type="button" onClick={() => void refresh()}>
        Načíst znovu
      </button>
    </p>
  ) : null;

  const dayOrder = Object.keys(shiftDays);
  const myShifts = data
    ? [...data.mine].sort(
        (a, b) =>
          dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day) ||
          (a.starts_at ?? "99").localeCompare(b.starts_at ?? "99") ||
          (a.ends_at ?? "99").localeCompare(b.ends_at ?? "99") ||
          a.title.localeCompare(b.title, "cs"),
      )
    : [];
  const ownShifts = myShifts.length ? (
    <section className="staffing-own" aria-label="Moje směny">
      <h2>Moje směny</h2>
      {myShifts.map((shift) => (
        <OwnShiftCard
          key={shift.id}
          edition={edition}
          shift={shift}
          refreshId={refreshId}
          stale={unavailable}
        />
      ))}
    </section>
  ) : null;
  if (ownOnly)
    return (
      <>
        {!bindRefresh && alerts}
        {ownShifts}
      </>
    );

  return (
    <section className="crew-staffing">
      <div className="section-heading compact">
        <h1>Směny a obsazení</h1>
      </div>
      {editing &&
        area &&
        (editing.kind === "shift" ? data?.can_manage : data?.can_assign) && (
          <StaffingEditor
            edit={editing}
            area={area}
            edition={edition}
            unavailable={unavailable}
            onClose={() => setEditing(null)}
            onReload={() => void refresh()}
            onSaved={() => {
              setEditing(null);
              setNotice("Změna byla uložena.");
              void refresh();
            }}
            onDenied={() => {
              setEditing(null);
              setNotice("");
              setUnavailable(true);
              void refresh();
            }}
          />
        )}
      {unavailable ? (
        alerts
      ) : data === undefined ? (
        <p role="status">Načítám směny…</p>
      ) : data === null ? (
        <p>K přehledu směn nemáš přístup.</p>
      ) : (
        <>
          {ownShifts}
          {notice && (
            <p role="status" className="crew-notice">
              {notice}
            </p>
          )}
          {!data.areas.length && !data.mine.length && (
            <p>V tomto ročníku nemáš žádné dostupné směny.</p>
          )}
          {data.can_manage && !data.areas.length && (
            <p>Skupinu můžeš založit v přehledu Lidi a crew.</p>
          )}
          {data.areas.map((category) => (
            <details key={category.id} className="staffing-area panel">
              <summary>{category.name}</summary>
              {data.can_manage && (
                <button
                  type="button"
                  className="primary"
                  onClick={() =>
                    setEditing({ kind: "shift", area: category.id })
                  }
                >
                  Nová směna
                </button>
              )}
              {category.shifts.length === 0 && (
                <p>V této skupině zatím nejsou žádné směny.</p>
              )}
              {category.shifts.map((shift) => {
                const confirmed = shift.assignments.filter(
                  (a) => a.confirmed,
                ).length;
                return (
                  <article
                    key={shift.id}
                    className="staffing-shift"
                    aria-label={shift.title}
                  >
                    <h2>{shift.title}</h2>
                    <p>
                      <strong>{shiftDays[shift.day]}</strong> ·{" "}
                      {shiftTime(shift)}
                      {shift.place && ` · ${shift.place}`}
                    </p>
                    <p>
                      Potvrzeno {confirmed}
                      {shift.required_count === null
                        ? " · Potřebný počet neurčen"
                        : ` z ${shift.required_count} · Chybí ${Math.max(0, shift.required_count - confirmed)}`}
                    </p>
                    <div className="staffing-actions">
                      {data.can_assign &&
                        category.people.some(
                          (p) =>
                            !shift.assignments.some(
                              (a) => a.roster_id === p.id,
                            ),
                        ) && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditing({
                                kind: "assign",
                                area: category.id,
                                shift,
                              })
                            }
                          >
                            Přiřadit člověka
                          </button>
                        )}
                      {data.can_manage && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              kind: "shift",
                              area: category.id,
                              shift,
                            })
                          }
                        >
                          Upravit směnu
                        </button>
                      )}
                    </div>
                    {!shift.assignments.length && (
                      <p>Zatím bez přiřazených lidí.</p>
                    )}
                    <ul className="staffing-assignments">
                      {shift.assignments.map((assignment) => (
                        <li key={assignment.id}>
                          <span>
                            {assignment.name}
                            {assignment.roster_id &&
                              (assignment.confirmed
                                ? " · Potvrzeno"
                                : " · Čeká na potvrzení")}
                          </span>
                          {data.can_assign && (
                            <div className="staffing-actions">
                              {assignment.roster_id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditing({
                                      kind: "confirm",
                                      area: category.id,
                                      shift,
                                      assignment,
                                    })
                                  }
                                >
                                  {assignment.confirmed
                                    ? "Zrušit potvrzení"
                                    : "Potvrdit"}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setEditing({
                                    kind: "remove",
                                    area: category.id,
                                    shift,
                                    assignment,
                                  })
                                }
                              >
                                Odebrat
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </details>
          ))}
        </>
      )}
    </section>
  );
}
