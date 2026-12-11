// SPDX-License-Identifier: AGPL-3.0-or-later
// Routes d'activité (P3e) : `TautulliControllerTest`, `TracearrControllerTest`,
// `EmbyControllerTest` (gardes, formes neutres, proxys d'images, fiches TMDB),
// Plex (lot 6).

import type {
  Activity,
  Chart,
  TracearrComparison,
  TracearrHistory,
  TracearrUser,
  TracearrUserDetail,
  UserPermissions,
  WatchSummary,
} from '@hubarr/shared';
import type { MockAgent } from 'undici';
import { afterEach, describe, expect, it } from 'vitest';
import { applyServicePatch } from '../../../src/modules/services/config';
import { torrentEnv, type TorrentEnv } from '../torrents/torrent-env';

const TAUTULLI = 'http://tautulli.test:8181';
const TRACEARR = 'http://tracearr.test:3000';
const EMBY = 'http://emby.test:8096';
const JELLYFIN = 'http://jellyfin.test:8096';
const PLEX = 'http://plex.test:32400';
const SERVER = '11111111-2222-3333-4444-555555555555';

let env: TorrentEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

async function open(
  role: 'admin' | 'user' = 'user',
  permissions: UserPermissions = {
    tautulli: 'read',
    tracearr: 'read',
    emby: 'read',
    jellyfin: 'read',
    plex: 'read',
  },
): Promise<TorrentEnv> {
  env = await torrentEnv({ role, configure: {}, permissions });
  applyServicePatch(env.database.db, 'tautulli', { url: TAUTULLI, apiKey: 't-key' });
  applyServicePatch(env.database.db, 'tracearr', { url: TRACEARR, apiKey: 'trr_pub_x' });
  applyServicePatch(env.database.db, 'emby', { url: EMBY, apiKey: 'e-key' });
  applyServicePatch(env.database.db, 'jellyfin', { url: `${JELLYFIN}/`, apiKey: 'j-key' });
  applyServicePatch(env.database.db, 'plex', { url: PLEX, apiKey: 'p-token' });
  return env;
}

function tautulli(agent: MockAgent, handler: (cmd: string, query: URLSearchParams) => unknown) {
  agent
    .get(TAUTULLI)
    .intercept({ path: (p) => p.startsWith('/api/v2'), method: 'GET' })
    .reply((options) => {
      const query = new URL(options.path, TAUTULLI).searchParams;
      if (query.get('apikey') !== 't-key')
        return { statusCode: 200, data: JSON.stringify({ response: { result: 'error' } }) };
      const result = handler(query.get('cmd') ?? '', query);
      if (result instanceof Uint8Array)
        return {
          statusCode: 200,
          data: Buffer.from(result),
          responseOptions: { headers: { 'content-type': 'image/jpeg' } },
        };
      return {
        statusCode: 200,
        data: JSON.stringify({ response: { result: 'success', data: result } }),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      };
    })
    .persist();
}

describe('gardes', () => {
  it('utilisateur simple sans droit → 403', async () => {
    const current = await open('user', { tracearr: 'read' });
    expect((await current.browser.get('/api/tautulli/activity')).statusCode).toBe(403);
  });

  it('utilisateurs de Tracearr : droit d’écriture exigé (#418)', async () => {
    const current = await open('user', { tracearr: 'read' });
    expect((await current.browser.get('/api/tracearr/users')).statusCode).toBe(403);
    expect((await current.browser.get(`/api/tracearr/users/${'A'.repeat(22)}`)).statusCode).toBe(
      403,
    );
  });

  it('« Personnel » sur un serveur média : Tracearr et Tautulli fermés (#418)', async () => {
    const current = await open('user', { plex: 'personal', tracearr: 'write', tautulli: 'read' });
    for (const path of [
      '/api/tracearr/activity',
      '/api/tracearr/comparison',
      '/api/tracearr/users',
      '/api/tautulli/activity',
      '/api/tautulli/stats',
    ]) {
      expect((await current.browser.get(path)).statusCode).toBe(403);
    }
    const hub = (await current.browser.get('/api/activite')).json<{ sources: string[] }>();
    expect(hub.sources).toEqual([]);
  });

  it('utilisateur simple avec la lecture autorisé ; non configuré → 409', async () => {
    const current = await open('user');
    tautulli(current.agent, () => ({ stream_count: 0, sessions: [] }));
    expect((await current.browser.get('/api/tautulli/activity')).statusCode).toBe(200);
    applyServicePatch(current.database.db, 'tautulli', { remove: true });
    expect((await current.browser.get('/api/tautulli/activity')).statusCode).toBe(409);
  });
});

describe('Tautulli', () => {
  it('activité, graphique avec plage et métrique bornées, utilisateur numérique seulement', async () => {
    const current = await open();
    const seen: URLSearchParams[] = [];
    tautulli(current.agent, (cmd, query) => {
      seen.push(query);
      if (cmd === 'get_activity')
        return {
          stream_count: 1,
          sessions: [{ media_type: 'movie', title: 'Film', thumb: '/library/1' }],
        };
      return {
        categories: ['a'],
        series: [
          { name: 'Movies', data: [1] },
          { name: 'Total', data: [1] },
        ],
      };
    });
    const activity = (await current.browser.get('/api/tautulli/now-playing')).json<Activity>();
    expect(activity).toMatchObject({
      connected: true,
      streamCount: 1,
      sessions: [{ title: 'Film', poster: 'api/tautulli/image?img=%2Flibrary%2F1' }],
    });
    const chart = (
      await current.browser.get('/api/tautulli/activity-hour?range=12&metric=duration&user=abc')
    ).json<Chart>();
    expect(chart.series.map((s) => s.name)).toEqual(['Movies']);
    const last = seen.at(-1);
    expect(last?.get('cmd')).toBe('get_plays_by_hourofday');
    expect(last?.get('time_range')).toBe('30');
    expect(last?.get('y_axis')).toBe('duration');
    expect(last?.has('user_id')).toBe(false);
    await current.browser.get('/api/tautulli/plays?mode=stream&user=7');
    expect(seen.at(-1)?.get('cmd')).toBe('get_plays_by_stream_type');
    expect(seen.at(-1)?.get('user_id')).toBe('7');
  });

  it('résumé : agrégats de la période demandée, spectateurs tous lus, partagé une minute', async () => {
    const current = await open();
    const seen: URLSearchParams[] = [];
    tautulli(current.agent, (cmd, query) => {
      seen.push(query);
      if (cmd === 'get_home_stats')
        return query.get('stat_id') === 'top_users'
          ? [
              {
                stat_id: 'top_users',
                rows: [
                  { friendly_name: 'alice', total_plays: 3, total_duration: 60 },
                  { friendly_name: 'bob', total_plays: 1, total_duration: 30 },
                ],
              },
            ]
          : [
              {
                stat_id: 'top_movies',
                rows: [{ rating_key: '42', title: 'Orbite', total_plays: 3 }],
              },
            ];
      const series =
        cmd === 'get_plays_by_stream_type'
          ? [
              { name: 'Direct Play', data: [3] },
              { name: 'Transcode', data: [1] },
            ]
          : [{ name: 'Movies', data: [query.get('y_axis') === 'duration' ? 90 : 4] }];
      return { categories: ['a'], series: [...series, { name: 'Total', data: [99] }] };
    });
    const summary = (
      await current.browser.get('/api/tautulli/summary?range=90')
    ).json<WatchSummary>();
    expect(summary).toMatchObject({
      range: 90,
      available: true,
      totals: { plays: 4, watchTimeMs: 90_000, viewers: 2, transcodePercent: 25 },
    });
    expect(summary.topMovies.map((m) => m.label)).toEqual(['Orbite']);
    expect(seen.every((q) => q.get('time_range') === '90')).toBe(true);
    expect(seen.find((q) => q.get('stat_id') === 'top_users')?.get('stats_count')).toBe('1000');
    const count = seen.length;
    await current.browser.get('/api/tautulli/summary?range=90');
    expect(seen.length).toBe(count);
  });

  it('injoignable : forme neutre (200) ; clé refusée : auth', async () => {
    const current = await open();
    current.agent
      .get(TAUTULLI)
      .intercept({ path: () => true, method: () => true })
      .replyWithError(Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }))
      .persist();
    expect((await current.browser.get('/api/tautulli/activity')).json<Activity>()).toMatchObject({
      connected: false,
      error: 'unreachable',
      sessions: [],
    });
    expect((await current.browser.get('/api/tautulli/history')).json()).toEqual([]);
    expect((await current.browser.get('/api/tautulli/summary')).json()).toMatchObject({
      range: 30,
      available: false,
    });
    applyServicePatch(current.database.db, 'tautulli', { url: 'http://other.test', apiKey: 'bad' });
    current.app.upstream.health.clear('tautulli');
    current.app.live.invalidateAll();
    current.agent
      .get('http://other.test')
      .intercept({ path: () => true })
      .reply(200, { response: { result: 'error' } })
      .persist();
    expect((await current.browser.get('/api/tautulli/activity')).json<Activity>()).toMatchObject({
      error: 'auth',
    });
  });

  it('proxy d’images : chemin contrôlé, type matriciel ; fiche TMDB d’un épisode par sa série', async () => {
    const current = await open();
    tautulli(current.agent, (cmd, query) => {
      if (cmd === 'pms_image_proxy') return new Uint8Array([1, 2, 3]);
      if (query.get('rating_key') === '5')
        return { media_type: 'episode', grandparent_rating_key: '4', grandparent_guids: [] };
      if (query.get('rating_key') === '4') return { media_type: 'show', guids: ['tmdb://1399'] };
      return {};
    });
    const image = await current.browser.get(
      '/api/tautulli/image?img=%2Flibrary%2Fmetadata%2F1%2Fthumb',
    );
    expect(image.statusCode).toBe(200);
    expect(image.headers['content-type']).toBe('image/jpeg');
    expect(image.headers['cache-control']).toBe('private, max-age=86400');
    expect((await current.browser.get('/api/tautulli/image?img=%2Fetc%2Fpasswd')).statusCode).toBe(
      404,
    );
    expect((await current.browser.get('/api/tautulli/quicklook/5')).json()).toEqual({
      type: 'tv',
      id: 1399,
    });
    expect((await current.browser.get('/api/tautulli/quicklook/9')).json()).toEqual({
      type: null,
      id: null,
    });
  });
});

describe('Tracearr', () => {
  it('flux v2 puis repli v1 sur 404 ; historique paginé v1 ; image refusée hors UUID', async () => {
    const current = await open();
    const pool = current.agent.get(TRACEARR);
    pool
      .intercept({ path: (p) => p.startsWith('/api/v2/public/'), method: 'GET' })
      .reply(404, { error: 'not found' })
      .persist();
    pool
      .intercept({
        path: '/api/v1/public/streams',
        method: 'GET',
        headers: { authorization: 'Bearer trr_pub_x' },
      })
      .reply(200, { data: [{ mediaType: 'movie', mediaTitle: 'Film' }], summary: { total: 1 } })
      .persist();
    pool
      .intercept({ path: (p) => p.startsWith('/api/v1/public/history'), method: 'GET' })
      .reply(200, { data: [{ mediaType: 'movie', mediaTitle: 'F' }], meta: { total: 30 } })
      .persist();
    const activity = (await current.browser.get('/api/tracearr/activity')).json<Activity>();
    expect(activity).toMatchObject({
      connected: true,
      streamCount: 1,
      sessions: [{ title: 'Film' }],
    });
    const history = (await current.browser.get('/api/tracearr/history')).json<TracearrHistory>();
    expect(history.nextCursor).toBe('p2');
    expect(
      (await current.browser.get('/api/tracearr/history?cursor=p2')).json<TracearrHistory>()
        .nextCursor,
    ).toBeNull();
    expect((await current.browser.get('/api/tracearr/image?server=nope&img=%2Fa')).statusCode).toBe(
      404,
    );
    expect(
      (await current.browser.get(`/api/tracearr/image?server=${SERVER}&img=%2F%2Fevil`)).statusCode,
    ).toBe(404);
  });

  it('fiche utilisateur : historique filtré, statistiques, inconnu ou identifiant invalide → 404', async () => {
    const current = await open('user', { tracearr: 'write' });
    const pool = current.agent.get(TRACEARR);
    const seen: string[] = [];
    pool
      .intercept({ path: (p) => p.startsWith('/api/v1/public/users'), method: 'GET' })
      .reply(200, {
        data: [
          { id: 'u1', username: 'alice', lastActivityAt: '2026-11-20T21:00:00Z', sessionCount: 3 },
          { id: 'u2', username: 'bob', lastActivityAt: '2026-11-19T21:00:00Z', sessionCount: 2 },
        ],
      })
      .persist();
    const row = (user: string, i: number, extra: Record<string, unknown>) => ({
      user: { id: user, username: user === 'u1' ? 'alice' : 'bob' },
      startedAt: new Date(Date.UTC(2026, 10, 20, 20) - i * 3_600_000).toISOString(),
      durationMs: 1_800_000,
      ...extra,
    });
    pool
      .intercept({ path: (p) => p.startsWith('/api/v2/public/history'), method: 'GET' })
      .reply((options) => {
        const query = new URL(options.path, TRACEARR).searchParams;
        seen.push(`${query.get('userId') ?? ''}:${query.get('cursor') ?? ''}`);
        // Tracearr ignore ici le filtre : les lignes de bob sont retirées par Hubarr.
        const second = query.get('cursor') === 'c2';
        return {
          statusCode: 200,
          data: JSON.stringify({
            data: second
              ? [row('u1', 5, { mediaType: 'movie', mediaTitle: 'Film A', platform: 'Roku' })]
              : [
                  row('u1', 1, { mediaType: 'movie', mediaTitle: 'Film A', platform: 'Plex Web' }),
                  row('u2', 2, { mediaType: 'movie', mediaTitle: 'Autre', platform: 'TV' }),
                  row('u1', 3, {
                    mediaType: 'episode',
                    mediaTitle: 'Pilote',
                    showTitle: 'Série',
                    seasonNumber: 1,
                    episodeNumber: 1,
                    platform: 'Plex Web',
                  }),
                ],
            meta: { nextCursor: second ? null : 'c2' },
          }),
          responseOptions: { headers: { 'content-type': 'application/json' } },
        };
      })
      .persist();
    // L'adresse de la fiche est un jeton opaque, jamais l'identifiant Tracearr.
    const users = (await current.browser.get('/api/tracearr/users')).json<TracearrUser[]>();
    const key = users.find((u) => u.displayName === 'alice')?.key ?? '';
    expect(key).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(JSON.stringify(users)).not.toMatch(/"u[12]"/);
    const response = await current.browser.get(`/api/tracearr/users/${key}`);
    expect(response.statusCode).toBe(200);
    const detail = response.json<TracearrUserDetail>();
    expect(seen).toEqual(['u1:', 'u1:c2']);
    expect(JSON.stringify(detail)).not.toMatch(/"u[12]"/);
    expect(detail.user).toMatchObject({ key, displayName: 'alice', plays: 3 });
    expect(detail.history.every((r) => r.userKey === key)).toBe(true);
    expect(detail.history.map((r) => r.title)).toEqual([
      'Film A',
      'Série — S01E01 · Pilote',
      'Film A',
    ]);
    expect(detail.stats).toMatchObject({
      plays: 3,
      watchTimeMs: 5_400_000,
      movies: 2,
      episodes: 1,
      platforms: [
        { name: 'Plex Web', plays: 2 },
        { name: 'Roku', plays: 1 },
      ],
      topTitles: [
        { name: 'Film A', plays: 2 },
        { name: 'Série', plays: 1 },
      ],
    });
    expect(detail).toMatchObject({ scannedRows: 4, truncated: false });
    expect((await current.browser.get('/api/tracearr/users/u1')).statusCode).toBe(404);
    expect((await current.browser.get(`/api/tracearr/users/${'A'.repeat(22)}`)).statusCode).toBe(
      404,
    );
    expect((await current.browser.get('/api/tracearr/users/a%20b')).statusCode).toBe(404);
  });

  it('comparaison : historique parcouru jusqu’au début de la période, par utilisateur et plateforme', async () => {
    const current = await open();
    const pool = current.agent.get(TRACEARR);
    const seen: string[] = [];
    pool
      .intercept({ path: (p) => p.startsWith('/api/v1/public/users'), method: 'GET' })
      .reply(200, {
        data: [
          { id: 'u1', username: 'alice', displayName: 'Alice', sessionCount: 3 },
          { id: 'u2', username: 'bob', sessionCount: 2 },
        ],
      })
      .persist();
    const HOUR = 3_600_000;
    const row = (user: string, hoursAgo: number, extra: Record<string, unknown>) => ({
      user: { id: user, username: user === 'u1' ? 'alice' : 'bob' },
      startedAt: new Date(Date.now() - hoursAgo * HOUR).toISOString(),
      durationMs: 1_800_000,
      ...extra,
    });
    pool
      .intercept({ path: (p) => p.startsWith('/api/v2/public/history'), method: 'GET' })
      .reply((options) => {
        const query = new URL(options.path, TRACEARR).searchParams;
        seen.push(`${query.get('since') === null ? 'all' : 'since'}:${query.get('cursor') ?? ''}`);
        // Tracearr ignore ici `since` : Hubarr s'arrête seul au début de la période.
        const page = query.get('cursor') ?? '';
        const data =
          page === ''
            ? [
                row('u1', 1, { mediaType: 'movie', platform: 'Plex Web' }),
                row('u2', 2, { mediaType: 'episode', platform: 'Android TV' }),
                row('u1', 3, { mediaType: 'episode', platform: 'Android TV' }),
              ]
            : page === 'c2'
              ? [
                  row('u1', 24 * 10, { mediaType: 'movie', platform: 'Plex Web' }),
                  row('u2', 24 * 20, { mediaType: 'movie', platform: 'Roku' }),
                ]
              : [row('u2', 24 * 400, { mediaType: 'movie', platform: 'Roku' })];
        return {
          statusCode: 200,
          data: JSON.stringify({
            data,
            meta: { nextCursor: page === '' ? 'c2' : page === 'c2' ? 'c3' : null },
          }),
          responseOptions: { headers: { 'content-type': 'application/json' } },
        };
      })
      .persist();

    // 7 jours : calculée sur la copie en base (#338), lue une fois sur 365 jours,
    // jusqu'à la page qui dépasse le début de la copie.
    const week = (
      await current.browser.get('/api/tracearr/comparison?period=7d')
    ).json<TracearrComparison>();
    expect(seen).toEqual(['since:', 'since:c2', 'since:c3']);
    expect(JSON.stringify(week)).not.toMatch(/"u[12]"/);
    expect(week).toMatchObject({
      period: '7d',
      totals: { plays: 3, watchTimeMs: 5_400_000 },
      scannedRows: 5,
      truncated: false,
    });
    expect(week.users.map((u) => [u.displayName, u.plays, u.movies, u.episodes])).toEqual([
      ['Alice', 2, 1, 1],
      ['bob', 1, 0, 1],
    ]);
    expect(week.users[0]?.key).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(week.users[0]?.platforms).toEqual([
      { name: 'Android TV', plays: 1, watchTimeMs: 1_800_000 },
      { name: 'Plex Web', plays: 1, watchTimeMs: 1_800_000 },
    ]);
    expect(week.platforms.map((p) => [p.name, p.plays])).toEqual([
      ['Android TV', 2],
      ['Plex Web', 1],
    ]);

    // Depuis le début : tout l'historique, sans `since`.
    seen.length = 0;
    const all = (
      await current.browser.get('/api/tracearr/comparison?period=all')
    ).json<TracearrComparison>();
    expect(seen).toEqual(['all:', 'all:c2', 'all:c3']);
    expect(all.totals.plays).toBe(6);
    expect(all.users.map((u) => [u.displayName, u.plays])).toEqual([
      ['Alice', 3],
      ['bob', 3],
    ]);

    // Copie relue au plus une fois par minute ; période inconnue → 30 jours.
    seen.length = 0;
    await current.browser.get('/api/tracearr/comparison?period=7d');
    expect(seen).toEqual([]);
    const fallback = (
      await current.browser.get('/api/tracearr/comparison?period=decade')
    ).json<TracearrComparison>();
    expect(fallback.period).toBe('30d');
    expect(fallback.totals.plays).toBe(5);
  });

  it('résumé : historique gardé en base ; jamais lu → résumé vide, réessayé aussitôt', async () => {
    const current = await open();
    const pool = current.agent.get(TRACEARR);
    pool
      .intercept({ path: (p) => p.startsWith('/api/v1/public/users'), method: 'GET' })
      .reply(200, { data: [{ id: 'u1', username: 'alice', displayName: 'Alice' }] })
      .persist();
    let calls = 0;
    let down = true;
    pool
      .intercept({ path: (p) => p.startsWith('/api/v2/public/history'), method: 'GET' })
      .reply(() => {
        calls += 1;
        if (down) return { statusCode: 500, data: 'boom' };
        const row = (hoursAgo: number, extra: Record<string, unknown>) => ({
          user: { id: 'u1', username: 'alice' },
          startedAt: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(),
          durationMs: 1_800_000,
          platform: 'Plex Web',
          ...extra,
        });
        return {
          statusCode: 200,
          data: JSON.stringify({
            data: [
              row(1, { mediaType: 'movie', mediaTitle: 'Orbite', tmdbId: 42, isTranscode: true }),
              row(2, { mediaType: 'movie', mediaTitle: 'Orbite', tmdbId: 42, isTranscode: false }),
              row(24 * 40, { mediaType: 'movie', mediaTitle: 'Ancien' }),
            ],
            meta: { nextCursor: null },
          }),
          responseOptions: { headers: { 'content-type': 'application/json' } },
        };
      })
      .persist();

    const failed = (
      await current.browser.get('/api/tracearr/summary?range=7')
    ).json<WatchSummary>();
    expect(failed).toMatchObject({ range: 7, available: false, totals: { plays: 0 } });
    down = false;
    const week = (await current.browser.get('/api/tracearr/summary?range=7')).json<WatchSummary>();
    expect(JSON.stringify(week)).not.toMatch(/"u1"/);
    expect(week).toMatchObject({
      range: 7,
      available: true,
      totals: { plays: 2, watchTimeMs: 3_600_000, viewers: 1, transcodePercent: 50 },
      truncated: false,
    });
    expect(week.topUsers[0]).toMatchObject({ label: 'Alice', plays: 2 });
    expect(week.topUsers[0]?.userKey).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(week.topMovies.map((m) => [m.label, m.plays])).toEqual([['Orbite', 2]]);
    expect(week.topClients.map((c) => c.label)).toEqual(['Plex Web']);
    const before = calls;
    await current.browser.get('/api/tracearr/summary?range=7');
    expect(calls).toBe(before);
    // Période inconnue → 30 jours.
    const fallback = (
      await current.browser.get('/api/tracearr/summary?range=12')
    ).json<WatchSummary>();
    expect(fallback.range).toBe(30);
  });

  it('graphiques : forme neutre en cas d’échec', async () => {
    const current = await open();
    current.agent
      .get(TRACEARR)
      .intercept({ path: () => true })
      .reply(500, 'boom')
      .persist();
    const charts = (await current.browser.get('/api/tracearr/charts?period=decade')).json<{
      plays: Chart;
    }>();
    expect(charts.plays).toEqual({ categories: [], series: [] });
  });

  it('arrêt d’une lecture : écriture sur Tracearr exigée, message transmis, lecture terminée → 404', async () => {
    const SESSION = '33333333-4444-5555-6666-777777777777';
    const GONE = '44444444-5555-6666-7777-888888888888';
    const path = (id: string) => `/api/tracearr/streams/${id}/terminate`;

    // Lecture seule : refusé (403) avant tout appel à Tracearr.
    const user = await open('user');
    expect((await user.browser.post(path(SESSION), {})).statusCode).toBe(403);
    await user.close();

    const current = await open('user', { tracearr: 'write' });
    const pool = current.agent.get(TRACEARR);
    const bodies: unknown[] = [];
    pool
      .intercept({
        path: `/api/v1/public/streams/${SESSION}/terminate`,
        method: 'POST',
        headers: { authorization: 'Bearer trr_pub_x' },
      })
      .reply((options) => {
        bodies.push(typeof options.body === 'string' ? JSON.parse(options.body) : null);
        return { statusCode: 200, data: { success: true, sessionId: SESSION } };
      })
      .times(2);
    pool
      .intercept({ path: `/api/v1/public/streams/${GONE}/terminate`, method: 'POST' })
      .reply(409, { error: 'Session already stopped' });

    const done = await current.browser.post(path(SESSION), { reason: '  Pause dîner  ' });
    expect(done.statusCode).toBe(200);
    expect(done.json()).toEqual({ ok: true });
    expect((await current.browser.post(path(SESSION), {})).statusCode).toBe(200);
    expect(bodies).toEqual([{ reason: 'Pause dîner' }, {}]);

    expect((await current.browser.post(path(GONE), {})).json()).toMatchObject({
      code: 'NOT_FOUND',
      service: 'tracearr',
    });
    expect((await current.browser.post(path('s1'), {})).statusCode).toBe(400);
    expect(
      (await current.browser.post(path(SESSION), { reason: 'x'.repeat(201) })).statusCode,
    ).toBe(400);
  });
});

describe('Emby', () => {
  it('activité par le préfixe /emby, fiche TMDB, identifiant invalide refusé', async () => {
    const current = await open();
    const pool = current.agent.get(EMBY);
    pool
      .intercept({ path: '/emby/Sessions', method: 'GET', headers: { 'x-emby-token': 'e-key' } })
      .reply(200, [
        {
          Id: 's',
          NowPlayingItem: { Id: '1', Type: 'Movie', Name: 'Film' },
          PlayState: { PlayMethod: 'DirectPlay' },
        },
      ])
      .persist();
    pool
      .intercept({ path: (p) => p.startsWith('/emby/Items?'), method: 'GET' })
      .reply(200, { Items: [{ Type: 'Movie', ProviderIds: { Tmdb: '603' } }] })
      .persist();
    expect((await current.browser.get('/api/emby/activity')).json<Activity>()).toMatchObject({
      connected: true,
      directPlayCount: 1,
      sessions: [{ title: 'Film', poster: 'api/emby/image?item=1' }],
    });
    expect((await current.browser.get('/api/emby/quicklook/123')).json()).toEqual({
      type: 'movie',
      id: 603,
    });
    expect((await current.browser.get('/api/emby/quicklook/zz')).statusCode).toBe(400);
    expect((await current.browser.get('/api/emby/image?item=..%2Fx')).statusCode).toBe(404);
  });

  it('derniers ajouts : triés par Emby, lus une fois par minute ; panne → liste vide', async () => {
    const current = await open();
    const pool = current.agent.get(EMBY);
    pool
      .intercept({
        path: (p) => p.startsWith('/emby/Items?') && p.includes('SortBy=DateCreated'),
        method: 'GET',
      })
      .reply(200, { Items: [{ Id: '5', Type: 'Movie', Name: 'Film' }] });
    const first = await current.browser.get('/api/emby/latest');
    expect(first.json()).toEqual([
      expect.objectContaining({ id: '5', title: 'Film', poster: 'api/emby/image?item=5' }),
    ]);
    // Lecture partagée : le second appel ne relit pas Emby (l'intercepteur est consommé).
    expect((await current.browser.get('/api/emby/latest')).json()).toHaveLength(1);
  });

  it('derniers ajouts : Emby injoignable → liste vide', async () => {
    const current = await open();
    current.agent
      .get(EMBY)
      .intercept({ path: (p) => p.startsWith('/emby/Items?'), method: 'GET' })
      .reply(500, 'boom');
    expect((await current.browser.get('/api/emby/latest')).json()).toEqual([]);
  });
});

describe('Jellyfin', () => {
  const auth = { authorization: 'MediaBrowser Token="j-key"' };

  it('activité sans préfixe /emby, jeton MediaBrowser, affiches et fiche TMDB', async () => {
    const current = await open();
    const pool = current.agent.get(JELLYFIN);
    pool
      .intercept({ path: '/Sessions', method: 'GET', headers: auth })
      .reply(200, [
        {
          Id: 's',
          NowPlayingItem: { Id: 'ab'.repeat(16), Type: 'Movie', Name: 'Film' },
          PlayState: { PlayMethod: 'Transcode' },
        },
      ])
      .persist();
    pool
      .intercept({ path: (p) => p.startsWith('/Items?'), method: 'GET', headers: auth })
      .reply(200, { Items: [{ Type: 'Series', ProviderIds: { Tmdb: '1399' } }] })
      .persist();
    expect((await current.browser.get('/api/jellyfin/activity')).json<Activity>()).toMatchObject({
      connected: true,
      transcodeCount: 1,
      sessions: [{ title: 'Film', poster: `api/jellyfin/image?item=${'ab'.repeat(16)}` }],
    });
    expect(
      (await current.browser.get(`/api/jellyfin/quicklook/${'cd'.repeat(16)}`)).json(),
    ).toEqual({ type: 'tv', id: 1399 });
    expect((await current.browser.get('/api/jellyfin/image?item=..%2Fx')).statusCode).toBe(404);
  });

  it('droit propre à Jellyfin : la lecture d’Emby ne suffit pas', async () => {
    const current = await open('user', { emby: 'read' });
    expect((await current.browser.get('/api/jellyfin/activity')).statusCode).toBe(403);
  });

  it('clé refusée → activité en erreur « auth »', async () => {
    const current = await open();
    current.agent.get(JELLYFIN).intercept({ path: '/Sessions', method: 'GET' }).reply(401, 'no');
    expect((await current.browser.get('/api/jellyfin/activity')).json<Activity>()).toMatchObject({
      connected: false,
      error: 'auth',
    });
  });
});

describe('Plex', () => {
  const json = { headers: { 'content-type': 'application/json' } };
  const container = (body: Record<string, unknown>) => ({ MediaContainer: body });

  it('droit de lecture exigé ; activité avec le jeton en en-tête', async () => {
    const denied = await open('user', { emby: 'read' });
    expect((await denied.browser.get('/api/plex/activity')).statusCode).toBe(403);
    await denied.close();
    env = undefined;
    const current = await open();
    current.agent
      .get(PLEX)
      .intercept({
        path: '/status/sessions',
        method: 'GET',
        headers: { 'x-plex-token': 'p-token' },
      })
      .reply(
        200,
        container({ Metadata: [{ ratingKey: '1', type: 'movie', title: 'Film', Session: {} }] }),
        json,
      );
    expect((await current.browser.get('/api/plex/activity')).json<Activity>()).toMatchObject({
      connected: true,
      directPlayCount: 1,
      sessions: [{ title: 'Film', poster: 'api/plex/image?item=1' }],
    });
  });

  it('jeton refusé → erreur « auth »', async () => {
    const current = await open();
    current.agent.get(PLEX).intercept({ path: '/status/sessions', method: 'GET' }).reply(401, '');
    expect((await current.browser.get('/api/plex/activity')).json<Activity>().error).toBe('auth');
  });

  it('fiche TMDB (une saison remonte à sa série) ; identifiants invalides refusés', async () => {
    const current = await open();
    const pool = current.agent.get(PLEX);
    pool
      .intercept({ path: (p) => p.startsWith('/library/metadata/30?'), method: 'GET' })
      .reply(200, container({ Metadata: [{ type: 'season', parentRatingKey: '20' }] }), json);
    pool
      .intercept({ path: (p) => p.startsWith('/library/metadata/20?'), method: 'GET' })
      .reply(200, container({ Metadata: [{ type: 'show', Guid: [{ id: 'tmdb://1399' }] }] }), json);
    expect((await current.browser.get('/api/plex/quicklook/30')).json()).toEqual({
      type: 'tv',
      id: 1399,
    });
    expect((await current.browser.get('/api/plex/quicklook/zz')).statusCode).toBe(400);
    expect((await current.browser.get('/api/plex/image?item=..%2Fx')).statusCode).toBe(404);
  });

  it('affiche par le transcodeur de Plex, image matricielle seulement', async () => {
    const current = await open();
    current.agent
      .get(PLEX)
      .intercept({
        path: (p) => p.startsWith('/photo/:/transcode?') && p.includes('metadata%2F5%2Fthumb'),
        method: 'GET',
      })
      .reply(200, Buffer.from([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } });
    const image = await current.browser.get('/api/plex/image?item=5');
    expect(image.statusCode).toBe(200);
    expect(image.headers['content-type']).toBe('image/jpeg');
  });

  it('bibliothèques : éléments et épisodes ; panne → liste vide, relue ensuite', async () => {
    const current = await open();
    const pool = current.agent.get(PLEX);
    pool.intercept({ path: '/library/sections', method: 'GET' }).reply(500, 'boom');
    expect((await current.browser.get('/api/plex/libraries')).json()).toEqual([]);
    pool.intercept({ path: '/library/sections', method: 'GET' }).reply(
      200,
      container({
        Directory: [
          { key: '1', title: 'Films', type: 'movie' },
          { key: '2', title: 'Séries', type: 'show' },
          { key: '9', title: 'Vidéos perso', type: 'clip' },
        ],
      }),
      json,
    );
    pool
      .intercept({ path: (p) => p.startsWith('/library/sections/1/all?'), method: 'GET' })
      .reply(200, container({ size: 0, totalSize: 120 }), json);
    pool
      .intercept({
        path: (p) => p.startsWith('/library/sections/2/all?') && !p.includes('type=4'),
        method: 'GET',
      })
      .reply(200, container({ size: 0, totalSize: 8 }), json);
    pool
      .intercept({
        path: (p) => p.startsWith('/library/sections/2/all?') && p.includes('type=4'),
        method: 'GET',
      })
      .reply(200, container({ size: 0, totalSize: 240 }), json);
    expect((await current.browser.get('/api/plex/libraries')).json()).toEqual([
      { name: 'Films', type: 'movie', count: 120, childCount: null },
      { name: 'Séries', type: 'show', count: 8, childCount: 240 },
    ]);
  });

  it('« Ouvrir dans Plex » : index lu une fois, lien app.plex.tv, absent → null', async () => {
    const current = await open();
    const pool = current.agent.get(PLEX);
    pool
      .intercept({ path: '/', method: 'GET' })
      .reply(200, container({ machineIdentifier: 'm1', version: '1.41' }), json);
    pool
      .intercept({ path: '/library/sections', method: 'GET' })
      .reply(200, container({ Directory: [{ key: '1', title: 'Films', type: 'movie' }] }), json);
    pool
      .intercept({
        path: (p) => p.startsWith('/library/sections/1/all?') && p.includes('includeGuids=1'),
        method: 'GET',
      })
      .reply(
        200,
        container({ Metadata: [{ ratingKey: '10', Guid: [{ id: 'tmdb://603' }] }] }),
        json,
      );
    const found = await current.browser.get('/api/plex/locate?type=movie&tmdbId=603');
    expect(found.json()).toEqual({
      url: 'https://app.plex.tv/desktop/#!/server/m1/details?key=%2Flibrary%2Fmetadata%2F10',
    });
    // Index partagé : les intercepteurs sont consommés, aucun nouvel appel.
    expect((await current.browser.get('/api/plex/locate?type=movie&tmdbId=604')).json()).toEqual({
      url: null,
    });
    expect((await current.browser.get('/api/plex/locate?type=film')).statusCode).toBe(400);
  });

  it('« Ouvrir dans Plex » : Plex injoignable → null, sans garder l’échec', async () => {
    const current = await open();
    const pool = current.agent.get(PLEX);
    pool.intercept({ path: '/', method: 'GET' }).reply(500, 'boom');
    expect((await current.browser.get('/api/plex/locate?type=movie&tmdbId=603')).json()).toEqual({
      url: null,
    });
    pool
      .intercept({ path: '/', method: 'GET' })
      .reply(200, container({ machineIdentifier: 'm1' }), json);
    pool
      .intercept({ path: '/library/sections', method: 'GET' })
      .reply(200, container({ Directory: [] }), json);
    expect((await current.browser.get('/api/plex/locate?type=movie&tmdbId=603')).statusCode).toBe(
      200,
    );
  });
});
