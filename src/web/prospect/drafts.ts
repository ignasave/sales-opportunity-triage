import type { NoteResult } from '../../contracts/types/note';
import type { Draft } from './draft';

/** A call note being read: its text, the last suggestions and the facts put in the form. */
export interface NoteDraft {
  text: string;
  result: NoteResult | null;
  accepted: string[];
}

export const EMPTY_NOTE: NoteDraft = { text: '', result: null, accepted: [] };

/** Suggestions belong to the words they came from, so changing the note drops them (D72). */
export const withNoteText = (text: string): NoteDraft => ({ ...EMPTY_NOTE, text });

/** Adds an answer, unless the note was changed, cleared or Reset while it was read (D72). */
export const withAnswer = (note: NoteDraft, read: string, result: NoteResult): NoteDraft =>
  note.text === read ? { ...note, result, accepted: [] } : note;

/** Work not yet saved on one prospect. It is kept in the page while another one is open (D69). */
export interface Unsaved {
  form?: Draft & { open: string[] };
  note?: NoteDraft;
}

export type Drafts = Record<string, Unsaved>;

/** The drafts with some parts of one prospect's replaced. A part set to undefined is dropped. */
export const withDraft = (drafts: Drafts, id: string, change: Unsaved): Drafts => {
  const next = { ...drafts[id], ...change };
  const others = Object.entries(drafts).filter(([key]) => key !== id);
  return Object.fromEntries(next.form || next.note ? [...others, [id, next]] : others);
};

/** A note counts until facts from it are in the form, which then counts until it is saved. */
export const isUnsaved = (draft: Unsaved | undefined): boolean =>
  Boolean(draft?.form || (draft?.note?.text.trim() && draft.note.accepted.length === 0));
