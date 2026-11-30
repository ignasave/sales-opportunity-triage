import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  basicAuth,
  closeDb,
  emptyTables,
  testDatabaseUrl,
  testLogin,
} from '../../tests/helpers/test-db.js';
import type { Prospect } from '../contracts/types/prospect.js';
import { buildApp } from './app.js';
import { createDb } from './db/client.js';
import { changes, prospects, workspace } from './db/schema.js';
import { seedDatabase } from './seed.js';
import { seedProspects } from './seed-data.js';
import { createStore } from './store.js';

const db = createDb(testDatabaseUrl());
const app = await buildApp({ db, ...testLogin });

const reset = (payload?: object) =>
  app.inject({ method: 'POST', url: '/api/reset', headers: basicAuth(), payload });

const snapshot = async () => ({
  workspace: await db.select().from(workspace),
  prospects: await db.select().from(prospects).orderBy(prospects.id),
  changes: await db.select().from(changes),
});

/** Leaves the database as a used workspace: an edited prospect, a change and a plan. */
async function useWorkspace() {
  await seedDatabase(db, seedProspects, '2026-11-30');
  await db.update(prospects).set({ fit: 'strong', version: 5 }).where(eq(prospects.id, 'cedar'));
  await db.delete(prospects).where(eq(prospects.id, 'fern'));
  await db
    .insert(changes)
    .values({ kind: 'update', role: 'rep', summary: 's', before: {}, after: {} });
  await db.update(workspace).set({
    revision: 4,
    plan: { confirmedAt: '2026-11-30T10:00:00.000Z', confirmedBy: 'manager', slots: [] },
  });
}

beforeEach(async () => {
  await emptyTables(db);
  await useWorkspace();
});
afterAll(async () => {
  await app.close();
  await closeDb(db);
});

describe('POST /api/reset', () => {
  it('restores the seed, clears the plan and changes, and raises revision and versions', async () => {
    const response = await reset({ sampleDay: '2026-12-01' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ sampleDay: '2026-12-01', revision: 5, plan: null });
    const after = await snapshot();
    expect(after.workspace).toMatchObject([{ sampleDay: '2026-12-01', revision: 5, plan: null }]);
    expect(after.changes).toEqual([]);
    // Cedar was at version 5, so every restored prospect is above it.
    expect(after.prospects).toEqual(seedProspects.map((p) => ({ ...p, version: 6 })));
  });

  it('never lowers the revision or a version on a second reset', async () => {
    await reset({ sampleDay: '2026-12-01' });
    const response = await reset({ sampleDay: '2026-12-01' });
    expect(response.json()).toMatchObject({ revision: 6 });
    expect((await snapshot()).prospects.every((p) => p.version === 7)).toBe(true);
  });

  it.each([
    ['2026-02-30', { sampleDay: '2026-02-30' }],
    ['an empty date', { sampleDay: '' }],
    ['a date with a time', { sampleDay: '2026-12-01T00:00:00Z' }],
    ['a null date', { sampleDay: null }],
    ['a missing date', {}],
    ['no body', undefined],
  ])('answers 400 INVALID_DATE for %s and changes nothing', async (_name, payload) => {
    const before = await snapshot();
    const response = await reset(payload);
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'INVALID_DATE' });
    expect(await snapshot()).toEqual(before);
  });

  it('changes nothing when the transaction fails part way', async () => {
    const before = await snapshot();
    const twice = [seedProspects[0], seedProspects[0]] as Prospect[];
    await expect(createStore(db, twice).reset('2026-12-01')).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
  });

  it.each([0, 1, 7, 100])('restores a seed of %d prospects', async (count) => {
    const seed = Array.from({ length: count }, (_, i) => ({ ...seedProspects[0], id: `p${i}` }));
    const view = await createStore(db, seed as Prospect[]).reset('2026-12-01');
    expect(view.prospects).toHaveLength(count);
  });

  it('waits for a save in progress instead of deadlocking with it', async () => {
    let pending: ReturnType<typeof reset> | undefined;
    await db.transaction(async (tx) => {
      await tx.select().from(workspace).for('update');
      pending = reset({ sampleDay: '2026-12-01' });
      // Sends the request now: an injected request starts only when it is awaited or chained.
      void pending.then(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 300));
      await tx.update(prospects).set({ fit: 'mixed' }).where(eq(prospects.id, 'cedar'));
    });
    expect((await pending)?.statusCode).toBe(200);
  });
});
