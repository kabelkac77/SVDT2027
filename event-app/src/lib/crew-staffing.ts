import { supabase } from "./backend";

export const shiftDays = { friday: "Pátek", saturday: "Sobota" } as const;
export type ShiftDetails = {
  id: string;
  title: string;
  day: keyof typeof shiftDays;
  starts_at: string | null;
  ends_at: string | null;
  place: string;
  contact: string;
  instructions: string;
};

export type ShiftAssignment = {
  id: string;
  roster_id: string | null;
  name: string;
  confirmed: boolean;
  version: number;
};

export type StaffShift = ShiftDetails & {
  required_count: number | null;
  assignments: ShiftAssignment[];
  version: number;
};

export type StaffingArea = {
  id: string;
  name: string;
  people: { id: string; name: string }[];
  shifts: StaffShift[];
};

export type OwnShift = ShiftDetails & { confirmed: boolean };
export type Staffing = {
  can_manage: boolean;
  can_assign: boolean;
  areas: StaffingArea[];
  mine: OwnShift[];
};

export type StaffingEdit =
  | { kind: "shift"; area: string; shift?: StaffShift }
  | { kind: "assign"; area: string; shift: StaffShift }
  | {
      kind: "confirm" | "remove";
      area: string;
      shift: StaffShift;
      assignment: ShiftAssignment;
    };

export function shiftTime(shift: ShiftDetails) {
  const start = shift.starts_at?.slice(0, 5);
  const end = shift.ends_at?.slice(0, 5);
  if (start && end) return `${start}–${end}`;
  if (start) return `od ${start}`;
  if (end) return `do ${end}`;
  return "Čas zatím není známý";
}

export function staffingDenied(failure: { status?: number; code?: string }) {
  return (
    failure.status === 401 || failure.status === 403 || failure.code === "42501"
  );
}

export async function readStaffing(edition: string) {
  const { data, error, status } = await supabase()!.rpc("crew_staffing", {
    p_edition: edition,
  });
  if (staffingDenied({ status, code: error?.code })) return null;
  if (error) throw error;
  return Array.isArray(data?.areas) && Array.isArray(data?.mine)
    ? (data as Staffing)
    : null;
}

export async function readShiftNames(edition: string, shift: string) {
  const { data, error, status } = await supabase()!.rpc("crew_shift_names", {
    p_edition: edition,
    p_shift: shift,
  });
  if (staffingDenied({ status, code: error?.code })) return [];
  if (error) throw error;
  return data as string[];
}

export async function writeStaffing(
  edition: string,
  request: { kind: string; payload: Record<string, unknown>; id: string },
) {
  const { error, status } = await supabase()!.rpc("write_crew_staffing", {
    p_edition: edition,
    p_kind: request.kind,
    p_change: request.payload,
    p_request: request.id,
  });
  if (staffingDenied({ status, code: error?.code }))
    throw new Error("STAFFING_ACCESS_DENIED");
  if (error) throw error;
}
