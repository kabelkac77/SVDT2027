import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { loadData } from "../src/lib/backend";
import { readPartnerAmounts } from "../src/lib/partner-amounts";
import { readPartnerInvoices } from "../src/lib/partner-invoices";
import { readLedger } from "../src/lib/partner-ledger";
import { readPartnerPages } from "../src/lib/partner-pages";

const url = "https://fixture.invalid";
const key = "sb_publishable_test_fixture";
const edition = "test-edition";
const ids = Array.from({ length: 501 }, (_, i) => String(i).padStart(3, "0"));
const firms = ids.map((id) => ({ id, name: "Firma " + id }));
const finance = ids.map((prospect_id, i) => ({
  prospect_id,
  confirmed_minor: i === 0 ? 0 : i === 500 ? null : i,
  planned_minor: null,
  invoice_id: null,
  can_write: true,
  version: 1,
}));

function client(fetch: typeof globalThis.fetch) {
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { fetch },
  });
}

function page(rows: unknown[], from: number, total: number | "*" | null) {
  const range = rows.length ? `${from}-${from + rows.length - 1}` : "*";
  return Response.json(rows, {
    headers: total === null ? {} : { "Content-Range": `${range}/${total}` },
    status: typeof total === "number" && from + rows.length < total ? 206 : 200,
  });
}

function request(input: RequestInfo | URL, init?: RequestInit) {
  const { origin, pathname, searchParams } = new URL(String(input));
  assert.equal(origin, url);
  assert.match(new Headers(init?.headers).get("prefer") ?? "", /count=exact/);
  const from = Number(searchParams.get("offset"));
  assert.equal(searchParams.get("limit"), "500");
  return {
    source: pathname.split("/").at(-1)!,
    from,
    order: searchParams.get("order"),
  };
}

test("základní tabulky načtou celé firmy a členství se stejným účtem ve více ročnících", async (t) => {
  const members = [
    { edition_id: "2026", user_id: "a" },
    { edition_id: "2027", user_id: "a" },
    { edition_id: "2027", user_id: "b" },
  ];
  const offsets: Record<string, number[]> = {};
  let interrupted = false;
  const previous = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = previous;
  });
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl;
    if (previousKey === undefined)
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = previousKey;
  });
  process.env.NEXT_PUBLIC_SUPABASE_URL = url;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key;
  globalThis.fetch = async (input, init) => {
    const { source, from, order } = request(input, init);
    const membership = source === "edition_members";
    assert.equal(order, membership ? "edition_id.asc,user_id.asc" : "id.asc");
    (offsets[source] ??= []).push(from);
    if (interrupted && source === "partner_prospects" && from > 0)
      return Response.json({ code: "42501" }, { status: 403 });
    const rows = membership
      ? members
      : ["partner_prospects", "organizations"].includes(source)
        ? firms
        : [];
    const size = membership ? 1 : 250;
    return page(
      rows.slice(from, from + size),
      from,
      source === "organizations" ? null : rows.length,
    );
  };

  const data = await loadData();
  assert.deepEqual(
    data.organizations.map((row) => row.id),
    ids,
  );
  assert.deepEqual(
    data.prospects.map((row) => row.id),
    ids,
  );
  assert.deepEqual(data.members, members);
  assert.deepEqual(offsets.organizations, [0, 250, 500, 501]);
  assert.deepEqual(offsets.partner_prospects, [0, 250, 500]);
  assert.deepEqual(offsets.edition_members, [0, 1, 2]);
  interrupted = true;
  await assert.rejects(loadData(), /nepodařilo načíst celé/);
});

for (const total of [501, null, "*"] as const) {
  test(`finanční čtení při limitu 250, počet ${total ?? "chybí"}`, async () => {
    const offsets: Record<string, number[]> = {};
    const db = client(async (input, init) => {
      const { source, from, order } = request(input, init);
      assert.equal(
        order,
        source === "partner_invoices"
          ? "prospect_id.asc,issued_on.desc.nullslast,invoice_id.asc"
          : "prospect_id.asc",
      );
      (offsets[source] ??= []).push(from);
      return page(finance.slice(from, from + 250), from, total);
    });
    const amounts = await readPartnerAmounts(db, edition);
    const invoices = await readPartnerInvoices(db, edition);
    const ledger = await readLedger(db, edition);
    for (const result of [amounts, invoices, ledger]) {
      assert.ok(result);
      assert.deepEqual(Object.keys(result).sort(), ids);
    }
    assert.equal(amounts?.["000"].confirmed_minor, 0);
    assert.equal(amounts?.["500"].confirmed_minor, null);
    assert.deepEqual(invoices?.["500"].documents, []);
    for (const offsetsForSource of Object.values(offsets))
      assert.deepEqual(
        offsetsForSource,
        total === 501 ? [0, 250, 500] : [0, 250, 500, 501],
      );
  });
}

test("dvě faktury stejného partnera přes hranici stránky zůstanou v jedné skupině", async () => {
  const documents = ["a", "b"].map((invoice_id) => ({
    ...finance[0],
    invoice_id,
  }));
  const db = client(async (input, init) => {
    const { from } = request(input, init);
    return page(documents.slice(from, from + 1), from, null);
  });
  const result = await readPartnerInvoices(db, edition);
  assert.deepEqual(
    result?.["000"].documents.map((doc) => doc.invoice_id),
    ["a", "b"],
  );
});

test("výpadek, zamítnutí nebo rozpor na další stránce nikdy nevrátí část přehledu", async () => {
  for (const next of [
    () => Response.json({ message: "Fiktivní výpadek" }, { status: 503 }),
    () => page([finance[0]], 1, 2),
    () => page([finance[1]], 1, 3),
    () => page([], 1, 2),
    () => page([finance[1], finance[2]], 1, 2),
  ]) {
    const db = client(async (input, init) => {
      const { from } = request(input, init);
      assert.ok(from <= 1);
      return from === 0 ? page([finance[0]], 0, 2) : next();
    });
    for (const read of [readPartnerAmounts, readPartnerInvoices, readLedger])
      assert.equal(await read(db, edition), null);
  }
});

test("odebrání přístupu na libovolné stránce faktur a pohybů zahodí celý výsledek", async () => {
  for (const deniedAt of [0, 1]) {
    const db = client(async (input, init) => {
      const { from } = request(input, init);
      return from === deniedAt
        ? Response.json({ code: "42501" }, { status: 403 })
        : page([finance[0]], 0, 2);
    });
    assert.deepEqual(await readPartnerInvoices(db, edition), {});
    assert.deepEqual(await readLedger(db, edition), {});
    assert.equal(await readPartnerAmounts(db, edition), null);
  }
});

test("opakovaný obsah bez počtu a nekonečný proud nových ID mají konečný počet dotazů", async () => {
  let calls = 0;
  const db = client(async () => {
    calls++;
    return Response.json([finance[0]]);
  });
  assert.equal(await readPartnerAmounts(db, edition), null);
  assert.equal(calls, 2);
  calls = 0;
  const rows = await readPartnerPages<{ id: string }>(
    async () => {
      assert.ok(++calls <= 1000);
      return {
        data: [{ id: String(calls) }],
        count: null,
        error: null,
        status: 200,
      };
    },
    (row) => row.id,
  );
  assert.equal(rows, null);
  assert.equal(calls, 1000);
});
