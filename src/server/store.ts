import { eq, max, sql } from 'drizzle-orm';
import type { UpdateInput } from '../contracts/schemas';
import type { Evaluation } from '../contracts/types/evaluation';
import type { Prospect } from '../contracts/types/prospect';
import type { WorkspaceView } from '../contracts/types/workspace';
import { applyUpdate } from '../domain/apply-update';
import { evaluateAll } from '../domain/evaluate';
import type { Db } from './db/client';
import { changes, prospects, workspace } from './db/schema';
import { AppError } from './errors';
import { seedProspects } from './seed-data';

/** What a change row keeps of a prospect: its facts, judgment, action and rule output. */
function snapshot(prospect: Prospect, evaluation: Evaluation | undefined) {
  return {
    facts: prospect.facts,
    fit: prospect.fit,
    fitReason: prospect.fitReason,
    action: prospect.nextAction,
    lane: evaluation?.lane ?? null,
    question: evaluation?.question ?? null,
    position: evaluation?.position ?? null,
  };
}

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

  /**
   * Saves one update, its new version, the revision and a change row together or not at all.
   * The workspace row is locked first, so writes happen one at a time.
   */
  async function saveUpdate(id: string, input: UpdateInput) {
    return db.transaction(async (tx) => {
      const [row] = await tx.select().from(workspace).for('update');
      if (!row) throw new AppError(503, 'NOT_SEEDED', 'Run pnpm db:seed first.');
      const all = await tx.select().from(prospects);
      const current = all.find((prospect) => prospect.id === id);
      if (!current) throw new AppError(404, 'PROSPECT_NOT_FOUND', `No prospect "${id}".`);
      if (current.version !== input.version) {
        throw new AppError(409, 'VERSION_CONFLICT', 'This prospect changed.', {
          currentVersion: current.version,
        });
      }
      const result = applyUpdate(current, input, row.sampleDay);
      if (!result.ok)
        throw new AppError(400, result.code, 'The update was refused.', result.details);

      const next = { ...result.prospect, version: current.version + 1 };
      const before = snapshot(current, evaluateAll(all).evaluations[id]);
      const others = all.filter((prospect) => prospect.id !== id);
      const after = snapshot(next, evaluateAll([...others, next]).evaluations[id]);
      const revision = row.revision + 1;

      await tx.update(prospects).set(next).where(eq(prospects.id, id));
      await tx.update(workspace).set({ revision });
      await tx.insert(changes).values({
        prospectId: id,
        kind: 'update',
        role: input.role,
        summary: `${current.name}: ${before.lane} ${before.position} to ${after.lane} ${after.position}`,
        before,
        after,
      });
      return { prospectId: id, version: next.version, revision, before, after };
    });
  }

  return { readWorkspace, reset, saveUpdate };
}

export type Store = ReturnType<typeof createStore>;
