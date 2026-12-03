import { defineConfig } from "@playwright/test";
import operations from "./playwright.operations.config";
export default defineConfig({
  ...operations,
  testMatch: [
    "crew-roster.spec.ts",
    "crew-staffing.spec.ts",
    "brigades.spec.ts",
  ],
});
