import type { Prospect } from '../contracts/types/prospect.js';
import { classify, type Classification } from './classify.js';

const GROUPS = ['advance_pressing', 'qualify', 'advance_later', 'hold'] as const;
const SORT_KEYS = ['group', 'window', 'fit', 'value'] as const;

export interface QueueEntry {
  prospect: Prospect;
  classification: Classification;
  /** The four ordering groups, in queue order. Slots fill from the top. */
  group: (typeof GROUPS)[number];
  /** What placed it behind the prospect before it in its group. `first` when none is ahead. */
  decidedBy: 'first' | 'window' | 'fit' | 'value' | 'name';
}

/**
 * Each group is ordered by what matters to it (D13):
 * Advance by the sooner window then value, Qualify by strong or apparent before mixed then value,
 * Hold by value. Remaining ties are by name (D26).
 */
export function orderQueue(prospects: Prospect[]): QueueEntry[] {
  const keyed = prospects.map((prospect) => {
    const classification = classify(prospect);
    const { lane, pressing } = classification;
    const advance = pressing ? 'advance_pressing' : 'advance_later';
    const group: QueueEntry['group'] = lane === 'advance' ? advance : lane;
    return {
      entry: { prospect, classification, group },
      // Lower sorts first. A key that does not matter to the group is zero.
      keys: {
        group: GROUPS.indexOf(group),
        window: lane === 'advance' ? (prospect.facts.decision_window.value?.days ?? 0) : 0,
        fit: lane === 'qualify' && prospect.fit === 'mixed' ? 1 : 0,
        value: -prospect.potentialAcvUsd,
      },
    };
  });
  const firstDifference = (a: Record<(typeof SORT_KEYS)[number], number>, b: typeof a) =>
    SORT_KEYS.find((key) => a[key] !== b[key]);

  keyed.sort((a, b) => {
    const key = firstDifference(a.keys, b.keys);
    return key
      ? a.keys[key] - b.keys[key]
      : a.entry.prospect.name.localeCompare(b.entry.prospect.name, 'en');
  });

  return keyed.map(({ entry, keys }, index) => {
    const previous = keyed[index - 1];
    const key = previous ? (firstDifference(previous.keys, keys) ?? 'name') : 'group';
    return { ...entry, decidedBy: key === 'group' ? 'first' : key };
  });
}
