import type { FastifyInstance } from 'fastify';
import type { Store } from '../store';

export function registerWorkspaceRoute(app: FastifyInstance, store: Store): void {
  app.get('/api/workspace', () => store.readWorkspace());
}
