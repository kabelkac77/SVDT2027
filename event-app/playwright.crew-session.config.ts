import { defineConfig } from "@playwright/test";
import crew from "./playwright.crew-roster.config";
export default defineConfig({ ...crew, testMatch: "crew-session.spec.ts" });
