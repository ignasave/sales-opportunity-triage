import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  basicAuth,
  closeDb,
  emptyTables,
  testDatabaseUrl,
  testLogin,
} from '../../tests/helpers/test-db.js';
import type { Prospect } from '../contracts/types/prospect.js';
import type { WorkspaceView } from '../contracts/types/workspace.js';
import { buildApp } from './app.js';
import { createDb } from './db/client.js';
import { seedDatabase } from './seed.js';
import { seedProspects } from './seed-data.js';

const db = createDb(testDatabaseUrl());
const app = await buildApp({ db, ...testLogin });
const template = seedProspects[0] as Prospect;

async function readWorkspace(): Promise<WorkspaceView> {
  const response = await app.inject({ url: '/api/workspace', headers: basicAuth() });
  expect(response.statusCode).toBe(200);
  return response.json();
}

beforeEach(() => emptyTables(db));
afterAll(async () => {
  await app.close();
  await closeDb(db);
});

describe('GET /api/workspace', () => {
  it('returns the sample day, revision and the six seeded prospects', async () => {
    await seedDatabase(db, seedProspects, '2026-11-30');
    const view = await readWorkspace();

    expect(view).toMatchObject({ sampleDay: '2026-11-30', revision: 1, plan: null, history: [] });
    expect(view.prospects.map((p) => p.name).sort()).toEqual([
      'Alder',
      'Birch',
      'Cedar',
      'Delta',
      'Elm',
      'Fern',
    ]);
    const cedar = view.prospects.find((p) => p.id === 'cedar');
    expect(cedar).toMatchObject({ ...seedProspects[2] });
  });

  it('returns the seeds in queue order with lane, question, position, reasons and suggestion', async () => {
    await seedDatabase(db, seedProspects, '2026-11-30');
    const view = await readWorkspace();

    expect(view.suggestion).toEqual(['birch', 'delta', 'cedar']);
    const rows = view.prospects.map((p) => [
      p.name,
      p.evaluation?.position,
      p.evaluation?.lane,
      p.evaluation?.question,
      p.evaluation?.suggested,
      p.evaluation?.whyNot?.code ?? null,
    ]);
    expect(rows).toEqual([
      ['Birch', 1, 'advance', null, true, null],
      ['Delta', 2, 'advance', null, true, null],
      ['Cedar', 3, 'qualify', 'who_and_when', true, null],
      ['Fern', 4, 'qualify', 'buyer_and_budget', false, 'why_not.below_slots'],
      ['Elm', 5, 'qualify', 'request_unclear', false, 'why_not.below_slots'],
      ['Alder', 6, 'hold', null, false, 'why_not.hold'],
    ]);
    for (const prospect of view.prospects) {
      expect(prospect.evaluation?.reasons.length).toBeGreaterThanOrEqual(2);
    }
    expect(view.prospects[0]?.evaluation?.alsoAsk).toEqual(['budget']);
  });

  it.each([0, 1, 7, 100])('returns %d prospects when that many are seeded', async (count) => {
    const seed = Array.from({ length: count }, (_, i) => ({ ...template, id: `p${i}` }));
    await seedDatabase(db, seed, '2026-11-30');
    const view = await readWorkspace();
    expect(view.prospects).toHaveLength(count);
    expect(view.prospects.map((p) => p.evaluation?.position)).toEqual(seed.map((_, i) => i + 1));
    expect(view.suggestion).toEqual([]); // the template is Alder, on Hold
  });

  it('returns the history newest first, and none after a reset', async () => {
    await seedDatabase(db, seedProspects, '2026-11-30');
    const post = (method: 'POST' | 'PUT', url: string, payload: object) =>
      app.inject({ method, url, payload, headers: basicAuth() });
    const fact = { status: 'known', value: 'Ana signs', sourceNote: 'Call' };
    const update = { version: 1, role: 'rep', facts: { decision_maker: fact } };
    expect((await post('POST', '/api/prospects/cedar/updates', update)).statusCode).toBe(200);
    const slots = ['birch', 'delta', 'cedar'].map((prospectId) => ({ prospectId }));
    const plan = { revision: 2, role: 'manager', slots };
    expect((await post('PUT', '/api/plan', plan)).statusCode).toBe(200);

    const { history } = await readWorkspace();
    expect(history.map((entry) => [entry.kind, entry.role, entry.prospectId])).toEqual([
      ['plan', 'manager', null],
      ['update', 'rep', 'cedar'],
    ]);
    expect(history[0]).toMatchObject({
      before: { plan: null },
      after: { plan: { slots: [{}, {}, {}] } },
    });
    expect(history[1]).toMatchObject({
      before: { facts: { decision_maker: { status: 'not_asked' } }, lane: 'qualify', position: 3 },
      after: { facts: { decision_maker: { value: 'Ana signs' } }, question: 'window_missing' },
    });
    for (const entry of history) {
      expect(entry.id).toEqual(expect.any(String));
      expect(entry.summary).not.toBe('');
      expect(Number.isNaN(Date.parse(entry.at))).toBe(false);
    }

    const reset = { sampleDay: '2026-12-01' };
    expect((await post('POST', '/api/reset', reset)).statusCode).toBe(200);
    expect((await readWorkspace()).history).toEqual([]);
  });

  it('answers 503 NOT_SEEDED before the database is seeded', async () => {
    const response = await app.inject({ url: '/api/workspace', headers: basicAuth() });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ code: 'NOT_SEEDED' });
  });
});
