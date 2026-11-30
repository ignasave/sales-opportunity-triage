import { describe, expect, it } from 'vitest';
import type { Fact } from '../contracts/types/fact.js';
import type { Prospect } from '../contracts/types/prospect.js';
import { seedProspects } from '../server/seed-data.js';
import { SLOT_COUNT } from './constants.js';
import { evaluateAll } from './evaluate.js';

const seed = (name: string) => seedProspects.find((p) => p.name === name) as Prospect;
const known = <V>(value: V): Fact<V> => ({
  status: 'known',
  value,
  sourceNote: 'Call',
  recordedBy: 'rep',
  recordedAt: '2026-11-30T12:00:00.000Z',
});
const replace = (changed: Prospect) =>
  seedProspects.map((prospect) => (prospect.id === changed.id ? changed : prospect));
const cedar = seed('Cedar');
const fern = seed('Fern');
const order = (prospects: Prospect[]) => {
  const { evaluations } = evaluateAll(prospects);
  return [...prospects]
    .sort((a, b) => (evaluations[a.id]?.position ?? 0) - (evaluations[b.id]?.position ?? 0))
    .map((prospect) => prospect.name);
};

describe('evaluateAll', () => {
  it('suggests Birch, Delta and Cedar at the start', () => {
    const { evaluations, suggestion } = evaluateAll(seedProspects);
    expect(SLOT_COUNT).toBe(3);
    expect(suggestion).toEqual(['birch', 'delta', 'cedar']);
    expect(order(seedProspects)).toEqual(['Birch', 'Delta', 'Cedar', 'Fern', 'Elm', 'Alder']);
    expect(evaluations.cedar).toEqual({
      lane: 'qualify',
      question: 'who_and_when',
      alsoAsk: [],
      position: 3,
      suggested: true,
      reasons: [
        { code: 'qualify.window_unknown', params: { status: 'not_asked' } },
        { code: 'qualify.buyer_and_budget_unconfirmed', params: {} },
        { code: 'qualify.fit_not_strong', params: { fit: 'apparent' } },
        { code: 'position.first_by_value', params: { group: 'qualify', rank: 1, ahead: 'Fern' } },
      ],
      whyNot: null,
    });
  });

  it('moves Cedar to second once its buyer, a 21-day window and a strong fit are recorded', () => {
    const qualified: Prospect = {
      ...cedar,
      fit: 'strong',
      facts: {
        ...cedar.facts,
        decision_maker: known('Ana signs'),
        decision_window: known({ days: 21, asStated: 'in three weeks' }),
      },
    };
    const { evaluations, suggestion } = evaluateAll(replace(qualified));
    expect(suggestion).toEqual(['birch', 'cedar', 'delta']);
    expect(order(replace(qualified))).toEqual(['Birch', 'Cedar', 'Delta', 'Fern', 'Elm', 'Alder']);
    expect(evaluations.cedar).toMatchObject({ lane: 'advance', question: null, position: 2 });
    expect(evaluations.cedar?.reasons.at(-1)).toEqual({
      code: 'position.by_window',
      params: { group: 'advance_pressing', rank: 2, behind: 'Birch' },
    });
  });

  it('suggests Birch, Fern, Delta when Fern has a confirmed budget from the start', () => {
    const funded: Prospect = { ...fern, facts: { ...fern.facts, budget: known('Approved') } };
    expect(evaluateAll(replace(funded)).suggestion).toEqual(['birch', 'fern', 'delta']);
    expect(order(replace(funded))).toEqual(['Birch', 'Fern', 'Delta', 'Cedar', 'Elm', 'Alder']);
  });

  it.each([70001, 10000000])('never advances Cedar by raising only its value to %d', (value) => {
    const { evaluations, suggestion } = evaluateAll(replace({ ...cedar, potentialAcvUsd: value }));
    expect(evaluations.cedar).toMatchObject({ lane: 'qualify', position: 3 });
    expect(suggestion).toEqual(['birch', 'delta', 'cedar']);
  });

  it('gives every prospect a position reason and every unsuggested one a why-not', () => {
    const { evaluations } = evaluateAll(seedProspects);
    for (const evaluation of Object.values(evaluations)) {
      expect(evaluation.reasons.filter((r) => r.code.startsWith('position.'))).toHaveLength(1);
      expect(evaluation.whyNot === null).toBe(evaluation.suggested);
    }
    expect(evaluations.fern?.whyNot).toEqual({
      code: 'why_not.below_slots',
      params: { behind: 'Cedar', slots: 3 },
    });
    expect(evaluations.elm?.whyNot?.params).toEqual({ behind: 'Fern', slots: 3 });
    expect(evaluations.alder?.whyNot).toEqual({ code: 'why_not.hold', params: {} });
    expect(evaluations.fern?.reasons.at(-1)).toEqual({
      code: 'position.by_value',
      params: { group: 'qualify', rank: 2, behind: 'Cedar' },
    });
  });

  it('suggests fewer when fewer than three are not on Hold, and never a Hold', () => {
    const alder = seed('Alder');
    const held = (name: string): Prospect => ({ ...alder, id: name.toLowerCase(), name });
    const two = evaluateAll([held('Hold1'), cedar, held('Hold2'), fern, alder]);
    expect(two.suggestion).toEqual(['cedar', 'fern']);
    expect(Object.values(two.evaluations).filter((e) => e.suggested)).toHaveLength(2);
    expect(evaluateAll([cedar]).suggestion).toEqual(['cedar']);
    expect(evaluateAll([alder, held('Hold1')]).suggestion).toEqual([]);
    expect(evaluateAll([]).suggestion).toEqual([]);
    expect(evaluateAll([]).evaluations).toEqual({});
  });

  it('reports a tie broken by name', () => {
    const twin: Prospect = { ...cedar, id: 'cedar-2', name: 'Cedar 2' };
    expect(evaluateAll([twin, cedar]).evaluations['cedar-2']?.reasons.at(-1)).toEqual({
      code: 'position.by_name',
      params: { group: 'qualify', rank: 2, behind: 'Cedar' },
    });
  });

  it.each([1, 7, 100])('gives %d prospects the positions 1 to n', (count) => {
    const many = Array.from({ length: count }, (_, i) => ({
      ...(seedProspects[i % 6] as Prospect),
      id: `p${i}`,
    }));
    const { evaluations, suggestion } = evaluateAll(many);
    const positions = Object.values(evaluations).map((evaluation) => evaluation.position);
    expect(positions.sort((a, b) => a - b)).toEqual(many.map((_, i) => i + 1));
    const candidates = many.filter((prospect) => prospect.fit !== 'poor').length;
    expect(suggestion).toHaveLength(Math.min(SLOT_COUNT, candidates));
  });

  it('says what put the first of a group ahead of the next one', () => {
    const { evaluations } = evaluateAll(seedProspects);
    expect(evaluations.birch?.reasons).toContainEqual({
      code: 'position.first_by_window',
      params: { group: 'advance_pressing', rank: 1, ahead: 'Delta' },
    });
    // Alder is the only one on Hold, so there is nothing to be ahead of.
    expect(evaluations.alder?.reasons).toContainEqual({
      code: 'position.first',
      params: { group: 'hold', rank: 1 },
    });
  });
});
