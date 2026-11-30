import type { Facts } from './fact.js';
import type { Lane, QuestionCode } from './evaluation.js';

export type Fit = 'strong' | 'apparent' | 'mixed' | 'poor';
export type OwnerId = 'manager' | 'rep_1' | 'rep_2';

export interface NextAction {
  text: string;
  owner: OwnerId;
  /** Calendar date, YYYY-MM-DD, on or after the sample day. */
  followUpDate: string;
  savedForLane: Lane;
  savedForQuestion: QuestionCode | null;
}

export interface Prospect {
  id: string;
  name: string;
  /** Potential annual contract value in whole USD. Not revenue won. */
  potentialAcvUsd: number;
  fit: Fit;
  fitReason: string | null;
  facts: Facts;
  nextAction: NextAction | null;
  version: number;
}
