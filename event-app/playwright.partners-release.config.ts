import { defineConfig } from "@playwright/test";
import base from "./playwright.partner-list.config";

const server = base.webServer;
if (!server || Array.isArray(server))
  throw Error("Missing browser test server");
export default defineConfig({
  ...base,
  testMatch: "partners-only.release.ts",
  webServer: {
    ...server,
    env: { ...server.env, NEXT_PUBLIC_PARTNERS_ONLY: "true" },
  },
});
