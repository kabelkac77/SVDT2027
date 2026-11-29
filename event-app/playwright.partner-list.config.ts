import { defineConfig } from "@playwright/test";
import history from "./playwright.crew-history.config";
export default defineConfig({
  ...history,
  testMatch: [
    "partner-list.spec.ts",
    "browser-extension.spec.ts",
    "partners.spec.ts",
    "partners-inline.spec.ts",
  ],
});
