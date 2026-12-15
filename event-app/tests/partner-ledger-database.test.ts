import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ledgerFixture as f,
  setupLedgerDatabase,
} from "./fixtures/partner-ledger-db";
import type { LedgerChange } from "../src/lib/partner-ledger";

const payment = {
  kind: "payment",
  amount_minor: 1200000,
  posted_on: "2027-03-01",
  note: "Přijatý převod",
} as const;

test("one cash movement is shared, replay-safe and allocated separately from barter and refunds", async () => {
  const { db, read, details, write } = await setupLedgerDatabase();
  try {
    const request = crypto.randomUUID();
    const [paid, retried] = await Promise.all([
      write(f.vlasta, payment, request),
      write(f.vlasta, payment, request),
    ]);
    assert.equal(paid, retried);
    await assert.rejects(
      () => write(f.vlasta, { ...payment, note: "Změněný požadavek" }, request),
      /REQUEST_REUSED/,
    );

    const barter = {
      kind: "barter",
      amount_minor: 500000,
      posted_on: payment.posted_on,
      note: "Ceny pro závod",
    } as const;
    const barterRequest = crypto.randomUUID();
    assert.equal(
      await write(f.vojta, barter, barterRequest),
      await write(f.vojta, barter, barterRequest),
    );
    await write(f.vojta, {
      ...barter,
      amount_minor: null,
      note: "Věcné ceny bez ocenění",
    });
    const row = () =>
      read(f.vojta).then((rows) =>
        rows.find((r) => r.prospect_id === f.prospect)!,
      );
    assert.deepEqual(await row(), {
      prospect_id: f.prospect,
      can_write: true,
      confirmed_minor: 3000000,
      received_minor: 1200000,
      barter_minor: 500000,
      unpriced_barters: 1,
    });
    assert.equal(
      (await row()).confirmed_minor! - (await row()).received_minor,
      1800000,
    );

    const alloc = (
      invoice_id: string,
      amount_minor: number,
      version = 0,
    ): LedgerChange => ({
      kind: "allocation",
      payment_id: paid,
      invoice_id,
      amount_minor,
      version,
    });
    const allocationRequest = crypto.randomUUID();
    await write(f.vojta, alloc(f.invoice, 700000), allocationRequest);
    await write(f.vojta, alloc(f.invoice, 700000), allocationRequest);
    await assert.rejects(
      () => write(f.vojta, alloc(f.invoice2, 500001)),
      /PAYMENT_ALLOCATION_LIMIT/,
    );
    await write(f.vojta, alloc(f.invoice2, 500000));
    const data = (await details(f.vojta))!;
    assert.equal(data.movements.filter((m) => m.kind === "payment").length, 1);
    assert.equal(data.movements.find((m) => m.id === paid)?.available_minor, 0);
    assert.equal(
      data.invoices.find((i) => i.id === f.invoice)?.remaining_minor,
      1300000,
    );
    assert.equal(
      data.invoices.find((i) => i.id === f.invoice2)?.remaining_minor,
      500000,
    );
    assert.equal((await row()).received_minor, 1200000);

    const refund = {
      ...payment,
      kind: "refund",
      payment_id: paid,
      amount_minor: 200000,
    } as const;
    await assert.rejects(() => write(f.vojta, refund), /REFUND_LIMIT/);
    await write(f.vlasta, alloc(f.invoice2, 0, 1));
    await assert.rejects(
      () => write(f.vojta, alloc(f.invoice2, 500000)),
      /VERSION_CONFLICT/,
    );
    const refundId = await write(f.vlasta, refund);
    assert.equal(
      (await details(f.vojta))!.movements.find((m) => m.id === refundId)
        ?.reverses_id,
      paid,
    );
    assert.equal((await row()).received_minor, 1000000);
    assert.equal((await row()).barter_minor, 500000);

    const history = (
      await db.query<{ actor_id: string; item_id: string }>(
        "select actor_id,item_id from svdt_finance.ledger_changes",
      )
    ).rows;
    assert.equal(history.length, 7);
    assert.ok(history.every((a) => a.item_id === f.item));
    assert.equal(history.filter((a) => a.actor_id === f.vlasta).length, 3);
    assert.equal((await db.query("select 1 from audit_log")).rows.length, 0);
  } finally {
    await db.close();
  }
});

test("identical real payments can coexist and invoice overpayments stay unallocated", async () => {
  const { db, details, read, write } = await setupLedgerDatabase();
  try {
    const a = await write(f.vojta, payment);
    const b = await write(f.vojta, payment);
    assert.notEqual(a, b);
    const change = {
      kind: "allocation",
      payment_id: a,
      invoice_id: f.invoice2,
      version: 0,
    } as const;
    await assert.rejects(
      () => write(f.vojta, { ...change, amount_minor: 1200000 }),
      /INVOICE_ALLOCATION_LIMIT/,
    );
    await write(f.vojta, { ...change, amount_minor: 1000000 });
    assert.equal(
      (await details(f.vojta))!.movements.find((m) => m.id === a)
        ?.available_minor,
      200000,
    );
    assert.equal(
      (await read(f.vojta)).find((p) => p.prospect_id === f.prospect)
        ?.received_minor,
      2400000,
    );

    const first = await write(
      f.vojta,
      payment,
      crypto.randomUUID(),
      f.edition,
      f.other,
    );
    assert.ok(first); // First payment is allowed without an amount agreement or invoice.
    assert.equal(
      (await details(f.vojta, f.edition, f.other))!.invoices.length,
      0,
    );
    await assert.rejects(
      () =>
        write(
          f.vojta,
          { ...change, payment_id: first, amount_minor: 100 },
          crypto.randomUUID(),
          f.edition,
          f.other,
        ),
      /INVOICE_NOT_FOUND/,
    );
    await assert.rejects(
      () =>
        write(
          f.vojta,
          { ...payment, kind: "refund", payment_id: a, amount_minor: 100 },
          crypto.randomUUID(),
          f.edition,
          f.other,
        ),
      /PAYMENT_NOT_FOUND/,
    );
  } finally {
    await db.close();
  }
});

test("database scopes movements and summaries by finance grant, owner and edition", async () => {
  const { db, as, details, read, write } = await setupLedgerDatabase();
  try {
    await write(f.vlasta, payment);
    assert.deepEqual(
      (await read(f.vlasta)).map((r) => r.prospect_id),
      [f.prospect],
    );
    assert.deepEqual(await read(f.member), []);
    assert.equal(await details(f.member), null);
    assert.equal(
      (await read(f.reader)).find((r) => r.prospect_id === f.prospect)
        ?.received_minor,
      1200000,
    );
    assert.equal((await details(f.reader))?.can_write, false);
    await assert.rejects(() => write(f.reader, payment), /ACCESS_DENIED/);
    await assert.rejects(() => write(f.member, payment), /ACCESS_DENIED/);
    await assert.rejects(
      () => write(f.vlasta, payment, crypto.randomUUID(), f.edition, f.other),
      /ACCESS_DENIED/,
    );
    await assert.rejects(
      () => write(f.vojta, payment, crypto.randomUUID(), f.archive, f.prospect),
      /ACCESS_DENIED/,
    );
    await assert.rejects(
      () => write(f.vojta, payment, crypto.randomUUID(), f.archive, f.older),
      /EDITION_ARCHIVED/,
    );
    assert.equal(
      (await details(f.vojta, f.archive, f.older))?.can_write,
      false,
    );
    assert.deepEqual(
      (await details(f.vojta, f.archive, f.older))?.movements,
      [],
    );
    assert.equal((await read(f.vojta, f.archive))[0].received_minor, 0);
    await assert.rejects(
      () => as(f.reader, "select * from svdt_finance.movements"),
      /permission denied/,
    );
    await assert.rejects(
      () => as(f.reader, "select * from svdt_finance.ledger_changes"),
      /permission denied/,
    );
    await db.query(
      "delete from svdt_finance.partner_grants where edition_id=$1 and user_id=$2",
      [f.edition, f.reader],
    );
    assert.deepEqual(await read(f.reader), []);
    assert.equal(await details(f.reader), null);
  } finally {
    await db.close();
  }
});

test("potvrzení platby je omezené účtem, ročníkem, partnerem a aktuálním grantem", async () => {
  const database = await setupLedgerDatabase();
  const { db, as } = database;
  const request = crypto.randomUUID();
  const p = {
    kind: "payment",
    amount_minor: 12000,
    posted_on: "2026-12-01",
    note: "",
  };
  const lookup = (
    actor: string,
    claimed = actor,
    edition = f.edition,
    prospect = f.prospect,
  ) =>
    as<{ id: string | null }>(
      actor,
      "select partner_payment_receipt($1,$2,$3,$4) id",
      [edition, prospect, claimed, request],
    );
  const save = (actor: string, claimed: string, change = p) =>
    as<{ id: string }>(
      actor,
      "select save_partner_payment_attempt($1,$2,$3,$4,$5::jsonb) id",
      [f.edition, f.prospect, claimed, request, JSON.stringify(change)],
    );
  try {
    assert.deepEqual(await lookup(f.vlasta), [{ id: null }]);
    await assert.rejects(save(f.vojta, f.vlasta), /ACCESS_DENIED/);
    await assert.rejects(
      save(f.vlasta, f.vlasta, { ...p, kind: "barter" }),
      /INVALID_MOVEMENT/,
    );
    const saved = await save(f.vlasta, f.vlasta);
    assert.deepEqual(await lookup(f.vlasta), saved);
    assert.deepEqual(await save(f.vlasta, f.vlasta), saved);
    await assert.rejects(
      save(f.vlasta, f.vlasta, { ...p, amount_minor: 13000 }),
      /REQUEST_REUSED/,
    );
    assert.deepEqual(await lookup(f.vojta), [{ id: null }]);
    await assert.rejects(lookup(f.vojta, f.vlasta), /ACCESS_DENIED/);
    await assert.rejects(
      lookup(f.vlasta, f.vlasta, f.edition, f.other),
      /ACCESS_DENIED/,
    );
    assert.deepEqual(await lookup(f.vojta, f.vojta, f.archive, f.older), [
      { id: null },
    ]);
    await db.query(
      "delete from svdt_finance.partner_grants where edition_id=$1 and user_id=$2",
      [f.edition, f.vlasta],
    );
    await assert.rejects(lookup(f.vlasta), /ACCESS_DENIED/);
    await assert.rejects(save(f.vlasta, f.vlasta), /ACCESS_DENIED/);
    assert.deepEqual(
      (
        await db.query(
          "select request_id, actor_id from svdt_finance.ledger_changes",
        )
      ).rows,
      [{ request_id: request, actor_id: f.vlasta }],
    );
  } finally {
    await db.close();
  }
});
