import assert from "node:assert/strict";
import { test } from "node:test";
import {
  setupStaffingDatabase,
  staffingFixture as f,
} from "./fixtures/crew-staffing-db";

const saturday = {
  version: 0,
  category_id: f.registration,
  title: "Sobotní registrace",
  day: "saturday",
  starts_at: "08:00",
  ends_at: "12:00",
  place: "Stan u vstupu",
  contact: "Fiktivní vedoucí · +420 000 000 111",
  instructions: "Přijď k označenému vchodu.",
  required_count: 2,
};
const denied = { code: "42501" };

test("staffing counts only explicit confirmation on one shift and exposes only the assigned service", async () => {
  const { db, board, names, write, anna, peer, visitor } =
    await setupStaffingDatabase();
  try {
    const sat = await write(f.admin, "shift", saturday);
    const fri = await write(f.otherAdmin, "shift", {
      ...saturday,
      title: "Páteční příprava",
      day: "friday",
    });
    const vip = await write(f.admin, "shift", {
      ...saturday,
      title: "VIP služba",
      category_id: f.vip,
    });
    assert.deepEqual(
      (await board(f.lead))?.areas.map((a) => a.id),
      [f.registration],
    );
    assert.equal((await board(f.lead))?.can_manage, false);
    assert.equal((await board(f.lead))?.can_assign, true);
    assert.equal(
      (await board(f.lead))?.areas[0].shifts[0].assignments.length,
      0,
    );
    assert.equal(await board(f.outsider), null);
    await assert.rejects(
      write(f.lead, "shift", { ...saturday, required_count: 4 }),
      denied,
    );
    const pending = {
      version: 0,
      shift_id: sat.id,
      roster_id: anna.id,
      confirmed: false,
    };
    await assert.rejects(
      write(f.lead, "assignment", {
        ...pending,
        shift_id: vip.id,
        roster_id: visitor.id,
      }),
      denied,
    );
    await assert.rejects(
      write(f.lead, "assignment", { ...pending, roster_id: visitor.id }),
      /STAFFING_PERSON_INVALID/,
    );
    await assert.rejects(write(f.member, "assignment", pending), denied);
    const assigned = await write(f.lead, "assignment", pending);
    await write(f.lead, "assignment", { ...pending, shift_id: fri.id });
    assert.equal(
      (await board(f.member))?.mine.find((x) => x.id === sat.id)?.confirmed,
      false,
    );
    assert.deepEqual(await names(f.member, sat.id), []);
    await write(f.lead, "assignment", {
      ...pending,
      roster_id: peer.id,
      confirmed: true,
    });
    await write(f.lead, "assignment", {
      ...pending,
      id: assigned.id,
      version: assigned.version,
      confirmed: true,
    });
    const own = await board(f.member);
    assert.deepEqual(own?.areas, []);
    assert.deepEqual(
      own?.mine.map((x) => [x.title, x.confirmed]),
      [
        ["Páteční příprava", false],
        ["Sobotní registrace", true],
      ],
    );
    assert.equal(own?.mine[1].place, saturday.place);
    assert.equal(own?.mine[1].contact, saturday.contact);
    assert.deepEqual(await names(f.member, sat.id), [f.peer]);
    assert.deepEqual(await names(f.member, fri.id), []);
    assert.deepEqual(await names(f.member, vip.id), []);
    assert.ok(!JSON.stringify(await board(f.lead)).includes("499900"));
    assert.ok(!JSON.stringify(own).includes(f.peer));
    await write(f.lead, "remove", {
      id: assigned.id,
      version: 2,
      shift_id: sat.id,
    });
    assert.deepEqual(
      (await board(f.member))?.mine.map((x) => x.id),
      [fri.id],
    );
    assert.deepEqual(await names(f.member, sat.id), []);
  } finally {
    await db.close();
  }
});

test("rescheduling invalidates old confirmation forms and repeats safely in one audited write", async () => {
  const { db, board, write, anna, peer } = await setupStaffingDatabase();
  try {
    const shift = await write(f.admin, "shift", saturday);
    const friday = await write(f.admin, "shift", {
      ...saturday,
      day: "friday",
    });
    const assign = {
      version: 0,
      shift_id: shift.id,
      roster_id: anna.id,
      confirmed: true,
    };
    const confirmed = await write(f.lead, "assignment", assign);
    const proposed = { ...assign, roster_id: peer.id, confirmed: false };
    const pending = await write(f.lead, "assignment", proposed);
    await write(f.lead, "assignment", { ...assign, shift_id: friday.id });

    const move = {
      ...saturday,
      id: shift.id,
      version: shift.version,
      starts_at: "15:00",
      ends_at: "17:00",
    };
    const request = crypto.randomUUID();
    const moved = await write(f.admin, "shift", move, f.edition, request);
    const currentShifts = async () => (await board(f.lead))!.areas[0].shifts;
    const ownAssignments = async () =>
      (await currentShifts()).find((current) => current.id === shift.id)!
        .assignments;
    const reset = (await ownAssignments()).find((a) => a.id === confirmed.id)!;
    assert.equal(reset.confirmed, false);
    assert.equal(reset.version, confirmed.version + 1);
    assert.equal(
      (await ownAssignments()).find((a) => a.id === pending.id)?.version,
      pending.version + 1,
    );
    assert.equal(
      (await currentShifts()).find((s) => s.id === friday.id)?.assignments[0]
        .confirmed,
      true,
    );
    await assert.rejects(
      write(f.lead, "assignment", {
        ...proposed,
        id: pending.id,
        version: pending.version,
        confirmed: true,
      }),
      /STAFFING_CONFLICT/,
    );

    const reconfirmed = await write(f.lead, "assignment", {
      ...assign,
      id: reset.id,
      version: reset.version,
    });
    await write(f.admin, "shift", {
      ...move,
      version: moved.version,
      instructions: "Použij boční vstup.",
    });
    assert.deepEqual(
      await write(f.admin, "shift", move, f.edition, request),
      moved,
    );
    const preserved = (await ownAssignments()).find(
      (a) => a.id === confirmed.id,
    )!;
    assert.equal(preserved.confirmed, true);
    assert.equal(preserved.version, reconfirmed.version);
    assert.equal(
      (await board(f.member))?.mine.find((own) => own.id === shift.id)
        ?.starts_at,
      "15:00:00",
    );

    const audit = (
      await db.query(
        `select (before_data->>'confirmed')::boolean was_confirmed,
        (after_data->>'confirmed')::boolean confirmed,
        (after_data->>'version')::integer version
       from crew_shift_audit where actor_id=$1 and kind='assignment'
       order by was_confirmed desc`,
        [f.admin],
      )
    ).rows;
    assert.deepEqual(audit, [
      { was_confirmed: true, confirmed: false, version: 2 },
      { was_confirmed: false, confirmed: false, version: 2 },
    ]);
  } finally {
    await db.close();
  }
});

test("staffing enforces archive, versions, idempotency, scoped grant removal and transactional audit", async () => {
  const { db, as, board, write, anna } = await setupStaffingDatabase();
  try {
    const request = crypto.randomUUID();
    const shift = await write(f.admin, "shift", saturday, f.edition, request);
    assert.deepEqual(
      await write(f.admin, "shift", saturday, f.edition, request),
      shift,
    );
    await assert.rejects(
      write(
        f.admin,
        "shift",
        { ...saturday, required_count: 5 },
        f.edition,
        request,
      ),
      /STAFFING_REQUEST_REUSED/,
    );
    const updated = await write(f.otherAdmin, "shift", {
      ...saturday,
      id: shift.id,
      version: shift.version,
      required_count: 3,
    });
    assert.equal(updated.version, 2);
    await assert.rejects(
      write(f.admin, "shift", { ...saturday, id: shift.id, version: 1 }),
      /STAFFING_CONFLICT/,
    );
    await assert.rejects(
      write(f.admin, "shift", saturday, f.archive),
      /STAFFING_ARCHIVED/,
    );
    await assert.rejects(
      write(
        f.otherAdmin,
        "assignment",
        { version: 0, shift_id: shift.id, roster_id: anna.id, confirmed: true },
        f.next,
      ),
      denied,
    );
    await assert.rejects(
      as(f.lead, "select * from public.crew_shift_audit"),
      denied,
    );
    await assert.rejects(
      as(f.member, "select * from public.crew_shift_active_assignments"),
      denied,
    );
    const assignment = {
      version: 0,
      shift_id: shift.id,
      roster_id: anna.id,
      confirmed: false,
    };
    const call = crypto.randomUUID();
    const a = await write(f.lead, "assignment", assignment, f.edition, call);
    assert.deepEqual(
      await write(f.lead, "assignment", assignment, f.edition, call),
      a,
    );
    await assert.rejects(
      write(f.lead, "assignment", assignment),
      /STAFFING_DUPLICATE/,
    );
    await db.query(
      "delete from public.crew_shift_leads where edition_id=$1 and user_id=$2",
      [f.edition, f.lead],
    );
    await assert.rejects(
      write(f.lead, "assignment", assignment, f.edition, call),
      denied,
    );
    assert.deepEqual((await board(f.lead))?.areas, []);
    const audit = (
      await db.query(
        "select actor_id, kind from public.crew_shift_audit order by created_at",
      )
    ).rows;
    assert.deepEqual(audit, [
      { actor_id: f.admin, kind: "shift" },
      { actor_id: f.otherAdmin, kind: "shift" },
      { actor_id: f.lead, kind: "assignment" },
    ]);
  } finally {
    await db.close();
  }
});
