/** Synthetic HTTP contract fixture, never connects to or proves a live project. */
import { expect, type Page, type Route } from "@playwright/test";
import {
  newTask,
  newZone,
  newRegistration,
  type OperationTask,
} from "../../../src/lib/operations-model";
import { emptyCrewEntry } from "../../../src/lib/crew-model";

export const uid = (n: number) =>
  `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
export const ed = uid(101),
  otherEd = uid(102),
  own = uid(301),
  other = uid(302);
export const taskId = uid(501),
  zoneId = uid(401),
  riderId = uid(601);
export type RpcCall = {
  name: string;
  body: any;
  query: Record<string, string>;
};
export type Handler = (route: Route, body: any) => Promise<void>;
export function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((r) => {
    release = r;
  });
  return { promise, release };
}
export function token(id: string) {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600, role: "authenticated", session_id: "synthetic-operations" })}.test`;
}

export async function operationsFixture(
  page: Page,
  options: {
    role?: string;
    registration?: boolean;
    finance?: boolean;
    strictVersions?: boolean;
  } = {},
) {
  const state = {
    user: uid(1),
    role: options.role ?? "admin",
    registration:
      options.registration ??
      (options.role === undefined || options.role === "admin"),
    finance: options.finance ?? false,
    archived: false,
    denied: false,
    failTable: "",
    strictVersions: options.strictVersions ?? false,
    wide: false,
    read: null as
      | ((route: Route, name: string, edition: string) => Promise<boolean>)
      | null,
    write: null as Handler | null,
    calls: [] as RpcCall[],
    commits: 0,
    tasks: [] as OperationTask[],
    zones: [] as any[],
    registrations: [] as any[],
    grants: [] as any[],
    cache: new Map<string, { body: string; response: unknown }>(),
  };
  for (const edition_id of [ed, otherEd]) {
    const tag = edition_id === ed ? "" : "2028 · ";
    state.zones.push(
      {
        ...newZone(edition_id, zoneId),
        name: tag + "Zóna registrací",
        instructions: "Dostav se k označenému stanu.",
        leader_roster_id: other,
        contact_name: "Zveřejněný pracovní kontakt",
        contact_phone: "+420 000 000 111",
        map_x: 0,
        map_y: 40,
        version: 1,
      },
      {
        ...newZone(edition_id, uid(402)),
        name: tag + "Zóna bez umístění",
        version: 1,
      },
    );
    state.tasks.push(
      {
        ...newTask(edition_id, taskId),
        title: tag + "Připravit registrace",
        description: "Připrav stůl a seznamy.",
        assignee_roster_id: own,
        zone_id: zoneId,
        starts_at: "2027-10-29T08:30:00",
        ends_at: "2027-10-29T09:00:00",
        due_at: "2027-10-29T09:15:00",
        version: 1,
      },
      {
        ...newTask(edition_id, uid(502)),
        title: tag + "Cizí úkol",
        assignee_roster_id: other,
        starts_at: "2027-10-29T12:00:00",
        version: 1,
      },
      {
        ...newTask(edition_id, uid(503)),
        title: tag + "Úkol bez termínu",
        version: 1,
      },
      {
        ...newTask(edition_id, uid(504)),
        title: tag + "Archivovaný úkol",
        archived: true,
        version: 1,
      },
      {
        ...newTask(edition_id, uid(505)),
        title: tag + "Zrušený úkol",
        status: "cancelled",
        version: 1,
      },
    );
    state.registrations.push(
      {
        ...newRegistration(edition_id, riderId),
        full_name: tag + "Zkušební závodník neznámá úhrada",
        email: "rider-private@example.invalid",
        phone: "+420 000 999 111",
        status: "confirmed",
        fee_due: null,
        fee_paid: 0,
        version: 1,
      },
      {
        ...newRegistration(edition_id, uid(602)),
        full_name: tag + "Zkušební závodník zdarma",
        fee_due: 0,
        fee_paid: 0,
        version: 1,
      },
      {
        ...newRegistration(edition_id, uid(603)),
        full_name: tag + "Zkušební závodník částečně",
        fee_due: 50000,
        fee_paid: 20000,
        version: 1,
      },
      {
        ...newRegistration(edition_id, uid(604)),
        full_name: tag + "Zkušební závodník přeplatek",
        fee_due: 50000,
        fee_paid: 60000,
        version: 1,
      },
    );
    state.grants.push({
      edition_id,
      user_id: uid(1),
      can_registration: true,
      version: 1,
    });
  }

  function commit(body: any) {
    const key = JSON.stringify([body.e, state.user, body.request_id]),
      fingerprint = JSON.stringify([body.e, body.k, body.p]);
    const cached = state.cache.get(key);
    if (cached) {
      if (cached.body !== fingerprint) throw Error("SYNTHETIC_REQUEST_REUSED");
      return cached.response;
    }
    const table =
      body.k === "task"
        ? state.tasks
        : body.k === "zone"
          ? state.zones
          : body.k === "registration"
            ? state.registrations
            : state.grants;
    const keyName = body.k === "registration_grant" ? "user_id" : "id";
    const at = table.findIndex(
      (item) => item.edition_id === body.e && item[keyName] === body.p[keyName],
    );
    if (
      state.strictVersions &&
      (at >= 0 ? table[at].version : 0) !== body.p.version
    )
      throw Error("SYNTHETIC_VERSION_CONFLICT");
    const saved = {
      ...(at >= 0 ? table[at] : {}),
      ...body.p,
      edition_id: body.e,
      version: body.p.version + 1,
    };
    if (at >= 0) (table as any[])[at] = saved;
    else (table as any[]).push(saved);
    const response = {
      id: saved.id,
      user_id: saved.user_id,
      version: saved.version,
    };
    state.cache.set(key, { body: fingerprint, response });
    state.commits++;
    return response;
  }
  async function respondWrite(route: Route, body: any) {
    if (state.denied)
      return route.fulfill({
        status: 403,
        json: { code: "42501", message: "OPERATIONS_ACCESS_DENIED" },
      });
    try {
      const response = commit(body);
      await route.fulfill({ json: response });
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== "SYNTHETIC_VERSION_CONFLICT"
      )
        throw error;
      await route.fulfill({
        status: 409,
        json: { code: "40001", message: "OPERATIONS_VERSION_CONFLICT" },
      });
    }
  }
  const api = { state, commit, respondWrite };
  await page.context().route("**/auth/v1/**", (route) => {
    if (route.request().url().includes("/logout")) {
      state.calls.push({ name: "logout", body: {}, query: {} });
      return route.fulfill({ json: {} });
    }
    if (route.request().url().includes("/settings"))
      return route.fulfill({ json: { external: {} } });
    return route.fulfill({
      json: {
        id: state.user,
        aud: "authenticated",
        role: "authenticated",
        email: `ops-${state.user.slice(-1)}@example.invalid`,
        app_metadata: {},
        user_metadata: {},
        created_at: "2026-01-01T00:00:00Z",
      },
    });
  });
  await page.context().route("**/rest/v1/**", async (route) => {
    const url = new URL(route.request().url()),
      name = url.pathname.split("/").at(-1)!;
    const body = route.request().postDataJSON() ?? {},
      query = Object.fromEntries(url.searchParams);
    state.calls.push({ name, body, query });
    if (name === "crew_role")
      return route.fulfill({
        json: state.denied || state.role === "viewer" ? null : state.role,
      });
    if (name === "crew_finance") return route.fulfill({ json: state.finance });
    if (name === "operations_registration_access")
      return route.fulfill({ json: state.registration });
    if (name === "operations_write") {
      if (state.write) return state.write(route, body);
      return respondWrite(route, body);
    }
    const edition = query.edition_id?.replace("eq.", "") ?? ed;
    if (state.read && (await state.read(route, name, edition))) return;
    if (state.failTable === name)
      return route.fulfill({
        status: 503,
        json: { message: "PRIVATE SYNTHETIC READ FAILURE" },
      });
    const category = {
      id: uid(201),
      edition_id: edition,
      name: "Registrace crew",
      color: "cat-0",
      required_count: null,
      required_term: "",
      version: 1,
    };
    const crewEntry = (id: string, label: string, linked: string) => ({
      ...emptyCrewEntry(category.id),
      id,
      edition_id: edition,
      name: label,
      linked_user_id: linked,
      position: "Služba u registrací",
      term: "Pátek a sobota",
      friday: "08:00–16:00",
      saturday: "07:00–18:00",
      phone: "+420 000 777 999",
      version: 1,
    });
    const tables: Record<string, any[]> = {
      editions: [
        {
          id: ed,
          year: 2027,
          name: "SVDT2027 fixture",
          archived: state.archived,
        },
        { id: otherEd, year: 2028, name: "SVDT2028 fixture", archived: false },
      ],
      crew_categories: [category],
      crew_roster: [
        crewEntry(own, "Vlastní přiřazení", state.user),
        crewEntry(other, "Soukromé cizí přiřazení", uid(2)),
      ],
      crew_members: [],
      crew_member_directory: [
        {
          user_id: uid(1),
          edition_id: edition,
          role: "member",
          enabled: true,
          can_finance: false,
          email: "account@example.invalid",
          version: 1,
        },
      ],
      crew_compensation: [],
      operations_tasks: state.tasks,
      operations_zones: state.zones,
      operations_registrations: state.registrations,
      operations_grants: state.grants,
    };
    let rows = tables[name] ?? [];
    if (name.startsWith("operations_") && !state.wide)
      rows = rows.filter((row) => row.edition_id === edition);
    const offset = Number(query.offset ?? 0),
      limit = Number(query.limit ?? 500);
    return route.fulfill({ json: rows.slice(offset, offset + limit) });
  });
  await page.goto(
    `/crew#access_token=${token(state.user)}&refresh_token=fixture&expires_in=3600&token_type=bearer&type=signup`,
  );
  await expect(
    page.getByRole("button", { name: "Provoz závodu", exact: true }),
  ).toBeVisible();
  return api;
}
export async function openOperations(page: Page) {
  await page
    .getByRole("button", { name: "Provoz závodu", exact: true })
    .click();
  await expect(page.locator(".ops-panel h1")).toHaveText("Provoz závodu");
  await expect(
    page.locator(".ops-panel").getByText("Načítání…", { exact: true }),
  ).toHaveCount(0, { timeout: 20000 });
}
export const panel = (page: Page) => page.locator(".ops-panel");
export const writes = (api: Awaited<ReturnType<typeof operationsFixture>>) =>
  api.state.calls.filter((call) => call.name === "operations_write");
export async function chooseView(page: Page, name: string) {
  await panel(page).getByRole("button", { name, exact: true }).click();
}
export async function editTask(page: Page) {
  await panel(page)
    .getByRole("button", { name: "Připravit registrace", exact: true })
    .click();
  await expect(
    panel(page).getByLabel("Název úkolu", { exact: true }),
  ).toBeVisible();
}
