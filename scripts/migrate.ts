import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDb } from '../src/server/db/client.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const db = createDb(databaseUrl);
await migrate(db, { migrationsFolder: 'migrations' });
await db.$client.end();
console.log('Migrations applied.');
