import { eq, sql } from 'drizzle-orm';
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
import { changes, prospects, workspace } from './db/schema.js';
import { seedDatabase } from './seed.js';
import { seedProspects } from './seed-data.js';

const db = createDb(testDatabaseUrl());
const app = await buildApp({ db, ...testLogin });
const SAMPLE_DAY = '2026-11-30';

const base = { version: 1, role: 'rep' };
const draft = {
  text: 'Call Ana to confirm the signing date',
  owner: 'rep_1',
  followUpDate: '2026-12-02',
};
const buyer = { status: 'known', value: 'Ana signs', sourceNote: 'Call on Monday' };
const in21Days = {
  status: 'known',
  value: { days: 21, asStated: 'in three weeks' },
  sourceNote: 'Call on Monday',
};

const update = (payload: unknown, id = 'cedar', headers: Record<string, string> = basicAuth()) =>
  app.inject({
    method: 'POST',
    url: `/api/prospects/${id}/updates`,
    headers,
    payload: payload as object,
  });
const stored = async (id = 'cedar') => {
  const [row] = await db.select().from(prospects).where(eq(prospects.id, id));
  return row;
};
const revision = async () => (await db.select().from(workspace))[0]?.revision;

beforeEach(async () => {
  await emptyTables(db);
  await seedDatabase(db, seedProspects, SAMPLE_DAY);
});
afterAll(async () => {
  await app.close();
  await closeDb(db);
});

describe('POST /api/prospects/:id/updates', () => {
  it('saves facts and returns lane and position before and after', async () => {
    const response = await update({
      ...base,
      facts: { decision_maker: buyer, decision_window: in21Days },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      prospectId: 'cedar',
      version: 2,
      revision: 2,
      before: { lane: 'qualify', question: 'who_and_when', position: 3, fit: 'apparent' },
      after: { lane: 'qualify', question: 'fit_apparent', position: 3, fit: 'apparent' },
    });
    const cedar = await stored();
    expect(cedar).toMatchObject({ version: 2, fit: 'apparent', nextAction: null });
    expect(cedar?.facts.decision_maker).toMatchObject({ ...buyer, recordedBy: 'rep' });
    expect(cedar?.facts.budget).toEqual(seedProspects[2]?.facts.budget);
    expect(await revision()).toBe(2);
  });

  it('moves Cedar from Qualify, third, to Advance, second, and records one change', async () => {
    await update({ ...base, facts: { decision_maker: buyer, decision_window: in21Days } });
    const response = await update({
      version: 2,
      role: 'manager',
      fit: { value: 'strong', reason: 'Same shape as Birch' },
      action: draft,
    });

    expect(response.json()).toMatchObject({
      version: 3,
      revision: 3,
      before: { lane: 'qualify', position: 3, action: null, fitReason: null },
      after: {
        lane: 'advance',
        question: null,
        position: 2,
        fit: 'strong',
        fitReason: 'Same shape as Birch',
        action: { ...draft, savedForLane: 'advance', savedForQuestion: null },
      },
    });
    const rows = await db.select().from(changes).orderBy(changes.createdAt);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ prospectId: 'cedar', kind: 'update', role: 'manager' });
    expect(rows[1]?.before).toMatchObject({ lane: 'qualify', position: 3, fit: 'apparent' });
    expect(rows[1]?.after).toMatchObject({ lane: 'advance', position: 2, fit: 'strong' });
    expect(rows[1]?.after).toHaveProperty('facts.decision_maker.value', 'Ana signs');
    expect((await stored())?.nextAction).toMatchObject({ savedForLane: 'advance' });
  });

  it.each([
    ['INCOMPLETE_ACTION', { action: { text: draft.text } }, { missing: ['owner', 'followUpDate'] }],
    ['INCOMPLETE_ACTION', { action: {} }, { missing: ['text', 'owner', 'followUpDate'] }],
    ['INVALID_ACTION', { action: { ...draft, text: 'Too short' } }, { field: 'text' }],
    [
      'INVALID_DATE',
      { action: { ...draft, followUpDate: '2026-02-30' } },
      { field: 'followUpDate' },
    ],
    [
      'INVALID_DATE',
      { action: { ...draft, followUpDate: '2026-11-29' } },
      { field: 'followUpDate' },
    ],
    ['REASON_REQUIRED', { fit: { value: 'strong' } }, { field: 'fit.reason' }],
    ['REASON_REQUIRED', { fit: { value: 'strong', reason: 'Too short' } }, { field: 'fit.reason' }],
    [
      'INVALID_FACT',
      { facts: { decision_maker: { status: 'known' } } },
      { fact: 'decision_maker' },
    ],
    ['NO_CHANGE', {}, {}],
    ['NO_CHANGE', { action: null }, {}],
  ])('answers 400 %s for %j and saves nothing', async (code, part, details) => {
    // Facts sent with the refused part must not be saved either.
    const facts = 'facts' in part || code === 'NO_CHANGE' ? {} : { facts: { budget: buyer } };
    const response = await update({ ...base, ...facts, ...part });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code, details });
    expect(await stored()).toEqual(seedProspects[2]);
    expect(await revision()).toBe(1);
    expect(await db.$count(changes)).toBe(0);
  });

  it.each([
    ['an unknown owner', { ...base, action: { ...draft, owner: 'rep_3' } }],
    ['an unknown key', { ...base, potentialAcvUsd: 1 }],
    ['a missing version', { role: 'rep', action: draft }],
    ['an empty body', {}],
    ['no body', undefined],
  ])('answers 400 INVALID_INPUT for %s', async (_name, payload) => {
    const response = await update(payload);
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'INVALID_INPUT' });
    expect(await db.$count(changes)).toBe(0);
  });

  it('accepts the sample day as the follow-up date and removes the action on null', async () => {
    const saved = await update({ ...base, action: { ...draft, followUpDate: SAMPLE_DAY } });
    expect(saved.statusCode).toBe(200);
    expect((await stored())?.nextAction).toEqual({
      ...draft,
      followUpDate: SAMPLE_DAY,
      savedForLane: 'qualify',
      savedForQuestion: 'who_and_when',
    });

    const removed = await update({ version: 2, role: 'rep', action: null });
    expect(removed.json()).toMatchObject({
      before: { action: { text: draft.text } },
      after: { action: null },
    });
    expect((await stored())?.nextAction).toBeNull();
  });

  it('answers 409 VERSION_CONFLICT for an outdated version and records a repeat once', async () => {
    const request = { ...base, facts: { decision_maker: buyer } };
    expect((await update(request)).statusCode).toBe(200);

    const repeat = await update(request);
    expect(repeat.statusCode).toBe(409);
    expect(repeat.json()).toMatchObject({
      code: 'VERSION_CONFLICT',
      details: { currentVersion: 2 },
    });
    expect(await db.$count(changes)).toBe(1);
    expect(await revision()).toBe(2);
    expect((await update({ ...request, version: 7 })).statusCode).toBe(409);
  });

  it('re-saves the same action once its question has changed', async () => {
    await update({ ...base, action: draft });
    await update({
      version: 2,
      role: 'rep',
      facts: { decision_maker: buyer, decision_window: in21Days },
    });
    expect((await stored())?.nextAction).toMatchObject({ savedForQuestion: 'who_and_when' });

    const kept = await update({ version: 3, role: 'manager', action: draft });
    expect(kept.statusCode).toBe(200);
    expect((await stored())?.nextAction).toMatchObject({
      savedForLane: 'qualify',
      savedForQuestion: 'fit_apparent',
    });
    expect((await update({ version: 4, role: 'manager', action: draft })).json()).toMatchObject({
      code: 'NO_CHANGE',
    });
  });

  it('leaves the prospect and the revision unchanged when the changes insert fails', async () => {
    await db.execute(
      sql`ALTER TABLE changes ADD CONSTRAINT fail_for_test CHECK (kind <> 'update')`,
    );
    try {
      const response = await update({ ...base, facts: { decision_maker: buyer }, action: draft });
      expect(response.statusCode).toBe(500);
      expect(response.json()).toMatchObject({ code: 'INTERNAL' });
    } finally {
      await db.execute(sql`ALTER TABLE changes DROP CONSTRAINT fail_for_test`);
    }
    expect(await stored()).toEqual(seedProspects[2]);
    expect(await revision()).toBe(1);
    expect(await db.$count(changes)).toBe(0);
  });

  it('answers 404 for an unknown prospect and 401 without a login', async () => {
    const missing = await update({ ...base, action: draft }, 'gum');
    expect(missing.statusCode).toBe(404);
    expect(missing.json()).toMatchObject({ code: 'PROSPECT_NOT_FOUND' });
    expect((await update({ ...base, action: draft }, 'cedar', {})).statusCode).toBe(401);
    expect(await db.$count(changes)).toBe(0);
  });
});
