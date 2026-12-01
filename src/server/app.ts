import { createHash, timingSafeEqual } from 'node:crypto';
import basicAuth from '@fastify/basic-auth';
import Fastify from 'fastify';
import type { Db } from './db/client.js';
import { AppError, sendError } from './errors.js';
import type { NoteModel } from './notes/graph.js';
import { registerCompareRoute } from './routes/compare.js';
import { registerNoteRoute } from './routes/note.js';
import { registerPlanRoute } from './routes/plan.js';
import { registerResetRoute } from './routes/reset.js';
import { registerUpdatesRoute } from './routes/updates.js';
import { registerWorkspaceRoute } from './routes/workspace.js';
import { createStore } from './store.js';

export interface AppOptions {
  db: Db;
  demoUser: string;
  demoPassword: string;
  /** Absent when no model key is set. The rest of the app works without it. */
  noteModel?: NoteModel | null;
}

/** Compares in constant time. Hashing first gives both sides the same length. */
function sameText(a: string, b: string): boolean {
  const digest = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export async function buildApp({ db, demoUser, demoPassword, noteModel = null }: AppOptions) {
  const app = Fastify();
  app.setErrorHandler(sendError);
  app.setNotFoundHandler(() => {
    throw new AppError(404, 'NOT_FOUND', 'No such route.');
  });

  await app.register(basicAuth, {
    authenticate: { realm: 'Triage' },
    validate: async (user, password) => {
      const valid = sameText(user, demoUser) && sameText(password, demoPassword);
      if (!valid) throw new AppError(401, 'UNAUTHORIZED', 'Log in.');
    },
  });
  // Every route is under /api, and none answers before the login is checked.
  app.addHook('onRequest', app.basicAuth);

  const store = createStore(db);
  registerWorkspaceRoute(app, store, noteModel !== null);
  registerResetRoute(app, store);
  registerUpdatesRoute(app, store);
  registerPlanRoute(app, store);
  registerCompareRoute(app, store);
  registerNoteRoute(app, store, noteModel);

  return app;
}
