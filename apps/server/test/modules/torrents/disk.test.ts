// SPDX-License-Identifier: AGPL-3.0-or-later
// Capacité du disque de téléchargement (plan des écarts B4) : point de montage
// de Radarr/Sonarr le plus long qui contient le dossier du client.

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppDatabase } from '../../../src/db/client';
import { createInstance } from '../../../src/modules/instances/instances';
import { diskOf } from '../../../src/modules/torrents/disk';
import { createTestDatabase } from '../../helpers';

let database: AppDatabase;
const opts = { resolve: () => Promise.resolve<string[]>([]) };
beforeEach(async () => {
  database = await createTestDatabase();
});
afterEach(() => {
  database.close();
});

function appWith(disks: Record<string, unknown>): FastifyInstance {
  return {
    db: database.db,
    live: {
      shared: (key: string) =>
        key in disks ? Promise.resolve(disks[key]) : Promise.reject(new Error('down')),
    },
  } as unknown as FastifyInstance;
}

describe('diskOf', () => {
  it('point de montage le plus long, instances injoignables ignorées', async () => {
    await createInstance(database.db, 'radarr', { name: 'Films', url: 'http://r' }, opts);
    await createInstance(database.db, 'sonarr', { name: 'TV', url: 'http://s' }, opts);
    const app = appWith({
      'diskspace.radarr.films': [
        { path: '/', totalSpace: 100, freeSpace: 50 },
        { path: '/data', totalSpace: 4_000, freeSpace: 1_000 },
      ],
    });
    expect(await diskOf(app, '/data/downloads')).toEqual({
      savePath: '/data/downloads',
      mount: { path: '/data', totalSpace: 4_000, freeSpace: 1_000 },
    });
    expect(await diskOf(app, null)).toEqual({ savePath: null, mount: null });
  });

  it('sans disque correspondant ni capacité : capacité inconnue', async () => {
    await createInstance(database.db, 'radarr', { name: 'Films', url: 'http://r' }, opts);
    const app = appWith({
      'diskspace.radarr.films': [{ path: '/media', totalSpace: 0, freeSpace: 0 }],
    });
    expect(await diskOf(app, '/downloads')).toEqual({ savePath: '/downloads', mount: null });
    expect(await diskOf(app, '/media/x')).toEqual({ savePath: '/media/x', mount: null });
  });
});
