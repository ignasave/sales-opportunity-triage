import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// The deployed address and the demo login come from the environment only, or a git-ignored .env.
if (existsSync('.env')) process.loadEnvFile('.env');
const { PUBLIC_URL, DEMO_USER, DEMO_PASSWORD } = process.env;
if (!PUBLIC_URL || !DEMO_USER || !DEMO_PASSWORD) {
  throw new Error('Set PUBLIC_URL, DEMO_USER and DEMO_PASSWORD to run the smoke check.');
}

/** `pnpm smoke`: checks the deployed app. It starts no server, and it ends with a Reset. */
export default defineConfig({
  testDir: 'tests/smoke',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: PUBLIC_URL,
    httpCredentials: { username: DEMO_USER, password: DEMO_PASSWORD },
    // No trace: it would record the login header.
    trace: 'off',
  },
});
