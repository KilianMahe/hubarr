// SPDX-License-Identifier: AGPL-3.0-or-later
// Tableau de bord (P4.1) : port de `DashboardControllerTest` (bibliothèques
// du cache partagé marquées par instance, aperçus rapides TMDB et
// bibliothèque, pastilles de santé par instance, Transmission non configuré,
// mise en avant) ; cartes indépendantes et masquées sans service.

import type {
  DashboardAttention,
  DashboardHealth,
  DashboardHero,
  DashboardMyRequests,
  DashboardPage,
  DashboardRecent,
  DashboardRequests,
  DashboardRequestTracking,
  DashboardStatus,
  DashboardTransmission,
  DashboardUpcoming,
  QuickLookDetail,
} from '@hubarr/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { tracearrWatch, users } from '../../../src/db/schema';
import { deleteInstance } from '../../../src/modules/instances/instances';
import { applyServicePatch } from '../../../src/modules/services/config';
import { saveDashboardLayout } from '../../../src/modules/settings/preferences';
import { calendarEpisode, mediaEnv, movie, series, type MediaEnv } from '../media-env';
import { EMAIL } from '../movies/radarr-env';

let env: MediaEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

const fanart = (url: string) => [{ coverType: 'fanart', remoteUrl: url }];
/** Film manquant sorti en numérique (compté par « À traiter », #564). */
const released = (id: number) => ({
  id,
  status: 'released',
  digitalRelease: '2024-03-01T00:00:00Z',
});

describe('page', () => {
  it('disposition, services utilisables et watchlist sans appel aux services', async () => {
    env = await mediaEnv({ role: 'user' });
    saveDashboardLayout(env.database.db, { order: ['recent', 'upcoming'], hidden: ['health'] });
    await env.browser.post('/api/decouverte/watchlist/toggle', {
      tmdbId: 1,
      type: 'tv',
      title: 'Show',
      posterPath: '/s.jpg',
    });
    const page = (await env.browser.get('/api/tableau-de-bord')).json<DashboardPage>();
    // Disposition par défaut du compte : « À traiter », puis les sections
    // visibles dans l'ordre choisi par l'admin (sans les indicateurs).
    expect(page.home.custom).toBe(false);
    expect(page.home.layout.widgets.slice(0, 4).map((w) => w.id)).toEqual([
      'attention',
      'recent',
      'upcoming',
      // Section ajoutée en P5d.1, après les sorties dans l'ordre par défaut.
      'queue',
    ]);
    expect(page.home.layout.widgets.some((w) => w.id === 'health')).toBe(false);
    expect(page.home.default).toEqual(page.home.layout);
    expect(page.configured).toMatchObject({
      radarr: true,
      sonarr: true,
      tmdb: true,
      seerr: false,
      emby: false,
      plex: false,
      lidarr: false,
      chaptarr: false,
      bazarr: false,
      prowlarr: false,
      truenas: false,
      gluetun: false,
    });
    expect(page.watchlist).toEqual([
      {
        tmdbId: 1,
        mediaType: 'tv',
        title: 'Show',
        poster: 'https://image.tmdb.org/t/p/w342/s.jpg',
        year: null,
        vote: null,
      },
    ]);
  });
});

describe('cartes', () => {
  it('prochaines sorties : 7 jours, sortie la plus proche, dédoublonnées entre instances', async () => {
    env = await mediaEnv();
    const shared = movie(1, {
      tmdbId: 603,
      inCinemas: '2026-09-01T00:00:00Z',
      physicalRelease: '2026-11-27T00:00:00Z',
      digitalRelease: '2026-11-24T00:00:00Z',
    });
    env.up.radarr.on('GET /api/v3/calendar', { body: [shared] });
    env.up.radarr4k.on('GET /api/v3/calendar', {
      body: [{ ...shared, id: 50 }, movie(2, { inCinemas: '2026-11-01T00:00:00Z' })],
    });
    env.up.sonarr.on('GET /api/v3/calendar', {
      body: [
        calendarEpisode(1),
        calendarEpisode(2, { airDate: '2026-12-05', airDateUtc: '2026-12-05T20:00:00Z' }),
      ],
    });
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/upcoming')
    ).json<DashboardUpcoming>();
    expect(data).toMatchObject({ available: true, today: '2026-11-22', days: 7 });
    expect(data.items).toEqual([
      expect.objectContaining({
        type: 'episode',
        day: '2026-11-23',
        episodeCode: 'S01E01',
        network: 'HBO',
      }),
      expect.objectContaining({
        type: 'movie',
        id: 1,
        day: '2026-11-24',
        releaseKind: 'digital',
        slug: env.radarr.slug,
      }),
    ]);
  });

  it('prochaines sorties : état de téléchargement du calendrier (#430)', async () => {
    env = await mediaEnv();
    env.up.radarr.on('GET /api/v3/calendar', {
      body: [
        movie(1, { digitalRelease: '2026-11-22T00:00:00Z', hasFile: true }),
        movie(2, { digitalRelease: '2026-11-24T00:00:00Z' }),
        movie(3, { digitalRelease: '2026-11-25T00:00:00Z', monitored: false }),
        movie(4, { digitalRelease: '2026-11-26T00:00:00Z' }),
      ],
    });
    env.up.radarr.on('GET /api/v3/queue', {
      body: { records: [{ id: 40, movieId: 4, title: 'Rel', size: 1, sizeleft: 1 }] },
    });
    env.up.sonarr.on('GET /api/v3/calendar', {
      body: [
        // Diffusé (instant passé), sans fichier : manquant.
        calendarEpisode(1, { airDate: '2026-11-22', airDateUtc: '2026-11-22T00:00:00Z' }),
        calendarEpisode(2),
      ],
    });
    env.up.sonarr.on('GET /api/v3/queue', {
      body: {
        records: [{ id: 50, episodeId: 2, seriesId: 1, title: 'Rel', size: 1, sizeleft: 1 }],
      },
    });
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/upcoming')
    ).json<DashboardUpcoming>();
    expect(
      data.items.map((item) => [item.type, item.episodeCode ?? item.id, item.downloadStatus]),
    ).toEqual([
      ['episode', 'S01E01', 'missing'],
      ['movie', 1, 'downloaded'],
      ['episode', 'S01E02', 'downloading'],
      ['movie', 2, 'upcoming'],
      ['movie', 3, 'unmonitored'],
      ['movie', 4, 'downloading'],
    ]);
  });

  it('« Mes séries » (#381) : épisodes des séries regardées, sans film ; repli sans source reliée', async () => {
    env = await mediaEnv();
    env.up.radarr.on('GET /api/v3/calendar', {
      body: [movie(1, { tmdbId: 603, digitalRelease: '2026-11-24T00:00:00Z' })],
    });
    env.up.sonarr.on('GET /api/v3/calendar', {
      body: [
        calendarEpisode(1),
        calendarEpisode(2, {
          seriesId: 2,
          series: { id: 2, title: 'Autre', tvdbId: 2002, genres: [], images: [] },
        }),
      ],
    });
    const { browser } = env;
    const read = async (query: string) =>
      (await browser.get(`/api/tableau-de-bord/widget/upcoming${query}`)).json<DashboardUpcoming>();

    // Aucune source de lecture reliée : « Mes séries » revient à toutes les sorties.
    const unlinked = await read('?scope=mine');
    expect(unlinked).toMatchObject({ scope: 'all', linked: false });
    expect(unlinked.items).toHaveLength(3);

    const db = env.database.db;
    applyServicePatch(db, 'tracearr', { url: 'http://tracearr.test', apiKey: 'trr_pub_x' });
    db.update(users).set({ tracearrUserId: 'u1' }).run();
    db.insert(tracearrWatch)
      .values({
        tracearrUserId: 'u1',
        recordId: 'r1',
        mediaType: 'episode',
        tmdbId: null,
        tvdbId: 1001,
        season: 1,
        episode: 1,
        watchedAt: new Date('2026-11-01T20:00:00Z'),
        percent: 100,
        watched: true,
      })
      .run();

    const all = await read('');
    expect(all).toMatchObject({ scope: 'all', linked: true });
    expect(all.items).toHaveLength(3);
    const mine = await read('?scope=mine');
    expect(mine).toMatchObject({ available: true, scope: 'mine', linked: true });
    expect(mine.items).toEqual([
      expect.objectContaining({ type: 'episode', tvdbId: 1001, episodeCode: 'S01E01' }),
    ]);
    expect((await env.browser.get('/api/tableau-de-bord/widget/upcoming?scope=x')).statusCode).toBe(
      400,
    );
  });

  it('derniers ajouts : toutes instances, du plus récent au plus ancien', async () => {
    env = await mediaEnv();
    env.up.radarr.on('GET /api/v3/movie', {
      body: [movie(1, { added: '2026-11-01T00:00:00Z', hasFile: true })],
    });
    env.up.radarr4k.on('GET /api/v3/movie', {
      body: [movie(2, { added: '2026-11-10T00:00:00Z' })],
    });
    env.up.sonarr.on('GET /api/v3/series', {
      body: [series(3, { added: '2026-11-05T00:00:00Z', network: 'HBO' })],
    });
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/recent')
    ).json<DashboardRecent>();
    expect(data.items.map((i) => [i.type, i.id, i.slug])).toEqual([
      ['movie', 2, env.radarr4k.slug],
      ['series', 3, env.sonarr.slug],
      ['movie', 1, env.radarr.slug],
    ]);
    expect(data.items[2]?.downloaded).toBe(true);
  });

  it('affiches et fond TMDB ramenés à la taille affichée (P5d.1, V22)', async () => {
    env = await mediaEnv();
    const images = [
      { coverType: 'poster', remoteUrl: 'https://image.tmdb.org/t/p/original/p.jpg' },
      { coverType: 'fanart', remoteUrl: 'https://image.tmdb.org/t/p/original/f.jpg' },
    ];
    env.up.radarr.on('GET /api/v3/movie', { body: [movie(1, { images })] });
    env.up.radarr4k.on('GET /api/v3/movie', { body: [] });
    env.up.sonarr.on('GET /api/v3/series', {
      body: [
        series(3, {
          images: [{ coverType: 'poster', remoteUrl: 'https://artworks.thetvdb.com/p.jpg' }],
        }),
      ],
    });
    const recent = (
      await env.browser.get('/api/tableau-de-bord/widget/recent')
    ).json<DashboardRecent>();
    expect(recent.items.map((item) => item.poster)).toEqual(
      expect.arrayContaining([
        'https://image.tmdb.org/t/p/w342/p.jpg',
        // Hors TMDB : inchangée.
        'https://artworks.thetvdb.com/p.jpg',
      ]),
    );
    const hero = (await env.browser.get('/api/tableau-de-bord/widget/hero')).json<DashboardHero>();
    expect(hero.spotlight?.url).toBe('https://image.tmdb.org/t/p/w1280/f.jpg');
  });

  it('une carte en panne n’affecte pas les autres', async () => {
    env = await mediaEnv();
    env.up.radarr.on('GET /api/v3/movie', { status: 500, text: 'boom' });
    env.up.radarr4k.on('GET /api/v3/movie', { status: 500, text: 'boom' });
    env.up.sonarr.on('GET /api/v3/series', { body: [series(3)] });
    const recent = await env.browser.get('/api/tableau-de-bord/widget/recent');
    expect(recent.statusCode).toBe(200);
    expect(recent.json<DashboardRecent>().items.map((i) => i.type)).toEqual(['series']);
    const hero = (await env.browser.get('/api/tableau-de-bord/widget/hero')).json<DashboardHero>();
    expect(hero.stats).toEqual({ films: null, series: 1 });
  });

  it('« À traiter » : manquants surveillés par instance, sources injoignables ignorées', async () => {
    env = await mediaEnv();
    env.up.radarr.on('GET /api/v3/wanted/missing', {
      body: { totalRecords: 2, records: [released(1), released(2)] },
    });
    env.up.radarr4k.on('GET /api/v3/wanted/missing', { status: 500, text: 'boom' });
    env.up.sonarr.on('GET /api/v3/wanted/missing', { body: { totalRecords: 0 } });
    const body = (
      await env.browser.get('/api/tableau-de-bord/widget/attention')
    ).json<DashboardAttention>();
    expect(body).toEqual({
      missing: [{ service: 'radarr', slug: env.radarr.slug, name: 'Films', count: 2 }],
      indexers: null,
      stalled: [],
    });
  });

  it('« À traiter » : seuls comptent les films sortis en numérique ou en physique (#564)', async () => {
    env = await mediaEnv();
    const future = new Date(Date.now() + 30 * 86_400_000).toISOString();
    env.up.radarr.on('GET /api/v3/wanted/missing', {
      body: {
        totalRecords: 5,
        records: [
          { id: 1, status: 'announced', digitalRelease: future },
          // Sorti pour Radarr, mais seulement en salles.
          { id: 2, status: 'released', inCinemas: '2024-01-01T00:00:00Z' },
          { id: 3, status: 'inCinemas', digitalRelease: '2024-03-01T00:00:00Z' },
          { id: 4, status: 'released', physicalRelease: '2024-04-01T00:00:00Z' },
          { id: 5, status: 'announced' },
        ],
      },
    });
    // Que des annoncés : l'instance n'apparaît pas.
    env.up.radarr4k.on('GET /api/v3/wanted/missing', {
      body: { totalRecords: 1, records: [{ id: 6, status: 'announced', physicalRelease: future }] },
    });
    env.up.sonarr.on('GET /api/v3/wanted/missing', { body: { totalRecords: 0 } });
    const body = (
      await env.browser.get('/api/tableau-de-bord/widget/attention')
    ).json<DashboardAttention>();
    expect(body.missing).toEqual([
      { service: 'radarr', slug: env.radarr.slug, name: 'Films', count: 2 },
    ]);
    // Liste complète lue (une page de 2 000), pas seulement `totalRecords`.
    expect(env.up.radarr.callsTo('GET /api/v3/wanted/missing')[0]?.query.get('pageSize')).toBe(
      '2000',
    );
  });

  it('« À traiter » : un compte ne voit que les instances qu’il peut modifier (#413)', async () => {
    env = await mediaEnv({
      role: 'user',
      permissions: ({ radarr, sonarr }) => ({
        [`radarr:${radarr.slug}`]: 'read',
        [`sonarr:${sonarr.slug}`]: 'write',
      }),
    });
    env.up.radarr.on('GET /api/v3/wanted/missing', { body: { records: [released(1)] } });
    env.up.radarr4k.on('GET /api/v3/wanted/missing', { body: { records: [released(2)] } });
    env.up.sonarr.on('GET /api/v3/wanted/missing', { body: { totalRecords: 3 } });
    const body = (
      await env.browser.get('/api/tableau-de-bord/widget/attention')
    ).json<DashboardAttention>();
    // Radarr en lecture seule : pas de manquants à traiter.
    expect(body.missing.map((row) => row.slug)).toEqual([env.sonarr.slug]);
  });

  it('cartes masquées sans service (bibliothèques, Seerr, TMDB, Transmission, Emby, activité)', async () => {
    env = await mediaEnv({ tmdb: false });
    for (const row of [env.radarr, env.radarr4k, env.sonarr]) deleteInstance(env.database.db, row);
    for (const card of ['recent', 'upcoming', 'requests', 'recommendations', 'emby', 'plex']) {
      const body = (await env.browser.get(`/api/tableau-de-bord/widget/${card}`)).json<{
        available: boolean;
      }>();
      expect(body.available, card).toBe(false);
    }
    const trs = (
      await env.browser.get('/api/tableau-de-bord/widget/transmission')
    ).json<DashboardTransmission>();
    expect(trs).toEqual({ available: false, error: false, stats: null, active: [] });
  });

  it('bandeau : film de la bibliothèque avec fanart, statistiques, sorties à 7 jours', async () => {
    env = await mediaEnv();
    env.up.radarr.on('GET /api/v3/movie', {
      body: [
        movie(1, {
          images: fanart('https://img/fan.jpg'),
          hasFile: true,
          genres: ['A', 'B', 'C', 'D'],
        }),
      ],
    });
    env.up.sonarr.on('GET /api/v3/series', { body: [series(1), series(2)] });
    env.up.sonarr.on('GET /api/v3/calendar', { body: [calendarEpisode(1)] });
    env.up.tmdb.on('GET /3/trending/all/week', { body: { results: [] } });
    const hero = (await env.browser.get('/api/tableau-de-bord/widget/hero')).json<DashboardHero>();
    expect(hero.spotlight).toMatchObject({
      source: 'library',
      url: 'https://img/fan.jpg',
      badge: 'in_library',
      genres: ['A', 'B', 'C'],
      ref: { kind: 'library', type: 'movie', slug: env.radarr.slug, id: 1 },
    });
    expect(hero.stats).toEqual({ films: 1, series: 2 });
    expect(hero.upcomingCount).toBe(1);
  });

  it('bandeau : à défaut, première tendance avec image de fond', async () => {
    env = await mediaEnv();
    env.up.tmdb.on('GET /3/trending/all/week', {
      body: {
        results: [
          { id: 1, media_type: 'tv', name: 'Sans fond' },
          {
            id: 2,
            media_type: 'tv',
            name: 'Show',
            backdrop_path: '/b.jpg',
            first_air_date: '2025-01-01',
          },
        ],
      },
    });
    const hero = (await env.browser.get('/api/tableau-de-bord/widget/hero')).json<DashboardHero>();
    expect(hero.spotlight).toMatchObject({
      source: 'tmdb',
      url: 'https://image.tmdb.org/t/p/w1280/b.jpg',
      year: 2025,
      badge: 'trending',
      ref: { kind: 'tmdb', type: 'tv', id: 2 },
    });
  });

  it('santé : une pastille par instance active, ni service non configuré, ni TMDB', async () => {
    env = await mediaEnv();
    for (const id of ['radarr', 'radarr4k', 'sonarr'] as const)
      env.up[id].on('GET /api/v3/system/status', { body: {} });
    env.up.tmdb.on('GET /3/configuration', { body: {} });
    const health = (
      await env.browser.get('/api/tableau-de-bord/widget/health')
    ).json<DashboardHealth>();
    expect(health.chips.map((c) => [c.id, c.name, c.status])).toEqual([
      ['radarr', 'Films', 'up'],
      ['radarr', 'Films 4K', 'up'],
      ['sonarr', 'Séries', 'up'],
    ]);
  });

  it('demandes Seerr en attente, enrichies par TMDB', async () => {
    env = await mediaEnv();
    applyServicePatch(env.database.db, 'seerr', { url: 'http://seerr.test', apiKey: 's' });
    env.up.seerr.on('GET /api/v1/request', (call) => {
      expect(call.query.get('filter')).toBe('pending');
      expect(call.query.get('take')).toBe('5');
      return {
        body: {
          results: [
            {
              id: 4,
              type: 'movie',
              media: { tmdbId: 603, mediaType: 'movie' },
              requestedBy: { id: 3, displayName: 'Alice', email: 'alice@example.com' },
              createdAt: '2026-11-20T10:00:00Z',
            },
            {
              id: 8,
              type: 'movie',
              media: { tmdbId: 603, mediaType: 'movie' },
              // Sans nom : jamais l'adresse (#244).
              requestedBy: { id: 9, displayName: '', email: 'secret@example.com' },
              createdAt: '2026-11-19T10:00:00Z',
            },
            { id: 5, media: {} },
          ],
          // Total des demandes en attente, au-delà des premières lues.
          pageInfo: { results: 12 },
        },
      };
    });
    env.up.tmdb.on('GET /3/movie/603', {
      body: { id: 603, title: 'The Matrix', poster_path: '/m.jpg' },
    });
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/requests')
    ).json<DashboardRequests>();
    expect(data.total).toBe(12);
    expect(data.items).toEqual([
      {
        id: 4,
        type: 'movie',
        tmdbId: 603,
        title: 'The Matrix',
        poster: 'https://image.tmdb.org/t/p/w185/m.jpg',
        requestedBy: 'Alice',
        requestedAt: '2026-11-20T10:00:00Z',
      },
      {
        id: 8,
        type: 'movie',
        tmdbId: 603,
        title: 'The Matrix',
        poster: 'https://image.tmdb.org/t/p/w185/m.jpg',
        requestedBy: '#9',
        requestedAt: '2026-11-19T10:00:00Z',
      },
    ]);
  });
});

describe('widgets du lot 9.2', () => {
  it('statut des services : seulement ce que le compte peut lire, sans sonde', async () => {
    env = await mediaEnv({
      role: 'user',
      permissions: ({ sonarr }) => ({ [`sonarr:${sonarr.slug}`]: 'read' }),
    });
    const body = (
      await env.browser.get('/api/tableau-de-bord/widget/status')
    ).json<DashboardStatus>();
    expect(body.services.map((s) => [s.name, s.status, s.uptimeDay])).toEqual([
      ['Séries', null, null],
    ]);
  });

  it('statut des services : toutes les cibles pour un admin', async () => {
    env = await mediaEnv();
    const body = (
      await env.browser.get('/api/tableau-de-bord/widget/status')
    ).json<DashboardStatus>();
    expect(body.services.map((s) => s.name)).toEqual(['Films', 'Films 4K', 'Séries']);
  });

  it('mes demandes : utilisateur Seerr relié par adresse, état de chaque demande', async () => {
    env = await mediaEnv();
    applyServicePatch(env.database.db, 'seerr', { url: 'http://seerr.test', apiKey: 's' });
    env.up.seerr.on('GET /api/v1/user', {
      body: {
        pageInfo: { pages: 1 },
        results: [
          { id: 1, displayName: 'owner', email: 'owner@seerr.test', permissions: 2 },
          { id: 7, displayName: 'Moi', email: EMAIL.toUpperCase(), permissions: 32 },
        ],
      },
    });
    env.up.seerr.on('GET /api/v1/request', (call) => {
      expect(call.query.get('requestedBy')).toBe('7');
      return {
        body: {
          results: [
            {
              id: 4,
              status: 2,
              media: { tmdbId: 603, mediaType: 'movie', status: 5 },
              requestedBy: { id: 7 },
              createdAt: '2026-11-20T10:00:00Z',
            },
            {
              id: 5,
              status: 1,
              media: { tmdbId: 604, mediaType: 'movie', status: 2 },
              requestedBy: { id: 7 },
              createdAt: '2026-11-19T10:00:00Z',
            },
            // Demande d'un autre utilisateur (Seerr qui ignorerait `requestedBy`).
            { id: 6, status: 1, media: { tmdbId: 605 }, requestedBy: { id: 1 } },
          ],
        },
      };
    });
    env.up.tmdb.on('GET /3/movie/603', { body: { title: 'The Matrix', poster_path: '/m.jpg' } });
    env.up.tmdb.on('GET /3/movie/604', { body: { title: 'Reloaded', poster_path: null } });
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/my-requests')
    ).json<DashboardMyRequests>();
    expect(data).toEqual({
      available: true,
      linked: true,
      items: [
        {
          id: 4,
          type: 'movie',
          tmdbId: 603,
          title: 'The Matrix',
          poster: 'https://image.tmdb.org/t/p/w185/m.jpg',
          state: 'available',
          requestedAt: '2026-11-20T10:00:00Z',
        },
        {
          id: 5,
          type: 'movie',
          tmdbId: 604,
          title: 'Reloaded',
          poster: null,
          state: 'pending',
          requestedAt: '2026-11-19T10:00:00Z',
        },
      ],
    });
  });

  it('mes demandes : aucun utilisateur Seerr relié, aucune demande lue', async () => {
    env = await mediaEnv();
    applyServicePatch(env.database.db, 'seerr', { url: 'http://seerr.test', apiKey: 's' });
    env.up.seerr.on('GET /api/v1/user', { body: { pageInfo: { pages: 1 }, results: [] } });
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/my-requests')
    ).json<DashboardMyRequests>();
    expect(data).toEqual({ available: true, linked: false, items: [] });
  });

  it('suivi des demandes : admin, demandes de tous, étape réelle et blocages', async () => {
    env = await mediaEnv();
    applyServicePatch(env.database.db, 'seerr', { url: 'http://seerr.test', apiKey: 's' });
    env.up.seerr.on('GET /api/v1/request', (call) => {
      expect(call.query.get('sort')).toBe('modified');
      expect(call.query.get('requestedBy')).toBeNull();
      return {
        body: {
          results: [
            {
              id: 1,
              status: 2,
              media: { tmdbId: 501, mediaType: 'movie', status: 3 },
              requestedBy: { id: 7, displayName: 'Bob', email: 'bob@x.test' },
              createdAt: '2026-11-20T10:00:00Z',
            },
            {
              id: 2,
              status: 2,
              media: { tmdbId: 502, mediaType: 'movie', status: 3 },
              requestedBy: { id: 8, displayName: 'Carol' },
              createdAt: '2026-11-19T10:00:00Z',
            },
            // Refusée : ignorée.
            { id: 3, status: 3, media: { tmdbId: 503, mediaType: 'movie', status: 1 } },
            // Disponible depuis longtemps : ignorée.
            {
              id: 4,
              status: 2,
              media: { tmdbId: 504, status: 5, updatedAt: '2026-10-01T00:00:00Z' },
            },
          ],
        },
      };
    });
    env.up.radarr.on('GET /api/v3/movie', { body: [movie(1), movie(2)] });
    env.up.radarr.on('GET /api/v3/queue', {
      body: {
        totalRecords: 1,
        records: [
          {
            id: 10,
            movieId: 1,
            title: 'Movie.1',
            size: 200,
            sizeleft: 50,
            status: 'downloading',
            trackedDownloadStatus: 'ok',
            trackedDownloadState: 'downloading',
            estimatedCompletionTime: '2026-11-22T13:00:00Z',
            statusMessages: [],
          },
        ],
      },
    });
    env.up.tmdb.on('GET /3/movie/501', { body: { title: 'Un', poster_path: null } });
    env.up.tmdb.on('GET /3/movie/502', { body: { title: 'Deux', poster_path: null } });
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/request-tracking')
    ).json<DashboardRequestTracking>();
    expect(data).toMatchObject({ available: true, all: true, linked: true, total: 2, blocked: 1 });
    // Bloquée d'abord : Movie 2, sorti, sans fichier ni téléchargement.
    expect(data.items).toEqual([
      expect.objectContaining({
        id: 2,
        title: 'Deux',
        requestedBy: 'Carol',
        stage: 'searching',
        issue: 'no_release',
        target: { service: 'radarr', slug: env.radarr.slug, id: 2 },
      }),
      expect.objectContaining({
        id: 1,
        title: 'Un',
        requestedBy: 'Bob',
        stage: 'downloading',
        issue: null,
        progress: 75,
        eta: '2026-11-22T13:00:00Z',
      }),
    ]);
  });

  it('suivi des demandes : compte sans utilisateur Seerr relié', async () => {
    env = await mediaEnv({
      role: 'user',
      permissions: ({ radarr }) => ({ seerr: 'read', [`radarr:${radarr.slug}`]: 'read' }),
    });
    applyServicePatch(env.database.db, 'seerr', { url: 'http://seerr.test', apiKey: 's' });
    env.up.seerr.on('GET /api/v1/user', { body: { pageInfo: { pages: 1 }, results: [] } });
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/request-tracking')
    ).json<DashboardRequestTracking>();
    expect(data).toEqual({
      available: true,
      all: false,
      linked: false,
      total: 0,
      blocked: 0,
      items: [],
    });
  });

  it('suivi des demandes : compte relié, ses demandes seulement, sans demandeur', async () => {
    env = await mediaEnv({
      role: 'user',
      permissions: ({ radarr }) => ({ seerr: 'read', [`radarr:${radarr.slug}`]: 'read' }),
    });
    applyServicePatch(env.database.db, 'seerr', { url: 'http://seerr.test', apiKey: 's' });
    env.up.seerr.on('GET /api/v1/user', {
      body: {
        pageInfo: { pages: 1 },
        results: [{ id: 7, displayName: 'Moi', email: EMAIL, permissions: 32 }],
      },
    });
    env.up.seerr.on('GET /api/v1/request', (call) => {
      expect(call.query.get('requestedBy')).toBe('7');
      return {
        body: {
          results: [
            {
              id: 5,
              status: 1,
              media: { tmdbId: 501, mediaType: 'movie', status: 2 },
              requestedBy: { id: 7, displayName: 'Moi' },
            },
          ],
        },
      };
    });
    env.up.radarr.on('GET /api/v3/movie', { body: [] });
    env.up.tmdb.on('GET /3/movie/501', { body: { title: 'Un', poster_path: null } });
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/request-tracking')
    ).json<DashboardRequestTracking>();
    expect(data).toMatchObject({ available: true, all: false, linked: true, total: 1 });
    expect(data.items).toEqual([
      expect.objectContaining({ id: 5, stage: 'requested', requestedBy: null }),
    ]);
  });

  it('suivi des demandes : masqué sans Seerr', async () => {
    env = await mediaEnv();
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/request-tracking')
    ).json<DashboardRequestTracking>();
    expect(data.available).toBe(false);
  });

  it('mes demandes : masqué sans Seerr', async () => {
    env = await mediaEnv();
    const data = (
      await env.browser.get('/api/tableau-de-bord/widget/my-requests')
    ).json<DashboardMyRequests>();
    expect(data.available).toBe(false);
  });
});

describe('aperçu rapide', () => {
  it('bibliothèque : film de l’instance demandée, état et dates de sortie', async () => {
    env = await mediaEnv();
    env.up.radarr.on('GET /api/v3/movie', {
      body: [movie(7, { title: 'Ailleurs', hasFile: false })],
    });
    env.up.radarr4k.on('GET /api/v3/movie', {
      body: [
        movie(7, {
          title: 'Ici',
          runtime: 120,
          inCinemas: '2026-01-01T00:00:00Z',
          digitalRelease: '2026-12-01T00:00:00Z',
          hasFile: true,
        }),
      ],
    });
    const ql = (
      await env.browser.get(`/api/tableau-de-bord/quicklook/movie/${env.radarr4k.slug}/7`)
    ).json<QuickLookDetail>();
    expect(ql).toMatchObject({
      title: 'Ici',
      runtime: 120,
      status: 'downloaded',
      radarrId: 7,
      action: { kind: 'manage', type: 'movie', slug: env.radarr4k.slug, id: 7 },
      releaseDates: [
        { kind: 'cinema', date: '2026-01-01', upcoming: false },
        { kind: 'digital', date: '2026-12-01', upcoming: true },
      ],
    });
    expect(
      (await env.browser.get(`/api/tableau-de-bord/quicklook/series/${env.sonarr.slug}/999`))
        .statusCode,
    ).toBe(404);
  });

  it('bibliothèque : série terminée → date de fin', async () => {
    env = await mediaEnv();
    env.up.sonarr.on('GET /api/v3/series', {
      body: [
        series(1, {
          status: 'ended',
          ended: true,
          firstAired: '2010-01-01T00:00:00Z',
          previousAiring: '2015-06-01T00:00:00Z',
          network: 'AMC',
        }),
      ],
    });
    const ql = (
      await env.browser.get(`/api/tableau-de-bord/quicklook/series/${env.sonarr.slug}/1`)
    ).json<QuickLookDetail>();
    expect(ql).toMatchObject({
      airStatus: 'ended',
      network: 'AMC',
      sonarrId: 1,
      status: 'monitored',
    });
    expect(ql.releaseDates.map((c) => c.kind)).toEqual(['first_aired', 'ended']);
  });

  it('TMDB : « Gérer » si le titre est dans une bibliothèque, sinon « Découvrir » ; extras', async () => {
    env = await mediaEnv();
    env.up.radarr4k.on('GET /api/v3/movie', { body: [movie(9, { tmdbId: 603, hasFile: true })] });
    env.up.tmdb.on('GET /3/movie/603', {
      body: {
        id: 603,
        title: 'The Matrix',
        release_date: '1999-03-30',
        runtime: 136,
        imdb_id: 'tt0133093',
        credits: { cast: [{ name: 'Keanu', profile_path: '/k.jpg' }] },
        videos: { results: [{ site: 'YouTube', key: 'abc', type: 'Trailer', official: true }] },
        'watch/providers': {
          results: { US: { flatrate: [{ provider_name: 'Max', logo_path: '/max.png' }] } },
        },
        release_dates: {
          results: [
            {
              iso_3166_1: 'US',
              release_dates: [
                { type: 3, release_date: '1999-03-31T00:00:00.000Z' },
                { type: 4, release_date: '2027-01-01T00:00:00.000Z' },
              ],
            },
          ],
        },
      },
    });
    env.up.tmdb.on('GET /3/tv/1399', {
      body: {
        id: 1399,
        name: 'GoT',
        status: 'Ended',
        number_of_seasons: 8,
        networks: [{ name: 'HBO' }],
      },
    });
    const movieQl = (
      await env.browser.get('/api/tableau-de-bord/quicklook/tmdb/movie/603')
    ).json<QuickLookDetail>();
    expect(movieQl).toMatchObject({
      year: 1999,
      runtime: 136,
      status: 'downloaded',
      inLibrary: true,
      radarrId: 9,
      action: { kind: 'manage', type: 'movie', slug: env.radarr4k.slug, id: 9 },
      cast: [{ name: 'Keanu', profile: 'https://image.tmdb.org/t/p/w185/k.jpg' }],
      providers: [{ name: 'Max', logo: 'https://image.tmdb.org/t/p/w92/max.png' }],
      trailerKey: 'abc',
      imdbId: 'tt0133093',
      releaseDates: [
        { kind: 'cinema', date: '1999-03-31', upcoming: false },
        { kind: 'digital', date: '2027-01-01', upcoming: true },
      ],
    });
    const tvQl = (
      await env.browser.get('/api/tableau-de-bord/quicklook/tmdb/tv/1399')
    ).json<QuickLookDetail>();
    expect(tvQl).toMatchObject({
      network: 'HBO',
      seasons: 8,
      airStatus: 'ended',
      inLibrary: false,
      status: null,
      action: { kind: 'discover', type: 'tv', id: 1399 },
    });
    expect((await env.browser.get('/api/tableau-de-bord/quicklook/tmdb/movie/1')).statusCode).toBe(
      404,
    );
  });
});
