import { defineConfig } from "@playwright/test";
import history from "./playwright.crew-history.config";

export default defineConfig({
  ...history,
  testMatch: "operations.spec.ts",
  use: {
    ...history.use,
    baseURL: "http://127.0.0.1:4329",
    timezoneId: "Pacific/Honolulu",
  },
  webServer: {
    ...(history.webServer as object),
    command: "node_modules/.bin/next dev --hostname 127.0.0.1 --port 4329",
    url: "http://127.0.0.1:4329",
    reuseExistingServer: false,
    timeout: 120000,
  },
});
