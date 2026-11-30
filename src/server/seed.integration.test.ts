import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, emptyTables, testDatabaseUrl } from '../../tests/helpers/test-db.js';
import type { Prospect } from '../contracts/types/prospect.js';
import { createDb } from './db/client.js';
import { prospects, workspace } from './db/schema.js';
import { seedDatabase } from './seed.js';
import { seedProspects } from './seed-data.js';

const db = createDb(testDatabaseUrl());
const template = seedProspects[0] as Prospect;
const copies = (count: number): Prospect[] =>
  Array.from({ length: count }, (_, i) => ({ ...template, id: `copy-${i}`, name: `Copy ${i}` }));

beforeEach(() => emptyTables(db));
afterAll(() => closeDb(db));

describe('seedDatabase', () => {
  it('inserts the workspace and the six prospects', async () => {
    await seedDatabase(db, seedProspects, '2026-11-30');

    const [row, ...rest] = await db.select().from(workspace);
    expect(rest).toEqual([]);
    expect(row).toMatchObject({ id: 1, sampleDay: '2026-11-30', revision: 1, plan: null });
    const saved = await db.select().from(prospects).orderBy(prospects.name);
    expect(saved).toEqual(seedProspects);
  });

  it('refuses a second run and leaves the data unchanged', async () => {
    await seedDatabase(db, seedProspects, '2026-11-30');
    const before = [await db.select().from(workspace), await db.select().from(prospects)];

    await expect(seedDatabase(db, copies(2), '2026-12-25')).rejects.toThrow(/already has data/);

    expect([await db.select().from(workspace), await db.select().from(prospects)]).toEqual(before);
  });

  it('refuses when only prospects exist', async () => {
    await db.insert(prospects).values(copies(1));
    await expect(seedDatabase(db, seedProspects, '2026-11-30')).rejects.toThrow(/already has data/);
    expect(await db.select().from(workspace)).toEqual([]);
  });

  it('seeds a seventh prospect with no other change (D35)', async () => {
    const seventh: Prospect = { ...template, id: 'gum', name: 'Gum', potentialAcvUsd: 1 };
    await seedDatabase(db, [...seedProspects, seventh], '2026-11-30');
    expect(await db.$count(prospects)).toBe(7);
  });

  it.each([0, 1, 100])('seeds %d prospects', async (count) => {
    await seedDatabase(db, copies(count), '2026-11-30');
    expect(await db.$count(prospects)).toBe(count);
    expect(await db.$count(workspace)).toBe(1);
  });

  it('saves nothing when one prospect cannot be inserted', async () => {
    const duplicate = [...copies(2), ...copies(1)];
    await expect(seedDatabase(db, duplicate, '2026-11-30')).rejects.toThrow();
    expect(await db.$count(prospects)).toBe(0);
    expect(await db.$count(workspace)).toBe(0);
  });
});
