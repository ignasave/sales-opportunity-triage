import { max, sql } from 'drizzle-orm';
import type { Prospect } from '../contracts/types/prospect';
import type { WorkspaceView } from '../contracts/types/workspace';
import { evaluateAll } from '../domain/evaluate';
import type { Db } from './db/client';
import { changes, prospects, workspace } from './db/schema';
import { AppError } from './errors';
import { seedProspects } from './seed-data';

/** The only module that reads or writes the database for the routes. */
export function createStore(db: Db, seed: Prospect[] = seedProspects) {
  async function readWorkspace(): Promise<WorkspaceView> {
    const [row] = await db.select().from(workspace);
    if (!row) throw new AppError(503, 'NOT_SEEDED', 'Run pnpm db:seed first.');
    // Lane, reasons and order are computed on every read and never stored (FR-5).
    const stored = await db.select().from(prospects);
    const { evaluations, suggestion } = evaluateAll(stored);
    const position = (id: string) => evaluations[id]?.position ?? 0;
    return {
      sampleDay: row.sampleDay,
      revision: row.revision,
      prospects: stored
        .map((prospect) => ({ ...prospect, evaluation: evaluations[prospect.id] ?? null }))
        .sort((a, b) => position(a.id) - position(b.id)),
      suggestion,
      plan: row.plan,
      history: [],
    };
  }

  /**
   * Replaces everything with the seed and starts a new sample day, in one transaction.
   * The revision and every version only go up, so an old tab cannot overwrite the new data.
   */
  async function reset(sampleDay: string): Promise<WorkspaceView> {
    await db.transaction(async (tx) => {
      const [highest] = await tx.select({ version: max(prospects.version) }).from(prospects);
      const version = (highest?.version ?? 0) + 1;
      await tx.delete(changes);
      await tx.delete(prospects);
      if (seed.length > 0) {
        await tx.insert(prospects).values(seed.map((prospect) => ({ ...prospect, version })));
      }
      await tx.update(workspace).set({
        sampleDay,
        seededAt: new Date(),
        plan: null,
        revision: sql`${workspace.revision} + 1`,
      });
    });
    return readWorkspace();
  }

  return { readWorkspace, reset };
}

export type Store = ReturnType<typeof createStore>;
