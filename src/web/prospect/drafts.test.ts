import { describe, expect, it } from 'vitest';
import { seedProspects } from '../../server/seed-data';
import { toDraft } from './draft';
import { EMPTY_NOTE, isUnsaved, withDraft } from './drafts';

const [cedar] = seedProspects.filter((p) => p.id === 'cedar');
if (!cedar) throw new Error('No Cedar.');
const form = { ...toDraft(cedar), open: [] };
const note = { ...EMPTY_NOTE, text: 'Ana signs' };

describe('withDraft', () => {
  it('keeps each prospect and each part apart', () => {
    const one = withDraft(withDraft({}, 'cedar', { form }), 'cedar', { note });
    expect(one).toEqual({ cedar: { form, note } });
    expect(withDraft(one, 'fern', { note })).toEqual({ cedar: { form, note }, fern: { note } });
  });
  it('drops a part, and the prospect once nothing is left', () => {
    const both = { cedar: { form, note } };
    expect(isUnsaved(withDraft(both, 'cedar', { form: undefined }).cedar)).toBe(true);
    expect(withDraft({ cedar: { form } }, 'cedar', { form: undefined })).toEqual({});
  });
});

describe('isUnsaved', () => {
  it('is true for a form or a note with words, and false otherwise', () => {
    expect(isUnsaved({ form })).toBe(true);
    expect(isUnsaved({ note })).toBe(true);
    expect(isUnsaved({ note: { ...EMPTY_NOTE, text: '  ' } })).toBe(false);
    expect(isUnsaved(undefined)).toBe(false);
  });
  it('is false for a note whose facts were put in the form, once the form is saved', () => {
    const used = { ...note, accepted: ['budget'] };
    expect(isUnsaved({ form, note: used })).toBe(true);
    expect(isUnsaved({ note: used })).toBe(false);
  });
});
