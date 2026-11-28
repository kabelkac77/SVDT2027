import { defineConfig } from "@playwright/test";
import operations from "./playwright.operations.config";
export default defineConfig({
  ...operations,
  testMatch: "operations-accessibility.spec.ts",
});
