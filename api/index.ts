import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApp } from '../src/server/app.js';
import { readConfig } from '../src/server/config.js';
import { createDb } from '../src/server/db/client.js';
import { createOpenAiNoteModel } from '../src/server/notes/openai.js';

/** Built once per function instance. A missing variable rejects here, so no request is served. */
const ready = (async () => {
  const config = readConfig(process.env);
  const app = await buildApp({
    db: createDb(config.databaseUrl),
    demoUser: config.demoUser,
    demoPassword: config.demoPassword,
    noteModel: config.openAiApiKey ? createOpenAiNoteModel(config.openAiApiKey) : null,
  });
  await app.ready();
  return app;
})();

/** The Vercel entry: every /api request is handed to the Fastify app. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await ready;
  app.server.emit('request', req, res);
}
