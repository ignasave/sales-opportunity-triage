import type { Lane } from '../../contracts/types/evaluation';
import type { Fit } from '../../contracts/types/prospect';
import type { ProspectView } from '../../contracts/types/workspace';
import i18n from '../i18n';

/** What the manager narrowed the queue by. An absent, empty or null part filters nothing. */
export interface QueueFilterValues {
  search?: string;
  lane?: Lane | null;
  fit?: Fit | null;
}

/** The prospects that match every active filter, in the order given. */
export const filterQueue = (
  prospects: ProspectView[],
  { search, lane, fit }: QueueFilterValues,
): ProspectView[] => {
  const wanted = (search ?? '').trim().toLowerCase();
  return prospects.filter(
    (prospect) =>
      prospect.name.toLowerCase().includes(wanted) &&
      (!lane || prospect.evaluation?.lane === lane) &&
      (!fit || prospect.fit === fit),
  );
};

/** The active filters in words, for the no-matches message. */
export const describeFilters = ({ search, lane, fit }: QueueFilterValues): string[] => {
  const wanted = (search ?? '').trim();
  return [
    wanted && i18n.t('queue.filterBy.search', { search: wanted }),
    lane && i18n.t('queue.filterBy.lane', { lane }),
    fit && i18n.t('queue.filterBy.fit', { fit }),
  ].filter((part): part is string => Boolean(part));
};
