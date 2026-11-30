import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { createDb, type Db } from '../../src/server/db/client.js';
import { changes, prospects, workspace } from '../../src/server/db/schema.js';

const TEST_DATABASE = 'triage_test';

/** The server in TEST_DATABASE_URL with the database swapped for triage_test (D43). */
export function testDatabaseUrl(): string {
  const serverUrl = process.env.TEST_DATABASE_URL;
  if (!serverUrl) throw new Error('TEST_DATABASE_URL is not set. See .env.example.');
  const url = new URL(serverUrl);
  url.pathname = `/${TEST_DATABASE}`;
  return url.toString();
}

export async function closeDb(db: Db): Promise<void> {
  await db.$client.end();
}

export async function emptyTables(db: Db): Promise<void> {
  await db.delete(changes);
  await db.delete(prospects);
  await db.delete(workspace);
}

/** Vitest globalSetup: creates triage_test if it is absent and applies the migrations once. */
export default async function setup(): Promise<void> {
  const server = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await server.connect();
  const found = await server.query('SELECT 1 FROM pg_database WHERE datname = $1', [TEST_DATABASE]);
  if (found.rowCount === 0) await server.query(`CREATE DATABASE ${TEST_DATABASE}`);
  await server.end();

  const db = createDb(testDatabaseUrl());
  await migrate(db, { migrationsFolder: 'migrations' });
  await closeDb(db);
}

/** Obvious test values. The real login exists only as hosting secrets. */
export const testLogin = { demoUser: 'test-user', demoPassword: 'test-password' };

export function basicAuth(user = testLogin.demoUser, password = testLogin.demoPassword) {
  return { authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}` };
}
