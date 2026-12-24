import { defineConfig } from "@playwright/test";
import history from "./playwright.crew-history.config";
const webServer = history.webServer;
if (!webServer || Array.isArray(webServer))
  throw new Error("Missing browser test server");
export default defineConfig({
  ...history,
  webServer: {
    ...webServer,
    env: { ...webServer.env, NEXT_PUBLIC_APP_STAGE: "test" },
  },
  testMatch: [
    "directory.spec.ts",
    "partner-list.spec.ts",
    "partner-pages.spec.ts",
    "workspace-polish.spec.ts",
    "browser-extension.spec.ts",
    "partners.spec.ts",
    "partners-inline.spec.ts",
    "partner-field-edits.spec.ts",
    "session-recovery.spec.ts",
    "partner-ledger.spec.ts",
    "manual-budget.spec.ts",
  ],
});
