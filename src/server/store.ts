import { asc } from 'drizzle-orm';
import type { WorkspaceView } from '../contracts/types/workspace';
import type { Db } from './db/client';
import { prospects, workspace } from './db/schema';
import { AppError } from './errors';

type Reader = Pick<Db, 'select'>;

async function readWorkspaceRow(db: Reader) {
  const [row] = await db.select().from(workspace);
  if (!row) throw new AppError(503, 'NOT_SEEDED', 'Run pnpm db:seed first.');
  return row;
}

/** The only module that reads or writes the database for the routes. */
export function createStore(db: Db) {
  return {
    async readWorkspace(): Promise<WorkspaceView> {
      const row = await readWorkspaceRow(db);
      const stored = await db.select().from(prospects).orderBy(asc(prospects.name));
      return {
        sampleDay: row.sampleDay,
        revision: row.revision,
        prospects: stored.map((prospect) => ({ ...prospect, evaluation: null })),
        suggestion: [],
        plan: row.plan,
        history: [],
      };
    },
  };
}

export type Store = ReturnType<typeof createStore>;
