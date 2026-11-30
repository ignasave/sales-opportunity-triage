export type Role = 'manager' | 'rep';
export type FactStatus = 'known' | 'known_missing' | 'not_asked';
export type RequestSupport = 'supported' | 'unsupported' | 'unclear';

/** A value exists only when the status is `known`. An unknown never holds a placeholder. */
export type Fact<V> =
  | { status: 'known'; value: V; sourceNote: string; recordedBy: Role | 'seed'; recordedAt: string }
  | {
      status: 'known_missing' | 'not_asked';
      value: null;
      sourceNote: string | null;
      recordedBy: Role | 'seed' | null;
      recordedAt: string | null;
    };

export interface DecisionWindow {
  /** Whole days from the sample day. */
  days: number;
  /** The words the prospect used, for example "within 14 days". */
  asStated: string;
}

export interface SpecialRequest {
  text: string;
  support: RequestSupport;
}

/** For `decision_maker` and `budget`, `known` means confirmed, in the words as stated. */
export interface Facts {
  decision_maker: Fact<string>;
  budget: Fact<string>;
  decision_window: Fact<DecisionWindow>;
  special_request: Fact<SpecialRequest>;
}

export type FactKey = keyof Facts;
