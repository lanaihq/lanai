import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  outputDir: "results",
  snapshotPathTemplate: "baselines/{projectName}/{arg}{ext}",
  reporter: [["list"]],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002 } },
  use: { baseURL: "http://127.0.0.1:4173", timezoneId: "America/New_York", locale: "en-US" },
  webServer: { command: "node serve.mjs", url: "http://127.0.0.1:4173/apps/site/", reuseExistingServer: false },
  // Engines follow browserslist ("defaults", "iOS >= 16"): Blink, WebKit (Safari, iOS), Gecko.
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "webkit", use: devices["Desktop Safari"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
  ],
});
