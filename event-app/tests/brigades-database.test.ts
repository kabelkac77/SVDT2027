import assert from "node:assert/strict";
import { test } from "node:test";
import { brigadeHours, parseBrigadeHours } from "../src/lib/brigades";
import { setupBrigadesDatabase } from "./fixtures/brigades-db";
import { staffingFixture as f } from "./fixtures/crew-staffing-db";

const term = {
  version: 0,
  category_id: f.registration,
  work_date: "2027-04-04",
  starts_at: "08:00",
  place: "Fiktivní sklad",
  work: "Příprava vybavení",
  note: "Vstup zleva.",
};
const denied = { code: "42501" };

test("brigade hours retain unknown and zero and use exact hundredths", () => {
  assert.equal(parseBrigadeHours(""), null);
  assert.equal(parseBrigadeHours("0"), 0);
  assert.equal(parseBrigadeHours("4,25"), 425);
  assert.throws(() => parseBrigadeHours("1,234"));
  assert.throws(() => parseBrigadeHours("21474836,48"));
  assert.equal(brigadeHours([]), null);
  assert.equal(brigadeHours([{ hours_minor: null }, { hours_minor: 0 }]), 0);
  assert.equal(brigadeHours([{ hours_minor: 125 }, { hours_minor: 250 }]), 375);
});

test("correcting one brigade preserves other terms, race shifts and finances through replay", async () => {
  const {
    db,
    brigades,
    person,
    colleague,
    anna,
    write: writeShift,
    board: shiftBoard,
  } = await setupBrigadesDatabase();
  const { board, write, finance } = brigades;
  try {
    const shift = await writeShift(f.admin, "shift", {
      version: 0,
      category_id: f.registration,
      title: "Závodní sobota",
      day: "saturday",
    });
    await writeShift(f.lead, "assignment", {
      version: 0,
      shift_id: shift.id,
      roster_id: anna.id,
      confirmed: true,
    });
    const raceBefore = await shiftBoard(f.member);
    const financeBefore = await finance();
    const first = await write(f.lead, "term", null, term);
    const second = await write(f.admin, "term", null, {
      ...term,
      work_date: "2027-04-11",
    });
    const common = {
      version: 0,
      person_id: person,
      reply: "yes",
      agreement: "Až od 9:00",
      attended: true,
      hours_minor: 350,
    };
    const entry = await write(f.lead, "participant", first.id, common);
    await write(f.lead, "participant", second.id, {
      ...common,
      reply: null,
      attended: true,
      hours_minor: 0,
    });
    await write(f.lead, "participant", first.id, {
      version: 0,
      person_id: colleague,
    });
    const secondBefore = (await board(f.admin))?.terms.find(
      (row) => row.id === second.id,
    );

    const change = {
      ...common,
      id: entry.id,
      version: 1,
      attended: true,
      hours_minor: 425,
    };
    const request = crypto.randomUUID();
    const results = await Promise.all([
      write(f.lead, "participant", first.id, change, f.edition, request),
      write(f.lead, "participant", first.id, change, f.edition, request),
    ]);
    assert.deepEqual(results, [entry, entry]);
    await assert.rejects(
      write(
        f.lead,
        "participant",
        first.id,
        { ...change, hours_minor: 450 },
        f.edition,
        request,
      ),
      /BRIGADE_REQUEST_REUSED/,
    );
    await assert.rejects(
      write(f.lead, "participant", first.id, change),
      /BRIGADE_CONFLICT/,
    );
    const actual = (await board(f.admin))!.terms;
    assert.deepEqual(
      actual.find((row) => row.id === second.id),
      secondBefore,
    );
    assert.equal(
      brigadeHours(actual.find((row) => row.id === first.id)!.participants),
      425,
    );
    assert.equal(
      brigadeHours(actual.find((row) => row.id === second.id)!.participants),
      0,
    );
    assert.equal(
      brigadeHours(
        actual.flatMap((row) =>
          row.participants.filter((p) => p.person_id === person),
        ),
      ),
      425,
    );
    assert.equal(
      actual[0].participants.find((p) => p.person_id === colleague)
        ?.hours_minor,
      null,
    );
    assert.deepEqual(await shiftBoard(f.member), raceBefore);
    assert.deepEqual(await finance(), financeBefore);
    assert.equal(
      (
        await db.query(
          "select id from crew_brigade_audit where entity_id=$1 and after_data->>'hours_minor' = '425'",
          [entry.id],
        )
      ).rows.length,
      1,
    );
  } finally {
    await db.close();
  }
});

test("moving a brigade resets answers once and rejects writes from the previous schedule", async () => {
  const { db, brigades, person, colleague } = await setupBrigadesDatabase();
  const { board, write } = brigades;
  try {
    const first = await write(f.lead, "term", null, term);
    const second = await write(f.lead, "term", null, {
      ...term,
      work_date: "2027-04-11",
    });
    const own = await write(f.lead, "participant", first.id, {
      version: 0,
      person_id: person,
      reply: "no",
      agreement: "Podle spojení",
    });
    await write(f.lead, "participant", first.id, {
      version: 0,
      person_id: colleague,
      reply: "unsure",
    });
    await write(f.lead, "participant", second.id, {
      version: 0,
      person_id: person,
      reply: "yes",
    });
    const find = async (id: string) =>
      (await board(f.lead))!.terms.find((row) => row.id === id)!;
    const independent = await find(second.id);
    const previousReply = { id: own.id, version: 1, reply: "yes" };
    const replyRequest = crypto.randomUUID();
    await write(
      f.member,
      "response",
      first.id,
      previousReply,
      f.edition,
      replyRequest,
    );
    const prior = await find(first.id);
    await write(f.lead, "term", first.id, {
      ...term,
      version: prior.version,
      note: "Vstup zprava.",
    });
    const noted = await find(first.id);
    assert.equal(noted.schedule_version, prior.schedule_version);
    assert.deepEqual(noted.participants, prior.participants);

    const move = { ...term, version: noted.version, starts_at: "15:00" };
    const moveRequest = crypto.randomUUID();
    assert.deepEqual(
      await write(f.lead, "term", first.id, move, f.edition, moveRequest),
      first,
    );
    assert.deepEqual(
      await write(f.lead, "term", first.id, move, f.edition, moveRequest),
      first,
    );
    // A reply already acknowledged by the database can be retried after the move.
    // It must return its receipt without confirming the new schedule.
    assert.deepEqual(
      await write(
        f.member,
        "response",
        first.id,
        previousReply,
        f.edition,
        replyRequest,
      ),
      own,
    );
    const moved = await find(first.id);
    const updated = moved.participants.find((p) => p.id === own.id)!;
    assert.equal(moved.schedule_version, prior.schedule_version + 1);
    assert.equal(moved.starts_at, "15:00:00");
    assert.deepEqual(
      moved.participants,
      prior.participants.map((p) => ({
        ...p,
        reply: null,
        version: p.version + 1,
      })),
    );
    assert.deepEqual(await find(second.id), independent);
    const stale = {
      id: updated.id,
      version: prior.participants.find((p) => p.id === own.id)!.version,
      schedule_version: prior.schedule_version,
    };
    await assert.rejects(
      write(f.member, "response", first.id, { ...stale, reply: "yes" }),
      /BRIGADE_RESCHEDULED/,
    );
    await assert.rejects(
      write(f.lead, "participant", first.id, {
        ...stale,
        person_id: person,
        attended: true,
        hours_minor: 0,
      }),
      /BRIGADE_RESCHEDULED/,
    );
    await assert.rejects(
      write(f.member, "response", first.id, {
        ...previousReply,
        version: updated.version,
      }),
      /BRIGADE_RESCHEDULED/,
    );
    assert.deepEqual(await find(first.id), moved);
    assert.deepEqual(
      (
        await db.query(
          `select entity_id from crew_brigade_audit
        where actor_id=$1 and before_data->>'reply' is not null and after_data->'reply' = 'null'::jsonb
        order by entity_id`,
          [f.lead],
        )
      ).rows,
      moved.participants
        .map((p) => ({ entity_id: p.id }))
        .sort((a, b) => a.entity_id.localeCompare(b.entity_id)),
    );
    const current = (await board(f.member))!.mine.find(
      (t) => t.id === first.id,
    )!;
    assert.equal(current.schedule_version, moved.schedule_version);
    await write(f.member, "response", first.id, {
      id: current.participation.id,
      version: current.participation.version,
      schedule_version: current.schedule_version,
      reply: "yes",
    });
    assert.equal(
      (await find(first.id)).participants.find((p) => p.id === own.id)?.reply,
      "yes",
    );
    await write(f.lead, "term", first.id, {
      ...move,
      version: moved.version,
      work_date: "2027-04-05",
    });
    const newDate = await find(first.id);
    assert.equal(newDate.work_date, "2027-04-05");
    assert.equal(newDate.schedule_version, moved.schedule_version + 1);
    assert.equal(
      newDate.participants.find((p) => p.id === own.id)?.reply,
      null,
    );
    assert.deepEqual(await find(second.id), independent);
  } finally {
    await db.close();
  }
});

test("recorded attendance and zero hours block rescheduling but allow notes", async () => {
  const { db, brigades, person } = await setupBrigadesDatabase();
  const { board, write } = brigades;
  try {
    for (const [index, attendance] of [
      { attended: false, hours_minor: null },
      { attended: true, hours_minor: 0 },
    ].entries()) {
      const { id } = await write(f.lead, "term", null, term);
      await write(f.lead, "participant", id, {
        version: 0,
        person_id: person,
        reply: "yes",
        ...attendance,
      });
      const find = async () =>
        (await board(f.lead))!.terms.find((row) => row.id === id)!;
      const before = await find();
      const move =
        index === 0 ? { work_date: "2027-04-05" } : { ends_at: "12:00" };
      await assert.rejects(
        write(f.lead, "term", id, {
          ...term,
          ...move,
          version: before.version,
        }),
        /BRIGADE_ATTENDANCE_RECORDED/,
      );
      assert.deepEqual(await find(), before);
      assert.equal(
        (
          await db.query(
            "select id from crew_brigade_audit where entity_id=$1",
            [id],
          )
        ).rows.length,
        1,
      );
      await write(f.lead, "term", id, {
        ...term,
        version: before.version,
        note: "Nové pokyny",
      });
      const after = await find();
      assert.equal(after.note, "Nové pokyny");
      assert.equal(after.schedule_version, before.schedule_version);
      assert.deepEqual(after.participants, before.participants);
    }
  } finally {
    await db.close();
  }
});

test("brigade role scopes protect participation, personal responses and archive", async () => {
  const { db, as, brigades, person, visitor } = await setupBrigadesDatabase();
  const { board, write } = brigades;
  try {
    const first = await write(f.lead, "term", null, term);
    const vip = await write(f.admin, "term", null, {
      ...term,
      category_id: f.vip,
      work: "Soukromá zóna VIP",
    });
    assert.deepEqual(
      (await board(f.lead))?.terms.map((x) => x.id),
      [first.id],
    );
    await assert.rejects(
      write(f.lead, "term", vip.id, {
        ...term,
        category_id: f.vip,
        version: 1,
      }),
      denied,
    );
    await assert.rejects(write(f.member, "term", null, term), denied);
    await assert.rejects(
      write(f.admin, "term", null, term, f.archive),
      /BRIGADE_ARCHIVED/,
    );
    await assert.rejects(
      write(f.otherAdmin, "term", first.id, { ...term, version: 1 }, f.next),
      denied,
    );
    assert.equal((await board(f.admin, f.archive))?.can_manage, false);
    assert.equal(await board(f.outsider), null);
    assert.deepEqual((await board(f.member))?.mine, []);
    const vipPerson = (
      await db.query<{ person_id: string }>(
        "select person_id from crew_roster where id=$1",
        [visitor.id],
      )
    ).rows[0].person_id;
    await assert.rejects(
      write(f.lead, "participant", first.id, {
        version: 0,
        person_id: vipPerson,
      }),
      denied,
    );
    await assert.rejects(
      write(f.lead, "participant", first.id, {
        version: 0,
        person_id: person,
        attended: false,
        hours_minor: 0,
      }),
      /BRIGADE_INVALID/,
    );
    const entry = await write(f.lead, "participant", first.id, {
      version: 0,
      person_id: person,
      agreement: "Až v 9:00",
    });
    const own = (await board(f.member))!;
    assert.deepEqual(own.terms, []);
    assert.deepEqual(own.areas, []);
    assert.deepEqual(
      own.mine.map((row) => row.id),
      [first.id],
    );
    const response = { id: entry.id, version: 1, reply: "unsure" };
    await assert.rejects(
      write(f.member, "response", first.id, { ...response, hours_minor: 750 }),
      /BRIGADE_INVALID/,
    );
    await assert.rejects(write(f.member, "response", vip.id, response), denied);
    const request = crypto.randomUUID();
    assert.deepEqual(
      await write(f.member, "response", first.id, response, f.edition, request),
      entry,
    );
    const updated = (await board(f.lead))!.terms[0].participants[0];
    assert.equal(updated.reply, "unsure");
    assert.equal(updated.agreement, "Až v 9:00");
    assert.equal(updated.attended, null);
    assert.equal(updated.hours_minor, null);
    await assert.rejects(
      as(f.member, "select * from crew_brigade_participants"),
      denied,
    );
    await assert.rejects(
      as(f.lead, "select * from crew_brigade_audit"),
      denied,
    );
    await write(f.lead, "remove", first.id, { id: entry.id, version: 2 });
    await assert.rejects(
      write(f.member, "response", first.id, response, f.edition, request),
      denied,
    );
    assert.deepEqual((await board(f.member))?.mine, []);
    await db.query(
      "delete from crew_brigade_organizers where edition_id=$1 and user_id=$2",
      [f.edition, f.lead],
    );
    assert.deepEqual((await board(f.lead))?.terms, []);
    await assert.rejects(write(f.lead, "term", null, term), denied);
  } finally {
    await db.close();
  }
});
