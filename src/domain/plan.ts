import { MIN_TEXT_LENGTH, type PlanInput } from '../contracts/schemas.js';
import type { Prospect } from '../contracts/types/prospect.js';
import type { Plan } from '../contracts/types/workspace.js';
import { evaluateAll } from './evaluate.js';

/**
 * Checks the manager's choice against the current suggestion and builds the plan to store.
 * Each slot copies its lane and reasons as they stand, so later facts cannot rewrite them (D15).
 */
export function buildPlan(
  input: PlanInput,
  prospects: Prospect[],
  now = new Date().toISOString(),
): { ok: true; plan: Plan } | { ok: false; code: 'INVALID_PLAN' | 'REASON_REQUIRED' } {
  const { evaluations, suggestion } = evaluateAll(prospects);
  const chosen = input.slots.flatMap(({ prospectId, reason }) => {
    const evaluation = evaluations[prospectId];
    return evaluation ? [{ prospectId, reason: reason?.trim() ?? '', evaluation }] : [];
  });
  const distinct = new Set(chosen.map((slot) => slot.prospectId)).size;
  // The manager fills every slot the rules could fill. Empty slots stay only when nothing is left.
  if (distinct !== input.slots.length || distinct < suggestion.length) {
    return { ok: false, code: 'INVALID_PLAN' };
  }
  if (chosen.some((slot) => !slot.evaluation.suggested && slot.reason.length < MIN_TEXT_LENGTH)) {
    return { ok: false, code: 'REASON_REQUIRED' };
  }

  return {
    ok: true,
    plan: {
      confirmedAt: now,
      confirmedBy: input.role,
      // Stored in queue order, whatever order the manager picked them in.
      slots: chosen
        .sort((a, b) => a.evaluation.position - b.evaluation.position)
        .map(({ prospectId, reason, evaluation }) => ({
          prospectId,
          suggested: evaluation.suggested,
          overrideReason: evaluation.suggested ? null : reason,
          lane: evaluation.lane,
          reasons: evaluation.reasons,
        })),
    },
  };
}
