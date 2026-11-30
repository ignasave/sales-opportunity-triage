import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  basicAuth,
  closeDb,
  emptyTables,
  testDatabaseUrl,
  testLogin,
} from '../../tests/helpers/test-db';
import type { Prospect } from '../contracts/types/prospect';
import type { WorkspaceView } from '../contracts/types/workspace';
import { buildApp } from './app';
import { createDb } from './db/client';
import { seedDatabase } from './seed';
import { seedProspects } from './seed-data';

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

  it('answers 503 NOT_SEEDED before the database is seeded', async () => {
    const response = await app.inject({ url: '/api/workspace', headers: basicAuth() });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ code: 'NOT_SEEDED' });
  });
});
