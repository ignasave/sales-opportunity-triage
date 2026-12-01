import { describe, expect, it } from 'vitest';
import type { Prospect } from '../contracts/types/prospect.js';
import { seedProspects } from '../server/seed-data.js';
import { compareProspects } from './compare.js';

const pick = (...names: string[]): Prospect[] =>
  seedProspects.filter((p) => names.includes(p.name));
const steps = (...names: string[]) =>
  compareProspects(pick(...names)).map(({ ahead, behind, reason }) => [ahead, behind, reason.code]);

describe('compareProspects', () => {
  it('puts Birch ahead of Alder by group, whatever their value', () => {
    expect(steps('Alder', 'Birch')).toEqual([['birch', 'alder', 'compare.by_group']]);
  });
  it('names value, fit and window when those decide', () => {
    expect(steps('Cedar', 'Fern')).toEqual([['cedar', 'fern', 'compare.by_value']]);
    expect(steps('Elm', 'Fern')).toEqual([['fern', 'elm', 'compare.by_fit']]);
    expect(steps('Birch', 'Delta')).toEqual([['birch', 'delta', 'compare.by_window']]);
  });
  it('returns one step per neighbour for three', () => {
    expect(steps('Birch', 'Cedar', 'Elm')).toHaveLength(2);
  });
});
