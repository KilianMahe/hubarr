// SPDX-License-Identifier: AGPL-3.0-or-later
// Environnement de test de l'administration *arr (P3b) : application, admin
// connecté et instance Radarr, Sonarr ou Lidarr sur un faux upstream ; `url()`
// vise `/api/medias/<slug>/<kind><chemin>`. Les tests de toutes les pages
// tournent pour Radarr et Sonarr (`describe.each(FULL_ADMIN_KINDS)`) : un seul
// module les sert ; Lidarr (lot 35b) a ses propres tests.

import type { ArrKind } from '@hubarr/shared';
import { MockAgent } from 'undici';
import { buildApp } from '../../../src/app';
import { createInstance } from '../../../src/modules/instances/instances';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import {
  EMAIL,
  PASSWORD,
  fakeRadarr,
  noDns,
  radarrEnv,
  type FakeRadarr,
} from '../movies/radarr-env';
import { sonarrEnv } from '../series/sonarr-env';
import type { FastifyInstance } from 'fastify';

export interface AdminEnv {
  kind: ArrKind;
  app: FastifyInstance;
  browser: TestBrowser;
  upstream: FakeRadarr;
  slug: string;
  url(path: string): string;
  close(): Promise<void>;
}

export async function adminEnv(kind: ArrKind): Promise<AdminEnv> {
  if (kind === 'radarr') {
    const env = await radarrEnv();
    return {
      kind,
      app: env.app,
      browser: env.browser,
      upstream: env.radarr,
      slug: env.instance.slug,
      url: (path) => `/api/medias/${env.instance.slug}/radarr${path}`,
      close: () => env.close(),
    };
  }
  if (kind === 'lidarr') return lidarrAdminEnv();
  const env = await sonarrEnv();
  return {
    kind,
    app: env.app,
    browser: env.browser,
    upstream: env.sonarr,
    slug: env.instance.slug,
    url: (path) => `/api/medias/${env.instance.slug}/sonarr${path}`,
    close: () => env.close(),
  };
}

/** Instance Lidarr (API v1) sur un faux upstream. */
async function lidarrAdminEnv(): Promise<AdminEnv> {
  const database = await createTestDatabase();
  const agent = new MockAgent();
  agent.disableNetConnect();
  const upstream = fakeRadarr(agent, 'http://lidarr.test');
  const app = buildApp({ database, dataDir: UNUSED_DATA_DIR, dispatcher: agent, ...noDns });
  await createUser(database, { email: EMAIL, password: PASSWORD });
  const instance = await createInstance(
    database.db,
    'lidarr',
    { name: 'Musique', url: 'http://lidarr.test', apiKey: 'k' },
    noDns,
  );
  const browser = new TestBrowser(() => app);
  const login = await browser.login({ email: EMAIL, password: PASSWORD });
  if (login.statusCode !== 200) throw new Error(`connexion refusée (${login.statusCode})`);
  return {
    kind: 'lidarr',
    app,
    browser,
    upstream,
    slug: instance.slug,
    url: (path) => `/api/medias/${instance.slug}/lidarr${path}`,
    async close() {
      await app.close();
      await agent.close();
    },
  };
}
