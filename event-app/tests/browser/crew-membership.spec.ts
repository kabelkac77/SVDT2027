import { test, expect } from "@playwright/test";
import {
  membershipFixture,
  openMembership,
  settings,
  roleField,
  saveMember,
  uid,
  ed,
  otherEd,
} from "./fixtures/crew-membership";
import { saved, sheet } from "./fixtures/crew-roster";

test("CMB01 new membership defaults to an enabled member with no financial grant", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await openMembership(page);
  await expect(roleField(page)).toHaveValue("member");
  await expect(
    settings(page).getByRole("checkbox", { name: "Zapnuto", exact: true }),
  ).toBeChecked();
  const finance = settings(page).getByRole("checkbox", {
    name: "Přístup k financím",
  });
  await expect(finance).not.toBeChecked();
  await expect(finance).toBeDisabled();
  await expect(settings(page)).toContainText("Účet musí už existovat");
  await settings(page)
    .getByRole("textbox", { name: "E-mail existujícího účtu" })
    .fill("new@example.invalid");
  await saveMember(page);
  await saved(page);
  expect(api.writes()[0].body.p).toEqual({
    email: "new@example.invalid",
    role: "member",
    enabled: true,
    can_finance: false,
    version: 0,
  });
  expect(api.membership.commits).toBe(1);
  await expect(settings(page)).toContainText("Účet: new@example.invalid");
  expect(
    api.base.state.calls.filter((c) => /invite|signup/.test(c.name)),
  ).toHaveLength(0);
});

test("CMB02 coordinator finance is explicit and editing never resubmits an account email", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await openMembership(page, uid(2));
  await expect(settings(page).getByRole("textbox")).toHaveCount(0);
  await settings(page)
    .getByRole("checkbox", { name: "Přístup k financím" })
    .check();
  await saveMember(page);
  await saved(page);
  expect(api.writes()[0].body.p).toEqual({
    user_id: uid(2),
    version: 1,
    role: "coordinator",
    enabled: true,
    can_finance: true,
  });
  await expect(
    settings(page).getByRole("checkbox", { name: "Přístup k financím" }),
  ).toBeChecked();
});

test("CMB03 changing to member clears finance and switching back does not silently restore it", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await openMembership(page, uid(2));
  const finance = settings(page).getByRole("checkbox", {
    name: "Přístup k financím",
  });
  await finance.check();
  await roleField(page).selectOption("member");
  await expect(finance).not.toBeChecked();
  await expect(finance).toBeDisabled();
  await roleField(page).selectOption("coordinator");
  await expect(finance).not.toBeChecked();
  await saveMember(page);
  await saved(page);
  expect(api.writes()[0].body.p.can_finance).toBe(false);
});

test("CMB04 admin finance is automatic without changing the stored explicit grant", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await openMembership(page, uid(2));
  await roleField(page).selectOption("admin");
  await expect(settings(page)).toContainText(
    "Správce má přístup k odměnám automaticky.",
  );
  await expect(
    settings(page).getByRole("checkbox", { name: "Přístup k financím" }),
  ).toHaveCount(0);
  await saveMember(page);
  await saved(page);
  expect(api.writes()[0].body.p).toMatchObject({
    role: "admin",
    can_finance: false,
  });
});

for (const [id, action] of [
  ["CMB05", "downgrade"],
  ["CMB06", "disable"],
]) {
  test(`${id} last admin ${action} is rejected without losing the form`, async ({
    page,
  }) => {
    const api = await membershipFixture(page);
    await openMembership(page, uid(1));
    if (action === "disable")
      await settings(page)
        .getByRole("checkbox", { name: "Zapnuto", exact: true })
        .uncheck();
    else await roleField(page).selectOption("coordinator");
    await saveMember(page);
    await expect(page.locator(".crew-error")).toContainText(
      "Nelze odebrat posledního správce crew tohoto ročníku.",
    );
    await expect(settings(page)).toBeVisible();
    await expect(sheet(page)).toBeVisible();
    expect(api.membership.commits).toBe(0);
    expect(
      api.membership.members.find(
        (m) => m.user_id === uid(1) && m.edition_id === ed,
      ),
    ).toMatchObject({ role: "admin", enabled: true, version: 1 });
    await expect(
      settings(page).getByRole("button", { name: "Uložit členství" }),
    ).toBeEnabled();
    await expect(page.locator(".crew-notice")).toHaveCount(0);
  });
}

test("CMB07 inherited admin without an explicit crew row is protected when entered by email", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  api.membership.inherited.add(`${ed}:${uid(9)}`);
  await openMembership(page);
  await settings(page)
    .getByRole("textbox", { name: "E-mail existujícího účtu" })
    .fill("inherited@example.invalid");
  await saveMember(page);
  await expect(page.locator(".crew-error")).toContainText(
    "Tato osoba je správcem ročníku automaticky; roli crew nelze změnit.",
  );
  await expect(settings(page).getByRole("textbox")).toHaveValue(
    "inherited@example.invalid",
  );
  expect(api.membership.commits).toBe(0);
});

test("CMB08 inherited admin with an explicit crew row cannot be disabled", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  api.membership.inherited.add(`${ed}:${uid(1)}`);
  await openMembership(page, uid(1));
  await settings(page)
    .getByRole("checkbox", { name: "Zapnuto", exact: true })
    .uncheck();
  await saveMember(page);
  await expect(page.locator(".crew-error")).toContainText(
    "správcem ročníku automaticky",
  );
  await expect(
    settings(page).getByRole("checkbox", { name: "Zapnuto", exact: true }),
  ).not.toBeChecked();
  expect(api.membership.commits).toBe(0);
});

test("CMB09 another enabled admin permits demotion and immediately removes own management UI", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  api.membership.members[1].role = "admin";
  await page.reload();
  await api.ready();
  await openMembership(page, uid(1));
  await roleField(page).selectOption("coordinator");
  await saveMember(page);
  await saved(page);
  await expect(settings(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Správa přístupů", exact: true }),
  ).toBeDisabled();
  expect(api.base.state.role).toBe("coordinator");
  expect(api.membership.commits).toBe(1);
});

test("CMB10 archive still allows revoking membership and scopes the write to that year", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await page
    .getByRole("combobox", { name: "Ročník", exact: true })
    .selectOption(otherEd);
  await openMembership(page, uid(2));
  await settings(page)
    .getByRole("checkbox", { name: "Zapnuto", exact: true })
    .uncheck();
  await saveMember(page);
  await saved(page);
  expect(api.writes()[0].body.e).toBe(otherEd);
  expect(
    api.membership.members.find(
      (m) => m.edition_id === ed && m.user_id === uid(2),
    )?.enabled,
  ).toBe(true);
  expect(
    api.membership.members.find(
      (m) => m.edition_id === otherEd && m.user_id === uid(2),
    )?.enabled,
  ).toBe(false);
});

for (const [id, email, message] of [
  ["CMB11", "missing@example.invalid", "Pro zadaný e-mail neexistuje účet"],
  ["CMB12", "ambiguous@example.invalid", "Stejný e-mail odpovídá více účtům"],
]) {
  test(`${id} account lookup failure preserves email without creating a membership`, async ({
    page,
  }) => {
    const api = await membershipFixture(page);
    await openMembership(page);
    await settings(page).getByRole("textbox").fill(email);
    await saveMember(page);
    await expect(page.locator(".crew-error")).toContainText(message);
    await expect(settings(page).getByRole("textbox")).toHaveValue(email);
    expect(api.membership.commits).toBe(0);
  });
}

test("CMB13 version conflict keeps intended changes without overwriting a newer grant", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await openMembership(page, uid(2));
  await roleField(page).selectOption("member");
  api.membership.members[1].version++;
  await saveMember(page);
  await expect(page.locator(".crew-error")).toContainText(
    "Záznam mezitím upravil někdo jiný",
  );
  await expect(roleField(page)).toHaveValue("member");
  expect(api.membership.members[1].role).toBe("coordinator");
  expect(api.membership.commits).toBe(0);
});

test("CMB14 lost reply retries the same membership request exactly once", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await openMembership(page, uid(2));
  await settings(page)
    .getByRole("checkbox", { name: "Zapnuto", exact: true })
    .uncheck();
  const normal = api.state.write!;
  api.state.write = async (route, body) => {
    api.commitMember(body);
    await route.abort("failed");
  };
  await saveMember(page);
  await expect(page.locator(".crew-error")).toBeVisible();
  api.state.write = normal;
  await saveMember(page);
  await saved(page);
  expect(api.writes()).toHaveLength(2);
  expect(api.writes()[0].body).toEqual(api.writes()[1].body);
  expect(api.membership.commits).toBe(1);
});

test("CMB15 dirty member selection can be cancelled and cannot mutate the other account", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await openMembership(page, uid(2));
  await roleField(page).selectOption("member");
  page.once("dialog", (d) => d.dismiss());
  await settings(page)
    .getByRole("combobox", { name: "Člen", exact: true })
    .selectOption(uid(3));
  await expect(
    settings(page).getByRole("combobox", { name: "Člen", exact: true }),
  ).toHaveValue(uid(2));
  await expect(roleField(page)).toHaveValue("member");
  await saveMember(page);
  await saved(page);
  expect(api.writes()[0].body.p.user_id).toBe(uid(2));
});

for (const [id, role, finance] of [
  ["CMB16", "coordinator", false],
  ["CMB17", "coordinator", true],
  ["CMB18", "member", false],
] as const) {
  test(`${id} ${role} finance=${finance} has no membership management or account directory`, async ({
    page,
  }) => {
    const api = await membershipFixture(page, { role, finance });
    await expect(
      page.getByRole("button", { name: "Správa přístupů", exact: true }),
    ).toBeDisabled();
    expect(
      api.base.state.calls.filter((c) => c.name === "crew_member_directory"),
    ).toHaveLength(0);
    await expect(
      page.getByText("member-2@example.invalid", { exact: false }),
    ).toHaveCount(0);
    expect(api.writes()).toHaveLength(0);
  });
}

test("CMB19 account directory paginates 501 explicit memberships without crossing editions", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  for (let i = 4; i <= 501; i++)
    api.membership.members.push({
      edition_id: ed,
      user_id: uid(i),
      email: `paged-${i}@example.invalid`,
      role: "member",
      enabled: true,
      can_finance: false,
      version: 1,
    });
  await page.reload();
  await api.ready();
  await openMembership(page, uid(501));
  await expect(settings(page)).toContainText("Účet: paged-501@example.invalid");
  await expect(
    settings(page)
      .getByRole("combobox", { name: "Člen", exact: true })
      .locator("option"),
  ).toHaveCount(502);
  expect(
    api.base.state.calls.filter(
      (c) =>
        c.name === "crew_member_directory" &&
        c.body.e === ed &&
        c.query.offset === "500",
    ).length,
  ).toBeGreaterThan(0);
  expect(api.writes()).toHaveLength(0);
});

test("CMB20 duplicate membership submit keeps one pending request and one result", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await openMembership(page, uid(2));
  await roleField(page).selectOption("member");
  const { deferred } = await import("./fixtures/operations");
  const started = deferred(),
    gate = deferred();
  api.state.write = async (route, body) => {
    started.release();
    await gate.promise;
    await route.fulfill({ json: api.commitMember(body) });
  };
  await settings(page)
    .locator("form")
    .evaluate((el) => {
      (el as HTMLFormElement).requestSubmit();
      (el as HTMLFormElement).requestSubmit();
    });
  await started.promise;
  await expect(
    settings(page).getByRole("button", { name: "Uložit členství" }),
  ).toBeDisabled();
  await expect(settings(page).getByRole("alert")).toHaveCount(0);
  expect(api.writes()).toHaveLength(1);
  gate.release();
  await saved(page);
  expect(api.membership.commits).toBe(1);
});

test("CMB21 lost management permission clears the private directory and pending form", async ({
  page,
}) => {
  const api = await membershipFixture(page);
  await openMembership(page, uid(2));
  await roleField(page).selectOption("member");
  api.state.write = async (route) => {
    await route.fulfill({ status: 403, body: "private raw server detail" });
  };
  await saveMember(page);
  await expect(settings(page)).toHaveCount(0);
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator(".crew-error")).toContainText(
    "K této změně nemáš oprávnění",
  );
  await expect(
    page.getByText("member-2@example.invalid", { exact: false }),
  ).toHaveCount(0);
  await expect(
    page.getByText("private raw server detail", { exact: false }),
  ).toHaveCount(0);
  expect(api.membership.commits).toBe(0);
});
