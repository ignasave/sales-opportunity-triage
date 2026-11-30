import type { Prospect } from '../contracts/types/prospect.js';
import type { Db } from './db/client.js';
import { prospects, workspace } from './db/schema.js';

/**
 * Inserts the workspace row and the prospects in one transaction.
 * Refuses, changing nothing, when the database already holds a workspace or a prospect.
 */
export async function seedDatabase(db: Db, seed: Prospect[], sampleDay: string): Promise<void> {
  await db.transaction(async (tx) => {
    const existing = (await tx.$count(workspace)) + (await tx.$count(prospects));
    if (existing > 0) throw new Error('The database already has data. Use Reset instead.');

    await tx.insert(workspace).values({ id: 1, sampleDay, seededAt: new Date(), revision: 1 });
    if (seed.length > 0) await tx.insert(prospects).values(seed);
  });
}
