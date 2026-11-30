import type { FastifyInstance } from 'fastify';
import { planInputSchema } from '../../contracts/schemas';
import { AppError } from '../errors';
import type { Store } from '../store';

export function registerPlanRoute(app: FastifyInstance, store: Store): void {
  app.put('/api/plan', (request) => {
    const input = planInputSchema.safeParse(request.body);
    if (!input.success) {
      throw new AppError(400, 'INVALID_INPUT', 'The plan is not valid.', input.error.issues);
    }
    return store.confirmPlan(input.data);
  });
}
