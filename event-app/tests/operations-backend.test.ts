import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
let role: string | null = "member",
  canRegistration = false,
  fail = "",
  failStatus = 403,
  failPlain = false;
const log: { name: string; query: URLSearchParams; body: any }[] = [];
const fixtures: Record<string, any[]> = {
  operations_zones: [],
  operations_tasks: [],
  operations_grants: [],
  operations_registrations: [],
};
const server = createServer(async (req, res) => {
  let raw = "";
  for await (const part of req) raw += part;
  const url = new URL(req.url!, "http://localhost"),
    name = url.pathname.split("/").at(-1)!,
    body = raw ? JSON.parse(raw) : null;
  log.push({ name, query: url.searchParams, body });
  res.setHeader("content-type", "application/json");
  if (name === fail) {
    res.statusCode = failStatus;
    res.end(
      failPlain
        ? "synthetic access failure"
        : JSON.stringify({ message: "synthetic access failure" }),
    );
    return;
  }
  if (name === "crew_role") {
    res.end(JSON.stringify(role));
    return;
  }
  if (name === "operations_registration_access") {
    res.end(JSON.stringify(canRegistration));
    return;
  }
  if (name === "operations_write") {
    res.end(JSON.stringify({ id: "synthetic-saved", version: 2 }));
    return;
  }
  const from = Number(url.searchParams.get("offset") || 0),
    limit = Number(url.searchParams.get("limit") || 500);
  res.end(JSON.stringify((fixtures[name] || []).slice(from, from + limit)));
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + (server.address() as any).port;
process.env.NEXT_PUBLIC_SUPABASE_URL = base;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "synthetic-key";
const { loadOperations, writeOperation } =
  await import("../src/lib/operations-backend");
const { isOperationAccessError, operationsMessage } =
  await import("../src/lib/operations-model");
after(
  () =>
    new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
);
function reset() {
  role = "member";
  canRegistration = false;
  fail = "";
  failStatus = 403;
  failPlain = false;
  log.length = 0;
  for (const k of Object.keys(fixtures)) fixtures[k] = [];
}
test("operations adapter never requests rider personal data without the separate registration right", async () => {
  reset();
  const data = await loadOperations("e1");
  assert.equal(data.canRegistration, false);
  assert.deepEqual(data.registrations, []);
  assert.ok(!log.some((r) => r.name === "operations_registrations"));
});
test("operations reads are edition-scoped and all rows are paginated past five hundred", async () => {
  reset();
  canRegistration = true;
  fixtures.operations_registrations = Array.from({ length: 1001 }, (_, i) => ({
    id: "synthetic-" + i,
    edition_id: "e1",
  }));
  const data = await loadOperations("e1");
  assert.equal(data.registrations.length, 1001);
  for (const r of log.filter(
    (r) => !r.name.includes("access") && r.name !== "crew_role",
  ))
    assert.equal(r.query.get("edition_id"), "eq.e1");
  assert.equal(
    log.filter((r) => r.name === "operations_registrations").length,
    3,
  );
});
test("operations denies missing role before any table access and fails explicit permission errors", async () => {
  reset();
  role = null;
  await assert.rejects(() => loadOperations("e1"));
  assert.equal(log.length, 1);
  reset();
  fail = "operations_tasks";
  await assert.rejects(() => loadOperations("e1"));
  reset();
  fail = "operations_registration_access";
  await assert.rejects(() => loadOperations("e1"));
});
test("operations writes preserve caller idempotency identity and contain no auto-granted role", async () => {
  reset();
  const payload = { id: "synthetic-task", version: 1, title: "Synthetic task" };
  const result = await writeOperation("e1", "task", payload, "request-a");
  assert.deepEqual(result, { id: "synthetic-saved", version: 2 });
  assert.deepEqual(log.at(-1)!.body, {
    e: "e1",
    k: "task",
    p: payload,
    request_id: "request-a",
  });
  assert.equal(log.length, 1);
});
test("bare HTTP401/403 are access loss at every operation read and write boundary", async () => {
  for (const status of [401, 403]) {
    for (const plain of [false, true]) {
      for (const endpoint of [
        "crew_role",
        "operations_registration_access",
        ...Object.keys(fixtures),
        "operations_write",
      ]) {
        reset();
        canRegistration = true;
        fail = endpoint;
        failStatus = status;
        failPlain = plain;
        await assert.rejects(
          () =>
            endpoint === "operations_write"
              ? writeOperation("e1", "task", {}, "request-denied")
              : loadOperations("e1"),
          (error: unknown) => {
            assert.equal(
              isOperationAccessError(error),
              true,
              `${endpoint}/${status}/${plain}`,
            );
            assert.equal(
              operationsMessage(error),
              "K této oblasti nemáš oprávnění.",
            );
            assert.ok(!String(error).includes("synthetic access failure"));
            return true;
          },
        );
        assert.equal(log.at(-1)?.name, endpoint);
      }
    }
  }
});
test("a non-access write failure remains retryable and never echoes raw service details", async () => {
  reset();
  fail = "operations_write";
  failStatus = 400;
  await assert.rejects(
    () => writeOperation("e1", "task", {}, "request-retry"),
    (error: unknown) => {
      assert.equal(isOperationAccessError(error), false);
      assert.ok(!operationsMessage(error).includes("synthetic access failure"));
      return true;
    },
  );
});
test("operations missing configuration is an error without network calls", async () => {
  reset();
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    await assert.rejects(() => loadOperations("e1"));
    assert.equal(log.length, 0);
  } finally {
    process.env.NEXT_PUBLIC_SUPABASE_URL = base;
  }
});
