import { test } from "node:test";
import assert from "node:assert/strict";
import {
  recoveryCallback,
  passwordProblem,
} from "../src/lib/password-recovery";
test("recovery callbacks include implicit reset and expired OTP but exclude normal sign-in", () => {
  assert.equal(recoveryCallback("#type=recovery&access_token=synthetic"), true);
  assert.equal(
    recoveryCallback("#error_code=otp_expired&error_description=untrusted"),
    true,
  );
  for (const hash of [
    "",
    "#type=signup",
    "#type=magiclink",
    "#next=https://example.invalid&type=signup",
    "#error=access_denied",
  ])
    assert.equal(recoveryCallback(hash), false, hash);
});
test("new password validation enforces length and exact confirmation", () => {
  assert.match(passwordProblem("short", "short"), /8 znaků/);
  assert.match(
    passwordProblem("synthetic-value", "different-value"),
    /neshodují/,
  );
  assert.equal(passwordProblem("synthetic-value", "synthetic-value"), "");
});
test("password validation does not trim meaningful leading or trailing spaces", () => {
  assert.equal(passwordProblem(" synthetic-value ", " synthetic-value "), "");
  assert.match(
    passwordProblem(" synthetic-value ", "synthetic-value"),
    /neshodují/,
  );
});
