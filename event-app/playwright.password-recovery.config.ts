import { defineConfig } from "@playwright/test";
import history from "./playwright.crew-history.config";
export default defineConfig({
  ...history,
  testMatch: ["password-recovery.spec.ts", "auth.spec.ts"],
});
