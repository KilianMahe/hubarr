// SPDX-License-Identifier: AGPL-3.0-or-later
// Suggestions de nettoyage (lot 15) de bout en bout : calcul avec Plex (état
// « vu » de chaque utilisateur avec son jeton), Radarr, Sonarr et Seerr ;
// actions (supprimer avec les fichiers et la demande Seerr, arrêter le suivi
// d'une saison, exclure), journal, panne d'une source, droits.

import {
  cleanupResponseSchema,
  cleanupSettingsResponseSchema,
  type CleanupResponse,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, users } from '../../../src/db/schema';
import { applyServicePatch } from '../../../src/modules/services/config';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';
import { NOW, ORIGINS, mediaEnv, movie, series, type MediaEnv } from '../media-env';

const PLEX = 'http://plex.test:32400';
const TOKEN = 'server-token';
const GB = 1024 ** 3;
const OLD = '2024-01-01T00:00:00Z';
const unix = (days: number) => Math.floor((NOW - days * 86_400_000) / 1000);

let env: MediaEnv;
let plex: FakeUpstream;

function plexLibrary(env: MediaEnv) {
  plex = fakeUpstream(env.agent, PLEX);
  const plexTv = fakeUpstream(env.agent, 'https://plex.tv');
  plexTv.on('GET /api/v2/user', { body: { id: 1, username: 'owner', title: 'Owner' } });
  plexTv.on('GET /api/servers/machine-1/shared_servers', {
    text: '<?xml version="1.0"?><MediaContainer size="0"></MediaContainer>',
  });
  plex.on('GET /', { body: { MediaContainer: { machineIdentifier: 'machine-1' } } });
  plex.on('GET /library/sections', {
    body: {
      MediaContainer: {
        Directory: [
          { key: '1', type: 'movie' },
          { key: '2', type: 'show' },
        ],
      },
    },
  });
  plex.on('GET /library/sections/1/all', {
    body: {
      MediaContainer: {
        Metadata: [
          // Film 2 vu hier par le propriétaire.
          {
            ratingKey: '10',
            Guid: [{ id: 'tmdb://502' }],
            viewCount: 1,
            lastViewedAt: unix(1),
          },
          { ratingKey: '11', Guid: [{ id: 'tmdb://501' }] },
        ],
      },
    },
  });
  plex.on('GET /library/sections/2/all', (call) =>
    call.query.get('type') === '3'
      ? {
          body: {
            MediaContainer: {
              Metadata: [
                {
                  ratingKey: '51',
                  parentRatingKey: '50',
                  index: 1,
                  leafCount: 2,
                  viewedLeafCount: 2,
                  lastViewedAt: unix(3),
                },
                {
                  ratingKey: '52',
                  parentRatingKey: '50',
                  index: 2,
                  leafCount: 2,
                  viewedLeafCount: 1,
                  lastViewedAt: unix(2),
                },
              ],
            },
          },
        }
      : {
          body: {
            MediaContainer: {
              Metadata: [
                {
                  ratingKey: '50',
                  Guid: [{ id: 'tvdb://1001' }],
                  leafCount: 4,
                  viewedLeafCount: 3,
                  lastViewedAt: unix(2),
                },
              ],
            },
          },
        },
  );
  applyServicePatch(env.database.db, 'plex', { url: PLEX, apiKey: TOKEN });
}

beforeEach(async () => {
  env = await mediaEnv();
  plexLibrary(env);
  env.database.db.update(users).set({ plexId: '1' }).run();
  applyServicePatch(env.database.db, 'seerr', { url: ORIGINS.seerr, apiKey: 'seerr-key' });
  env.up.seerr.on('GET /api/v1/request', {
    body: {
      pageInfo: { pages: 1, results: 1 },
      results: [
        {
          id: 7,
          type: 'movie',
          media: { tmdbId: 501, mediaType: 'movie' },
          createdAt: '2025-01-01T00:00:00Z',
        },
      ],
    },
  });
  env.up.seerr.on('DELETE /api/v1/request/7', { status: 204, text: '' });
  env.up.radarr.on('GET /api/v3/movie', {
    body: [
      movie(1, { hasFile: true, sizeOnDisk: 4 * GB, added: OLD }),
      movie(2, { hasFile: true, sizeOnDisk: 2 * GB, added: OLD }),
    ],
  });
  for (const id of ['radarr', 'radarr4k', 'sonarr'] as const) {
    env.up[id].on('GET /api/v3/tag', { body: [] });
  }
  const raw = series(1, {
    added: OLD,
    seasons: [1, 2].map((seasonNumber) => ({
      seasonNumber,
      monitored: true,
      statistics: {
        episodeCount: 2,
        episodeFileCount: 2,
        totalEpisodeCount: 2,
        sizeOnDisk: 3 * GB,
      },
    })),
    statistics: { episodeCount: 4, episodeFileCount: 4, totalEpisodeCount: 4, sizeOnDisk: 6 * GB },
  });
  env.up.sonarr.on('GET /api/v3/series', { body: [raw] });
  env.up.sonarr.on('GET /api/v3/series/1', { body: raw });
  env.up.sonarr.on('PUT /api/v3/series/1', (call) => ({ body: call.body }));
  env.up.radarr.on('DELETE /api/v3/movie/1', { status: 200, body: {} });
});

afterEach(async () => {
  await env.close();
});

async function refresh(): Promise<CleanupResponse> {
  const response = await env.browser.post('/api/nettoyage/refresh');
  expect(response.statusCode).toBe(200);
  return cleanupResponseSchema.parse(response.json());
}

async function enableWatchedByAll() {
  const admin = env.database.db.select({ id: users.id }).from(users).get();
  const response = await env.browser.post('/api/admin/settings/cleanup', {
    watchedByAllEnabled: true,
    watchedByAllUserIds: [admin?.id],
  });
  expect(response.statusCode).toBe(200);
  return cleanupSettingsResponseSchema.parse(response.json());
}

describe('suggestions de nettoyage', () => {
  it('rien avant le premier calcul', async () => {
    const response = await env.browser.get('/api/nettoyage');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ result: null, running: false, error: null });
  });

  it('règles : comptes reliés proposés, enregistrement', async () => {
    const saved = await enableWatchedByAll();
    expect(saved.settings.watchedByAllEnabled).toBe(true);
    expect(saved.users.map(({ plex, tracearr }) => ({ plex, tracearr }))).toEqual([
      { plex: true, tracearr: false },
    ]);
  });

  it('calcule les suggestions, triées par taille', async () => {
    await enableWatchedByAll();
    const { result, error } = await refresh();
    expect(error).toBeNull();
    expect(result?.sources).toEqual({ plex: 'ok', tracearr: 'unconfigured', seerr: 'ok' });
    expect(result?.failed).toEqual([]);
    expect(result?.items.map((item) => [item.key, item.reasons])).toEqual([
      ['movie:films:1', ['unwatched']],
      ['season:series:1:1', ['watched_by_all']],
      ['movie:films:2', ['watched_by_all']],
    ]);
    expect(result?.items[0]).toMatchObject({ seerrRequestIds: [7], instance: 'Films' });
    expect(result?.items[2]?.viewers).toHaveLength(1);
    // La tâche planifiée garde son bilan.
    const tasks = await env.browser.get('/api/admin/settings/tasks');
    const task = tasks
      .json<{ tasks: { id: string; lastRun: { processed: number } | null }[] }>()
      .tasks.find((entry) => entry.id === 'cleanup_suggestions');
    expect(task?.lastRun?.processed).toBe(3);
  });

  it('supprime un film avec ses fichiers et sa demande Seerr, et le journalise', async () => {
    await refresh();
    const response = await env.browser.post('/api/nettoyage/delete', {
      key: 'movie:films:1',
      deleteFiles: true,
      deleteSeerrRequests: true,
    });
    expect(response.statusCode).toBe(200);
    const [call] = env.up.radarr.callsTo('DELETE /api/v3/movie/1');
    expect(call?.query.get('deleteFiles')).toBe('true');
    expect(env.up.seerr.callsTo('DELETE /api/v1/request/7')).toHaveLength(1);
    const { result } = cleanupResponseSchema.parse(
      (await env.browser.get('/api/nettoyage')).json(),
    );
    expect(result?.items.map((item) => item.key)).not.toContain('movie:films:1');
    const entry = env.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'cleanup.delete'))
      .get();
    expect(entry).toMatchObject({
      targetLabel: 'Movie 1',
      service: 'radarr',
      instance: 'Films',
      success: true,
    });
  });

  it('arrête le suivi d’une saison', async () => {
    await enableWatchedByAll();
    await refresh();
    const response = await env.browser.post('/api/nettoyage/unmonitor', {
      key: 'season:series:1:1',
    });
    expect(response.statusCode).toBe(200);
    const [put] = env.up.sonarr.callsTo('PUT /api/v3/series/1');
    const seasons = (put?.body as { seasons: { seasonNumber: number; monitored: boolean }[] })
      .seasons;
    expect(seasons).toEqual([
      expect.objectContaining({ seasonNumber: 1, monitored: false }),
      expect.objectContaining({ seasonNumber: 2, monitored: true }),
    ]);
    expect(env.up.sonarr.callsTo('DELETE /api/v3/episodefile/1')).toHaveLength(0);
  });

  it('supprime une saison : ses fichiers seulement, suivi arrêté', async () => {
    await enableWatchedByAll();
    await refresh();
    env.up.sonarr.on('GET /api/v3/episodefile', {
      body: [
        { id: 31, seriesId: 1, seasonNumber: 1 },
        { id: 32, seriesId: 1, seasonNumber: 1 },
        { id: 41, seriesId: 1, seasonNumber: 2 },
      ],
    });
    for (const id of [31, 32, 41]) {
      env.up.sonarr.on(`DELETE /api/v3/episodefile/${id}`, { status: 200, body: {} });
    }
    const response = await env.browser.post('/api/nettoyage/delete', {
      key: 'season:series:1:1',
      deleteFiles: false,
    });
    expect(response.statusCode).toBe(200);
    expect(env.up.sonarr.callsTo('PUT /api/v3/series/1')).toHaveLength(1);
    expect(
      env.up.sonarr.calls.filter((call) => call.method === 'DELETE').map((call) => call.path),
    ).toEqual(['/api/v3/episodefile/31', '/api/v3/episodefile/32']);
    expect(env.up.sonarr.callsTo('DELETE /api/v3/series/1')).toHaveLength(0);
  });

  it('exclut un titre : il quitte la liste et n’y revient pas', async () => {
    await refresh();
    expect(
      (await env.browser.post('/api/nettoyage/exclude', { key: 'movie:films:1' })).statusCode,
    ).toBe(200);
    const settings = cleanupSettingsResponseSchema.parse(
      (await env.browser.get('/api/admin/settings/cleanup')).json(),
    );
    expect(settings.settings.exclusions).toEqual([{ key: 'movie:films:1', title: 'Movie 1' }]);
    const { result } = await refresh();
    expect(result?.items.map((item) => item.key)).toEqual([]);
    expect(env.up.radarr.callsTo('DELETE /api/v3/movie/1')).toHaveLength(0);
  });

  it('titre absent du dernier résultat : 404', async () => {
    await refresh();
    const response = await env.browser.post('/api/nettoyage/delete', { key: 'movie:films:9' });
    expect(response.statusCode).toBe(404);
  });

  it('Plex en panne : calcul en échec, résultat précédent gardé', async () => {
    const first = await refresh();
    plex.on('GET /library/sections/1/all', { status: 500, text: 'boom' });
    const second = await refresh();
    expect(second.error).toBe('plex_unavailable');
    expect(second.result).toEqual(first.result);
  });

  it('sans aucune source de lectures : aucune suggestion', async () => {
    applyServicePatch(env.database.db, 'plex', { enabled: false });
    const { result } = await refresh();
    expect(result?.sources.plex).toBe('unconfigured');
    expect(result?.items).toEqual([]);
  });
});

describe('droits', () => {
  it('réservé aux admins', async () => {
    const user = await mediaEnv({ role: 'user' });
    try {
      expect((await user.browser.get('/api/nettoyage')).statusCode).toBe(403);
      expect(
        (await user.browser.post('/api/nettoyage/delete', { key: 'movie:films:1' })).statusCode,
      ).toBe(403);
      expect((await user.browser.get('/api/admin/settings/cleanup')).statusCode).toBe(403);
    } finally {
      await user.close();
    }
  });
});
