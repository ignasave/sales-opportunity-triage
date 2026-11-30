import type { FactKey } from './fact.js';

export type Lane = 'advance' | 'qualify' | 'hold';

export type QuestionCode =
  | 'request_unclear'
  | 'window_missing'
  | 'who_and_when'
  | 'buyer_and_budget'
  | 'fit_apparent'
  | 'fit_mixed';

/** A rule's explanation as a code. The interface turns it into text. */
export interface Reason {
  code: string;
  params: Record<string, string | number>;
}

/** Computed from facts and fit on every read. Never stored on the prospect. */
export interface Evaluation {
  lane: Lane;
  question: QuestionCode | null;
  alsoAsk: FactKey[];
  position: number;
  suggested: boolean;
  reasons: Reason[];
  whyNot: Reason | null;
}
