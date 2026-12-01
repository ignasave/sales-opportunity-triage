import { describe, expect, it } from 'vitest';
import type { Prospect } from '../../contracts/types/prospect';
import { seedProspects } from '../../server/seed-data';
import { isDirty, toDraft, toUpdateInput } from './draft';

const [alder, birch, cedar] = seedProspects as [Prospect, Prospect, Prospect];
const action = {
  text: 'Call Ana about terms',
  owner: 'rep_1',
  followUpDate: '2026-12-03',
} as const;
const withAction: Prospect = {
  ...cedar,
  nextAction: { ...action, savedForLane: 'qualify', savedForQuestion: 'who_and_when' },
};
const buyer = { status: 'known', value: 'Ana signs', sourceNote: 'Call' } as const;

describe('toDraft and isDirty', () => {
  it.each([0, 1, 7, 100])('makes %d untouched drafts that send no change', (count) => {
    const drafts = Array.from({ length: count }, (_, i) =>
      toDraft(seedProspects[i % seedProspects.length] as Prospect),
    );
    for (const draft of drafts) {
      expect(isDirty(draft)).toBe(false);
      expect(toUpdateInput(draft, draft.baseline, 'rep')).toEqual({
        version: draft.baseline.version,
        role: 'rep',
      });
    }
  });

  it('starts unknown facts and a missing action as empty fields, never as values', () => {
    const { values } = toDraft(cedar);
    expect(values.facts.decision_window).toEqual({
      status: 'not_asked',
      days: '',
      asStated: '',
      sourceNote: '',
    });
    expect(values.action).toEqual({ text: '', owner: '', followUpDate: null });
    expect(toDraft(withAction).values.action).toEqual(action);
  });
});

describe('toUpdateInput', () => {
  it('sends one edited fact and nothing else', () => {
    const draft = toDraft(cedar);
    draft.values.facts.decision_maker = buyer;
    expect(isDirty(draft)).toBe(true);
    expect(toUpdateInput(draft, cedar, 'manager')).toEqual({
      version: 1,
      role: 'manager',
      facts: { decision_maker: buyer },
    });
  });

  it('sends a known window and request as their parts, and an unknown status with its note', () => {
    const draft = toDraft(alder);
    draft.values.facts.decision_window = {
      status: 'known',
      days: 0,
      asStated: 'today',
      sourceNote: 'Call',
    };
    draft.values.facts.special_request.status = 'known_missing';
    draft.values.facts.budget = { status: 'known', value: '', sourceNote: '' };
    expect(toUpdateInput(draft, alder, 'rep').facts).toEqual({
      decision_window: {
        status: 'known',
        value: { days: 0, asStated: 'today' },
        sourceNote: 'Call',
      },
      special_request: {
        status: 'known_missing',
        sourceNote: alder.facts.special_request.sourceNote,
      },
      budget: { status: 'known', value: '', sourceNote: '' },
    });
  });

  it('does not send a fact that changed elsewhere and was not edited in the draft', () => {
    const draft = toDraft(cedar);
    draft.values.facts.decision_maker = buyer;
    const budget = birch.facts.decision_maker as Prospect['facts']['budget']; // confirmed elsewhere, after the draft was made
    const latest: Prospect = { ...cedar, version: 2, facts: { ...cedar.facts, budget } };
    const input = toUpdateInput(draft, latest, 'rep');
    expect(input.version).toBe(2);
    expect(Object.keys(input.facts ?? {})).toEqual(['decision_maker']);
  });

  it('sends the fit with its reason only when the fit differs', () => {
    const draft = toDraft(cedar);
    draft.values.fitReason = 'A reason without a change';
    expect(isDirty(draft)).toBe(false);
    draft.values.fit = 'strong';
    expect(toUpdateInput(draft, cedar, 'rep').fit).toEqual({
      value: 'strong',
      reason: 'A reason without a change',
    });
  });

  it('sends null when all three action fields are emptied', () => {
    const draft = toDraft(withAction);
    draft.values.action = { text: '  ', owner: '', followUpDate: null };
    expect(toUpdateInput(draft, withAction, 'rep').action).toBeNull();
  });

  it('sends a partly filled action as it is, so the server can name the missing fields', () => {
    const draft = toDraft(cedar);
    draft.values.action.text = 'Call Ana about terms';
    expect(toUpdateInput(draft, cedar, 'rep').action).toEqual({
      text: 'Call Ana about terms',
      owner: null,
      followUpDate: null,
    });
    draft.values.action = { text: '', owner: '', followUpDate: '' };
    expect(isDirty(draft)).toBe(false);
  });
});
