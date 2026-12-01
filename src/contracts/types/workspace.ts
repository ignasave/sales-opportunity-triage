import type { Role } from './fact.js';
import type { Evaluation, Lane, Reason } from './evaluation.js';
import type { Prospect } from './prospect.js';

export interface ProspectView extends Prospect {
  evaluation: Evaluation | null;
}

export interface PlanSlot {
  prospectId: string;
  suggested: boolean;
  overrideReason: string | null;
  /** Lane and reasons as they stood when the plan was confirmed. */
  lane: Lane;
  reasons: Reason[];
}

export interface Plan {
  confirmedAt: string;
  confirmedBy: Role;
  slots: PlanSlot[];
}

export interface HistoryEntry {
  id: string;
  prospectId: string | null;
  kind: 'update' | 'plan';
  role: Role;
  at: string;
  summary: string;
  before: unknown;
  after: unknown;
}

export interface WorkspaceView {
  /** Calendar date, YYYY-MM-DD. Changes only on seed or Reset. */
  sampleDay: string;
  revision: number;
  prospects: ProspectView[];
  suggestion: string[];
  plan: Plan | null;
  history: HistoryEntry[];
  /** Whether a model is connected for call notes. Absent in the answer to a Reset. */
  aiAvailable?: boolean;
}
