// SPDX-License-Identifier: AGPL-3.0-or-later
// Compteurs du menu latéral (plan des écarts A4) : lus dans le cache des
// bibliothèques, `null` pour une instance injoignable, filtrés par compte.

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppDatabase } from '../../../src/db/client';
import { createInstance, setInstanceEnabled } from '../../../src/modules/instances/instances';
import { libraryCounts, scopeLibraryCounts } from '../../../src/modules/media/library-counts';
import type { AccessScope } from '../../../src/modules/users/access-scope';
import { createTestDatabase } from '../../helpers';

let database: AppDatabase;
const opts = { resolve: () => Promise.resolve<string[]>([]) };
beforeEach(async () => {
  database = await createTestDatabase();
});
afterEach(() => {
  database.close();
});

describe('libraryCounts', () => {
  it('compte les éléments en cache, null si la lecture échoue, instances actives seulement', async () => {
    await createInstance(database.db, 'radarr', { name: 'Films', url: 'http://r' }, opts);
    await createInstance(database.db, 'radarr', { name: 'UHD', url: 'http://u' }, opts);
    const off = await createInstance(database.db, 'radarr', { name: 'Off', url: 'http://o' }, opts);
    setInstanceEnabled(database.db, off, false);
    await createInstance(database.db, 'sonarr', { name: 'TV', url: 'http://s' }, opts);
    const app = {
      db: database.db,
      cache: {
        library: {
          movies: (slug: string) =>
            slug === 'uhd'
              ? Promise.reject(new Error('down'))
              : Promise.resolve([{ id: 1 }, { id: 2 }, { id: null }]),
          series: () => Promise.resolve([{ id: 9 }]),
        },
      },
    } as unknown as FastifyInstance;
    expect(await libraryCounts(app)).toEqual({
      radarr: { films: 2, uhd: null },
      sonarr: { tv: 1 },
    });
  });

  it('filtre les instances illisibles pour un compte non admin', () => {
    const scope = {
      admin: false,
      can: (_service: string, slug: string | null) => slug === 'films',
    } as unknown as AccessScope;
    expect(scopeLibraryCounts({ radarr: { films: 2, uhd: 3 }, sonarr: { tv: 1 } }, scope)).toEqual({
      radarr: { films: 2 },
      sonarr: {},
    });
  });
});
