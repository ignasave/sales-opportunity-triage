import type { FastifyInstance } from 'fastify';
import type { Store } from '../store.js';

export function registerWorkspaceRoute(
  app: FastifyInstance,
  store: Store,
  aiAvailable: boolean,
): void {
  app.get('/api/workspace', async () => ({
    ...(await store.readWorkspace()),
    aiAvailable,
  }));
}
