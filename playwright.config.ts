import { defineConfig } from '@playwright/test';

const externalBaseUrl = String(process.env.VISTA_E2E_BASE_URL || '').trim();
const baseURL = externalBaseUrl || 'http://127.0.0.1:3000';

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: 'npx tsx server.ts > playwright-server.log 2>&1',
        url: 'http://127.0.0.1:3000/api/health',
        timeout: 120_000,
        reuseExistingServer: !process.env.CI,
        env: {
          ...process.env,
          PORT: '3000',
          DISABLE_HMR: 'true',
          VISTA_ENABLE_AUTO_PUBLISH: 'false',
          VISTA_ENABLE_BILLING: 'false',
          VISTA_PUSH_BACKEND_VERIFIED: 'false',
        },
      },
});
