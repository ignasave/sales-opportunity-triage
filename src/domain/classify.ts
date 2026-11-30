import type { QuestionCode } from '../contracts/types/evaluation.js';
import type { Prospect } from '../contracts/types/prospect.js';
import { PRESSING_WINDOW_DAYS } from './constants.js';
import { decideLane } from './lane.js';
import { chooseQuestion } from './question.js';

export interface Classification extends ReturnType<typeof decideLane> {
  /** Null unless the lane is Qualify. */
  question: QuestionCode | null;
  /** Advance with a stated decision within PRESSING_WINDOW_DAYS. */
  pressing: boolean;
}

/** The lane, its reasons and, for Qualify, the question to answer. Computed, never stored. */
export function classify(prospect: Pick<Prospect, 'fit' | 'facts'>): Classification {
  const decision = decideLane(prospect);
  const days = prospect.facts.decision_window.value?.days;
  return {
    ...decision,
    question: decision.lane === 'qualify' ? chooseQuestion(prospect) : null,
    pressing: decision.lane === 'advance' && days !== undefined && days <= PRESSING_WINDOW_DAYS,
  };
}
