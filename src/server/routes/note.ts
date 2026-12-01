import type { FastifyInstance } from 'fastify';
import { noteInputSchema } from '../../contracts/schemas.js';
import { AppError } from '../errors.js';
import { createNoteGraph, type NoteModel } from '../notes/graph.js';
import type { Store } from '../store.js';

/** Suggests facts from a call note. It never saves: a person accepts facts in the form. */
export function registerNoteRoute(
  app: FastifyInstance,
  store: Store,
  noteModel: NoteModel | null,
): void {
  const graph = noteModel && createNoteGraph(noteModel);
  app.post<{ Params: { id: string } }>('/api/prospects/:id/note', async (request) => {
    const input = noteInputSchema.safeParse(request.body);
    if (!input.success) {
      throw new AppError(400, 'INVALID_NOTE', 'Write a note of 10 to 2000 characters.');
    }
    if (!graph) throw new AppError(503, 'AI_UNAVAILABLE', 'No model is connected.');
    const { name } = await store.readProspect(request.params.id);
    try {
      const { accepted, rejected } = await graph.invoke({ prospect: name, note: input.data.note });
      return { accepted, rejected };
    } catch (error) {
      request.log.error(error);
      throw new AppError(502, 'AI_FAILED', 'The model did not answer.');
    }
  });
}
