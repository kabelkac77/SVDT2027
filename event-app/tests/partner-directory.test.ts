import { describe, it } from "node:test";
import { expect } from "@playwright/test";
import {
  canApply,
  cooperationOptions,
  describeYear,
  directoryStatusLabel,
  entryKey,
  filterEntries,
  formatHalere,
  isSelectable,
  isToReview,
  keepOnly,
  lastCooperationYear,
  planAction,
  pruneStale,
  selectVisible,
  selectedEntries,
  sortedYears,
  toggleSelection,
  uniqueEntries,
  type DirectoryEntry,
  type DirectoryYear,
} from "../src/lib/partner-directory";

// Pouze fiktivní data.
const NBSP = String.fromCharCode(160);

function year(
  partial: Partial<DirectoryYear> & { year: number },
): DirectoryYear {
  return {
    category: "",
    status: "",
    cooperation: false,
    source: "edition",
    finance: true,
    cash: null,
    barter: [],
    note: "",
    fulfillment: "",
    ...partial,
  };
}

function entry(
  partial: Partial<DirectoryEntry> & { id: string },
): DirectoryEntry {
  return {
    name: `Fiktivní firma ${partial.id}`,
    registration: "",
    prospect: null,
    status: "",
    decision: "review",
    version: 1,
    owner: null,
    years: [],
    ...partial,
  };
}

const owners = [{ user_id: "owner-a", display_name: "Testovací owner A" }];
const all = { view: "all" as const, query: "", cooperation: "all" };

describe("adresář", () => {
  it("ukáže každou firmu právě jednou a řadí česky", () => {
    const list = uniqueEntries([
      entry({ id: "b", name: "Čokoláda Test" }),
      entry({ id: "a", name: "Cukrárna Test" }),
      entry({ id: "b", name: "Duplicitní Test" }),
    ]);
    expect(list.map((e) => e.id)).toEqual(["a", "b"]);
    expect(list[1].name).toBe("Čokoláda Test");
  });

  it("K projití jsou jen firmy bez prospectu s rozhodnutím review", () => {
    const list = [
      entry({ id: "a" }),
      entry({ id: "b", prospect: "p-b", status: "osloven" }),
      entry({ id: "c", decision: "skip" }),
      entry({ id: "d", decision: "blocked" }),
    ];
    expect(list.filter(isToReview).map((e) => e.id)).toEqual(["a"]);
    expect(
      filterEntries(list, { ...all, view: "review" }).map((e) => e.id),
    ).toEqual(["a"]);
  });

  it("hledá bez diakritiky v názvu i IČO", () => {
    const list = [
      entry({
        id: "a",
        name: "Žluťoučký kůň Test s.r.o.",
        registration: "12345678",
      }),
      entry({ id: "b", name: "Jiná firma" }),
    ];
    expect(
      filterEntries(list, { ...all, query: "zlutoucky" }).map((e) => e.id),
    ).toEqual(["a"]);
    expect(
      filterEntries(list, { ...all, query: "KUN" }).map((e) => e.id),
    ).toEqual(["a"]);
    expect(
      filterEntries(list, { ...all, query: "12345678" }).map((e) => e.id),
    ).toEqual(["a"]);
  });

  it("filtruje poslední spolupráci včetně starších a bez záznamu", () => {
    const list = [
      entry({ id: "e1", years: [year({ year: 2026, cooperation: true })] }),
      entry({
        id: "e2",
        years: [
          year({ year: 2025, cooperation: true }),
          year({ year: 2026, status: "neosloven" }),
        ],
      }),
      entry({ id: "e3", years: [year({ year: 2024, cooperation: true })] }),
      entry({
        id: "e4",
        years: [year({ year: 2019, cooperation: true, source: "legacy" })],
      }),
      entry({ id: "e5", years: [year({ year: 2026, status: "neosloven" })] }),
    ];
    expect(lastCooperationYear(list[1].years)).toBe(2025);
    expect(lastCooperationYear(list[4].years)).toBeNull();
    expect(cooperationOptions(list).map((o) => o.value)).toEqual([
      "all",
      "y:2026",
      "y:2025",
      "y:2024",
      "lt:2024",
      "none",
      "record:2026",
      "record:2025",
      "record:2024",
      "record:2019",
    ]);
    const ids = (cooperation: string) =>
      filterEntries(list, { ...all, cooperation }).map((e) => e.id);
    expect(ids("y:2025")).toEqual(["e2"]);
    expect(ids("lt:2024")).toEqual(["e4"]);
    expect(ids("none")).toEqual(["e5"]);
    expect(ids("all")).toHaveLength(5);
  });
});

describe("historie", () => {
  it("řadí roky od nejnovějšího", () => {
    const years = sortedYears([
      year({ year: 2021, source: "legacy" }),
      year({ year: 2026 }),
      year({ year: 2023 }),
    ]);
    expect(years.map((y) => y.year)).toEqual([2026, 2023, 2021]);
  });

  it("používá popisky stavů a neodvozuje spolupráci z kandidatury", () => {
    expect(directoryStatusLabel("neosloven")).toBe("Neoslovený");
    expect(directoryStatusLabel("")).toBe("Neznámý");
    expect(directoryStatusLabel("potvrzen")).toBe("Potvrzeno");
    const view = describeYear(year({ year: 2026, status: "neosloven" }));
    expect(view.status).toBe("Neoslovený");
    expect(view.cooperationText).toBe("Spolupráce nedoložena");
    expect(view.category).toBe("Bez kategorie");
  });

  it("formátuje haléře bez sčítání a odliší nulu od chybějící částky", () => {
    expect(formatHalere("0")).toBe(`0,00${NBSP}Kč`);
    expect(formatHalere("-0")).toBe(`0,00${NBSP}Kč`);
    expect(formatHalere("5")).toBe(`0,05${NBSP}Kč`);
    expect(formatHalere("-12345")).toBe(`−123,45${NBSP}Kč`);
    expect(formatHalere("1234567")).toBe(`12${NBSP}345,67${NBSP}Kč`);
    expect(formatHalere("123456789012345678")).toBe(
      `1${NBSP}234${NBSP}567${NBSP}890${NBSP}123${NBSP}456,78${NBSP}Kč`,
    );
    expect(formatHalere("12.5")).toBeNull();
    expect(describeYear(year({ year: 2026, cash: null })).cash).toBe(
      "Bez částky",
    );
    expect(describeYear(year({ year: 2026, cash: "x" })).cash).toBe(
      "Neplatná částka",
    );
  });

  it("označí starší podklad a barter bez ocenění", () => {
    const view = describeYear(
      year({
        year: 2020,
        source: "legacy",
        cooperation: true,
        cash: "0",
        category: "Generální",
        barter: [
          { note: "Fiktivní občerstvení", amount: null },
          { note: "Fiktivní tisk", amount: "0" },
        ],
        note: "Testovací poznámka",
        fulfillment: "Logo na webu",
      }),
    );
    expect(view.sourceLabel).toBe("Starší podklad");
    expect(view.cashLabel).toBe("Částka z podkladu (platba neověřena)");
    expect(view.cash).toBe(`0,00${NBSP}Kč`);
    expect(view.barter).toEqual([
      { note: "Fiktivní občerstvení", amount: "Bez ocenění" },
      { note: "Fiktivní tisk", amount: `0,00${NBSP}Kč` },
    ]);
    expect(view.cooperationText).toBe("Spolupráce");
    expect(view.note).toBe("Testovací poznámka");
    expect(view.fulfillment).toBe("Logo na webu");
  });

  it("při finance=false nezobrazí částky", () => {
    const view = describeYear(
      year({
        year: 2025,
        finance: false,
        cash: "100000",
        barter: [{ note: "Fiktivní služba", amount: "5000" }],
      }),
    );
    expect(view.cash).toBeNull();
    expect(view.barter).toEqual([{ note: "Fiktivní služba", amount: null }]);
  });
});

describe("výběr", () => {
  const a = entry({ id: "a" });
  const b = entry({ id: "b", prospect: "p-b", status: "osloven" });
  const c = entry({ id: "c", decision: "blocked" });
  const d = entry({ id: "d", decision: "skip" });
  const list = [a, b, c, d];
  const allIds = new Set(list.map((e) => e.id));

  it("vybírá jen viditelné firmy, se kterými lze něco udělat", () => {
    expect([...selectVisible(new Map(), list, false).keys()]).toEqual([
      "a",
      "d",
    ]);
    expect([...selectVisible(new Map(), list, true).keys()]).toEqual([
      "a",
      "c",
      "d",
    ]);
    expect(isSelectable(b, true)).toBe(false);
  });

  it("přepíná a ruší výběr", () => {
    const one = toggleSelection(new Map(), a);
    expect(one.get("a")).toBe(entryKey(a));
    expect(toggleSelection(one, a).size).toBe(0);
  });

  it("skryté filtrem neaplikuje a po změně filtru je odebere", () => {
    const sel = selectVisible(new Map(), list, false);
    expect(selectedEntries(sel, list, new Set(["a"])).map((e) => e.id)).toEqual(
      ["a"],
    );
    const kept = keepOnly(sel, new Set(["a"]));
    expect(kept.removed).toBe(1);
    expect([...kept.selection.keys()]).toEqual(["a"]);
  });

  it("při změně verze nebo stavu neaplikuje starý výběr", () => {
    const sel = selectVisible(new Map(), list, false);
    const newer = [
      { ...a, version: 2 },
      b,
      c,
      { ...d, decision: "review" as const },
    ];
    expect(selectedEntries(sel, newer, allIds)).toEqual([]);
    const pruned = pruneStale(sel, newer);
    expect(pruned.removed).toBe(2);
    expect(pruned.selection.size).toBe(0);
    const withProspect = [
      { ...a, prospect: "p-a", status: "neosloven" },
      b,
      c,
      d,
    ];
    expect(selectedEntries(sel, withProspect, allIds).map((e) => e.id)).toEqual(
      ["d"],
    );
  });
});

describe("akce", () => {
  const a = entry({ id: "a", owner: "owner-x" });
  const b = entry({ id: "b", prospect: "p-b", status: "potvrzen" });
  const c = entry({ id: "c", decision: "blocked" });
  const d = entry({ id: "d", decision: "skip" });

  it("hlídá oprávnění a stav", () => {
    expect(canApply("add", b, true)).toBe(false);
    expect(canApply("add", c, true)).toBe(false);
    expect(canApply("add", d, false)).toBe(true);
    expect(canApply("skip", d, false)).toBe(false);
    expect(canApply("skip", a, false)).toBe(true);
    expect(canApply("block", a, false)).toBe(false);
    expect(canApply("block", a, true)).toBe(true);
    expect(canApply("review", c, false)).toBe(false);
    expect(canApply("review", c, true)).toBe(true);
    expect(canApply("review", d, false)).toBe(true);
  });

  it("zachová ownera firmy a fallback vyžaduje jen u firem bez ownera", () => {
    const missing = planAction("add", [a, d], {
      admin: false,
      owners,
      fallback: "",
    });
    expect(missing.needsOwner).toBe(true);
    expect(missing.ready).toBe(false);

    const unknown = planAction("add", [a, d], {
      admin: false,
      owners,
      fallback: "cizi",
    });
    expect(unknown.ready).toBe(false);

    const ok = planAction("add", [a, d], {
      admin: false,
      owners,
      fallback: "owner-a",
    });
    expect(ok.ready).toBe(true);
    expect(ok.fallback).toBe("owner-a");
    expect(ok.entries[0].owner).toBe("owner-x");

    const own = planAction("add", [a], {
      admin: false,
      owners,
      fallback: "owner-a",
    });
    expect(own.needsOwner).toBe(false);
    expect(own.fallback).toBe("");
    expect(own.ready).toBe(true);
  });

  it("vynechá nepovolené firmy a blokaci povolí jen adminovi", () => {
    const add = planAction("add", [a, b, c], {
      admin: true,
      owners,
      fallback: "",
    });
    expect(add.entries.map((e) => e.id)).toEqual(["a"]);
    expect(add.skipped).toBe(2);
    expect(
      planAction("block", [a], { admin: false, owners, fallback: "" }).ready,
    ).toBe(false);
    expect(
      planAction("block", [a], { admin: true, owners, fallback: "" }).ready,
    ).toBe(true);
  });
});
