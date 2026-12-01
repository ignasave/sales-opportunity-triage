import { defineConfig } from '@playwright/test';

// Obvious test values for the local server. The real login exists only as hosting secrets.
const demoUser = 'test-user';
const demoPassword = 'test-password';
// Not the development ports: every test sends a Reset, so it must never reach another local app.
const WEB_PORT = '5193';
const API_PORT = '3193';
const baseURL = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  // Every browser test shares one database, so they run one at a time (D43).
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    httpCredentials: { username: demoUser, password: demoPassword },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm dev',
    // Ready when the API answers through the Vite proxy. A 401 counts as ready.
    url: `${baseURL}/api/workspace`,
    reuseExistingServer: false,
    env: {
      // Empty on purpose: no browser test may call a paid API.
      OPENAI_API_KEY: '',
      WEB_PORT,
      API_PORT,
      DEMO_USER: demoUser,
      DEMO_PASSWORD: demoPassword,
      DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://triage@localhost:54329/triage',
    },
  },
});
