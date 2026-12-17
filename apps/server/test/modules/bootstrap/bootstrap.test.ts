// SPDX-License-Identifier: AGPL-3.0-or-later
// `GET /api/bootstrap` (P0.7) : état initial du shell.
import {
  DEFAULT_USER_PREFERENCES,
  SESSION_COOKIE_NAME,
  defaultDisplayValues,
  type BootstrapResponse,
} from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import { createInstance } from '../../../src/modules/instances/instances';
import { applyServicePatch } from '../../../src/modules/services/config';
import { SETTING_KEYS, setSetting, sidebarHideKey } from '../../../src/modules/settings/settings';
import {
  TestBrowser,
  createTestDatabase,
  createUser,
  grantPermissions,
  UNUSED_DATA_DIR,
} from '../../helpers';

describe('GET /api/bootstrap', () => {
  it('décrit une installation vierge et ouvre une session anonyme pour le jeton CSRF', async () => {
    const app = buildApp({
      dataDir: UNUSED_DATA_DIR,
      database: await createTestDatabase(),
      version: '1.2.3',
    });
    const response = await app.inject({ method: 'GET', url: '/api/bootstrap' });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ csrfToken: string }>();
    expect(body).toEqual({
      setupRequired: true,
      user: null,
      csrfToken: expect.any(String) as string,
      locale: 'en',
      // Ni version ni préférences de l'installation sans session.
      version: '',
      plexLogin: false,
      embyLogin: false,
      jellyfinLogin: false,
      oidcLogin: null,
      services: { states: {}, instances: { radarr: [], sonarr: [], lidarr: [] }, sidebar: {} },
      preferences: defaultDisplayValues(),
      userPreferences: DEFAULT_USER_PREFERENCES,
    });
    expect(response.cookies.map((cookie) => cookie.name)).toContain(SESSION_COOKIE_NAME);
    await app.close();
  });

  it('renvoie l’utilisateur connecté et la langue préférée', async () => {
    const database = await createTestDatabase();
    const app = buildApp({ dataDir: UNUSED_DATA_DIR, database, version: '1.2.3' });
    await createUser(database, { email: 'admin@example.com', password: 'password-1' });
    setSetting(database.db, SETTING_KEYS.displayLanguage, 'fr');
    setSetting(database.db, 'display_page_size', '100');

    // Anonyme : préférences par défaut, sans version.
    const anonymous = (
      await app.inject({ method: 'GET', url: '/api/bootstrap' })
    ).json<BootstrapResponse>();
    expect(anonymous.version).toBe('');
    expect(anonymous.preferences.display_page_size).toBe(defaultDisplayValues().display_page_size);

    const browser = new TestBrowser(() => app);
    await browser.login({ email: 'admin@example.com', password: 'password-1' });
    const body = (await browser.get('/api/bootstrap')).json<{ csrfToken: string }>();
    expect(body).toMatchObject({
      setupRequired: false,
      user: { email: 'admin@example.com', role: 'admin' },
      locale: 'fr',
      version: '1.2.3',
      preferences: { display_page_size: '100' },
    });
    // Même jeton que celui renvoyé par la connexion.
    expect(body.csrfToken).toBe(browser.csrf);
    await app.close();
  });

  it('décrit les services à un utilisateur connecté seulement', async () => {
    const database = await createTestDatabase();
    const app = buildApp({ dataDir: UNUSED_DATA_DIR, database });
    await createUser(database, { email: 'admin@example.com', password: 'password-1' });
    applyServicePatch(database.db, 'prowlarr', { url: 'http://p', apiKey: 'secret-key' });
    applyServicePatch(database.db, 'seerr', { url: 'http://s', apiKey: 'k', enabled: false });
    await createInstance(
      database.db,
      'radarr',
      { name: 'Radarr 4K', url: 'http://r', apiKey: 'rk' },
      { resolve: () => Promise.resolve([]) },
    );
    setSetting(database.db, sidebarHideKey('calendar'), true);

    const anonymous = (
      await app.inject({ method: 'GET', url: '/api/bootstrap' })
    ).json<BootstrapResponse>();
    expect(anonymous.services.states).toEqual({});

    const browser = new TestBrowser(() => app);
    await browser.login({ email: 'admin@example.com', password: 'password-1' });
    const response = await browser.get('/api/bootstrap');
    const { services } = response.json<BootstrapResponse>();
    expect(services.states.prowlarr).toEqual({ configured: true, disabled: false });
    expect(services.states.seerr).toEqual({ configured: false, disabled: true });
    expect(services.states.radarr).toEqual({ configured: true, disabled: false });
    expect(services.instances.radarr).toEqual([
      {
        slug: 'radarr-4k',
        name: 'Radarr 4K',
        enabled: true,
        isDefault: true,
        color: null,
        inMenu: true,
      },
    ]);
    expect(services.sidebar).toMatchObject({ calendar: false, tmdb: true });
    // Demandes de BookOrbit (#576) : BookOrbit non configuré.
    expect(services.bookorbitRequests).toBe(false);
    applyServicePatch(database.db, 'bookorbit', { url: 'http://b', apiKey: 'bok_k' });
    expect(
      (await browser.get('/api/bootstrap')).json<BootstrapResponse>().services.bookorbitRequests,
    ).toBe(true);
    applyServicePatch(database.db, 'bookorbit', { requests: false });
    expect(
      (await browser.get('/api/bootstrap')).json<BootstrapResponse>().services.bookorbitRequests,
    ).toBe(false);
    // Ni clé ni URL de service dans le bootstrap.
    for (const secret of ['secret-key', '"rk"', 'http://p', 'http://r'])
      expect(response.body).not.toContain(secret);
    await app.close();
  });

  it('utilisateur simple : services et instances limités à ses droits', async () => {
    const database = await createTestDatabase();
    const app = buildApp({ dataDir: UNUSED_DATA_DIR, database });
    const id = await createUser(database, {
      email: 'u@example.com',
      password: 'password-1',
      role: 'user',
    });
    applyServicePatch(database.db, 'prowlarr', { url: 'http://p', apiKey: 'k' });
    applyServicePatch(database.db, 'bazarr', { url: 'http://b', apiKey: 'k' });
    applyServicePatch(database.db, 'plex', { url: 'http://x', apiKey: 'k' });
    const opts = { resolve: () => Promise.resolve<string[]>([]) };
    await createInstance(database.db, 'radarr', { name: 'Films', url: 'http://r1' }, opts);
    await createInstance(database.db, 'radarr', { name: 'Films 4K', url: 'http://r2' }, opts);
    await createInstance(database.db, 'sonarr', { name: 'Séries', url: 'http://s1' }, opts);
    grantPermissions(database, id, {
      prowlarr: 'read',
      'radarr:films-4k': 'write',
      plex: 'personal',
    });

    const browser = new TestBrowser(() => app);
    await browser.login({ email: 'u@example.com', password: 'password-1' });
    const body = (await browser.get('/api/bootstrap')).json<BootstrapResponse>();
    expect(body.user?.permissions).toEqual({
      prowlarr: 'read',
      'radarr:films-4k': 'write',
      plex: 'personal',
    });
    const { states, instances } = body.services;
    expect(states.prowlarr?.configured).toBe(true);
    expect(states.bazarr?.configured).toBe(false);
    // Niveau personnel : la page Plex s'ouvre (onglet « Mon Plex » seul).
    expect(states.plex?.configured).toBe(true);
    expect(states.radarr?.configured).toBe(true);
    expect(states.sonarr?.configured).toBe(false);
    expect(instances.radarr.map((row) => row.slug)).toEqual(['films-4k']);
    expect(instances.sonarr).toEqual([]);
    await app.close();
  });

  it('ignore une préférence de langue invalide', async () => {
    const database = await createTestDatabase();
    const app = buildApp({ dataDir: UNUSED_DATA_DIR, database });
    setSetting(database.db, SETTING_KEYS.displayLanguage, 'zz');
    expect((await app.inject({ method: 'GET', url: '/api/bootstrap' })).json()).toMatchObject({
      locale: 'en',
    });
    await app.close();
  });

  it('suit la langue du navigateur tant qu’aucune préférence n’est enregistrée', async () => {
    const database = await createTestDatabase();
    const app = buildApp({ dataDir: UNUSED_DATA_DIR, database });
    const locale = async (acceptLanguage: string) =>
      (
        await app.inject({
          method: 'GET',
          url: '/api/bootstrap',
          headers: { 'accept-language': acceptLanguage },
        })
      ).json<BootstrapResponse>().locale;
    expect(await locale('fr-CA,fr;q=0.9,en;q=0.8')).toBe('fr');
    // Langue non prise en charge : la suivante, sinon l'anglais.
    expect(await locale('xx-YY, fr;q=0.5')).toBe('fr');
    expect(await locale('xx-YY')).toBe('en');
    // La préférence de l'instance l'emporte sur le navigateur.
    setSetting(database.db, SETTING_KEYS.displayLanguage, 'en');
    expect(await locale('fr')).toBe('en');
    await app.close();
  });
});
