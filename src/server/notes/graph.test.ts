import { describe, expect, it, vi } from 'vitest';
import type { NoteClaim } from '../../contracts/types/note.js';
import { toClaim } from './openai.js';
import { createNoteGraph } from './graph.js';

const note = 'Ana signs the order.  Budget was not confirmed. They may decide in three weeks.';
const buyer: NoteClaim = {
  key: 'decision_maker',
  status: 'known',
  value: 'Ana',
  quote: 'Ana signs the order. Budget',
};
const window: NoteClaim = {
  key: 'decision_window',
  status: 'known',
  days: 21,
  quote: 'They may decide in three weeks.',
};
const run = async (claims: NoteClaim[], answers: boolean[] = claims.map(() => true)) => {
  const model = { extract: async () => claims, verify: vi.fn(async () => answers) };
  const { accepted, rejected } = await createNoteGraph(model).invoke({ prospect: 'Cedar', note });
  return { accepted, why: rejected.map((item) => item.why), verify: model.verify };
};

describe('createNoteGraph', () => {
  it('accepts a claim quoted from the note, whatever its spacing', async () => {
    expect((await run([buyer])).accepted).toEqual([buyer]);
  });
  it('rejects an invented quote without asking the model to verify it', async () => {
    const { accepted, why, verify } = await run([{ ...buyer, quote: 'Ana has full authority' }]);
    expect([accepted, why]).toEqual([[], ['not_in_note']]);
    expect(verify).not.toHaveBeenCalled();
  });
  it('rejects an empty quote and a second claim about the same fact', async () => {
    expect((await run([{ ...buyer, quote: ' ' }])).why).toEqual(['not_in_note']);
    expect((await run([buyer, buyer])).why).toEqual(['duplicate']);
  });
  it('rejects a claim the second reading does not support', async () => {
    const { accepted, why } = await run([buyer, window], [true, false]);
    expect([accepted, why]).toEqual([[buyer], ['not_supported']]);
  });
  it('rejects every claim the second reading skipped', async () => {
    expect((await run([buyer], [])).why).toEqual(['not_supported']);
  });
});

describe('toClaim', () => {
  const row = { quote: 'q', value: null, days: null, support: null };
  it('drops a known fact without its value, and a window without or outside its days', () => {
    expect(toClaim({ ...row, key: 'budget', status: 'known' })).toEqual([]);
    expect(toClaim({ ...row, key: 'decision_window', status: 'known' })).toEqual([]);
    expect(toClaim({ ...row, key: 'decision_window', status: 'known', days: 731 })).toEqual([]);
  });
  it('treats a request as unclear unless the note says otherwise', () => {
    expect(toClaim({ ...row, key: 'special_request', status: 'known', value: 'SSO' })).toEqual([
      { key: 'special_request', status: 'known', quote: 'q', text: 'SSO', support: 'unclear' },
    ]);
  });
});
