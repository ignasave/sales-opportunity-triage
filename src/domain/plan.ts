import { MIN_TEXT_LENGTH, type PlanInput } from '../contracts/schemas.js';
import type { Prospect } from '../contracts/types/prospect.js';
import type { Plan, PlanSlot } from '../contracts/types/workspace.js';
import { evaluateAll } from './evaluate.js';

/**
 * Checks the manager's choice against the current suggestion and builds the plan to store.
 * Each slot copies its lane and reasons as they stand, so later facts cannot rewrite them (D15).
 * A slot already in the confirmed plan and left as it was keeps that confirmation, so changing
 * one slot never asks for a reason for another (D68).
 */
export function buildPlan(
  input: PlanInput,
  prospects: Prospect[],
  confirmed: Plan | null = null,
  now = new Date().toISOString(),
): { ok: true; plan: Plan } | { ok: false; code: 'INVALID_PLAN' | 'REASON_REQUIRED' } {
  const { evaluations, suggestion } = evaluateAll(prospects);
  const chosen = input.slots.flatMap(({ prospectId, reason }) => {
    const evaluation = evaluations[prospectId];
    if (!evaluation) return [];
    const given = reason?.trim() ?? '';
    const before = confirmed?.slots.find((slot) => slot.prospectId === prospectId);
    const untouched = before && (given === '' || given === before.overrideReason);
    const fresh: PlanSlot = {
      prospectId,
      suggested: evaluation.suggested,
      overrideReason: evaluation.suggested ? null : given,
      lane: evaluation.lane,
      reasons: evaluation.reasons,
    };
    return [{ position: evaluation.position, slot: untouched ? before : fresh, untouched }];
  });
  const distinct = new Set(chosen.map(({ slot }) => slot.prospectId)).size;
  // The manager fills every slot the rules could fill. Empty slots stay only when nothing is left.
  if (distinct !== input.slots.length || distinct < suggestion.length) {
    return { ok: false, code: 'INVALID_PLAN' };
  }
  const unexplained = chosen.some(
    ({ slot, untouched }) =>
      !untouched && !slot.suggested && (slot.overrideReason ?? '').length < MIN_TEXT_LENGTH,
  );
  if (unexplained) return { ok: false, code: 'REASON_REQUIRED' };

  return {
    ok: true,
    plan: {
      confirmedAt: now,
      confirmedBy: input.role,
      // Stored in queue order, whatever order the manager picked them in.
      slots: chosen.sort((a, b) => a.position - b.position).map(({ slot }) => slot),
    },
  };
}
