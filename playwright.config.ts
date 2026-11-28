import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
  },
  // Serve the production `out/` export, not `next dev`: the dev overlay
  // (<nextjs-portal>) intercepted pointer clicks and made otherwise correct
  // selectors fail. `npm run build` must run before the suite (bundle.spec.ts
  // already checks the export exists).
  webServer: {
    command: "node e2e/static-server.mjs",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-safari",
      use: { ...devices["iPhone 14"] },
    },
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 7"] },
    },
  ],
});
