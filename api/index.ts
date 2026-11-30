import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApp } from '../src/server/app';
import { readConfig } from '../src/server/config';
import { createDb } from '../src/server/db/client';

/** Built once per function instance. A missing variable rejects here, so no request is served. */
const ready = (async () => {
  const config = readConfig(process.env);
  const app = await buildApp({ ...config, db: createDb(config.databaseUrl) });
  await app.ready();
  return app;
})();

/** The Vercel entry: every /api request is handed to the Fastify app. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await ready;
  app.server.emit('request', req, res);
}
