import path from 'node:path';

import { defineConfig, devices } from '@playwright/test';

const ROOT = path.resolve(__dirname, '..');

/**
 * e2e smoke (M5) — ยิงกับ backend จริง + seed (ดู FRONTEND_SPEC §13)
 * - ต้องมี MySQL :3002 + seed แล้ว; Playwright จะสตาร์ท backend (:3001) และ frontend (:3000) ให้
 * - ถ้ารันอยู่แล้วจะ reuse (reuseExistingServer) — ตั้ง E2E_NO_SERVER=1 เพื่อข้ามการสตาร์ททั้งหมด
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    navigationTimeout: 30_000,
    actionTimeout: 15_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_NO_SERVER
    ? undefined
    : [
        {
          command: 'npm run dev',
          cwd: path.join(ROOT, 'backend'),
          url: 'http://localhost:3001/api/health',
          reuseExistingServer: true,
          timeout: 120_000,
        },
        {
          command: 'npm run dev',
          cwd: __dirname,
          url: 'http://localhost:3000/login',
          reuseExistingServer: true,
          timeout: 120_000,
        },
      ],
});
