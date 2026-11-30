import { describe, expect, it } from 'vitest';
import type { Reason } from '../contracts/types/evaluation';
import type { Facts } from '../contracts/types/fact';
import type { Prospect } from '../contracts/types/prospect';
import { evaluateAll } from '../domain/evaluate';
import { seedProspects } from '../server/seed-data';
import { factStatusText, formatUsd, questionText, reasonText, windowText } from './present';

const FALLBACK = /^Reason not described/;
const cedar = seedProspects[2] as Prospect;
const reasonsOf = (prospects: Prospect[]): Reason[] =>
  Object.values(evaluateAll(prospects).evaluations).flatMap((evaluation) => [
    ...evaluation.reasons,
    ...(evaluation.whyNot ? [evaluation.whyNot] : []),
  ]);
const copies = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    ...(seedProspects[i % seedProspects.length] as Prospect),
    id: `p${i}`,
  }));

describe('reasonText', () => {
  it.each([
    ['the seed', seedProspects],
    ['no prospects', copies(0)],
    ['1 prospect', copies(1)],
    ['7 prospects', copies(7)],
    ['100 prospects', copies(100)],
  ])('has a translation for every reason on %s', (_label, prospects) => {
    for (const reason of reasonsOf(prospects)) {
      const text = reasonText(reason);
      expect(text, reason.code).not.toMatch(FALLBACK);
      expect(text, reason.code).not.toContain(reason.code);
      expect(text, reason.code).not.toMatch(/\{\{|\$t\(|undefined/);
    }
  });

  it('covers the reasons the seed does not produce', () => {
    const codes = ['position.by_window', 'position.by_name', 'qualify.window_unknown'];
    for (const code of codes) {
      const params = { group: 'advance_later', rank: 2, behind: 'Birch', status: 'known_missing' };
      expect(reasonText({ code, params })).not.toMatch(FALLBACK);
    }
    const ready = { code: 'advance.ready', params: { confirmed: 'both', days: 1 } };
    expect(reasonText(ready)).toContain('1 day.');
    expect(reasonText({ ...ready, params: { confirmed: 'budget', days: 0 } })).toContain('0 days.');
  });

  it.each(['made.up', '', 'hold', 'position'])('falls back to a visible text for "%s"', (code) => {
    expect(reasonText({ code, params: {} })).toMatch(FALLBACK);
  });
});

describe('questionText', () => {
  it('names each question, and says so when there is none', () => {
    expect(questionText('who_and_when')).toBe('Who signs, by when?');
    expect(questionText('fit_apparent')).toBe('What confirms the fit?');
    expect(questionText(null)).toBe('No open question');
  });
});

describe('factStatusText and windowText', () => {
  const asked: Facts['decision_window'] = {
    status: 'known_missing',
    value: null,
    sourceNote: null,
    recordedBy: null,
    recordedAt: null,
  };

  it('reads an unknown window as its status, never as a date', () => {
    expect(windowText(cedar.facts.decision_window)).toBe('Not asked');
    expect(windowText(asked)).toBe('Asked, not confirmed');
    expect(windowText(undefined)).toBe('Not asked');
    expect(windowText(asked)).not.toMatch(/\d/);
  });

  it('gives the words as stated when the window is known', () => {
    expect(windowText((seedProspects[1] as Prospect).facts.decision_window)).toBe(
      'wants to decide within 14 days',
    );
    expect(factStatusText((seedProspects[1] as Prospect).facts.decision_maker)).toBe('Confirmed');
    expect(factStatusText(null)).toBe('Not asked');
  });
});

describe('formatUsd', () => {
  it('formats whole dollars, including zero', () => {
    expect(formatUsd(70000)).toBe('$70,000');
    expect(formatUsd(0)).toBe('$0');
  });
});
