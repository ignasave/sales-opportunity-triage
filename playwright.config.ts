import { defineConfig } from '@playwright/test';

// Obvious test values for the local server. The real login exists only as hosting secrets.
const demoUser = 'test-user';
const demoPassword = 'test-password';

export default defineConfig({
  testDir: 'tests/e2e',
  // Every browser test shares one database, so they run one at a time (D43).
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:5173',
    httpCredentials: { username: demoUser, password: demoPassword },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm dev',
    // Ready when the API answers through the Vite proxy. A 401 counts as ready.
    url: 'http://localhost:5173/api/workspace',
    reuseExistingServer: false,
    env: {
      DEMO_USER: demoUser,
      DEMO_PASSWORD: demoPassword,
      DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://triage@localhost:54329/triage',
    },
  },
});
