import { describe, expect, it } from 'vitest';
import { prospectSchema } from '../contracts/schemas.js';
import { seedProspects } from './seed-data.js';

const byName = (name: string) => {
  const prospect = seedProspects.find((entry) => entry.name === name);
  if (!prospect) throw new Error(`No seed named ${name}`);
  return prospect;
};

describe('seedProspects', () => {
  it('holds the six prospects of the brief with their values and fit', () => {
    expect(seedProspects.map((p) => [p.name, p.potentialAcvUsd, p.fit])).toEqual([
      ['Alder', 120000, 'poor'],
      ['Birch', 24000, 'strong'],
      ['Cedar', 70000, 'apparent'],
      ['Delta', 45000, 'strong'],
      ['Elm', 90000, 'mixed'],
      ['Fern', 18000, 'strong'],
    ]);
  });

  it('passes the prospect schema, with a lowercase id, version 1 and no action', () => {
    for (const prospect of seedProspects) {
      expect(prospectSchema.safeParse(prospect).error).toBeUndefined();
      expect(prospect.id).toBe(prospect.name.toLowerCase());
      expect(prospect.version).toBe(1);
      expect(prospect.nextAction).toBeNull();
    }
    expect(new Set(seedProspects.map((p) => p.id)).size).toBe(seedProspects.length);
  });

  it('matches the seeded-facts table of the design', () => {
    const statuses = Object.fromEntries(
      seedProspects.map((p) => [
        p.name,
        [
          p.facts.decision_maker.status,
          p.facts.budget.status,
          p.facts.decision_window.value?.days ?? p.facts.decision_window.status,
          p.facts.special_request.value?.support ?? p.facts.special_request.status,
        ],
      ]),
    );
    expect(statuses).toEqual({
      Alder: ['not_asked', 'not_asked', 180, 'unsupported'],
      Birch: ['known', 'not_asked', 14, 'not_asked'],
      Cedar: ['not_asked', 'not_asked', 'not_asked', 'not_asked'],
      Delta: ['not_asked', 'known', 30, 'not_asked'],
      Elm: ['not_asked', 'not_asked', 60, 'unclear'],
      Fern: ['not_asked', 'known_missing', 14, 'not_asked'],
    });
  });

  it('keeps the words as stated and never gives an unknown a value', () => {
    expect(byName('Alder').facts.decision_window.value?.asStated).toBe('six months');
    expect(byName('Alder').facts.special_request.value?.text).toBe('regulated workflow');
    expect(byName('Birch').facts.decision_maker.value).toBe('Buyer confirmed');
    expect(byName('Birch').facts.decision_window.value?.asStated).toBe(
      'wants to decide within 14 days',
    );
    expect(byName('Delta').facts.budget.value).toBe('Budget confirmed');
    expect(byName('Elm').facts.special_request.value?.text).toBe('custom integration');
    expect(byName('Fern').facts.budget.value).toBeNull();
    expect(byName('Cedar').facts.decision_maker.value).toBeNull();
    expect(byName('Cedar').facts.decision_window.value).toBeNull();
  });

  it('gives every known fact the source note "Challenge brief"', () => {
    const known = seedProspects
      .flatMap((p) => Object.values(p.facts))
      .filter((fact) => fact.status === 'known');
    expect(known).toHaveLength(9);
    expect(known.every((fact) => fact.sourceNote === 'Challenge brief')).toBe(true);
  });
});
