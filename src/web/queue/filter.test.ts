import { describe, expect, it } from 'vitest';
import type { Prospect } from '../../contracts/types/prospect';
import type { ProspectView } from '../../contracts/types/workspace';
import { evaluateAll } from '../../domain/evaluate';
import { seedProspects } from '../../server/seed-data';
import { describeFilters, filterQueue } from './filter';

const views = (prospects: Prospect[]): ProspectView[] => {
  const { evaluations } = evaluateAll(prospects);
  return prospects.map((prospect) => ({
    ...prospect,
    evaluation: evaluations[prospect.id] ?? null,
  }));
};
const seed = views(seedProspects);
const names = (list: ProspectView[]) => list.map((prospect) => prospect.name);
const none = { search: '', lane: null, fit: null };

describe('filterQueue', () => {
  it('searches the name, ignoring case and surrounding spaces', () => {
    expect(names(filterQueue(seed, { ...none, search: '  CED ' }))).toEqual(['Cedar']);
    expect(names(filterQueue(seed, { ...none, search: 'e' }))).toHaveLength(5);
  });

  it('filters by lane and by fit', () => {
    expect(names(filterQueue(seed, { ...none, lane: 'advance' }))).toEqual(['Birch', 'Delta']);
    expect(names(filterQueue(seed, { ...none, fit: 'strong' }))).toEqual([
      'Birch',
      'Delta',
      'Fern',
    ]);
  });

  it('combines the filters', () => {
    const filters = { search: 'e', lane: 'qualify', fit: 'strong' } as const;
    expect(names(filterQueue(seed, filters))).toEqual(['Fern']);
  });

  it.each(['', '   ', undefined])('matches all for the search %j', (search) => {
    expect(filterQueue(seed, { search })).toHaveLength(seed.length);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterQueue(seed, { ...none, search: 'zz' })).toEqual([]);
    expect(filterQueue(seed, { ...none, lane: 'hold', fit: 'strong' })).toEqual([]);
  });

  it('leaves out a prospect without an evaluation when a lane is chosen', () => {
    const bare = [{ ...(seed[0] as ProspectView), evaluation: null }];
    expect(filterQueue(bare, { lane: 'hold' })).toEqual([]);
    expect(filterQueue(bare, {})).toHaveLength(1);
  });

  it.each([0, 1, 7, 100])('keeps the order of %d prospects', (count) => {
    const list = views(
      Array.from({ length: count }, (_, i) => ({ ...(seedProspects[2] as Prospect), id: `p${i}` })),
    );
    expect(filterQueue(list, { ...none, search: 'cedar' }).map((p) => p.id)).toEqual(
      list.map((p) => p.id),
    );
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
