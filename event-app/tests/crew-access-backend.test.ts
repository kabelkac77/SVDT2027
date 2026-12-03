import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { crewMessage } from "../src/lib/crew-model";
let failureMessage = "PRIVATE SYNTHETIC DENIAL";
let failureCode = "";
let fail = "",
  status = 403,
  plain = false,
  sqlDenied = false,
  role = "admin";
const calls: string[] = [];
const server = createServer(async (req, res) => {
  for await (const _ of req) {
    /* Drain synthetic request only. */
  }
  const name = new URL(req.url!, "http://localhost").pathname
    .split("/")
    .at(-1)!;
  calls.push(name);
  res.setHeader("content-type", "application/json");
  if (name === fail) {
    res.statusCode = status;
    res.end(
      plain
        ? "PRIVATE SYNTHETIC DENIAL"
        : JSON.stringify({
            message: failureMessage,
            ...(sqlDenied
              ? { code: "42501" }
              : failureCode
                ? { code: failureCode }
                : {}),
          }),
    );
    return;
  }
  res.end(
    JSON.stringify(
      name === "editions"
        ? [{ id: "e1", year: 2027, archived: false }]
        : name === "crew_role"
          ? role
          : name === "crew_finance"
            ? true
            : name === "crew_write"
              ? { id: "t1", version: 2 }
              : [],
    ),
  );
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
process.env.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "synthetic-key";
const { loadCrew, loadCrewEditions, writeCrew } =
  await import("../src/lib/crew-backend");
after(
  () =>
    new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
);
function reset() {
  fail = "";
  failureCode = "";
  failureMessage = "PRIVATE SYNTHETIC DENIAL";
  status = 403;
  plain = false;
  sqlDenied = false;
  role = "admin";
  calls.length = 0;
}
test("crew HTTP401/403 normalizes all ten read/write boundaries including plain gateway bodies", async () => {
  const boundaries = [
    { name: "editions", run: () => loadCrewEditions() },
    { name: "crew_role", run: () => loadCrewEditions() },
    ...[
      "crew_role",
      "crew_finance",
      "crew_categories",
      "crew_roster",
      "crew_member_directory",
      "crew_compensation",
      "crew_members",
    ].map((name) => ({ name, run: () => loadCrew("e1") })),
    {
      name: "crew_write",
      run: () =>
        writeCrew("e1", "roster", { id: "r1", version: 1 }, "request1"),
    },
  ];
  assert.equal(boundaries.length, 10);
  for (const boundary of boundaries)
    for (const code of [401, 403])
      for (const bodyPlain of [false, true]) {
        reset();
        fail = boundary.name;
        status = code;
        plain = bodyPlain;
        if (fail === "crew_members") role = "coordinator";
        await assert.rejects(boundary.run, (error) => {
          assert.match(String(error), /CREW_ACCESS_DENIED/);
          assert.ok(!String(error).includes("PRIVATE SYNTHETIC"));
          assert.ok(!crewMessage(error).includes("PRIVATE SYNTHETIC"));
          return true;
        });
        assert.equal(calls.at(-1), boundary.name);
      }
});
test("SQL42501 without a named access error is still protected crew access loss", async () => {
  reset();
  fail = "crew_write";
  status = 400;
  sqlDenied = true;
  await assert.rejects(
    () => writeCrew("e1", "roster", {}, "request2"),
    /CREW_ACCESS_DENIED/,
  );
});
test("non-access crew write failures remain retryable and show no raw service details", async () => {
  reset();
  fail = "crew_write";
  status = 400;
  await assert.rejects(
    () => writeCrew("e1", "roster", {}, "request3"),
    (error) => {
      assert.ok(!String(error).includes("CREW_ACCESS_DENIED"));
      assert.equal(crewMessage(error), "Změnu se nepodařilo uložit.");
      return true;
    },
  );
});

test("named archive and administrator protections keep their safe message while401 always clears access", async () => {
  for (const message of [
    "CREW_EDITION_ARCHIVED",
    "CREW_LAST_ADMIN",
    "CREW_INHERITED_ADMIN",
  ]) {
    reset();
    fail = "crew_write";
    sqlDenied = true;
    failureMessage = message;
    await assert.rejects(
      () => writeCrew("e1", "member", {}, "domain-error"),
      (error) => {
        assert.equal((error as Error).message, message);
        assert.ok(!crewMessage(error).includes("PRIVATE SYNTHETIC"));
        return true;
      },
    );
  }
  for (const message of [
    "CREW_EDITION_ARCHIVED",
    "CREW_LAST_ADMIN",
    "CREW_INHERITED_ADMIN",
  ]) {
    fail = "crew_roster";
    failureMessage = message;
    await assert.rejects(() => loadCrew("e1"), /CREW_ACCESS_DENIED/);
  }
  fail = "crew_write";
  status = 401;
  await assert.rejects(
    () => writeCrew("e1", "member", {}, "expired-session"),
    /CREW_ACCESS_DENIED/,
  );
});

test("missing crew RPC/table reports setup pending, while denied access keeps priority", async () => {
  for (const [name, code] of [
    ["crew_role", "PGRST202"],
    ["crew_roster", "PGRST205"],
    ["crew_categories", "42P01"],
    ["crew_finance", "42883"],
  ]) {
    reset();
    fail = name;
    failureCode = code;
    status = 404;
    await assert.rejects(
      () => loadCrew("e1"),
      (error) => {
        assert.match(String(error), /CREW_SERVICE_NOT_READY/);
        assert.match(crewMessage(error, "load"), /Sdílená databáze zatím nezpřístupňuje/);
        assert.ok(!crewMessage(error, "load").includes("PRIVATE SYNTHETIC"));
        return true;
      },
    );
    assert.equal(calls.at(-1), name);
  }
  status = 403;
  await assert.rejects(() => loadCrew("e1"), /CREW_ACCESS_DENIED/);
  assert.equal(
    crewMessage(Error("private detail"), "load"),
    "Crew se nepodařilo načíst. Zkus to znovu.",
  );
  assert.equal(
    crewMessage(Error("private detail")),
    "Změnu se nepodařilo uložit.",
  );
});
