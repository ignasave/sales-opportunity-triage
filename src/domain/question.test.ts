import { describe, expect, it } from 'vitest';
import type { Fact, Facts } from '../contracts/types/fact.js';
import type { Prospect } from '../contracts/types/prospect.js';
import { seedProspects } from '../server/seed-data.js';
import { chooseQuestion } from './question.js';

const known = <V>(value: V): Fact<V> => ({
  status: 'known',
  value,
  sourceNote: 'Call',
  recordedBy: 'rep',
  recordedAt: '2026-11-30T12:00:00.000Z',
});
const seed = (name: string) => seedProspects.find((p) => p.name === name) as Prospect;
const cedar = seed('Cedar');
const buyer = known('Ana signs');
const in21Days = known({ days: 21, asStated: 'in three weeks' });
const unclear = known({ text: 'custom integration', support: 'unclear' as const });
const missing = {
  status: 'known_missing',
  value: null,
  sourceNote: 'Asked, no answer',
  recordedBy: 'rep',
  recordedAt: '2026-11-30T12:00:00.000Z',
} as const;
const ask = (fit: Prospect['fit'], facts: Partial<Facts>) =>
  chooseQuestion({ fit, facts: { ...cedar.facts, ...facts } });

describe('chooseQuestion', () => {
  it('returns each code for the case it names, in the listed order', () => {
    expect(ask('strong', { special_request: unclear })).toBe('request_unclear');
    expect(ask('strong', { decision_maker: buyer })).toBe('window_missing');
    expect(ask('strong', { decision_window: in21Days })).toBe('buyer_and_budget');
    expect(ask('apparent', { decision_maker: buyer, decision_window: in21Days })).toBe(
      'fit_apparent',
    );
    expect(ask('mixed', { decision_maker: buyer, decision_window: in21Days })).toBe('fit_mixed');
  });

  it('combines a missing window and an unconfirmed buyer into who_and_when', () => {
    expect(ask('strong', {})).toBe('who_and_when');
    expect(ask('strong', { decision_maker: missing, budget: known('Approved') })).toBe(
      'who_and_when',
    );
    expect(ask('strong', { decision_maker: buyer, decision_window: missing })).toBe(
      'window_missing',
    );
  });

  it('asks the earlier question when several apply', () => {
    expect(ask('mixed', { special_request: unclear })).toBe('request_unclear');
    expect(ask('mixed', {})).toBe('who_and_when');
    expect(ask('apparent', { decision_window: in21Days })).toBe('buyer_and_budget');
    expect(ask('mixed', { decision_window: in21Days, budget: missing })).toBe('buyer_and_budget');
  });

  it('answers for the seeds', () => {
    expect(chooseQuestion(cedar)).toBe('who_and_when');
    expect(chooseQuestion(seed('Fern'))).toBe('buyer_and_budget');
    expect(chooseQuestion(seed('Elm'))).toBe('request_unclear');
  });

  it('asks what confirms the fit once Cedar has a buyer and a 21-day window', () => {
    expect(ask('apparent', { decision_maker: buyer, decision_window: in21Days })).toBe(
      'fit_apparent',
    );
  });

  it('throws when nothing is open, so a rule gap is never silent', () => {
    const ready = { decision_maker: buyer, decision_window: in21Days };
    expect(() => ask('strong', ready)).toThrow(/No question/);
    expect(() => ask('poor', ready)).toThrow(/No question/);
  });
});
