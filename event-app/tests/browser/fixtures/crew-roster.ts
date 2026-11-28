/** Synthetic UI contract only; never reads personnel files or a live project. */
import { expect, type Page, type Route } from "@playwright/test";
import { operationsFixture, ed, otherEd, uid } from "./operations";
import {
  emptyCrewEntry,
  type CrewEntry,
  type CrewCategory,
  type CrewCompensation,
} from "../../../src/lib/crew-model";
export { ed, otherEd, uid };
export const registration = uid(201),
  vip = uid(202),
  track = uid(203);
export const eva = uid(301),
  petr = uid(302);
export const sheet = (page: Page) => page.locator(".crew-sheet");
export const detail = (page: Page) => page.locator(".crew-detail");
export const group = (page: Page, name: string) =>
  sheet(page)
    .locator(".crew-group-row")
    .filter({
      has: page.getByRole("button", { name: new RegExp(`^${name} \\(`) }),
    });
export const person = (page: Page, name = "Eva Zkušební") =>
  sheet(page).getByRole("button", { name, exact: true });
export const nameField = (page: Page) =>
  detail(page).getByRole("textbox", { name: "Jméno", exact: true });
export const rosterSave = (page: Page) =>
  detail(page).getByRole("button", { name: "Uložit", exact: true }).click();
export const saved = (page: Page) =>
  expect(page.locator(".crew-notice")).toHaveText("Uloženo.");
export async function openPerson(
  page: Page,
  name = "Eva Zkušební",
  category = "Registrace",
) {
  const button = group(page, category).getByRole("button");
  if ((await button.getAttribute("aria-expanded")) !== "true")
    await button.click();
  await person(page, name).click();
  await expect(nameField(page)).toHaveValue(name);
}
export async function crewFixture(
  page: Page,
  options: { role?: string; finance?: boolean } = {},
) {
  const base = await operationsFixture(page, options);
  const state = {
    categories: [] as CrewCategory[],
    entries: [] as CrewEntry[],
    compensation: [] as CrewCompensation[],
    failTable: "",
    commits: 0,
    write: null as ((route: Route, body: any) => Promise<void>) | null,
    cache: new Map<string, { fingerprint: string; response: unknown }>(),
  };
  for (const [id, name, color, count] of [
    [registration, "Registrace", "cat-0", 2],
    [vip, "VIP", "cat-1", 1],
    [track, "Trať", "cat-2", 4],
    [uid(204), "Zázemí", "cat-3", null],
  ] as const)
    state.categories.push({
      id,
      edition_id: ed,
      name,
      color,
      required_count: count,
      required_term: count === null ? "" : "SO",
      version: 1,
    });
  state.categories.push({
    id: uid(801),
    edition_id: otherEd,
    name: "Registrace2026",
    color: "cat-0",
    required_count: null,
    required_term: "",
    version: 1,
  });
  function row(
    id: string,
    category_id: string,
    name: string,
    extra: Partial<CrewEntry> = {},
  ): CrewEntry {
    return {
      ...emptyCrewEntry(category_id),
      kind: "person",
      id,
      edition_id: ed,
      name,
      position: "Evidence crew",
      owner_label: "Organizátor fixture",
      email: "private-crew@example.invalid",
      phone: "+420 000 123 456",
      friday: "08:00–16:00",
      saturday: "07:00–18:00",
      version: 1,
      ...extra,
    };
  }
  state.entries.push(
    row(eva, registration, "Eva Zkušební", {
      status: "confirmed",
      term: "SO",
      person_id: uid(701),
      linked_user_id: uid(1),
    }),
    row(petr, registration, "Petr Testovací", {
      status: "contacted",
      person_id: uid(702),
    }),
    row(uid(303), vip, "VIP odmítnutý", { status: "declined" }),
    row(uid(304), track, "Syntetická traťová skupina", {
      kind: "group",
      status: "confirmed",
      term: "SO",
    }),
    row(uid(305), registration, "Archivovaná posila", { archived: true }),
    row(uid(901), uid(801), "Historická crew2026", {
      edition_id: otherEd,
      status: "confirmed",
      term: "SO2026",
      friday: "HIST2026 PÁ",
      saturday: "HIST2026 SO",
    }),
  );
  for (const [roster_id, agreed] of [
    [eva, null],
    [petr, 0],
  ] as const)
    state.compensation.push({
      roster_id,
      edition_id: ed,
      estimate: null,
      agreed,
      total: null,
      paid: 0,
      barter: "SOUKROMÝ BARTER FIXTURE",
      merch: "SOUKROMÝ MERCH FIXTURE",
      version: 1,
    });
  function commit(body: any) {
    const key = JSON.stringify([body.e, base.state.user, body.request_id]);
    const fingerprint = JSON.stringify([body.e, body.k, body.p]);
    const cached = state.cache.get(key);
    if (cached) {
      if (cached.fingerprint !== fingerprint)
        throw Error("CREW_REQUEST_REUSED");
      return cached.response;
    }
    const rows: any[] =
      body.k === "roster"
        ? state.entries
        : body.k === "category"
          ? state.categories
          : state.compensation;
    const keyName = body.k === "compensation" ? "roster_id" : "id";
    const at = rows.findIndex(
      (r) => r.edition_id === body.e && r[keyName] === body.p.id,
    );
    if ((at >= 0 ? rows[at].version : 0) !== body.p.version)
      throw Error("CREW_VERSION_CONFLICT");
    const next = {
      ...(at >= 0 ? rows[at] : {}),
      ...body.p,
      [keyName]: body.p.id,
      edition_id: body.e,
      version: body.p.version + 1,
    };
    if (at >= 0) rows[at] = next;
    else rows.push(next);
    const response = { id: body.p.id, version: next.version };
    state.cache.set(key, { fingerprint, response });
    state.commits++;
    return response;
  }
  base.state.read = async (route, name, edition) => {
    if (name === "crew_write") {
      const body = route.request().postDataJSON();
      if (state.write) await state.write(route, body);
      else
        try {
          await route.fulfill({ json: commit(body) });
        } catch (error) {
          await route.fulfill({
            status: 409,
            json: {
              code: "40001",
              message:
                error instanceof Error
                  ? error.message
                  : "CREW_VERSION_CONFLICT",
            },
          });
        }
      return true;
    }
    if (name === state.failTable) {
      await route.fulfill({
        status: 503,
        headers: { "Retry-After": "0" },
        json: { message: "PRIVATE SYNTHETIC OUTAGE" },
      });
      return true;
    }
    if (name === "editions") {
      await route.fulfill({
        json: [
          { id: ed, year: 2027, name: "SVDT2027 fixture", archived: false },
          { id: otherEd, year: 2026, name: "SVDT2026 fixture", archived: true },
        ],
      });
      return true;
    }
    const tables: Record<string, any[]> = {
      crew_categories: state.categories,
      crew_roster: state.entries,
      crew_compensation: state.compensation,
    };
    if (!(name in tables)) return false;
    const query = Object.fromEntries(
      new URL(route.request().url()).searchParams,
    );
    const rows = tables[name].filter((r) => r.edition_id === edition);
    const offset = Number(query.offset ?? 0),
      limit = Number(query.limit ?? 500);
    await route.fulfill({ json: rows.slice(offset, offset + limit) });
    return true;
  };
  async function ready(target = page) {
    await expect(
      target.getByRole("button", { name: "Lidi a crew", exact: true }),
    ).toBeVisible();
    await target
      .getByRole("button", { name: "Lidi a crew", exact: true })
      .click();
    await expect(sheet(target).locator(".crew-group-row")).toHaveCount(4);
    await expect(
      target.getByRole("status").filter({ hasText: "Načítání…" }),
    ).toHaveCount(0);
  }
  await page.reload();
  await ready();
  return {
    base,
    state,
    commit,
    ready,
    writes: () => base.state.calls.filter((c) => c.name === "crew_write"),
  };
}
