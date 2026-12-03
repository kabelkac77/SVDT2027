import { supabase } from "./backend";
import { dateLabel } from "./model";

export const brigadeReplies = {
  yes: "Může",
  no: "Nemůže",
  unsure: "Ještě neví",
} as const;
export type BrigadeReply = keyof typeof brigadeReplies;
export type Participation = {
  id: string;
  reply: BrigadeReply | null;
  agreement: string;
  attended: boolean | null;
  hours_minor: number | null;
  version: number;
};
export type BrigadeParticipant = Participation & {
  name: string;
  person_id: string;
};
export type BrigadeDetails = {
  id: string;
  schedule_version: number;
  work_date: string;
  starts_at: string | null;
  ends_at: string | null;
  place: string;
  work: string;
  note: string;
};
export type Brigade = BrigadeDetails & {
  category_id: string;
  version: number;
  participants: BrigadeParticipant[];
};
export type BrigadePerson = { id: string; name: string };
export type BrigadeArea = { id: string; name: string; people: BrigadePerson[] };
export type OwnBrigade = BrigadeDetails & { participation: Participation };
export type Brigades = {
  can_manage: boolean;
  can_reply: boolean;
  areas: BrigadeArea[];
  terms: Brigade[];
  mine: OwnBrigade[];
};

export type BrigadeEdit =
  | { kind: "term"; term?: Brigade }
  | { kind: "participant"; term: Brigade; person?: BrigadeParticipant }
  | { kind: "remove"; term: Brigade; person: BrigadeParticipant }
  | { kind: "response"; term: OwnBrigade };

export type BrigadeRequest = {
  term: string | null;
  kind: BrigadeEdit["kind"];
  payload: Record<string, unknown>;
  request: string;
};

const hoursFormat = new Intl.NumberFormat("cs-CZ", {
  maximumFractionDigits: 2,
});
export const hoursLabel = (units: number | null) =>
  units === null ? "—" : `${hoursFormat.format(units / 100)} h`;

export function parseBrigadeHours(input: string): number | null {
  const text = input.trim().replace(",", ".");
  if (!text) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(text))
    throw new Error("Zadej hodiny nejvýše na dvě desetinná místa.");
  const [whole, fraction = ""] = text.split(".");
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (value > 2147483647)
    throw new Error("Zadaný počet hodin je příliš vysoký.");
  return value;
}

export function brigadeHours(
  people: readonly Pick<Participation, "hours_minor">[],
) {
  let total: number | null = null;
  for (const person of people) {
    if (person.hours_minor !== null) total = (total ?? 0) + person.hours_minor;
  }
  return total;
}

export const replyLabel = (reply: Participation["reply"]) =>
  reply === null ? "Bez odpovědi" : brigadeReplies[reply];
export const attendanceLabel = (value: Participation["attended"]) =>
  value === null ? "Účast nezapsána" : value ? "Dorazil/a" : "Nedorazil/a";

export function brigadeScheduleLabel(term: BrigadeDetails) {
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
  return [dateLabel(term.work_date), time, term.place]
    .filter(Boolean)
    .join(" · ");
}

function denied(status: number, code: string | undefined) {
  return status === 401 || status === 403 || code === "42501";
}

export async function readBrigades(edition: string) {
  const { data, error, status } = await supabase()!.rpc("crew_brigades_board", {
    p_edition: edition,
  });
  if (denied(status, error?.code)) return null;
  if (error) throw error;
  if (data === null) return null;
  if (
    !Array.isArray(data?.terms) ||
    !Array.isArray(data?.areas) ||
    !Array.isArray(data?.mine)
  )
    throw new Error("BRIGADE_LOAD_FAILED");
  return data as Brigades;
}

export async function writeBrigade(edition: string, change: BrigadeRequest) {
  const { error, status } = await supabase()!.rpc("write_crew_brigade", {
    p_edition: edition,
    p_term: change.term,
    p_kind: change.kind,
    p_change: change.payload,
    p_request: change.request,
  });
  if (denied(status, error?.code)) throw new Error("BRIGADE_DENIED");
  if (error) throw error;
}
