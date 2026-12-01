import type { Reason } from '../contracts/types/evaluation.js';
import type { Prospect } from '../contracts/types/prospect.js';
import { orderQueue } from './order.js';

/** One step of a comparison: which prospect comes first, and the rule that decided it. */
export interface ComparisonStep {
  ahead: string;
  behind: string;
  reason: Reason;
}

/** Orders the chosen prospects with the queue's own rules and says what decided each step. */
export function compareProspects(prospects: Prospect[]): ComparisonStep[] {
  const queue = orderQueue(prospects);
  return queue.slice(1).flatMap((entry, index) => {
    const before = queue[index];
    if (!before) return [];
    return {
      ahead: before.prospect.id,
      behind: entry.prospect.id,
      reason: {
        code: `compare.by_${entry.decidedBy === 'first' ? 'group' : entry.decidedBy}`,
        params: {
          ahead: before.prospect.name,
          behind: entry.prospect.name,
          group: before.group,
          behindGroup: entry.group,
        },
      },
    };
  });
}
