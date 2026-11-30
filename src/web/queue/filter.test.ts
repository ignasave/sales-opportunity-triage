import { describe, expect, it } from 'vitest';
import type { Prospect } from '../../contracts/types/prospect';
import type { ProspectView } from '../../contracts/types/workspace';
import { evaluateAll } from '../../domain/evaluate';
import { seedProspects } from '../../server/seed-data';
import { describeFilters, filterQueue, type QueueFilterValues } from './filter';

const views = (prospects: Prospect[]): ProspectView[] => {
  const { evaluations } = evaluateAll(prospects);
  return prospects.map((prospect) => ({
    ...prospect,
    evaluation: evaluations[prospect.id] ?? null,
  }));
};
const seed = views(seedProspects);
const cedar = seedProspects[2] as Prospect;
const none = { search: '', lane: null, fit: null };
const found = (filters: QueueFilterValues) => filterQueue(seed, filters).map((p) => p.name);

describe('filterQueue', () => {
  it('searches the name, ignoring case and surrounding spaces', () => {
    expect(found({ ...none, search: '  CED ' })).toEqual(['Cedar']);
    expect(found({ ...none, search: 'e' })).toHaveLength(5);
  });

  it('filters by lane and by fit', () => {
    expect(found({ ...none, lane: 'advance' })).toEqual(['Birch', 'Delta']);
    expect(found({ ...none, fit: 'strong' })).toEqual(['Birch', 'Delta', 'Fern']);
  });

  it('combines the filters', () => {
    expect(found({ search: 'e', lane: 'qualify', fit: 'strong' })).toEqual(['Fern']);
  });

  it.each(['', '   ', undefined])('matches all for the search %j', (search) => {
    expect(found({ search })).toHaveLength(seed.length);
  });

  it('returns an empty list when nothing matches', () => {
    expect(found({ ...none, search: 'zz' })).toEqual([]);
    expect(found({ ...none, lane: 'hold', fit: 'strong' })).toEqual([]);
  });

  it('leaves out a prospect without an evaluation when a lane is chosen', () => {
    const bare = [{ ...(seed[0] as ProspectView), evaluation: null }];
    expect(filterQueue(bare, { lane: 'hold' })).toEqual([]);
    expect(filterQueue(bare, {})).toHaveLength(1);
  });

  it.each([0, 1, 7, 100])('keeps all of %d matching prospects, in order', (count) => {
    const list = views(Array.from({ length: count }, (_, i) => ({ ...cedar, id: `p${i}` })));
    expect(filterQueue(list, { ...none, search: 'cedar' })).toEqual(list);
  });
});

describe('describeFilters', () => {
  it('names each active filter and nothing else', () => {
    expect(describeFilters(none)).toEqual([]);
    expect(describeFilters({ search: '   ' })).toEqual([]);
    expect(describeFilters({ search: ' zz ', lane: 'hold', fit: 'poor' })).toEqual([
      'name contains "zz"',
      'lane is Hold',
      'fit is Poor',
    ]);
  });
});
