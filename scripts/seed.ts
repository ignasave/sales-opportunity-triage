import { createDb } from '../src/server/db/client.js';
import { seedDatabase } from '../src/server/seed.js';
import { seedProspects } from '../src/server/seed-data.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const db = createDb(databaseUrl);
const sampleDay = new Date().toISOString().slice(0, 10); // today in UTC
try {
  await seedDatabase(db, seedProspects, sampleDay);
  console.log(`Seeded ${seedProspects.length} prospects. Sample day: ${sampleDay}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.$client.end();
}
