import { describe, expect, it } from 'vitest';
import { factsSchema, fitSchema, nextActionSchema, ownerSchema, prospectSchema } from './schemas';

const notAsked = {
  status: 'not_asked',
  value: null,
  sourceNote: null,
  recordedBy: null,
  recordedAt: null,
};
const known = (value: unknown) => ({
  status: 'known',
  value,
  sourceNote: 'Call with the buyer',
  recordedBy: 'rep',
  recordedAt: '2026-11-30T12:00:00.000Z',
});
const facts = {
  decision_maker: notAsked,
  budget: notAsked,
  decision_window: notAsked,
  special_request: notAsked,
};
const action = {
  text: 'Call the buyer about the contract',
  owner: 'rep_1',
  followUpDate: '2026-12-02',
  savedForLane: 'qualify',
  savedForQuestion: 'who_and_when',
};
const prospect = {
  id: 'cedar',
  name: 'Cedar',
  potentialAcvUsd: 70000,
  fit: 'apparent',
  fitReason: null,
  facts,
  nextAction: null,
  version: 1,
};

const accepts = (schema: { safeParse(v: unknown): { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success;

describe('factsSchema', () => {
  it('accepts four unasked facts', () => {
    expect(accepts(factsSchema, facts)).toBe(true);
  });

  it('accepts known facts with a value and a source note', () => {
    const value = {
      decision_maker: known('Buyer confirmed'),
      budget: known('Budget confirmed'),
      decision_window: known({ days: 14, asStated: 'within 14 days' }),
      special_request: known({ text: 'custom integration', support: 'unclear' }),
    };
    expect(accepts(factsSchema, value)).toBe(true);
  });

  it.each(['not_asked', 'known_missing'])('refuses a value when the status is %s', (status) => {
    const budget = { ...notAsked, status, value: 'About 50k' };
    expect(accepts(factsSchema, { ...facts, budget })).toBe(false);
    const decision_window = { ...notAsked, status, value: { days: 14, asStated: '14 days' } };
    expect(accepts(factsSchema, { ...facts, decision_window })).toBe(false);
  });

  it('accepts a known_missing fact with a note and no value', () => {
    const budget = { ...notAsked, status: 'known_missing', sourceNote: 'Asked, no answer yet' };
    expect(accepts(factsSchema, { ...facts, budget })).toBe(true);
  });

  it.each([null, undefined, '', '   '])('refuses a known fact with the value %j', (value) => {
    expect(accepts(factsSchema, { ...facts, decision_maker: known(value) })).toBe(false);
  });

  it.each([null, undefined, '', '   '])('refuses a known fact with the note %j', (sourceNote) => {
    const decision_maker = { ...known('Buyer confirmed'), sourceNote };
    expect(accepts(factsSchema, { ...facts, decision_maker })).toBe(false);
  });

  it.each([0, 1, 30, 730])('accepts a decision window of %d days', (days) => {
    const decision_window = known({ days, asStated: `${days} days` });
    expect(accepts(factsSchema, { ...facts, decision_window })).toBe(true);
  });

  it.each([-1, 731, 1.5, Number.NaN, '14', null])(
    'refuses a decision window of %j days',
    (days) => {
      const decision_window = known({ days, asStated: 'soon' });
      expect(accepts(factsSchema, { ...facts, decision_window })).toBe(false);
    },
  );

  it('refuses a special request with an unlisted support value', () => {
    const special_request = known({ text: 'custom integration', support: 'maybe' });
    expect(accepts(factsSchema, { ...facts, special_request })).toBe(false);
  });

  it('refuses an unlisted status, a missing fact and an extra fact key', () => {
    expect(accepts(factsSchema, { ...facts, budget: { ...notAsked, status: 'guessed' } })).toBe(
      false,
    );
    expect(accepts(factsSchema, { ...facts, budget: undefined })).toBe(false);
    expect(accepts(factsSchema, { ...facts, headcount: notAsked })).toBe(false);
  });
});

describe('fitSchema and ownerSchema', () => {
  it('accept only the listed values', () => {
    expect(['strong', 'apparent', 'mixed', 'poor'].every((fit) => accepts(fitSchema, fit))).toBe(
      true,
    );
    expect(accepts(fitSchema, 'great')).toBe(false);
    expect(['manager', 'rep_1', 'rep_2'].every((owner) => accepts(ownerSchema, owner))).toBe(true);
    expect(accepts(ownerSchema, 'rep_3')).toBe(false);
    expect(accepts(ownerSchema, '')).toBe(false);
  });
});

describe('nextActionSchema', () => {
  it('accepts a complete action', () => {
    expect(accepts(nextActionSchema, action)).toBe(true);
    expect(accepts(nextActionSchema, { ...action, savedForQuestion: null })).toBe(true);
  });

  it('accepts text of exactly 10 characters and refuses 9 after trimming', () => {
    expect(accepts(nextActionSchema, { ...action, text: 'Call buyer' })).toBe(true);
    expect(accepts(nextActionSchema, { ...action, text: '  Call them   ' })).toBe(false);
    expect(accepts(nextActionSchema, { ...action, text: '          ' })).toBe(false);
  });

  it.each(['text', 'owner', 'followUpDate', 'savedForLane'])('refuses a missing %s', (field) => {
    expect(accepts(nextActionSchema, { ...action, [field]: undefined })).toBe(false);
  });

  it('refuses a date that is not on the calendar', () => {
    expect(accepts(nextActionSchema, { ...action, followUpDate: '2026-02-30' })).toBe(false);
    expect(accepts(nextActionSchema, { ...action, followUpDate: '' })).toBe(false);
  });
});

describe('prospectSchema', () => {
  it('accepts a prospect with and without an action', () => {
    expect(accepts(prospectSchema, prospect)).toBe(true);
    expect(accepts(prospectSchema, { ...prospect, nextAction: action })).toBe(true);
  });

  it.each([0, -1, 1.5, null])('refuses a potential value of %j', (potentialAcvUsd) => {
    expect(accepts(prospectSchema, { ...prospect, potentialAcvUsd })).toBe(false);
  });

  it('refuses an empty id or name and a version of zero', () => {
    expect(accepts(prospectSchema, { ...prospect, id: '' })).toBe(false);
    expect(accepts(prospectSchema, { ...prospect, name: '' })).toBe(false);
    expect(accepts(prospectSchema, { ...prospect, version: 0 })).toBe(false);
  });

  it.each([0, 1, 7, 100])('accepts a list of %d prospects', (count) => {
    const list = Array.from({ length: count }, (_, i) => ({ ...prospect, id: `p${i}` }));
    expect(accepts(prospectSchema.array(), list)).toBe(true);
  });
});
