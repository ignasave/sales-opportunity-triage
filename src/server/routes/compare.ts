import type { FastifyInstance } from 'fastify';
import { compareInputSchema } from '../../contracts/schemas.js';
import { AppError } from '../errors.js';
import type { Store } from '../store.js';

export function registerCompareRoute(app: FastifyInstance, store: Store): void {
  app.get<{ Querystring: { ids?: string } }>('/api/compare', (request) => {
    const ids = compareInputSchema.safeParse((request.query.ids ?? '').split(','));
    if (!ids.success) {
      throw new AppError(400, 'INVALID_INPUT', 'Choose two or three different prospects.');
    }
    return store.compare(ids.data);
  });
}
