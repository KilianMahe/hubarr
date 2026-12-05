// SPDX-License-Identifier: AGPL-3.0-or-later
// Chemin du cookie de session sous un préfixe (PT-NOIR-03, #229) : `Path` = préfixe
// public + `/`, migration des cookies posés en `Path=/` avant le correctif.
import { SESSION_COOKIE_NAME } from '@hubarr/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type BuildAppOptions } from '../../src/app';
import { sessions } from '../../src/db/schema';
import type { AppDatabase } from '../../src/db/client';
import {
  createTestDatabase,
  createUser,
  sessionCookie,
  TestBrowser,
  UNUSED_DATA_DIR,
} from '../helpers';

const apps: { close: () => Promise<unknown> }[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const CREDENTIALS = { email: 'a@example.com', password: 'password-1' };

async function setup(extra: Pick<BuildAppOptions, 'basePath' | 'trustProxy'> = {}) {
  const database = await createTestDatabase();
  await createUser(database, CREDENTIALS);
  const app = buildApp({ dataDir: UNUSED_DATA_DIR, database, ...extra });
  apps.push(app);
  return { app, database, browser: new TestBrowser(() => app) };
}

/** Simule une session ouverte avant le correctif : plus de `cookiePath` en base. */
function makeLegacy(database: AppDatabase) {
  for (const row of database.db.select().from(sessions).all()) {
    const { cookiePath: _removed, ...data } = row.data;
    database.db.update(sessions).set({ data }).run();
  }
}

describe('chemin du cookie de session', () => {
  it('Path=/ à la racine', async () => {
    const { browser } = await setup();
    const response = await browser.login(CREDENTIALS);
    expect(response.statusCode).toBe(200);
    expect(sessionCookie(response)?.path).toBe('/');
  });

  it('Path=/hubarr/ sous HUBARR_BASE_PATH, connexion et déconnexion comprises', async () => {
    const { browser } = await setup({ basePath: '/hubarr' });
    const csrf = await browser.fetchCsrf();
    expect(sessionCookie(csrf)?.path).toBe('/hubarr/');
    const login = await browser.post('/hubarr/api/auth/login', CREDENTIALS);
    expect(login.statusCode).toBe(200);
    const paths = login.cookies.filter((c) => c.name === SESSION_COOKIE_NAME).map((c) => c.path);
    expect(new Set(paths)).toEqual(new Set(['/hubarr/']));
    browser.csrf = login.json<{ csrfToken: string }>().csrfToken;
    const logout = await browser.post('/hubarr/api/auth/logout');
    expect(logout.statusCode).toBeLessThan(300);
    const cleared = sessionCookie(logout);
    expect(cleared?.value).toBe('');
    expect(cleared?.path).toBe('/hubarr/');
  });

  it('Path=/xfp/ sous X-Forwarded-Prefix d’un proxy de confiance seulement', async () => {
    const headers = { 'x-forwarded-prefix': '/xfp' };
    const trusted = await setup({ trustProxy: 'loopback' });
    const ok = await trusted.app.inject({ method: 'GET', url: '/api/auth/csrf', headers });
    expect(sessionCookie(ok)?.path).toBe('/xfp/');

    const untrusted = await setup({ trustProxy: false });
    const ignored = await untrusted.app.inject({ method: 'GET', url: '/api/auth/csrf', headers });
    expect(sessionCookie(ignored)?.path).toBe('/');
  });

  it('cookie invalide sous un préfixe : effacé sous le préfixe, jamais en Path=/', async () => {
    const { app } = await setup({ basePath: '/hubarr' });
    const response = await app.inject({
      method: 'GET',
      url: '/hubarr/api/health',
      headers: { cookie: `${SESSION_COOKIE_NAME}=${'x'.repeat(43)}` },
    });
    const cleared = response.cookies.filter((c) => c.name === SESSION_COOKIE_NAME);
    expect(cleared.map((c) => c.path)).toEqual(['/hubarr/']);
  });

  it('session antérieure au correctif : cookie déplacé sous le préfixe, ancien effacé', async () => {
    const { app, database, browser } = await setup({ basePath: '/hubarr' });
    await browser.fetchCsrf();
    const login = await browser.post('/hubarr/api/auth/login', CREDENTIALS);
    expect(login.statusCode).toBe(200);
    makeLegacy(database);

    const first = await app.inject({
      method: 'GET',
      url: '/hubarr/api/bootstrap',
      headers: { cookie: `${SESSION_COOKIE_NAME}=${browser.cookie ?? ''}` },
    });
    expect(first.json<{ user: { email: string } | null }>().user?.email).toBe(CREDENTIALS.email);
    const cookies = first.cookies.filter((c) => c.name === SESSION_COOKIE_NAME);
    expect(cookies.map((c) => [c.path, c.value === ''])).toEqual([
      ['/hubarr/', false],
      ['/', true],
    ]);
    expect(cookies[0]?.value).toBe(browser.cookie);

    // Migration unique : la requête suivante ne repose plus de cookie.
    const second = await browser.get('/hubarr/api/bootstrap');
    expect(sessionCookie(second)).toBeUndefined();
  });

  it('migration : le cookie en Path=/ d’une autre instance n’est pas effacé', async () => {
    const { app, database, browser } = await setup({ basePath: '/hubarr' });
    await browser.fetchCsrf();
    await browser.post('/hubarr/api/auth/login', CREDENTIALS);
    makeLegacy(database);
    const response = await app.inject({
      method: 'GET',
      url: '/hubarr/api/bootstrap',
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${browser.cookie ?? ''}; ${SESSION_COOKIE_NAME}=${'y'.repeat(43)}`,
      },
    });
    const cookies = response.cookies.filter((c) => c.name === SESSION_COOKIE_NAME);
    expect(cookies.map((c) => c.path)).toEqual(['/hubarr/']);
  });
});
