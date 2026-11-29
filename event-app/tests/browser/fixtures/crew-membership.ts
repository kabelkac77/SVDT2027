/** Synthetic HTTP contract for UI tests, not database/JWT authority. */
import { type Page } from "@playwright/test";
import { crewFixture, ed, otherEd, uid } from "./crew-roster";
import { type CrewMembership } from "../../../src/lib/crew-model";
export { ed, otherEd, uid };
export const settings = (page: Page) =>
  page.getByRole("region", { name: "Nastavení", exact: true });
export const roleField = (page: Page) =>
  settings(page).getByRole("combobox", { name: "Role", exact: true });
export const saveMember = (page: Page) =>
  settings(page).getByRole("button", { name: "Uložit členství" }).click();
export async function openMembership(page: Page, user?: string) {
  await page
    .getByRole("button", { name: "Správa přístupů", exact: true })
    .click();
  if (user)
    await settings(page)
      .getByRole("combobox", { name: "Člen", exact: true })
      .selectOption(user);
}
export async function membershipFixture(
  page: Page,
  options: { role?: CrewMembership["role"]; finance?: boolean } = {},
) {
  const role = options.role ?? "admin";
  const api = await crewFixture(page, {
    ...options,
    finance: options.finance ?? role === "admin",
  });
  const member = (
    n: number,
    role: CrewMembership["role"],
    edition = ed,
  ): CrewMembership => ({
    user_id: uid(n),
    edition_id: edition,
    email: `member-${n}@example.invalid`,
    role,
    enabled: true,
    can_finance: false,
    version: 1,
  });
  const state = {
    members: [
      member(1, role),
      member(2, "coordinator"),
      member(3, "member"),
      member(1, "admin", otherEd),
      member(2, "coordinator", otherEd),
    ],
    inherited: new Set<string>(),
    commits: 0,
  };
  const cache = new Map<string, { fingerprint: string; response: unknown }>();
  const previousRead = api.base.state.read!;
  api.base.state.read = async (route, name, edition) => {
    if (name !== "crew_member_directory" && name !== "crew_members")
      return previousRead(route, name, edition);
    const query = new URL(route.request().url()).searchParams;
    const scope =
      name === "crew_member_directory"
        ? route.request().postDataJSON().e
        : edition;
    const rows = state.members.filter(
      (m) =>
        m.edition_id === scope &&
        (name === "crew_member_directory" || m.user_id === api.base.state.user),
    );
    const offset = Number(query.get("offset") ?? 0),
      limit = Number(query.get("limit") ?? 500);
    await route.fulfill({
      json: rows
        .slice(offset, offset + limit)
        .map((m) =>
          name === "crew_member_directory" ? m : { ...m, email: undefined },
        ),
    });
    return true;
  };
  function commit(body: any) {
    if (body.k !== "member") return api.commit(body);
    // A deterministic server contract: real protections are tested separately with migration SQL.
    if (api.base.state.denied || api.base.state.role !== "admin")
      throw Error("CREW_ACCESS_DENIED");
    const key = JSON.stringify([body.e, api.base.state.user, body.request_id]);
    const fingerprint = JSON.stringify([body.k, body.p]);
    const cached = cache.get(key);
    if (cached) {
      if (cached.fingerprint !== fingerprint)
        throw Error("CREW_REQUEST_REUSED");
      return cached.response;
    }
    const p = body.p;
    if (p.email === "missing@example.invalid")
      throw Error("CREW_ACCOUNT_NOT_FOUND");
    if (p.email === "ambiguous@example.invalid")
      throw Error("CREW_ACCOUNT_AMBIGUOUS");
    const target =
      p.user_id ?? (p.email === "inherited@example.invalid" ? uid(9) : uid(4));
    if (
      state.inherited.has(`${body.e}:${target}`) &&
      (p.role !== "admin" || !p.enabled)
    )
      throw Error("CREW_INHERITED_ADMIN");
    const at = state.members.findIndex(
      (m) => m.user_id === target && m.edition_id === body.e,
    );
    const old = state.members[at];
    if ((old?.version ?? 0) !== p.version) throw Error("CREW_VERSION_CONFLICT");
    if (
      old?.role === "admin" &&
      !(p.role === "admin" && p.enabled) &&
      ![...state.inherited].some((k) => k.startsWith(`${body.e}:`)) &&
      !state.members.some(
        (m) =>
          m.edition_id === body.e &&
          m.user_id !== target &&
          m.role === "admin" &&
          m.enabled,
      )
    )
      throw Error("CREW_LAST_ADMIN");
    const next = {
      ...old,
      ...p,
      user_id: target,
      edition_id: body.e,
      email: old?.email ?? p.email,
      version: p.version + 1,
    };
    if (at < 0) state.members.push(next);
    else state.members[at] = next;
    if (
      target === api.base.state.user &&
      body.e === ed &&
      !state.inherited.has(`${ed}:${target}`)
    ) {
      api.base.state.role = next.enabled ? next.role : "viewer";
      api.base.state.finance =
        next.enabled &&
        (next.role === "admin" ||
          (next.role === "coordinator" && next.can_finance));
    }
    const response = { user_id: target, version: next.version };
    cache.set(key, { fingerprint, response });
    state.commits++;
    return response;
  }
  api.state.write = async (route, body) => {
    try {
      await route.fulfill({ json: commit(body) });
    } catch (error) {
      const message = (error as Error).message;
      const denied = /ADMIN|ACCESS_DENIED/.test(message);
      await route.fulfill({
        status: denied ? 403 : 409,
        json: { code: denied ? "42501" : "40001", message },
      });
    }
  };
  await page.reload();
  await api.ready();
  return { ...api, membership: state, commitMember: commit };
}
