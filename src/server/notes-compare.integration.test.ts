import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  basicAuth,
  closeDb,
  emptyTables,
  testDatabaseUrl,
  testLogin,
} from '../../tests/helpers/test-db.js';
import { buildApp } from './app.js';
import { createDb } from './db/client.js';
import { seedProspects } from './seed-data.js';
import { seedDatabase } from './seed.js';

const db = createDb(testDatabaseUrl());
const noteModel = {
  extract: async () => [
    { key: 'budget' as const, status: 'known' as const, value: 'Set', quote: 'Budget is set.' },
  ],
  verify: async () => [true],
};
const failing = { ...noteModel, extract: () => Promise.reject(new Error('secret detail')) };
const app = await buildApp({ db, ...testLogin, noteModel });
const without = await buildApp({ db, ...testLogin });
const broken = await buildApp({ db, ...testLogin, noteModel: failing });

const headers = basicAuth();
const post = (path: string, payload: object, on = app, login: object = headers) =>
  on.inject({ method: 'POST', url: `/api/prospects/${path}`, headers: login as never, payload });
const get = (url: string) => app.inject({ method: 'GET', url, headers });
const read = async () => (await get('/api/workspace')).json();

beforeEach(async () => {
  await emptyTables(db);
  await seedDatabase(db, seedProspects, '2026-11-30');
});
afterAll(() => closeDb(db));

describe('POST note', () => {
  it('suggests facts and saves nothing', async () => {
    const before = await read();
    const response = await post('cedar/note', { note: 'Call today. Budget is set.' });
    expect([response.statusCode, response.json().accepted.length]).toEqual([200, 1]);
    expect(await read()).toEqual(before);
  });
  it('refuses a missing login, a bad note and an unknown prospect', async () => {
    const note = 'Budget is set.';
    expect((await post('cedar/note', { note }, app, {})).statusCode).toBe(401);
    expect((await post('cedar/note', { note: 'short' })).json().code).toBe('INVALID_NOTE');
    expect((await post('cedar/note', { note: 'x'.repeat(2001) })).statusCode).toBe(400);
    expect((await post('nobody/note', { note })).statusCode).toBe(404);
  });
  it('says so without a model, and hides why a model failed', async () => {
    const note = 'Budget is set.';
    expect((await post('cedar/note', { note }, without)).json().code).toBe('AI_UNAVAILABLE');
    const failed = await post('cedar/note', { note }, broken);
    expect([failed.statusCode, failed.body.includes('secret')]).toEqual([502, false]);
  });
});

describe('POST preview and GET compare', () => {
  const fit = { value: 'poor', reason: 'They need an on-site install' };
  it('previews a save without writing', async () => {
    const before = await read();
    const response = await post('cedar/preview', { version: 1, role: 'rep', fit });
    expect(response.json()).toMatchObject({
      before: { lane: 'qualify', position: 3 },
      after: { lane: 'hold', position: 6 },
    });
    expect(await read()).toEqual(before);
    expect((await post('cedar/preview', { version: 9, role: 'rep', fit })).statusCode).toBe(409);
  });
  it('compares two or three different prospects only', async () => {
    const good = await get('/api/compare?ids=fern,cedar');
    expect(good.json().steps).toMatchObject([{ ahead: 'cedar', behind: 'fern' }]);
    for (const ids of ['cedar', 'cedar,cedar', 'a,b,c,d', '']) {
      expect((await get(`/api/compare?ids=${ids}`)).statusCode).toBe(400);
    }
    expect((await get('/api/compare?ids=cedar,nobody')).statusCode).toBe(404);
  });
});
