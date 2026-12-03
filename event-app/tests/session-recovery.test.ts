import assert from "node:assert/strict";
import { test } from "node:test";
import type { Session, User } from "@supabase/supabase-js";
import { createSessionRecovery } from "../src/lib/session-recovery";
import { emptyPartner } from "../src/lib/model";
import { PartnerWriteRejected } from "../src/lib/backend";
import {
  savePartnerFieldEdit,
  type PartnerFieldEdit,
} from "../src/lib/partner-field-edit";

const base = "https://fixture.invalid";
const expired = () =>
  Response.json({ code: "PGRST303", message: "JWT expired" }, { status: 401 });
const clock = () =>
  Response.json(
    { code: "PGRST303", message: "JWT issued at future" },
    { status: 401 },
  );
const ok = () => Response.json([]);
const session = (userId: string, generation = 1): Session => ({
  access_token: `test-token-${generation}-${userId}`,
  refresh_token: "test-refresh",
  token_type: "bearer",
  expires_in: 3600,
  user: { id: userId } as User,
});
const options = (session: Session, method = "GET") => ({
  method,
  headers: { Authorization: `Bearer ${session.access_token}` },
});

test("future validation retries reads with the same credential and leaves mutations unplayed", async () => {
  const account = session("fixture-same");
  let reads = 0;
  let writes = 0;
  const recovery = createSessionRecovery(
    () => {
      throw Error("clock errors should not refresh credentials");
    },
    async (_, init) => {
      assert.equal(
        new Headers(init?.headers).get("Authorization") ===
          options(account).headers.Authorization,
        true,
      );
      if (init?.method === "POST") {
        writes++;
        return clock();
      }
      reads++;
      return reads < 2 ? clock() : ok();
    },
  );
  recovery.observe("SIGNED_IN", account);
  const fetch = recovery.fetchFor(base);
  assert.equal(
    (await fetch(base + "/rest/v1/editions", options(account))).ok,
    true,
  );
  assert.equal(reads, 2);
  const failed = await fetch(
    base + "/rest/v1/rpc/save_partner",
    options(account, "POST"),
  );
  assert.equal(writes, 1);
  assert.equal((await failed.json()).code, "SVDT_SESSION_CLOCK");
});

test("simultaneous expired reads share one refresh and use only that account's renewed session", async () => {
  const current = session("fixture-same");
  const renewed = session("fixture-same", 2);
  let renewals = 0;
  let accepted = 0;
  const recovery = createSessionRecovery(
    () => ({
      async refreshSession() {
        renewals++;
        await new Promise((resolve) => setTimeout(resolve, 5));
        recovery.observe("TOKEN_REFRESHED", renewed);
        return { data: { session: renewed, user: renewed.user }, error: null };
      },
    }),
    async (_, init) => {
      if (
        new Headers(init?.headers).get("Authorization") ===
        options(renewed).headers.Authorization
      ) {
        accepted++;
        return ok();
      }
      return expired();
    },
  );
  recovery.observe("SIGNED_IN", current);
  const fetch = recovery.fetchFor(base);
  const results = await Promise.all([
    fetch(base + "/rest/v1/editions", options(current)),
    fetch(base + "/rest/v1/rpc/crew_role", options(current, "POST")),
  ]);
  assert.equal(
    results.every((response) => response.ok),
    true,
  );
  assert.equal(renewals, 1);
  assert.equal(accepted, 2);
});

test("a real denial is returned untouched, and changing account cancels a clock retry", async () => {
  const current = session("fixture-a");
  const other = session("fixture-b");
  let requests = 0;
  const recovery = createSessionRecovery(
    () => {
      throw Error("denials should not refresh");
    },
    async (input) => {
      requests++;
      if (String(input).endsWith("blocked"))
        return Response.json({ code: "42501" }, { status: 403 });
      queueMicrotask(() => recovery.observe("SIGNED_IN", other));
      return clock();
    },
  );
  recovery.observe("SIGNED_IN", current);
  const fetch = recovery.fetchFor(base);
  assert.equal(
    (await fetch(base + "/rest/v1/blocked", options(current))).status,
    403,
  );
  const failed = await fetch(base + "/rest/v1/editions", options(current));
  assert.equal((await failed.json()).code, "SVDT_SESSION_RETRY");
  assert.equal(requests, 2);
  assert.equal(recovery.getSnapshot().issue, null);
});

test("auth rejection during a replay preserves the receipt of a write that may already have committed", async () => {
  const base = {
    ...emptyPartner(),
    id: "fixture-partner",
    organization_id: "fixture-firm",
    version: 1,
    organization_version: 1,
    owner_id: "fixture-owner",
    status: "potvrzen" as const,
    next_step: "Původní návrh",
  };
  let stored = base;
  const edit: PartnerFieldEdit = { expected: base.next_step };
  const requests: string[] = [];
  let commits = 0;
  const dependencies: Pick<
    Parameters<typeof savePartnerFieldEdit>[0],
    "read" | "write"
  > = {
    read: async () => stored,
    write: async ({ input, requestId }) => {
      requests.push(requestId);
      if (requests.length === 2)
        throw new PartnerWriteRejected(
          "Přihlášení bylo obnovené.",
          "SVDT_SESSION_RETRY",
        );
      if (requests.length === 3) return; // the original receipt
      stored = {
        ...base,
        next_step: input.next_step!,
        version: stored.version + 1,
      };
      commits++;
      if (requests.length === 1) throw Error("Fiktivní ztráta odpovědi");
    },
  };
  const save = (value: string) =>
    savePartnerFieldEdit({
      ...dependencies,
      current: base,
      edit,
      key: "next_step",
      value,
    });
  await assert.rejects(save("Mezitím uložený text"), /nepodařilo ověřit/);
  await assert.rejects(save(base.next_step), /obnovené/);
  assert.equal(stored.next_step, "Mezitím uložený text");
  await save(base.next_step);
  assert.equal(stored.next_step, base.next_step);
  assert.equal(commits, 2);
  assert.equal(requests.length, 4);
  assert.equal(
    requests.slice(0, 3).every((id) => id === requests[0]),
    true,
  );
  assert.notEqual(requests[3], requests[0]);
});
