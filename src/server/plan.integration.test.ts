import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  basicAuth,
  closeDb,
  emptyTables,
  testDatabaseUrl,
  testLogin,
} from '../../tests/helpers/test-db.js';
import type { WorkspaceView } from '../contracts/types/workspace.js';
import { buildApp } from './app.js';
import { createDb } from './db/client.js';
import { changes, workspace } from './db/schema.js';
import { seedDatabase } from './seed.js';
import { seedProspects } from './seed-data.js';

const db = createDb(testDatabaseUrl());
const app = await buildApp({ db, ...testLogin });
const REASON = 'Their budget call is today';
const birch = { prospectId: 'birch' };
const delta = { prospectId: 'delta' };
const cedar = { prospectId: 'cedar' };
const suggested = [birch, delta, cedar];

const call = (
  method: 'GET' | 'PUT' | 'POST',
  url: string,
  payload?: object,
  headers: Record<string, string> = basicAuth(),
) => app.inject({ method, url, headers, payload });
const confirm = (slots: object[], revision = 1, role = 'manager') =>
  call('PUT', '/api/plan', { revision, role, slots });
const view = async (): Promise<WorkspaceView> => (await call('GET', '/api/workspace')).json();
const qualifyCedar = (version = 1) =>
  call('POST', '/api/prospects/cedar/updates', {
    version,
    role: 'rep',
    facts: { decision_maker: { status: 'known', value: 'Ana signs', sourceNote: 'Call' } },
  });

beforeEach(async () => {
  await emptyTables(db);
  await seedDatabase(db, seedProspects, '2026-11-30');
});
afterAll(async () => {
  await app.close();
  await closeDb(db);
});

describe('PUT /api/plan', () => {
  it('confirms the suggestion, raises the revision and returns the plan with its reasons', async () => {
    const response = await confirm(suggested);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ revision: 2, plan: { confirmedBy: 'manager' } });
    const { plan, revision, prospects } = await view();
    expect(revision).toBe(2);
    expect(plan).toEqual(response.json().plan);
    expect(plan?.slots.map((slot) => [slot.prospectId, slot.suggested, slot.lane])).toEqual([
      ['birch', true, 'advance'],
      ['delta', true, 'advance'],
      ['cedar', true, 'qualify'],
    ]);
    expect(plan?.slots[2]?.reasons).toEqual(prospects[2]?.evaluation?.reasons);
  });

  it('records the full plan in a change row', async () => {
    await confirm([birch, delta, { prospectId: 'fern', reason: REASON }], 1, 'rep');
    const rows = await db.select().from(changes);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: 'plan', prospectId: null, role: 'rep' });
    expect(rows[0]?.before).toEqual({ plan: null });
    expect(rows[0]?.after).toEqual({ plan: (await view()).plan });
    expect((await view()).plan?.slots[2]).toMatchObject({
      prospectId: 'fern',
      suggested: false,
      overrideReason: REASON,
    });
  });

  it('accepts the suggested three in another order and a Hold prospect with a reason', async () => {
    expect((await confirm([...suggested].reverse())).statusCode).toBe(200);
    const withHold = [birch, delta, { prospectId: 'alder', reason: REASON }];
    const response = await confirm(withHold, 2);
    expect(response.statusCode).toBe(200);
    expect(response.json().plan.slots[2]).toMatchObject({ prospectId: 'alder', lane: 'hold' });
  });

  it.each([
    ['REASON_REQUIRED', [birch, delta, { prospectId: 'fern' }]],
    ['REASON_REQUIRED', [birch, delta, { prospectId: 'alder', reason: 'Too short' }]],
    ['INVALID_PLAN', [birch, birch, cedar]],
    ['INVALID_PLAN', [birch, delta]],
    ['INVALID_PLAN', []],
    ['INVALID_PLAN', [birch, delta, { prospectId: 'gum', reason: REASON }]],
    ['INVALID_INPUT', [...suggested, { prospectId: 'fern', reason: REASON }]],
    ['INVALID_INPUT', [{ prospect: 'birch' }]],
  ])('answers 400 %s and saves nothing', async (code, slots) => {
    const response = await confirm(slots as object[]);
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code });
    expect(await view()).toMatchObject({ plan: null, revision: 1 });
    expect(await db.$count(changes)).toBe(0);
  });

  it('answers 409 for a revision read before a prospect update', async () => {
    expect((await qualifyCedar()).statusCode).toBe(200);

    const stale = await confirm(suggested, 1);
    expect(stale.statusCode).toBe(409);
    expect(stale.json()).toMatchObject({
      code: 'VERSION_CONFLICT',
      details: { currentRevision: 2 },
    });
    expect((await view()).plan).toBeNull();
    expect((await confirm(suggested, 2)).statusCode).toBe(200);
    expect((await confirm(suggested, 2)).statusCode).toBe(409);
  });

  it('keeps the slot reasons when a fact changes after confirming', async () => {
    const confirmed = (await confirm(suggested)).json().plan;
    expect((await qualifyCedar()).statusCode).toBe(200);

    const after = await view();
    expect(after.plan).toEqual(confirmed);
    const cedarNow = after.prospects.find((prospect) => prospect.id === 'cedar')?.evaluation;
    expect(cedarNow?.question).toBe('window_missing');
    expect(after.plan?.slots[2]?.reasons).not.toEqual(cedarNow?.reasons);
    const planRow = (await db.select().from(changes)).find((row) => row.kind === 'plan');
    expect(planRow?.after).toEqual({ plan: confirmed });
  });

  it('is cleared by Reset and needs a login', async () => {
    await confirm(suggested);
    await call('POST', '/api/reset', { sampleDay: '2026-12-01' });
    expect((await view()).plan).toBeNull();
    expect((await db.select().from(workspace))[0]?.plan).toBeNull();

    const anonymous = await call(
      'PUT',
      '/api/plan',
      { revision: 3, role: 'manager', slots: suggested },
      {},
    );
    expect(anonymous.statusCode).toBe(401);
  });
});
