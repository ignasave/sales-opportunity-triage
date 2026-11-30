import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  test: {
    include: ['src/**/*.integration.test.ts'],
    globalSetup: ['tests/helpers/test-db.ts'],
    // Every file shares the triage_test database, so files run one at a time.
    fileParallelism: false,
  },
});
