import { buildApp } from './app';
import { readConfig } from './config';
import { createDb } from './db/client';

const config = readConfig(process.env);
const app = await buildApp({ ...config, db: createDb(config.databaseUrl) });
await app.listen({ port: 3001 });
console.log('API listening on http://localhost:3001');
