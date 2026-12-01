import type { FastifyInstance } from 'fastify';
import { updateInputSchema } from '../../contracts/schemas.js';
import { AppError } from '../errors.js';
import type { Store } from '../store.js';

function readInput(body: unknown) {
  const input = updateInputSchema.safeParse(body);
  if (!input.success) {
    throw new AppError(400, 'INVALID_INPUT', 'The update is not valid.', input.error.issues);
  }
  return input.data;
}

export function registerUpdatesRoute(app: FastifyInstance, store: Store): void {
  app.post<{ Params: { id: string } }>('/api/prospects/:id/updates', (request) => {
    // The response is sent only after the transaction commits (FR-6).
    return store.saveUpdate(request.params.id, readInput(request.body));
  });
  app.post<{ Params: { id: string } }>('/api/prospects/:id/preview', (request) =>
    store.previewUpdate(request.params.id, readInput(request.body)),
  );
}
