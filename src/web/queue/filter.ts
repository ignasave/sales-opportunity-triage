import type { Lane } from '../../contracts/types/evaluation';
import type { FactStatus } from '../../contracts/types/fact';
import type { Fit } from '../../contracts/types/prospect';
import type { ProspectView } from '../../contracts/types/workspace';
import { PRESSING_WINDOW_DAYS } from '../../domain/constants';
import i18n from '../i18n';

export type Timeline = 'within_30' | 'later' | 'unknown';

/** What the manager narrowed the queue by. An absent, empty or null part filters nothing. */
export interface QueueFilterValues {
  search?: string;
  lane?: Lane | null;
  fit?: Fit | null;
  buyer?: FactStatus | null;
  timeline?: Timeline | null;
  slot?: 'today' | 'not_today' | null;
}

const timelineOf = ({ facts }: ProspectView): Timeline => {
  const days = facts.decision_window.value?.days;
  if (days === undefined) return 'unknown';
  return days <= PRESSING_WINDOW_DAYS ? 'within_30' : 'later';
};

/** The prospects that match every active filter, in the order given. */
export const filterQueue = (
  prospects: ProspectView[],
  { search, lane, fit, buyer, timeline, slot }: QueueFilterValues,
  today: string[] = [],
): ProspectView[] => {
  const wanted = (search ?? '').trim().toLowerCase();
  return prospects.filter(
    (prospect) =>
      prospect.name.toLowerCase().includes(wanted) &&
      (!lane || prospect.evaluation?.lane === lane) &&
      (!fit || prospect.fit === fit) &&
      (!buyer || prospect.facts.decision_maker.status === buyer) &&
      (!timeline || timelineOf(prospect) === timeline) &&
      (!slot || today.includes(prospect.id) === (slot === 'today')),
  );
};

/** The active filters in words, for the no-matches message. */
export const describeFilters = ({ search, ...choices }: QueueFilterValues): string[] => {
  const wanted = (search ?? '').trim();
  const order = ['lane', 'fit', 'buyer', 'timeline', 'slot'] as const;
  return [
    wanted && i18n.t('queue.filterBy.search', { search: wanted }),
    ...order.map((part) => choices[part] && i18n.t(`queue.filterBy.${part}`, choices)),
  ].filter((part): part is string => Boolean(part));
};
