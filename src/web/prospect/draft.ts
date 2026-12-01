import type { UpdateInput } from '../../contracts/schemas';
import type { FactKey, FactStatus, RequestSupport, Role } from '../../contracts/types/fact';
import type { NoteClaim } from '../../contracts/types/note';
import type { OwnerId, Prospect } from '../../contracts/types/prospect';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const field = (fact: { status: FactStatus; sourceNote: string | null }) => ({
  status: fact.status,
  sourceNote: fact.sourceNote ?? '',
});

/** A prospect as form fields. A fact that is not known has empty fields, never a value. */
const valuesOf = ({ facts, fit, nextAction }: Prospect) => ({
  facts: {
    decision_maker: { ...field(facts.decision_maker), value: facts.decision_maker.value ?? '' },
    budget: { ...field(facts.budget), value: facts.budget.value ?? '' },
    decision_window: {
      ...field(facts.decision_window),
      days: (facts.decision_window.value?.days ?? '') as number | string,
      asStated: facts.decision_window.value?.asStated ?? '',
    },
    special_request: {
      ...field(facts.special_request),
      text: facts.special_request.value?.text ?? '',
      support: (facts.special_request.value?.support ?? '') as RequestSupport | '',
    },
  },
  fit,
  fitReason: '',
  action: {
    text: nextAction?.text ?? '',
    owner: (nextAction?.owner ?? '') as OwnerId | '',
    followUpDate: (nextAction?.followUpDate ?? null) as string | null,
  },
});

/** What a rep is editing, with the prospect it was started from. */
export interface Draft {
  baseline: Prospect;
  values: ReturnType<typeof valuesOf>;
}

export const toDraft = (prospect: Prospect): Draft => ({
  baseline: prospect,
  values: valuesOf(prospect),
});

/** One fact as the server takes it: only a known fact carries a value. */
const factInput = (fact: Draft['values']['facts'][FactKey]) => {
  if (fact.status !== 'known') {
    const { status, sourceNote } = fact;
    return sourceNote.trim() ? { status, sourceNote } : { status };
  }
  const value =
    'days' in fact
      ? { days: fact.days === '' ? null : fact.days, asStated: fact.asStated }
      : 'text' in fact
        ? { text: fact.text, support: fact.support || null }
        : fact.value;
  return { status: fact.status, value, sourceNote: fact.sourceNote };
};
const actionInput = ({ text, owner, followUpDate }: Draft['values']['action']) => ({
  text,
  owner: owner || null,
  followUpDate: followUpDate || null,
});

/**
 * The update to send: only what differs from the draft's own baseline, with the latest version.
 * After a conflict the same draft is sent again, so a fact changed elsewhere and not edited here
 * is left out and keeps its latest value. Emptying the whole action sends null, which removes it.
 */
export const toUpdateInput = (draft: Draft, latest: Prospect, role: Role): UpdateInput => {
  const { values } = draft;
  const before = valuesOf(draft.baseline);
  const keys = Object.keys(values.facts) as FactKey[];
  const changed = keys.filter(
    (key) => !same(factInput(values.facts[key]), factInput(before.facts[key])),
  );
  const filled = actionInput(values.action);
  const emptied = !filled.text.trim() && !filled.owner && !filled.followUpDate;
  const action = emptied ? null : filled;
  const previous = draft.baseline.nextAction ? actionInput(before.action) : null;
  return {
    version: latest.version,
    role,
    ...(changed.length > 0 && {
      facts: Object.fromEntries(changed.map((key) => [key, factInput(values.facts[key])])),
    }),
    ...(values.fit !== draft.baseline.fit && {
      fit: { value: values.fit, reason: values.fitReason },
    }),
    ...(!same(action, previous) && { action }),
  };
};

export const isDirty = (draft: Draft): boolean =>
  Object.keys(toUpdateInput(draft, draft.baseline, 'rep')).length > 2;

/** A fact's form fields from an accepted suggestion. The quote becomes its source note. */
export const claimValues = (claim: NoteClaim) => {
  const shared = { status: claim.status, sourceNote: claim.quote };
  if (claim.status !== 'known') return shared;
  if (claim.key === 'decision_window') {
    return { ...shared, days: claim.days, asStated: claim.quote };
  }
  return claim.key === 'special_request'
    ? { ...shared, text: claim.text, support: claim.support }
    : { ...shared, value: claim.value };
};
