import { test } from "node:test";
import assert from "node:assert/strict";
import { freshDemo } from "../src/lib/demo";
import { partnerAuditSnapshot, statusLabel, statuses } from "../src/lib/model";
import {
  sortPartners,
  toggleSelection,
  matchesSelection,
  contactTerm,
  defaultPartnerStatuses,
  filterPartners,
  facetCounts,
  partnerDueOptions,
  partnerColumns,
} from "../src/lib/partner-list";
test("multi filters distinguish all, none, and any selected value", () => {
  assert.equal(matchesSelection(null, "x"), true);
  assert.equal(matchesSelection([], "x"), false);
  assert.equal(matchesSelection(["x", "y"], "y"), true);
  assert.deepEqual(toggleSelection(null, "x", ["x", "y"]), ["y"]);
  assert.equal(toggleSelection(["y"], "x", ["x", "y"]), null);
  assert.deepEqual(toggleSelection(["x"], "x", ["x", "y"]), []);
});
test("contact filters classify past today future and inactive dates", () => {
  const p = freshDemo().prospects[0];
  assert.equal(
    contactTerm(
      { ...p, status: "osloven", next_contact_on: "2027-01-01" },
      "2027-01-02",
    ),
    "overdue",
  );
  assert.equal(
    contactTerm(
      { ...p, status: "osloven", next_contact_on: "2027-01-02" },
      "2027-01-02",
    ),
    "today",
  );
  assert.equal(
    contactTerm(
      { ...p, status: "osloven", next_contact_on: "2027-01-03" },
      "2027-01-02",
    ),
    "upcoming",
  );
  assert.equal(
    contactTerm(
      { ...p, status: "zamítnut", next_contact_on: "2027-01-01" },
      "2027-01-02",
    ),
    "none",
  );
});
test("all15 columns sort without mutating source records and ties remain deterministic", () => {
  const d = freshDemo();
  d.prospects = d.prospects.filter((p) => p.edition_id === "2027");
  const before = structuredClone(d.prospects);
  for (const [column] of partnerColumns)
    for (const direction of ["asc", "desc"] as const) {
      const rows = sortPartners(d.prospects, d, { column, direction });
      assert.equal(rows.length, before.length);
      assert.deepEqual(d.prospects, before);
    }
  const asc = sortPartners(d.prospects, d, {
      column: "name",
      direction: "asc",
    }),
    desc = sortPartners(d.prospects, d, { column: "name", direction: "desc" });
  assert.deepEqual(
    desc.map((p) => p.id),
    asc.map((p) => p.id).reverse(),
  );
});
test("date sorting is chronological and unknown dates stay last in both directions", () => {
  const d = freshDemo();
  d.prospects = d.prospects.filter((p) => p.edition_id === "2027");
  d.prospects[0].next_contact_on = "2027-02-01";
  d.prospects[1].next_contact_on = "2027-01-01";
  d.prospects[2].next_contact_on = null;
  assert.deepEqual(
    sortPartners(d.prospects, d, {
      column: "next_contact",
      direction: "asc",
    }).map((p) => p.id),
    [d.prospects[1].id, d.prospects[0].id, d.prospects[2].id],
  );
  assert.deepEqual(
    sortPartners(d.prospects, d, {
      column: "next_contact",
      direction: "desc",
    }).map((p) => p.id),
    [d.prospects[0].id, d.prospects[1].id, d.prospects[2].id],
  );
});
test("historical CZK sorts numerically and unknown is never zero", () => {
  const d = freshDemo();
  d.prospects = d.prospects.filter((p) => p.edition_id === "2027");
  d.partnerHistory = d.prospects.map((p, i) => ({
    id: p.id,
    organization_id: p.organization_id,
    event_name: "SVDT",
    year: 2025,
    cash_amount_czk: [20, 100, null][i],
    fulfillment: "",
    position: "",
    source_ref: "synthetic",
  }));
  const sorted = () =>
    sortPartners(d.prospects, d, { column: "history", direction: "asc" }).map(
      (p) => p.id,
    );
  assert.deepEqual(
    sorted(),
    d.prospects.map((p) => p.id),
  );
  d.partnerHistory[0].cash_amount_czk = 0;
  assert.deepEqual(
    sorted(),
    d.prospects.map((p) => p.id),
  );
  assert.deepEqual(
    sortPartners(d.prospects, d, { column: "history", direction: "desc" }).map(
      (p) => p.id,
    ),
    [d.prospects[1].id, d.prospects[0].id, d.prospects[2].id],
  );
});

test("current amounts sort numerically and unavailable amounts stay last", () => {
  const data = freshDemo();
  const prospects = data.prospects.filter((p) => p.edition_id === "2027");
  const [first, second, hidden] = prospects;
  const amounts = Object.fromEntries(
    [first, second].map((p, i) => [
      p.id,
      {
        prospect_id: p.id,
        planned_minor: i === 0 ? 0 : 110,
        confirmed_minor: i === 0 ? 3200 : null,
        version: 1,
        can_write: false,
      },
    ]),
  );
  for (const direction of ["asc", "desc"] as const) {
    const list = sortPartners(
      prospects,
      data,
      { column: "estimate", direction },
      amounts,
    );
    assert.deepEqual(
      list.map((p) => p.id),
      direction === "asc"
        ? [first.id, second.id, hidden.id]
        : [second.id, first.id, hidden.id],
    );
    assert.equal(
      sortPartners(
        prospects,
        data,
        { column: "confirmed", direction },
        amounts,
      )[0].id,
      first.id,
    );
  }
});

test("visible Czech status labels drive sorting and rejected partners are hidden by default", () => {
  const d = freshDemo();
  const records = statuses.map((status, index) => ({
    ...d.prospects[0],
    id: String(index),
    status,
    next_contact_on: "2027-01-01",
  }));
  const sorted = sortPartners(records, d, {
    column: "status",
    direction: "asc",
  });
  assert.deepEqual(
    sorted.map((p) => statusLabel(p.status)),
    ["Neoslovený", "Odmítnutý", "Oslovený", "Potvrzeno", "Řeší se", "Uzavřeno"],
  );
  assert.equal(
    sorted.filter((p) => !matchesSelection(defaultPartnerStatuses, p.status))[0]
      .status,
    "zamítnut",
  );
  assert.equal(
    contactTerm(
      records.find((p) => p.status === "uzavřeno")!,
      "2027-01-02",
    ),
    "none",
  );
  assert.match(
    partnerAuditSnapshot({ prospect: { status: "neosloven" } }),
    /"status": "Neoslovený"/,
  );
});

test("deadline filters include the seventh Prague day across the clock change and count the same rows", () => {
  const data = freshDemo();
  const today = "2027-03-24";
  const records = [
    "2027-03-24",
    "2027-03-25",
    "2027-03-31",
    "2027-04-01",
    null,
  ].map((next_contact_on) => ({
    ...data.prospects[0],
    status: "osloven" as const,
    next_contact_on,
  }));
  const filters = { search: "", status: null, owner: null, due: null };
  const counts = facetCounts(records, data, filters, "due", today);
  for (const [label, expected] of [
    ["Dnes", [0]],
    ["Do 7 dní", [1, 2]],
    ["Později", [3]],
    ["Bez aktivního termínu", [4]],
  ] as const) {
    const value = partnerDueOptions.find((o) => o.label === label)?.value;
    assert.ok(value);
    assert.equal(counts[value], expected.length);
    assert.deepEqual(
      filterPartners(records, data, { ...filters, due: [value] }, today),
      expected.map((i) => records[i]),
    );
  }
});
