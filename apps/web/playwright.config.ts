import { defineConfig, devices } from '@playwright/test';

const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL;
const port = 31123;
const baseURL = externalBaseURL ?? `http://localhost:${port}`;
const channel = process.env.PLAYWRIGHT_CHROMIUM_CHANNEL;
const crossBrowser = process.env.PLAYWRIGHT_CROSS_BROWSER === '1';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: externalBaseURL ? undefined : {
    command: `pnpm dev --hostname localhost --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
  },
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel },
    },
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'], channel },
    },
    ...(crossBrowser ? [
      { name: 'Edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
      { name: 'Firefox', use: { ...devices['Desktop Firefox'] } },
      { name: 'WebKit', use: { ...devices['Desktop Safari'] } },
    ] : []),
  ],
});
