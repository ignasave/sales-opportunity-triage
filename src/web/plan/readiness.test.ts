import { describe, expect, it } from 'vitest';
import type { Fact } from '../../contracts/types/fact';
import type { NextAction, Prospect } from '../../contracts/types/prospect';
import type { WorkspaceView } from '../../contracts/types/workspace';
import { evaluateAll } from '../../domain/evaluate';
import { buildPlan } from '../../domain/plan';
import { seedProspects } from '../../server/seed-data';
import { actionState, planView } from './readiness';

const [alder, birch, cedar] = seedProspects as [Prospect, Prospect, Prospect];
const known = <V>(value: V): Fact<V> => ({
  status: 'known',
  value,
  sourceNote: 'Call',
  recordedBy: 'rep',
  recordedAt: '2026-11-30T00:00:00.000Z',
});
const saved = (lane: NextAction['savedForLane'], question: NextAction['savedForQuestion']) => ({
  text: 'Call Ana about terms',
  owner: 'rep_1' as const,
  followUpDate: '2026-12-03',
  savedForLane: lane,
  savedForQuestion: question,
});
/** The workspace as the server would send it, with the plan confirmed for `planned` if given. */
const workspace = (prospects: Prospect[], planned?: Prospect[]): WorkspaceView => {
  const { evaluations, suggestion } = evaluateAll(prospects);
  const slots = evaluateAll(planned ?? []).suggestion.map((prospectId) => ({ prospectId }));
  const built = planned && buildPlan({ revision: 1, role: 'manager', slots }, planned);
  return {
    sampleDay: '2026-11-30',
    revision: 1,
    prospects: prospects.map((p) => ({ ...p, evaluation: evaluations[p.id] ?? null })),
    suggestion,
    plan: built?.ok ? built.plan : null,
    history: [],
  };
};
const withCedar = (change: Partial<Prospect>) =>
  seedProspects.map((p) => (p.id === 'cedar' ? { ...p, ...change } : p));
const cedarIn = (view: WorkspaceView) => view.prospects.find((p) => p.id === 'cedar')!;

describe('actionState', () => {
  it('is none without an action, and current for the lane and question it was saved for', () => {
    expect(actionState(cedarIn(workspace(seedProspects)))).toBe('none');
    const action = saved('qualify', 'who_and_when');
    expect(actionState(cedarIn(workspace(withCedar({ nextAction: action }))))).toBe('current');
    expect(actionState({ ...cedar, nextAction: action, evaluation: null })).toBe('earlier');
  });

  it('is earlier when Cedar stays on Qualify and its question changes', () => {
    const facts = {
      ...cedar.facts,
      decision_maker: known('Ana signs'),
      decision_window: known({ days: 21, asStated: 'in three weeks' }),
    };
    const view = workspace(withCedar({ facts, nextAction: saved('qualify', 'who_and_when') }));
    expect(cedarIn(view).evaluation).toMatchObject({ lane: 'qualify', question: 'fit_apparent' });
    expect(actionState(cedarIn(view))).toBe('earlier');
    expect(planView(view).slots.find((slot) => slot.prospect.id === 'cedar')?.ready).toBe(false);
  });

  it('is earlier when the lane changes', () => {
    const view = workspace(
      withCedar({ fit: 'poor', nextAction: saved('qualify', 'who_and_when') }),
    );
    expect(actionState(cedarIn(view))).toBe('earlier');
  });
});

describe('planView', () => {
  it('shows the suggestion as Suggested, and counts only current actions as ready', () => {
    const view = planView(workspace(withCedar({ nextAction: saved('qualify', 'who_and_when') })));
    expect(view.slots.map((slot) => [slot.prospect.id, slot.status, slot.ready])).toEqual([
      ['birch', 'suggested', false],
      ['delta', 'suggested', false],
      ['cedar', 'suggested', true],
    ]);
    expect(view).toMatchObject({ readyCount: 1, suggestionDiffers: false, emptyCode: null });
  });

  it('keeps a confirmed plan when a fact changes, and says what differs', () => {
    const view = planView(workspace(withCedar({ fit: 'poor' }), seedProspects));
    expect(
      view.slots.map((slot) => [slot.prospect.id, slot.status, slot.lane, slot.newLane]),
    ).toEqual([
      ['birch', 'confirmed', 'advance', null],
      ['delta', 'confirmed', 'advance', null],
      ['cedar', 'confirmed', 'qualify', 'hold'],
    ]);
    expect(view.suggestionDiffers).toBe(true);
    expect(planView(workspace(seedProspects, seedProspects)).suggestionDiffers).toBe(false);
  });

  it('gives fewer slots and an explanation code when fewer than three can be suggested', () => {
    const view = planView(workspace([alder, birch]));
    expect(view.slots.map((slot) => slot.prospect.id)).toEqual(['birch']);
    expect(view.emptyCode).toBe('plan.fewerCandidates');
    expect(planView(workspace([alder, birch], [alder, birch])).emptyCode).toBe(
      'plan.fewerCandidates',
    );
  });

  it('leaves out a planned prospect that no longer exists', () => {
    expect(planView(workspace([birch], seedProspects)).slots).toHaveLength(1);
  });

  it.each([0, 1, 7, 100])('never shows more than three slots for %d prospects', (count) => {
    const list = Array.from({ length: count }, (_, i) => ({ ...birch, id: `p${i}` }));
    const view = planView(workspace(list));
    expect(view.slots).toHaveLength(Math.min(count, 3));
    expect(view).toMatchObject({ readyCount: 0, slotCount: 3 });
  });
});
