import { describe, expect, it } from 'vitest';
import type { Fact, Facts } from '../contracts/types/fact.js';
import type { Fit } from '../contracts/types/prospect.js';
import { seedProspects } from '../server/seed-data.js';
import { decideLane } from './lane.js';

const known = <V>(value: V): Fact<V> => ({
  status: 'known',
  value,
  sourceNote: 'Call',
  recordedBy: 'rep',
  recordedAt: '2026-11-30T12:00:00.000Z',
});
const unknown = (status: 'not_asked' | 'known_missing') =>
  ({ status, value: null, sourceNote: null, recordedBy: null, recordedAt: null }) as const;
const nothing: Facts = {
  decision_maker: unknown('not_asked'),
  budget: unknown('not_asked'),
  decision_window: unknown('not_asked'),
  special_request: unknown('not_asked'),
};
const in14Days = known({ days: 14, asStated: '14 days' });
const request = (support: 'supported' | 'unsupported' | 'unclear') =>
  known({ text: 'custom integration', support });
const fits: Fit[] = ['strong', 'apparent', 'mixed', 'poor'];
const unknowns = ['not_asked', 'known_missing'] as const;
const lane = (fit: Fit, facts: Partial<Facts>) =>
  decideLane({ fit, facts: { ...nothing, ...facts } });

describe('decideLane', () => {
  it('puts the six seeds in their lanes', () => {
    const lanes = Object.fromEntries(seedProspects.map((p) => [p.name, decideLane(p).lane]));
    expect(lanes).toEqual({
      Alder: 'hold',
      Birch: 'advance',
      Cedar: 'qualify',
      Delta: 'advance',
      Elm: 'qualify',
      Fern: 'qualify',
    });
  });

  it('advances a strong fit with a window and a confirmed buyer, and also asks the budget', () => {
    const result = lane('strong', {
      decision_maker: known('Ana signs'),
      decision_window: in14Days,
    });
    expect(result).toEqual({
      lane: 'advance',
      alsoAsk: ['budget'],
      reasons: [{ code: 'advance.ready', params: { confirmed: 'decision_maker', days: 14 } }],
    });
  });

  it('advances on a confirmed budget alone, and also asks the buyer', () => {
    const result = lane('strong', { budget: known('Approved'), decision_window: in14Days });
    expect(result.lane).toBe('advance');
    expect(result.alsoAsk).toEqual(['decision_maker']);
    expect(result.reasons[0]?.params.confirmed).toBe('budget');
  });

  it('asks nothing more when buyer and budget are both confirmed', () => {
    const result = lane('strong', {
      decision_maker: known('Ana signs'),
      budget: known('Approved'),
      decision_window: known({ days: 0, asStated: 'today' }),
    });
    expect(result).toMatchObject({ lane: 'advance', alsoAsk: [] });
    expect(result.reasons[0]?.params).toEqual({ confirmed: 'both', days: 0 });
  });

  it.each(fits.flatMap((fit) => unknowns.map((status) => [fit, status] as const)))(
    'never advances a %s fit while the window is %s',
    (fit, status) => {
      const result = lane(fit, {
        decision_maker: known('Ana signs'),
        budget: known('Approved'),
        decision_window: unknown(status),
      });
      expect(result.lane).not.toBe('advance');
    },
  );

  it.each(unknowns)('never advances a known_missing budget with a %s buyer', (status) => {
    const result = lane('strong', {
      decision_maker: unknown(status),
      budget: unknown('known_missing'),
      decision_window: in14Days,
    });
    expect(result.lane).toBe('qualify');
    expect(result.reasons).toEqual([{ code: 'qualify.buyer_and_budget_unconfirmed', params: {} }]);
  });

  it('qualifies a strong fit with an unclear request and holds an unsupported one', () => {
    const ready = { decision_maker: known('Ana signs'), decision_window: in14Days };
    expect(lane('strong', { ...ready, special_request: request('unclear') })).toMatchObject({
      lane: 'qualify',
      reasons: [{ code: 'qualify.request_unclear', params: { request: 'custom integration' } }],
    });
    expect(lane('strong', { ...ready, special_request: request('unsupported') })).toEqual({
      lane: 'hold',
      alsoAsk: [],
      reasons: [{ code: 'hold.unsupported_request', params: { request: 'custom integration' } }],
    });
    expect(lane('strong', { ...ready, special_request: request('supported') }).lane).toBe(
      'advance',
    );
  });

  it('holds a poor fit with everything unknown, and names both disqualifiers when both apply', () => {
    expect(lane('poor', {})).toEqual({
      lane: 'hold',
      alsoAsk: [],
      reasons: [{ code: 'hold.poor_fit', params: {} }],
    });
    expect(lane('poor', { special_request: request('unsupported') }).reasons).toHaveLength(2);
    expect(lane('poor', { decision_maker: known('Ana'), decision_window: in14Days }).lane).toBe(
      'hold',
    );
  });

  it.each(
    (['strong', 'apparent', 'mixed'] as const).flatMap((fit) =>
      unknowns.flatMap((a) => unknowns.map((b) => [fit, a, b] as const)),
    ),
  )('never holds a %s fit only because facts are unknown (%s, %s)', (fit, a, b) => {
    const facts = {
      decision_maker: unknown(a),
      budget: unknown(b),
      decision_window: unknown(a),
      special_request: unknown(b),
    };
    expect(decideLane({ fit, facts }).lane).toBe('qualify');
  });

  it('lists every reason a prospect is not ready to advance', () => {
    expect(lane('apparent', {}).reasons.map((reason) => reason.code)).toEqual([
      'qualify.window_unknown',
      'qualify.buyer_and_budget_unconfirmed',
      'qualify.fit_not_strong',
    ]);
    expect(
      lane('mixed', { decision_maker: known('Ana'), decision_window: in14Days }).reasons,
    ).toEqual([{ code: 'qualify.fit_not_strong', params: { fit: 'mixed' } }]);
  });
});
