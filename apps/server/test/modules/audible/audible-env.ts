// SPDX-License-Identifier: AGPL-3.0-or-later
// Environnement des tests du service Audible : application avec un faux
// catalogue (une série « Les Chroniques du Phare » et ses tomes, dont une fiche
// fantôme), service activé, compte admin connecté.

import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { setAudibleApiOrigin } from '../../../src/integrations/audible/origin';
import { applyServicePatch } from '../../../src/modules/services/config';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import { EMAIL, PASSWORD, noDns } from '../movies/radarr-env';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';

/** 22/11/2026 12:00 UTC. */
export const NOW = Date.UTC(2026, 10, 22, 12);
export const ORIGIN = 'http://audible.test';
export const SERIES = 'B0PHARE001';

export function product(asin: string, title: string, extra: Record<string, unknown> = {}) {
  return {
    asin,
    title,
    authors: [{ name: 'Maëlle Kerbrat' }],
    product_images: { 500: `https://m.media-amazon.com/images/I/${asin}._SL500_.jpg` },
    ...extra,
  };
}

export interface Env {
  database: AppDatabase;
  app: FastifyInstance;
  agent: MockAgent;
  up: FakeUpstream;
  browser: TestBrowser;
  adminId: number;
  tomes: Record<string, unknown>[];
  close(): Promise<void>;
}

export async function audibleEnv(options: { enabled?: boolean } = {}): Promise<Env> {
  setAudibleApiOrigin(ORIGIN);
  const database = await createTestDatabase();
  const agent = new MockAgent();
  agent.disableNetConnect();
  const up = fakeUpstream(agent, ORIGIN);
  const app = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    now: () => NOW,
    audibleSleep: () => Promise.resolve(),
    ...noDns,
  });
  const adminId = await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
  if (options.enabled !== false) applyServicePatch(database.db, 'audible', { enabled: true });
  const env: Env = {
    database,
    app,
    agent,
    up,
    browser: new TestBrowser(() => app),
    adminId,
    tomes: [
      product('B0PHARE101', 'La Lanterne', { release_date: '2024-03-01' }),
      product('B0PHARE103', 'Le Dernier Gardien', { release_date: '2027-01-15' }),
      product('B0PHARE199', 'Le Dernier Gardien', { release_date: '2200-01-01' }),
    ],
    async close() {
      await app.close();
      await agent.close();
      setAudibleApiOrigin(undefined);
    },
  };
  const sequences: Record<string, string> = {
    B0PHARE101: '1',
    B0PHARE103: '3',
    B0PHARE199: '3',
    B0PHARE104: '4',
  };
  for (const market of ['us', 'fr']) {
    up.on(`GET /${market}/1.0/catalog/products/${SERIES}`, () => ({
      body: {
        product: {
          ...product(SERIES, 'Les Chroniques du Phare', {
            content_delivery_type: 'BookSeries',
            product_images: {},
          }),
          relationships: env.tomes.map((tome) => ({
            asin: tome.asin,
            relationship_type: 'series',
            relationship_to_product: 'child',
            sequence: sequences[String(tome.asin)],
          })),
        },
      },
    }));
    up.on(`GET /${market}/1.0/catalog/products`, (call) => {
      const asins = call.query.get('asins');
      if (asins !== null) {
        return { body: { products: env.tomes.filter((t) => asins.includes(String(t.asin))) } };
      }
      return {
        body: {
          products: [
            product(SERIES, 'Les Chroniques du Phare', { content_delivery_type: 'BookSeries' }),
            ...env.tomes.slice(0, 1),
          ],
        },
      };
    });
  }
  const login = await env.browser.login({ email: EMAIL, password: PASSWORD });
  if (login.statusCode !== 200) throw new Error('connexion refusée');
  return env;
}
