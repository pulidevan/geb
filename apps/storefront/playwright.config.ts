import { defineConfig, devices } from "@playwright/test"

/**
 * Runs against a storefront on :8000 and Medusa on :9000 (start both first:
 * `pnpm dev` at the repo root). Mobile-first: the default project is a
 * 390px-wide phone.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:8000",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "mobile-390", use: { ...devices["iPhone 13"], viewport: { width: 390, height: 844 }, browserName: "chromium" } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
})
