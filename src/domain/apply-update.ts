import { compareCalendarDates, parseCalendarDate } from '../contracts/calendar-date.js';
import { MIN_TEXT_LENGTH, factsSchema, type UpdateInput } from '../contracts/schemas.js';
import type { Facts } from '../contracts/types/fact.js';
import type { NextAction, Prospect } from '../contracts/types/prospect.js';
import { classify } from './classify.js';
import { isVague } from './vague.js';

const refuse = (code: string, details: Record<string, unknown> = {}) => ({
  ok: false as const,
  code,
  details,
});
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Applies one update to a prospect without saving it. Facts, fit and action change together or,
 * on any refusal, not at all. An absent part is unchanged, and a null action removes the action.
 */
export function applyUpdate(
  prospect: Prospect,
  input: UpdateInput,
  sampleDay: string,
  now = new Date().toISOString(),
): { ok: true; prospect: Prospect } | ReturnType<typeof refuse> {
  // Facts: a sent fact is stamped with who recorded it, then the whole set must pass the schema.
  const sent = Object.entries(input.facts ?? {}).map(([key, fact]) => [
    key,
    {
      status: fact.status,
      value: fact.value ?? null,
      sourceNote: fact.sourceNote ?? null,
      recordedBy: input.role,
      recordedAt: now,
    },
  ]);
  const parsed = factsSchema.safeParse({ ...prospect.facts, ...Object.fromEntries(sent) });
  if (!parsed.success) return refuse('INVALID_FACT', { fact: parsed.error.issues[0]?.path[0] });
  const facts: Facts = { ...prospect.facts };
  for (const key of Object.keys(input.facts ?? {}) as (keyof Facts)[]) {
    const { status, value, sourceNote } = prospect.facts[key];
    const next = parsed.data[key];
    // Taking back a confirmed fact needs its own reason, not the note that confirmed it (D60).
    const reason = next.sourceNote?.trim() ?? '';
    const takenBack = status === 'known' && next.status !== 'known';
    if (takenBack && (reason.length < MIN_TEXT_LENGTH || reason === sourceNote?.trim())) {
      return refuse('REASON_REQUIRED', { field: `facts.${key}.sourceNote` });
    }
    // A fact sent again with the same content keeps its first record.
    if (!same([status, value, sourceNote], [next.status, next.value, next.sourceNote])) {
      Object.assign(facts, { [key]: next });
    }
  }

  // Fit is a judgment: changing it, or its reason, needs a reason.
  let { fit, fitReason } = prospect;
  const reason = input.fit?.reason?.trim() ?? '';
  if (input.fit && (input.fit.value !== fit || (reason !== '' && reason !== fitReason))) {
    if (reason.length < MIN_TEXT_LENGTH) return refuse('REASON_REQUIRED', { field: 'fit.reason' });
    fit = input.fit.value;
    fitReason = reason;
  }

  // Action: complete or refused. It records the lane and question it was written for (D41).
  const { lane, question } = classify({ fit, facts });
  let nextAction: NextAction | null = prospect.nextAction;
  if (input.action === null) nextAction = null;
  if (input.action) {
    const text = input.action.text?.trim() ?? '';
    const owner = input.action.owner ?? null;
    const followUpDate = input.action.followUpDate?.trim() ?? '';
    if (!text || !owner || !followUpDate) {
      const missing = Object.entries({ text, owner, followUpDate })
        .filter(([, value]) => !value)
        .map(([field]) => field);
      return refuse('INCOMPLETE_ACTION', { missing });
    }
    if (text.length < MIN_TEXT_LENGTH) return refuse('INVALID_ACTION', { field: 'text' });
    if (isVague(text)) return refuse('VAGUE_ACTION', { field: 'text' });
    if (!parseCalendarDate(followUpDate) || compareCalendarDates(followUpDate, sampleDay) < 0) {
      return refuse('INVALID_DATE', { field: 'followUpDate' });
    }
    nextAction = { text, owner, followUpDate, savedForLane: lane, savedForQuestion: question };
  }

  const updated: Prospect = { ...prospect, facts, fit, fitReason, nextAction };
  return same(updated, prospect) ? refuse('NO_CHANGE') : { ok: true, prospect: updated };
}
