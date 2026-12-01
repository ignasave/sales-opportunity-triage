import { END, START, Annotation, StateGraph } from '@langchain/langgraph';
import type { NoteClaim, NoteResult } from '../../contracts/types/note.js';

/** The two questions asked of a model. Tests pass a fake, so no test calls a paid API. */
export interface NoteModel {
  extract(prospect: string, note: string): Promise<NoteClaim[]>;
  /** One answer per claim, in order: does the quote, read in its note, state the claim? */
  verify(note: string, claims: NoteClaim[]): Promise<boolean[]>;
}

const State = Annotation.Root({
  prospect: Annotation<string>,
  note: Annotation<string>,
  claims: Annotation<NoteClaim[]>,
  accepted: Annotation<NoteClaim[]>({ reducer: (_, next) => next, default: () => [] }),
  rejected: Annotation<NoteResult['rejected']>({
    reducer: (all, more) => [...all, ...more],
    default: () => [],
  }),
});

const plain = (text: string) =>
  text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * extract → check quotes → verify. A claim survives only when its quote is in the note word for
 * word and a second reading agrees. Fixed code checks the quotes, and nothing here saves (D62).
 */
export function createNoteGraph(model: NoteModel) {
  return new StateGraph(State)
    .addNode('extract', async ({ prospect, note }) => ({
      claims: await model.extract(prospect, note),
    }))
    .addNode('checkQuotes', ({ note, claims }) => {
      const kept: NoteClaim[] = [];
      const rejected: NoteResult['rejected'] = [];
      for (const claim of claims) {
        const quote = plain(claim.quote);
        if (!quote || !plain(note).includes(quote)) rejected.push({ claim, why: 'not_in_note' });
        else if (kept.some(({ key }) => key === claim.key)) {
          rejected.push({ claim, why: 'duplicate' });
        } else kept.push(claim);
      }
      return { claims: kept, rejected };
    })
    .addNode('verify', async ({ note, claims }) => {
      const answers = await model.verify(note, claims);
      return {
        accepted: claims.filter((_, index) => answers[index] === true),
        rejected: claims.flatMap((claim, index) =>
          answers[index] === true ? [] : [{ claim, why: 'not_supported' as const }],
        ),
      };
    })
    .addEdge(START, 'extract')
    .addEdge('extract', 'checkQuotes')
    .addConditionalEdges('checkQuotes', ({ claims }) => (claims.length > 0 ? 'verify' : END), [
      'verify',
      END,
    ])
    .addEdge('verify', END)
    .compile();
}
