import type { FastifyInstance } from 'fastify';
import { parseCalendarDate } from '../../contracts/calendar-date';
import { AppError } from '../errors';
import type { Store } from '../store';

export function registerResetRoute(app: FastifyInstance, store: Store): void {
  app.post('/api/reset', (request) => {
    const sampleDay = (request.body as { sampleDay?: unknown } | null)?.sampleDay;
    if (typeof sampleDay !== 'string' || !parseCalendarDate(sampleDay)) {
      throw new AppError(400, 'INVALID_DATE', 'The sample day must be a real date, YYYY-MM-DD.');
    }
    return store.reset(sampleDay);
  });
}
