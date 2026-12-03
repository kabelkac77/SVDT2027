import { expect, test, type Page } from "@playwright/test";
import {
  ledgerFixture as f,
  setupLedgerDatabase,
} from "../fixtures/partner-ledger-db";
import { signInLedger } from "./fixtures/partner-ledger";
import { token } from "./fixtures/operations";
import { crewFixture, sheet } from "./fixtures/crew-roster";

const recovery = (page: Page) =>
  page.getByRole("dialog", { name: "Obnovení přihlášení" });
const jwtError = (message: string) => ({
  status: 401,
  json: { code: "PGRST303", message },
});
const open = (page: Page) =>
  page.locator(".partner-link:visible").filter({ hasText: f.name }).click();
const step = (page: Page) =>
  page.getByRole("textbox", { name: "Další krok", exact: true });
const save = (page: Page) =>
  step(page)
    .locator("..")
    .getByRole("button", { name: "Uložit", exact: true })
    .click();

async function openDraft(page: Page) {
  await open(page);
  await page
    .getByRole("button", { name: "Upravit další krok", exact: true })
    .click();
  await step(page).fill("Rozepsaný fiktivní kontakt");
}

test("Partners automatically retry a future token and offer Czech retry for a persistent failure", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  try {
    await signInLedger(page, f.vlasta, database);
    let remaining = 1;
    let persistent = false;
    let rejected = 0;
    let refreshes = 0;
    await page.route("**/auth/v1/token?grant_type=refresh_token", (route) => {
      refreshes++;
      return route.abort();
    });
    await page.route("**/rest/v1/editions?*", (route) => {
      if (persistent || remaining-- > 0) {
        rejected++;
        return route.fulfill(jwtError("JWT issued at future"));
      }
      return route.fallback();
    });
    await page.reload();
    await expect(
      page.getByRole("button", { name: f.name + " ↗", exact: true }),
    ).toBeVisible();
    expect(rejected).toBe(1);
    expect(refreshes).toBe(0);
    expect(await recovery(page).count()).toBe(0);

    persistent = true;
    await page.reload();
    await expect(recovery(page)).toContainText("čas vydání přihlášení");
    expect(rejected).toBeGreaterThanOrEqual(4);
    persistent = false;
    await recovery(page).getByRole("button", { name: "Zkusit znovu" }).click();
    await expect(
      page.getByRole("button", { name: f.name + " ↗", exact: true }),
    ).toBeVisible();
    expect(refreshes).toBe(0);
    await expect(page.getByText("JWT issued at future")).toHaveCount(0);
  } finally {
    await database.db.close();
  }
});

test("Crew also retries a future token for a read-only role RPC", async ({
  page,
}) => {
  await crewFixture(page);
  let failures = 0;
  await page.route("**/rest/v1/rpc/crew_role", (route) => {
    if (failures === 0) {
      failures++;
      return route.fulfill(jwtError("JWT issued at future"));
    }
    return route.fallback();
  });
  await page.reload();
  await expect(sheet(page).locator(".crew-group-row")).toHaveCount(4);
  expect(failures).toBe(1);
  await expect(recovery(page)).toHaveCount(0);
});

test("an expired session in an open editor refreshes once and keeps the write explicit", async ({
  page,
}) => {
  const database = await setupLedgerDatabase();
  try {
    await signInLedger(page, f.vlasta, database);
    await openDraft(page);
    let refreshes = 0;
    let submissions = 0;
    await page.route("**/auth/v1/token?grant_type=refresh_token", (route) => {
      refreshes++;
      return route.fulfill({
        json: {
          access_token: token(f.vlasta),
          refresh_token: "renewed-fixture",
          token_type: "bearer",
          expires_in: 3600,
          user: {
            id: f.vlasta,
            email: "fixture@example.test",
            aud: "authenticated",
            role: "authenticated",
            created_at: "2026-01-01T00:00:00Z",
          },
        },
      });
    });
    await page.route("**/rest/v1/rpc/save_partner", (route) => {
      submissions++;
      return submissions === 1
        ? route.fulfill(jwtError("JWT expired"))
        : route.fallback();
    });
    await save(page);
    await expect(step(page).locator("..").getByRole("alert")).toContainText(
      "Uložení můžeš zopakovat",
    );
    await expect(step(page)).toHaveValue("Rozepsaný fiktivní kontakt");
    expect(submissions).toBe(1);
    expect(refreshes).toBe(1);
    await save(page);
    await expect(step(page)).toHaveCount(0);
    expect(submissions).toBe(2);
    expect(
      (
        await database.db.query(
          "select next_step, version from partner_prospects where id=$1",
          [f.prospect],
        )
      ).rows[0],
    ).toEqual({ next_step: "Rozepsaný fiktivní kontakt", version: 2 });
  } finally {
    await database.db.close();
  }
});

for (const { user, same } of [
  { user: f.vlasta, same: true },
  { user: f.vojta, same: false },
]) {
  test(`reauthentication after session expiry ${same ? "preserves the same user's draft" : "drops the previous user's draft"}`, async ({
    page,
  }) => {
    const database = await setupLedgerDatabase();
    try {
      await signInLedger(page, f.vlasta, database);
      await openDraft(page);
      let expired = true;
      await page.route("**/auth/v1/token?grant_type=refresh_token", (route) =>
        route.fulfill({
          status: 400,
          json: {
            code: "refresh_token_not_found",
            error_code: "refresh_token_not_found",
            msg: "synthetic expiry",
          },
        }),
      );
      await page.route("**/rest/v1/rpc/save_partner", (route) =>
        expired ? route.fulfill(jwtError("JWT expired")) : route.fallback(),
      );
      await save(page);
      await expect(recovery(page)).toContainText("Přihlášení vypršelo");
      await expect(step(page)).toBeHidden();
      await recovery(page)
        .getByRole("button", { name: "Zkusit znovu" })
        .click();
      await expect(recovery(page)).toContainText(
        "Přihlášení zatím není k dispozici",
      );
      expired = false;

      const second = await page.context().newPage();
      await signInLedger(second, user, database);
      await expect(recovery(page)).toHaveCount(0);
      if (same) {
        await expect(step(page)).toHaveValue("Rozepsaný fiktivní kontakt");
        await save(page);
        await expect(step(page)).toHaveCount(0);
        expect(
          (
            await database.db.query(
              "select version from partner_prospects where id=$1",
              [f.prospect],
            )
          ).rows[0],
        ).toEqual({ version: 2 });
      } else {
        await expect(step(page)).toHaveCount(0);
        await expect(
          page.getByText("Rozepsaný fiktivní kontakt", { exact: true }),
        ).toHaveCount(0);
        expect(
          (
            await database.db.query(
              "select version from partner_prospects where id=$1",
              [f.prospect],
            )
          ).rows[0],
        ).toEqual({ version: 1 });
      }
      await second.close();
    } finally {
      await database.db.close();
    }
  });
}
