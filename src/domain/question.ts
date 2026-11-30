import type { QuestionCode } from '../contracts/types/evaluation.js';
import type { Prospect } from '../contracts/types/prospect.js';

/**
 * The question a Qualify prospect needs answered: the first that applies.
 * Throws when none does, so a gap in the rules is never silent.
 */
export function chooseQuestion({ fit, facts }: Pick<Prospect, 'fit' | 'facts'>): QuestionCode {
  const buyer = facts.decision_maker.status === 'known';
  const budget = facts.budget.status === 'known';

  if (facts.special_request.value?.support === 'unclear') return 'request_unclear';
  if (facts.decision_window.status !== 'known') return buyer ? 'window_missing' : 'who_and_when';
  if (!buyer && !budget) return 'buyer_and_budget';
  if (fit === 'apparent') return 'fit_apparent';
  if (fit === 'mixed') return 'fit_mixed';
  throw new Error(`No question applies to a ${fit} fit with nothing open.`);
}
