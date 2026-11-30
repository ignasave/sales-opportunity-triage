import type { Evaluation, Reason } from '../contracts/types/evaluation.js';
import type { Prospect } from '../contracts/types/prospect.js';
import { SLOT_COUNT } from './constants.js';
import { orderQueue } from './order.js';

/**
 * Evaluates every prospect: lane, question, queue position, reasons and the suggestion.
 * The suggestion is the first SLOT_COUNT prospects that are not on Hold. Hold is never suggested.
 */
export function evaluateAll(prospects: Prospect[]): {
  evaluations: Record<string, Evaluation>;
  suggestion: string[];
} {
  const queue = orderQueue(prospects);
  const suggestion = queue
    .filter((entry) => entry.group !== 'hold')
    .slice(0, SLOT_COUNT)
    .map((entry) => entry.prospect.id);

  const evaluations: Record<string, Evaluation> = {};
  let rank = 0;
  queue.forEach(({ prospect, classification, group, decidedBy }, index) => {
    const ahead = queue[index - 1]?.prospect.name ?? '';
    rank = decidedBy === 'first' ? 1 : rank + 1;
    const suggested = suggestion.includes(prospect.id);
    const next = queue[index + 1];
    const first: Reason =
      next?.group === group
        ? {
            code: `position.first_by_${next.decidedBy}`,
            params: { group, rank, ahead: next.prospect.name },
          }
        : { code: 'position.first', params: { group, rank } };
    const position: Reason =
      decidedBy === 'first'
        ? first
        : { code: `position.by_${decidedBy}`, params: { group, rank, behind: ahead } };
    const whyNot: Reason =
      group === 'hold'
        ? { code: 'why_not.hold', params: {} }
        : { code: 'why_not.below_slots', params: { behind: ahead, slots: SLOT_COUNT } };

    evaluations[prospect.id] = {
      lane: classification.lane,
      question: classification.question,
      alsoAsk: classification.alsoAsk,
      position: index + 1,
      suggested,
      reasons: [...classification.reasons, position],
      whyNot: suggested ? null : whyNot,
    };
  });
  return { evaluations, suggestion };
}
