import { afterAll, describe, expect, it } from 'vitest';
import { basicAuth, closeDb, testDatabaseUrl, testLogin } from '../../tests/helpers/test-db.js';
import { buildApp } from './app.js';
import { readConfig } from './config.js';
import { createDb } from './db/client.js';

const db = createDb(testDatabaseUrl());
const app = await buildApp({ db, ...testLogin });

afterAll(async () => {
  await app.close();
  await closeDb(db);
});

describe('login', () => {
  it.each([
    ['no header', {}],
    ['a wrong password', basicAuth(testLogin.demoUser, 'wrong-password')],
    ['a wrong user', basicAuth('someone', testLogin.demoPassword)],
    ['an empty password', basicAuth(testLogin.demoUser, '')],
    ['a prefix of the password', basicAuth(testLogin.demoUser, 'test-pass')],
    ['another scheme', { authorization: 'Bearer test-password' }],
  ])('refuses %s with 401 and the Basic challenge', async (_name, headers) => {
    for (const url of ['/api/workspace', '/api/reset', '/api/not-a-route']) {
      const response = await app.inject({ method: 'GET', url, headers });
      expect(response.statusCode).toBe(401);
      expect(response.headers['www-authenticate']).toMatch(/^Basic realm="Triage"/);
      expect(response.json()).toMatchObject({ code: 'UNAUTHORIZED' });
      expect(response.body).not.toContain('Cedar');
    }
  });

  it('lets valid credentials through to the router', async () => {
    const response = await app.inject({ url: '/api/not-a-route', headers: basicAuth() });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('readConfig', () => {
  const env = { DATABASE_URL: 'postgres://db', DEMO_USER: 'test-user', DEMO_PASSWORD: 'test-pw' };

  it('reads the three variables', () => {
    expect(readConfig(env)).toEqual({
      openAiApiKey: null,
      databaseUrl: 'postgres://db',
      demoUser: 'test-user',
      demoPassword: 'test-pw',
    });
  });

  it.each(['DATABASE_URL', 'DEMO_USER', 'DEMO_PASSWORD'])(
    'throws naming %s when it is missing or empty',
    (name) => {
      expect(() => readConfig({ ...env, [name]: undefined })).toThrow(name);
      expect(() => readConfig({ ...env, [name]: '' })).toThrow(name);
    },
  );

  it('throws on an empty environment', () => {
    expect(() => readConfig({})).toThrow('DATABASE_URL');
  });
});
