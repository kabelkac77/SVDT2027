import assert from "node:assert/strict";
import { test } from "node:test";
import type { BudgetChange } from "../src/lib/budget-items";
import { setupBudgetDatabase } from "./fixtures/budget-db";
import { ledgerFixture as f } from "./fixtures/partner-ledger-db";

const expense: BudgetChange = {
  title: "Materiál",
  direction: "expense",
  category: "",
  note: "",
  planned_minor: null,
  confirmed_minor: null,
};

test("standalone budget edits use one versioned finance item and one audit per request", async () => {
  const { db, budget, saveBudget: save, read } = await setupBudgetDatabase();
  try {
    const request = crypto.randomUUID();
    const [id, replay] = await Promise.all([
      save(f.vlasta, expense, { request }),
      save(f.vlasta, expense, { request }),
    ]);
    assert.equal(id, replay);
    await assert.rejects(
      save(f.vlasta, { ...expense, title: "Jiný výdaj" }, { request }),
      /REQUEST_REUSED/,
    );
    assert.deepEqual((await budget(f.vojta))?.items, [
      { ...expense, id, version: 1 },
    ]);

    const updated = { ...expense, planned_minor: 160025, confirmed_minor: 0 };
    const edit = { id, version: 1, request: crypto.randomUUID() };
    await save(f.vojta, updated, edit);
    await assert.rejects(
      save(f.vlasta, { ...expense, note: "Stará verze" }, { id, version: 1 }),
      /VERSION_CONFLICT/,
    );
    assert.equal(await save(f.vojta, updated, edit), id);
    assert.deepEqual((await budget(f.vlasta))?.items, [
      { ...updated, id, version: 2 },
    ]);
    const history = (
      await db.query(
        `select actor_id, item_id, before_data->'confirmed_minor' as old_minor,
              after_data->'confirmed_minor' as new_minor
       from svdt_finance.budget_item_changes order by (after_data->>'version')::integer`,
      )
    ).rows;
    assert.deepEqual(history, [
      { actor_id: f.vlasta, item_id: id, old_minor: null, new_minor: null },
      { actor_id: f.vojta, item_id: id, old_minor: null, new_minor: 0 },
    ]);
    assert.equal(
      (await db.query("select 1 from svdt_finance.movements")).rows.length,
      0,
    );
    assert.equal(
      (await read(f.vojta)).find((p) => p.prospect_id === f.prospect)
        ?.confirmed_minor,
      3000000,
    );
    const other = await save(f.vlasta, expense);
    assert.notEqual(other, id);
  } finally {
    await db.close();
  }
});

test("manual grants and edition boundaries protect reads and writes independently of partner finance", async () => {
  const {
    db,
    as,
    budget,
    saveBudget: save,
    read,
  } = await setupBudgetDatabase();
  try {
    const id = await save(f.vojta, expense);
    const denied = { code: "42501" };
    await assert.rejects(save(f.reader, expense), denied);
    await assert.rejects(save(f.member, expense), denied);
    assert.equal(await budget(f.member), null);
    assert.deepEqual(await budget(f.reader), {
      can_write: false,
      items: [{ ...expense, id, version: 1 }],
    });
    assert.deepEqual(await budget(f.vojta, f.archive), {
      can_write: false,
      items: [],
    });
    await assert.rejects(
      save(f.vojta, expense, { edition: f.archive }),
      /EDITION_ARCHIVED/,
    );
    const next = "20000000-0000-4000-8000-000000000003";
    await db.query(
      "insert into editions (id,event_id,year,name) select $1,event_id,2028,'Fiktivní 2028' from editions where id=$2",
      [next, f.edition],
    );
    await db.query(
      "insert into edition_members values ($1,$2,'Vojta','admin')",
      [next, f.vojta],
    );
    await db.query(
      "insert into svdt_finance.budget_grants values ($1,$2,'write')",
      [next, f.vojta],
    );
    assert.deepEqual(await budget(f.vojta, next), {
      can_write: true,
      items: [],
    });
    await assert.rejects(
      save(f.vojta, expense, { id, version: 1, edition: next }),
      denied,
    );
    const nextId = await save(f.vojta, expense, { edition: next });
    assert.deepEqual(
      (await budget(f.vojta, next))?.items.map((item) => item.id),
      [nextId],
    );
    assert.deepEqual(
      (await budget(f.vojta))?.items.map((item) => item.id),
      [id],
    );
    await assert.rejects(
      save(f.vojta, expense, { id: f.item, version: 1 }),
      denied,
    );
    await assert.rejects(
      as(f.vojta, "select * from svdt_finance.items"),
      denied,
    );
    await assert.rejects(
      as(f.reader, "select * from svdt_finance.budget_item_changes"),
      denied,
    );
    await assert.rejects(
      save(f.vojta, { ...expense, planned_minor: 10.1 }),
      /INVALID_BUDGET_ITEM/,
    );
    await db.query(
      "delete from svdt_finance.budget_grants where edition_id=$1 and user_id=$2",
      [f.edition, f.vojta],
    );
    assert.equal(await budget(f.vojta), null);
    await assert.rejects(save(f.vojta, expense, { id, version: 1 }), denied);
    assert.ok((await read(f.vojta)).some((p) => p.prospect_id === f.prospect));
  } finally {
    await db.close();
  }
});
