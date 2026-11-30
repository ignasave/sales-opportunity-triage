import type { FastifyInstance } from 'fastify';
import type { Store } from '../store.js';

export function registerWorkspaceRoute(app: FastifyInstance, store: Store): void {
  app.get('/api/workspace', () => store.readWorkspace());
}
