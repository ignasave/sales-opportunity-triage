import { describe, expect, it } from 'vitest';
import type { Prospect } from '../contracts/types/prospect.js';
import { seedProspects } from '../server/seed-data.js';
import { classify } from './classify.js';
import { PRESSING_WINDOW_DAYS } from './constants.js';

const seed = (name: string) => seedProspects.find((p) => p.name === name) as Prospect;
const birchIn = (days: number): Prospect => {
  const birch = seed('Birch');
  const decision_window = { ...birch.facts.decision_window, value: { days, asStated: 'stated' } };
  return { ...birch, facts: { ...birch.facts, decision_window } as Prospect['facts'] };
};

describe('classify', () => {
  it('names the boundary as 30 days', () => {
    expect(PRESSING_WINDOW_DAYS).toBe(30);
  });

  it.each([
    [0, true],
    [1, true],
    [30, true],
    [31, false],
    [730, false],
  ])('an advance decision in %d days has pressing %s', (days, pressing) => {
    expect(classify(birchIn(days))).toMatchObject({ lane: 'advance', pressing, question: null });
  });

  it('gives the seeds their lane, question and also-ask', () => {
    const summary = seedProspects.map((p) => {
      const { lane, question, alsoAsk, pressing } = classify(p);
      return [p.name, lane, question, alsoAsk, pressing];
    });
    expect(summary).toEqual([
      ['Alder', 'hold', null, [], false],
      ['Birch', 'advance', null, ['budget'], true],
      ['Cedar', 'qualify', 'who_and_when', [], false],
      ['Delta', 'advance', null, ['decision_maker'], true],
      ['Elm', 'qualify', 'request_unclear', [], false],
      ['Fern', 'qualify', 'buyer_and_budget', [], false],
    ]);
  });

  it('is never pressing outside Advance, even with a short window', () => {
    expect(classify({ ...birchIn(0), fit: 'mixed' })).toMatchObject({
      lane: 'qualify',
      pressing: false,
    });
    expect(classify({ ...birchIn(0), fit: 'poor' })).toMatchObject({
      lane: 'hold',
      question: null,
      pressing: false,
    });
  });

  it('returns reasons as codes with parameters, never sentences', () => {
    for (const prospect of seedProspects) {
      const { reasons } = classify(prospect);
      expect(reasons.length).toBeGreaterThan(0);
      for (const reason of reasons) expect(reason.code).toMatch(/^[a-z]+\.[a-z_]+$/);
    }
  });

  it('classifies every combination of fit and fact status without a rule gap', () => {
    const birch = seed('Birch');
    const delta = seed('Delta');
    const elm = seed('Elm');
    const cedar = seed('Cedar').facts;
    let count = 0;
    for (const fit of ['strong', 'apparent', 'mixed', 'poor'] as const) {
      for (const decision_maker of [birch.facts.decision_maker, cedar.decision_maker]) {
        for (const budget of [delta.facts.budget, seed('Fern').facts.budget, cedar.budget]) {
          for (const decision_window of [birch.facts.decision_window, cedar.decision_window]) {
            for (const special_request of [
              elm.facts.special_request,
              seed('Alder').facts.special_request,
              cedar.special_request,
            ]) {
              const facts = { decision_maker, budget, decision_window, special_request };
              const result = classify({ fit, facts });
              expect(result.question === null).toBe(result.lane !== 'qualify');
              count += 1;
            }
          }
        }
      }
    }
    expect(count).toBe(144);
  });
});
