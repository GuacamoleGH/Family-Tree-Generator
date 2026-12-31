import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  use: {
    baseURL: "http://127.0.0.1:8137",
    channel: process.env.BROWSER_CHANNEL || "chrome",
  },
  workers: 1,
});
