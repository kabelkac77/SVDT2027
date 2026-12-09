import { test } from "node:test";
import assert from "node:assert/strict";
import { freshDemo, readDemo } from "../src/lib/demo";
import {
  historicalAmount,
  message,
  PartnerHistoricalRecord,
} from "../src/lib/model";

test("historical totals distinguish unknown, zero and overlapping source rows", () => {
  const row: PartnerHistoricalRecord = {
    id: "h1",
    organization_id: "o1",
    event_name: "SVDT",
    year: 2025,
    cash_amount_czk: null,
    fulfillment: "",
    position: "",
    source_ref: "fixture:1",
  };
  assert.equal(historicalAmount([]), null);
  assert.equal(historicalAmount([row]), null);
  assert.equal(historicalAmount([{ ...row, cash_amount_czk: 0 }]), 0);
  assert.equal(historicalAmount([{ ...row, cash_amount_czk: 1234 }]), 1234);
  assert.equal(
    historicalAmount([row, { ...row, id: "h2", cash_amount_czk: 1234 }]),
    null,
  );
});

test("owner change rejection points to the edition admin before generic 42501", () => {
  const text = message({
    message: "PARTNER_OWNER_ADMIN_REQUIRED",
    code: "42501",
  });
  assert.match(text, /správce ročníku/);
  assert.doesNotMatch(text, /finanč|oprávnění/i);
  assert.notEqual(text, message({ message: "jiné", code: "42501" }));
  assert.equal(
    message({ message: "jiné", code: "42501" }),
    "K této změně nemáš oprávnění. Obnov data nebo kontaktuj správce.",
  );
  assert.equal(
    message({ message: "ACCESS_DENIED" }),
    "K této změně nemáš oprávnění. Obnov data nebo kontaktuj správce.",
  );
});

test("existing demo storage gains history without resetting users' edits", () => {
  const data = freshDemo();
  const { partnerHistory: _, ...old } = data;
  old.prospects[0].internal_note = "Retained fixture edit";
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => JSON.stringify(old) },
  });
  try {
    assert.deepEqual(readDemo().partnerHistory, []);
    assert.equal(
      readDemo().prospects[0].internal_note,
      "Retained fixture edit",
    );
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
