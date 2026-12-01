import type { RequestSupport } from './fact.js';

/** One fact a model read in a call note, with the exact words it came from. */
export type NoteClaim = { quote: string } & (
  | { key: 'decision_maker' | 'budget'; status: 'known'; value: string }
  | { key: 'decision_maker' | 'budget'; status: 'known_missing' }
  | { key: 'decision_window'; status: 'known'; days: number }
  | { key: 'decision_window'; status: 'known_missing' }
  | { key: 'special_request'; status: 'known'; text: string; support: RequestSupport }
);

export type ClaimRejection = 'not_in_note' | 'not_supported' | 'duplicate';

export interface NoteResult {
  accepted: NoteClaim[];
  rejected: { claim: NoteClaim; why: ClaimRejection }[];
}
