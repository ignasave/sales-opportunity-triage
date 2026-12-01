import { desc, eq, max, sql } from 'drizzle-orm';
import type { PlanInput, UpdateInput } from '../contracts/schemas.js';
import type { Evaluation } from '../contracts/types/evaluation.js';
import type { Prospect } from '../contracts/types/prospect.js';
import type { WorkspaceView } from '../contracts/types/workspace.js';
import { applyUpdate } from '../domain/apply-update.js';
import { compareProspects } from '../domain/compare.js';
import { evaluateAll } from '../domain/evaluate.js';
import { buildPlan } from '../domain/plan.js';
import type { Db } from './db/client.js';
import { changes, prospects, workspace } from './db/schema.js';
import { AppError } from './errors.js';
import { seedProspects } from './seed-data.js';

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

/** One update applied to a copy, with the rule output before and after. Saves nothing. */
function evaluateUpdate(all: Prospect[], id: string, input: UpdateInput, sampleDay: string) {
  const current = all.find((prospect) => prospect.id === id);
  if (!current) throw new AppError(404, 'PROSPECT_NOT_FOUND', `No prospect "${id}".`);
  if (current.version !== input.version) {
    throw new AppError(409, 'VERSION_CONFLICT', 'This prospect changed.', {
      currentVersion: current.version,
    });
  }
  const result = applyUpdate(current, input, sampleDay);
  if (!result.ok) throw new AppError(400, result.code, 'The update was refused.', result.details);
  const next = { ...result.prospect, version: current.version + 1 };
  const others = all.filter((prospect) => prospect.id !== id);
  return {
    current,
    next,
    before: snapshot(current, evaluateAll(all).evaluations[id]),
    after: snapshot(next, evaluateAll([...others, next]).evaluations[id]),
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
    const log = await db.select().from(changes).orderBy(desc(changes.createdAt));
    const position = (id: string) => evaluations[id]?.position ?? 0;
    return {
      sampleDay: row.sampleDay,
      revision: row.revision,
      prospects: stored
        .map((prospect) => ({ ...prospect, evaluation: evaluations[prospect.id] ?? null }))
        .sort((a, b) => position(a.id) - position(b.id)),
      suggestion,
      plan: row.plan,
      history: log.map(({ createdAt, ...entry }) => ({ ...entry, at: createdAt.toISOString() })),
    };
  }

  /**
   * Replaces everything with the seed and starts a new sample day, in one transaction.
   * The revision and every version only go up, so an old tab cannot overwrite the new data.
   * The workspace row is locked first, in the same order as a save, so the two cannot deadlock.
   */
  async function reset(sampleDay: string): Promise<WorkspaceView> {
    await db.transaction(async (tx) => {
      await tx.select().from(workspace).for('update');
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
      const { current, next, before, after } = evaluateUpdate(all, id, input, row.sampleDay);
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

  /** What saving this update would do to the lane and position. Writes nothing. */
  async function previewUpdate(id: string, input: UpdateInput) {
    const [row] = await db.select().from(workspace);
    if (!row) throw new AppError(503, 'NOT_SEEDED', 'Run pnpm db:seed first.');
    const all = await db.select().from(prospects);
    const { before, after } = evaluateUpdate(all, id, input, row.sampleDay);
    return { before, after };
  }

  async function compare(ids: string[]) {
    const all = await db.select().from(prospects);
    const chosen = all.filter((prospect) => ids.includes(prospect.id));
    if (chosen.length !== ids.length) {
      throw new AppError(404, 'PROSPECT_NOT_FOUND', 'A prospect to compare does not exist.');
    }
    return { steps: compareProspects(chosen) };
  }

  async function readProspect(id: string) {
    const [prospect] = await db.select().from(prospects).where(eq(prospects.id, id));
    if (!prospect) throw new AppError(404, 'PROSPECT_NOT_FOUND', `No prospect "${id}".`);
    return prospect;
  }

  /**
   * Records the manager's choice with a copy of each slot's reasons, in one transaction.
   * A revision older than the stored one is refused: a fact changed after the manager looked.
   */
  async function confirmPlan(input: PlanInput) {
    return db.transaction(async (tx) => {
      const [row] = await tx.select().from(workspace).for('update');
      if (!row) throw new AppError(503, 'NOT_SEEDED', 'Run pnpm db:seed first.');
      if (row.revision !== input.revision) {
        throw new AppError(409, 'VERSION_CONFLICT', 'The workspace changed.', {
          currentRevision: row.revision,
        });
      }
      const result = buildPlan(input, await tx.select().from(prospects), row.plan);
      if (!result.ok) throw new AppError(400, result.code, 'The plan was refused.');

      const { plan } = result;
      const revision = row.revision + 1;
      await tx.update(workspace).set({ plan, revision });
      await tx.insert(changes).values({
        prospectId: null,
        kind: 'plan',
        role: input.role,
        summary: `Plan: ${plan.slots.map((slot) => slot.prospectId).join(', ')}`,
        before: { plan: row.plan },
        after: { plan },
      });
      return { revision, plan };
    });
  }

  return { readWorkspace, reset, saveUpdate, previewUpdate, compare, readProspect, confirmPlan };
}

export type Store = ReturnType<typeof createStore>;
