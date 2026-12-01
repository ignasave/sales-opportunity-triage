import { describe, expect, it } from 'vitest';
import { updateInputSchema, type UpdateInput } from '../contracts/schemas.js';
import type { Prospect } from '../contracts/types/prospect.js';
import { seedProspects } from '../server/seed-data.js';
import { applyUpdate } from './apply-update.js';
import { classify } from './classify.js';

const SAMPLE_DAY = '2026-11-30';
const NOW = '2026-11-30T15:00:00.000Z';
const cedar = seedProspects.find((p) => p.name === 'Cedar') as Prospect;
const base = { version: 1, role: 'rep' } as const;
const draft = {
  text: 'Call Ana to confirm the signing date',
  owner: 'rep_1',
  followUpDate: '2026-12-02',
} as const;
const buyer = { status: 'known', value: 'Ana signs', sourceNote: 'Call on Monday' } as const;
const in21Days = {
  status: 'known',
  value: { days: 21, asStated: 'in three weeks' },
  sourceNote: 'Call on Monday',
} as const;

const apply = (input: Omit<UpdateInput, 'version' | 'role'>, prospect = cedar) =>
  applyUpdate(prospect, { ...base, ...input }, SAMPLE_DAY, NOW);
const saved = (input: Omit<UpdateInput, 'version' | 'role'>, prospect = cedar): Prospect => {
  const result = apply(input, prospect);
  if (!result.ok) throw new Error(`Refused: ${result.code}`);
  return result.prospect;
};
const refusal = (input: Omit<UpdateInput, 'version' | 'role'>, prospect = cedar) => {
  const result = apply(input, prospect);
  return result.ok ? 'saved' : [result.code, result.details];
};

describe('applyUpdate: action', () => {
  it.each([
    ['text', { ...draft, text: undefined }],
    ['text', { ...draft, text: '   ' }],
    ['owner', { ...draft, owner: null }],
    ['followUpDate', { ...draft, followUpDate: '' }],
  ])('refuses an action missing only its %s', (field, action) => {
    expect(refusal({ action })).toEqual(['INCOMPLETE_ACTION', { missing: [field] }]);
  });

  it('names all three fields when all are missing, and two when two are', () => {
    expect(refusal({ action: {} })).toEqual([
      'INCOMPLETE_ACTION',
      { missing: ['text', 'owner', 'followUpDate'] },
    ]);
    expect(refusal({ action: { owner: 'manager' } })).toEqual([
      'INCOMPLETE_ACTION',
      { missing: ['text', 'followUpDate'] },
    ]);
  });

  it('accepts text of 10 characters after trimming and refuses 9', () => {
    expect(saved({ action: { ...draft, text: '  Call buyer  ' } }).nextAction?.text).toBe(
      'Call buyer',
    );
    expect(refusal({ action: { ...draft, text: ' Call them ' } })).toEqual([
      'INVALID_ACTION',
      { field: 'text' },
    ]);
  });

  it.each(['2026-02-30', '2026-11-29', '2025-12-31', 'tomorrow', '02/12/2026'])(
    'refuses the follow-up date %s',
    (followUpDate) => {
      expect(refusal({ action: { ...draft, followUpDate } })).toEqual([
        'INVALID_DATE',
        { field: 'followUpDate' },
      ]);
    },
  );

  it('accepts the sample day itself as the follow-up date', () => {
    expect(saved({ action: { ...draft, followUpDate: SAMPLE_DAY } }).nextAction).toEqual({
      ...draft,
      followUpDate: SAMPLE_DAY,
      savedForLane: 'qualify',
      savedForQuestion: 'who_and_when',
    });
  });

  it('leaves an unknown owner to the schema', () => {
    const input = { ...base, action: { ...draft, owner: 'rep_3' } };
    expect(updateInputSchema.safeParse(input).success).toBe(false);
  });

  it('records the lane and question as they are after the same update', () => {
    const next = saved({
      facts: { decision_maker: buyer, decision_window: in21Days },
      action: draft,
    });
    expect(next.nextAction).toMatchObject({
      savedForLane: 'qualify',
      savedForQuestion: 'fit_apparent',
    });
    const strong = saved(
      { fit: { value: 'strong', reason: 'Same shape as Birch' }, action: draft },
      next,
    );
    expect(strong.nextAction).toMatchObject({ savedForLane: 'advance', savedForQuestion: null });
  });

  it('keeps an action that was not re-sent, with the lane and question it was saved for', () => {
    const withAction = saved({ action: draft });
    const next = saved({ facts: { decision_maker: buyer, decision_window: in21Days } }, withAction);
    expect(next.nextAction).toEqual(withAction.nextAction);
    expect(next.nextAction?.savedForQuestion).toBe('who_and_when');
  });

  it('accepts the same action again once the question has changed (Keep)', () => {
    const withAction = saved({ action: draft });
    const moved = saved(
      { facts: { decision_maker: buyer, decision_window: in21Days } },
      withAction,
    );
    expect(saved({ action: draft }, moved).nextAction).toEqual({
      ...draft,
      savedForLane: 'qualify',
      savedForQuestion: 'fit_apparent',
    });
    expect(refusal({ action: draft }, withAction)).toEqual(['NO_CHANGE', {}]);
  });

  it('removes the action when it is null', () => {
    const withAction = saved({ action: draft });
    expect(saved({ action: null }, withAction).nextAction).toBeNull();
    expect(refusal({ action: null })).toEqual(['NO_CHANGE', {}]);
  });
});

describe('applyUpdate: fit', () => {
  it('changes the fit with a reason of at least 10 characters', () => {
    const next = saved({ fit: { value: 'strong', reason: '  Same shape as Birch  ' } });
    expect(next).toMatchObject({ fit: 'strong', fitReason: 'Same shape as Birch' });
  });

  it.each([undefined, null, '', '         ', 'Too short'])(
    'refuses a fit change with the reason %j',
    (reason) => {
      expect(refusal({ fit: { value: 'strong', reason } })).toEqual([
        'REASON_REQUIRED',
        { field: 'fit.reason' },
      ]);
    },
  );

  it('treats the same fit without a new reason as no change', () => {
    expect(refusal({ fit: { value: 'apparent' } })).toEqual(['NO_CHANGE', {}]);
    const strong = saved({ fit: { value: 'strong', reason: 'Same shape as Birch' } });
    expect(refusal({ fit: { value: 'strong', reason: 'Same shape as Birch' } }, strong)).toEqual([
      'NO_CHANGE',
      {},
    ]);
  });
});

describe('applyUpdate: facts', () => {
  it('merges the sent facts, stamps them and leaves the others untouched', () => {
    const next = saved({ facts: { decision_maker: buyer } });
    expect(next.facts.decision_maker).toEqual({ ...buyer, recordedBy: 'rep', recordedAt: NOW });
    expect(next.facts.budget).toBe(cedar.facts.budget);
    expect(next.facts.decision_window).toBe(cedar.facts.decision_window);
    expect(next).toMatchObject({ fit: 'apparent', fitReason: null, nextAction: null, version: 1 });
    expect(cedar.facts.decision_maker.status).toBe('not_asked');
  });

  it('records "asked, not confirmed" with a note and no value', () => {
    const next = saved({ facts: { budget: { status: 'known_missing', sourceNote: 'No answer' } } });
    expect(next.facts.budget).toEqual({
      status: 'known_missing',
      value: null,
      sourceNote: 'No answer',
      recordedBy: 'rep',
      recordedAt: NOW,
    });
  });

  it.each([
    ['a known fact without a value', { decision_maker: { status: 'known', sourceNote: 'Call' } }],
    ['a known fact with a blank value', { decision_maker: { ...buyer, value: '  ' } }],
    ['a known fact without a source note', { decision_maker: { ...buyer, sourceNote: null } }],
    ['a known fact with a blank source note', { decision_maker: { ...buyer, sourceNote: ' ' } }],
    ['a value on a fact that is not known', { budget: { status: 'not_asked', value: '50k' } }],
    [
      'a window of 731 days',
      { decision_window: { ...in21Days, value: { days: 731, asStated: 'x' } } },
    ],
    [
      'a window of -1 days',
      { decision_window: { ...in21Days, value: { days: -1, asStated: 'x' } } },
    ],
    [
      'a window without the words as stated',
      { decision_window: { ...in21Days, value: { days: 5 } } },
    ],
  ] as const)('refuses %s', (_name, facts) => {
    const [code, details] = refusal({ facts: facts as UpdateInput['facts'] });
    expect(code).toBe('INVALID_FACT');
    expect(details).toEqual({ fact: Object.keys(facts)[0] });
  });

  it('accepts a window of 0 days and of 730 days', () => {
    for (const days of [0, 730]) {
      const decision_window = { ...in21Days, value: { days, asStated: 'stated' } };
      expect(saved({ facts: { decision_window } }).facts.decision_window.value?.days).toBe(days);
    }
  });

  it('refuses an update that changes nothing, and saves nothing on a refusal', () => {
    expect(refusal({})).toEqual(['NO_CHANGE', {}]);
    expect(refusal({ facts: {} })).toEqual(['NO_CHANGE', {}]);
    expect(refusal({ facts: { decision_maker: { status: 'not_asked' } } })).toEqual([
      'NO_CHANGE',
      {},
    ]);
    const next = saved({ facts: { decision_maker: buyer } });
    expect(refusal({ facts: { decision_maker: buyer } }, next)).toEqual(['NO_CHANGE', {}]);
    expect(refusal({ facts: { decision_maker: buyer }, action: {} })).not.toBe('saved');
  });
});

describe('applyUpdate: no buyer access, taking back a fact, vague actions', () => {
  const noAccess = { status: 'no_access', sourceNote: 'They refused to name who signs' } as const;
  const missing = { status: 'known_missing' } as const;

  it('holds a prospect whose buyer cannot be reached, only with a source note', () => {
    const held = saved({ facts: { decision_maker: noAccess } });
    expect(classify(held)).toMatchObject({
      lane: 'hold',
      reasons: [{ code: 'hold.no_buyer_access', params: {} }],
    });
    expect(refusal({ facts: { decision_maker: { status: 'no_access' } } })).toEqual([
      'INVALID_FACT',
      { fact: 'decision_maker' },
    ]);
    expect(refusal({ facts: { budget: noAccess } })).toEqual(['INVALID_FACT', { fact: 'budget' }]);
  });

  it('needs a new reason to take back a confirmed fact', () => {
    const confirmed = saved({ facts: { decision_maker: buyer } });
    const take = (sourceNote?: string) =>
      refusal({ facts: { decision_maker: { ...missing, sourceNote } } }, confirmed);
    const refused = ['REASON_REQUIRED', { field: 'facts.decision_maker.sourceNote' }];
    expect(take()).toEqual(refused);
    expect(take('Call on Monday')).toEqual(refused);
    expect(take('Ana left the company')).toBe('saved');
  });

  it('needs no reason when the fact was never confirmed', () => {
    expect(refusal({ facts: { budget: missing } })).toBe('saved');
  });

  it('refuses an action that names nothing specific', () => {
    expect(refusal({ action: { ...draft, text: 'Follow up with them' } })).toEqual([
      'VAGUE_ACTION',
      { field: 'text' },
    ]);
  });
});
