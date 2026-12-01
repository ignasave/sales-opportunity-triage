import { buildApp } from './app.js';
import { readConfig } from './config.js';
import { createDb } from './db/client.js';
import { createOpenAiNoteModel } from './notes/openai.js';

const config = readConfig(process.env);
const app = await buildApp({
  db: createDb(config.databaseUrl),
  demoUser: config.demoUser,
  demoPassword: config.demoPassword,
  noteModel: config.openAiApiKey ? createOpenAiNoteModel(config.openAiApiKey) : null,
});
await app.listen({ port: Number(process.env.API_PORT ?? 3001) });
console.log(`API listening on port ${process.env.API_PORT ?? 3001}`);
