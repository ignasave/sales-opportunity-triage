import { describe, expect, it } from 'vitest';
import type { Prospect } from '../contracts/types/prospect.js';
import { seedProspects } from '../server/seed-data.js';
import { evaluateAll } from './evaluate.js';
import { buildPlan } from './plan.js';

const NOW = '2026-11-30T15:00:00.000Z';
const REASON = 'Their budget call is today';
const slot = (prospectId: string, reason?: string) => ({ prospectId, reason });
const plan = (slots: ReturnType<typeof slot>[], prospects: Prospect[] = seedProspects) =>
  buildPlan({ revision: 1, role: 'manager', slots }, prospects, null, NOW);
const chosen = (slots: ReturnType<typeof slot>[], prospects?: Prospect[]) => {
  const result = plan(slots, prospects);
  if (!result.ok) throw new Error(`Refused: ${result.code}`);
  return result.plan;
};
const code = (slots: ReturnType<typeof slot>[], prospects?: Prospect[]) => {
  const result = plan(slots, prospects);
  return result.ok ? 'accepted' : result.code;
};

describe('buildPlan', () => {
  it('accepts the suggestion and copies each lane and its reasons', () => {
    const { evaluations } = evaluateAll(seedProspects);
    expect(chosen([slot('birch'), slot('delta'), slot('cedar')])).toEqual({
      confirmedAt: NOW,
      confirmedBy: 'manager',
      slots: ['birch', 'delta', 'cedar'].map((prospectId) => ({
        prospectId,
        suggested: true,
        overrideReason: null,
        lane: evaluations[prospectId]?.lane,
        reasons: evaluations[prospectId]?.reasons,
      })),
    });
  });

  it('accepts the suggested three in any order without a reason, and stores queue order', () => {
    const slots = chosen([slot('cedar'), slot('birch'), slot('delta')]).slots;
    expect(slots.map((entry) => entry.prospectId)).toEqual(['birch', 'delta', 'cedar']);
  });

  it('replaces Cedar with Fern only with a reason', () => {
    expect(code([slot('birch'), slot('delta'), slot('fern')])).toBe('REASON_REQUIRED');
    const fern = chosen([slot('birch'), slot('delta'), slot('fern', `  ${REASON} `)]).slots[2];
    expect(fern).toMatchObject({
      prospectId: 'fern',
      suggested: false,
      overrideReason: REASON,
      lane: 'qualify',
    });
  });

  it.each(['', '          ', 'Too short'])('refuses the override reason %j', (reason) => {
    expect(code([slot('birch'), slot('delta'), slot('fern', reason)])).toBe('REASON_REQUIRED');
  });

  it('accepts a Hold prospect with a reason and keeps its disqualifier', () => {
    const alder = chosen([slot('birch'), slot('delta'), slot('alder', REASON)]).slots[2];
    expect(alder).toMatchObject({ prospectId: 'alder', suggested: false, lane: 'hold' });
    expect(alder?.reasons.map((reason) => reason.code)).toContain('hold.poor_fit');
    expect(code([slot('birch'), slot('delta'), slot('alder')])).toBe('REASON_REQUIRED');
  });

  it('refuses duplicate and unknown prospects', () => {
    expect(code([slot('birch'), slot('birch'), slot('cedar')])).toBe('INVALID_PLAN');
    expect(code([slot('birch'), slot('delta'), slot('gum', REASON)])).toBe('INVALID_PLAN');
  });

  it('needs as many slots as there are suggestions, up to three', () => {
    expect(code([])).toBe('INVALID_PLAN');
    expect(code([slot('birch'), slot('delta')])).toBe('INVALID_PLAN');

    const two = seedProspects.filter((p) => ['Alder', 'Cedar', 'Fern'].includes(p.name));
    expect(code([slot('cedar')], two)).toBe('INVALID_PLAN');
    expect(code([slot('cedar'), slot('fern')], two)).toBe('accepted');
    expect(code([slot('cedar'), slot('fern'), slot('alder', REASON)], two)).toBe('accepted');
  });

  it('accepts an empty plan when nothing can be suggested', () => {
    const alder = seedProspects.filter((p) => p.name === 'Alder');
    expect(chosen([], alder).slots).toEqual([]);
    expect(chosen([], []).slots).toEqual([]);
    expect(code([slot('alder', REASON)], alder)).toBe('accepted');
  });

  it.each([7, 100])('builds a plan of three from %d prospects', (count) => {
    const many = Array.from({ length: count }, (_, i) => ({
      ...(seedProspects[i % 6] as Prospect),
      id: `p${i}`,
    }));
    const { suggestion } = evaluateAll(many);
    expect(
      chosen(
        suggestion.map((id) => slot(id)),
        many,
      ).slots,
    ).toHaveLength(3);
  });
});

describe('buildPlan over a confirmed plan', () => {
  const confirmed = chosen([slot('birch'), slot('delta'), slot('cedar')]);
  const poorCedar = seedProspects.map((p) =>
    p.id === 'cedar' ? { ...p, fit: 'poor' as const } : p,
  );
  const revise = (slots: ReturnType<typeof slot>[], prior = confirmed) =>
    buildPlan({ revision: 1, role: 'manager', slots }, poorCedar, prior, NOW);

  it('replaces Delta with Elm without asking about Cedar, which is now on Hold', () => {
    const result = revise([slot('birch'), slot('elm', REASON), slot('cedar')]);
    if (!result.ok) throw new Error(result.code);
    expect(result.plan.slots.map((one) => one.prospectId)).toEqual(['birch', 'elm', 'cedar']);
    // Cedar keeps what was confirmed, not what the rules say now.
    expect(result.plan.slots[2]).toEqual(confirmed.slots[2]);
    expect(result.plan.slots[1]).toMatchObject({ suggested: false, overrideReason: REASON });
  });

  it('still needs a reason for the slot that changes', () => {
    expect(revise([slot('birch'), slot('elm'), slot('cedar')])).toMatchObject({
      code: 'REASON_REQUIRED',
    });
  });

  it('keeps an earlier written reason when it is sent back, and takes a new one', () => {
    const prior = chosen([slot('birch'), slot('delta'), slot('alder', REASON)]);
    const kept = revise([slot('birch'), slot('delta'), slot('alder', REASON)], prior);
    expect(kept.ok && kept.plan.slots.at(-1)).toEqual(prior.slots.at(-1));
    const other = 'Their legal team joined the call';
    const renewed = revise([slot('birch'), slot('delta'), slot('alder', other)], prior);
    expect(renewed.ok && renewed.plan.slots.at(-1)).toMatchObject({ overrideReason: other });
    expect(revise([slot('birch'), slot('delta'), slot('alder', 'short')], prior)).toMatchObject({
      code: 'REASON_REQUIRED',
    });
  });

  it('needs a reason for a prospect on Hold that was not in the confirmed plan', () => {
    expect(revise([slot('birch'), slot('delta'), slot('alder')])).toMatchObject({
      code: 'REASON_REQUIRED',
    });
  });
});
