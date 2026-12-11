// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux serveurs d'activité (P3e.4) : Tautulli (`/tautulli`, `/api/v2?apikey=…
// &cmd=…`), Tracearr (`/tracearr`, API publique v2 et v1, jeton Bearer) et
// Emby (`/emby-mock/emby/…`, jeton `X-Emby-Token`) et Plex (`/plex`, jeton
// `X-Plex-Token`, enveloppe `MediaContainer`). Données inventées (une
// lecture en cours par service, statistiques, graphiques, historique sur deux
// pages) ; les images renvoient un PNG d'un pixel. Sans état, sauf les pistes
// des épisodes du faux Plex (`./plex-streams`), remises à zéro par `POST /plex/__reset`.

import type { FastifyPluginAsync } from 'fastify';
import { embyMediaItems, plexMediaRows } from '../media-files';
import { isAuthRequest, registerMediaAuth } from './media-auth';
import { plexStreamsMock } from './plex-streams';

export const TAUTULLI_API_KEY = 'e2e-tautulli-key';
export const TRACEARR_API_KEY = 'trr_pub_e2e';
export const EMBY_API_KEY = 'e2e-emby-key';
/** Utilisateurs du faux Emby (suivi de lecture, lot 8.2). */
export const EMBY_ALICE = 'a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1';
export const EMBY_BOB = 'b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0';
export const PLEX_TOKEN = 'e2e-plex-token';
/** Jeton d'un utilisateur partagé sur le faux Plex (partages du faux plex.tv, lot 8.2). */
export const plexShareToken = (id: number) => `e2e-plex-share-${String(id)}`;
/** Serveur du faux Plex (liens `app.plex.tv`). */
export const PLEX_MACHINE_ID = 'e2eplexmachine0001';
export const TRACEARR_SERVER = '11111111-2222-3333-4444-555555555555';
/** Série « Les Veilleurs » côté Tracearr (fiche v2 `/media/:id`). */
export const TRACEARR_SHOW = '22222222-3333-4444-5555-666666666666';
/** Lecture en cours côté Tracearr (identifiant de session, arrêt en v1). */
export const TRACEARR_SESSION = '33333333-4444-5555-6666-777777777777';

/**
 * Nom du faux Plex, le même pour Tracearr, Tautulli et Plex : la page
 * Activité reconnaît ainsi le même serveur derrière les trois sources.
 */
export const SERVER_NAME = 'Plex E2E';

/**
 * Lecture commune (page Activité, lot 9) : « Lecture 1 », film vu par alice
 * pendant l'heure qui précède l'heure passée, que Tracearr (sa première
 * ligne d'historique), Tautulli et Plex rapportent chacun ; la page n'en
 * montre qu'une. Début en secondes Unix.
 */
export function sharedPlayStart(): number {
  return Math.floor(Date.now() / 3_600_000) * 3_600 - 3_600;
}

/** PNG transparent d'un pixel. */
export const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const CATEGORIES = [
  '2026-11-15',
  '2026-11-16',
  '2026-11-17',
  '2026-11-18',
  '2026-11-19',
  '2026-11-20',
  '2026-11-21',
];

function chart(names: string[]) {
  return {
    categories: CATEGORIES,
    series: [
      ...names.map((name, i) => ({
        name,
        data: CATEGORIES.map((_, d) => ((d + 1) * (i + 2)) % 7),
      })),
      { name: 'Total', data: CATEGORIES.map(() => 9) },
    ],
  };
}

function history(start: number, length: number) {
  const started = sharedPlayStart();
  const shared = {
    row_id: 1,
    rating_key: '4001',
    media_type: 'movie',
    title: 'Lecture 1',
    grandparent_title: '',
    year: 2024,
    thumb: '/library/metadata/4001/thumb/1',
    friendly_name: 'alice',
    date: started,
    started,
    stopped: started + 3_600,
    play_duration: 3_600,
    percent_complete: 100,
    platform: 'Firefox',
    product: 'Plex Web',
    player: 'Firefox',
    transcode_decision: 'direct play',
  };
  const old = Array.from({ length: 40 }, (_, i) => ({
    row_id: 100 + i,
    rating_key: String(100 + i),
    media_type: i % 2 === 0 ? 'movie' : 'episode',
    title: i % 2 === 0 ? `Film Historique ${i + 1}` : `Épisode ${i + 1}`,
    grandparent_title: i % 2 === 0 ? '' : 'Les Veilleurs',
    parent_media_index: 1,
    media_index: i + 1,
    year: 2020,
    thumb: `/library/metadata/${100 + i}/thumb/1`,
    grandparent_thumb: '/library/metadata/90/thumb/1',
    friendly_name: i % 3 === 0 ? 'alice' : 'bob',
    date: 1_763_700_000 - i * 3_600,
    percent_complete: 100,
  }));
  return [shared, ...old].slice(start, start + length);
}

export const tautulliMock: FastifyPluginAsync = async (app) => {
  app.post('/__reset', async () => ({ ok: true }));
  app.get<{ Querystring: Record<string, string> }>('/api/v2', async (request, reply) => {
    const q = request.query;
    if (q.apikey !== TAUTULLI_API_KEY)
      return { response: { result: 'error', message: 'Invalid apikey' } };
    if (q.cmd === 'pms_image_proxy') return reply.type('image/png').send(PIXEL);
    const ok = (data: unknown) => ({ response: { result: 'success', data } });
    switch (q.cmd) {
      case 'get_tautulli_info':
        return ok({ tautulli_version: 'v2.14.6', tautulli_branch: 'master' });
      case 'get_activity':
        return ok({
          stream_count: '1',
          stream_count_direct_play: 1,
          stream_count_direct_stream: 0,
          stream_count_transcode: 0,
          total_bandwidth: 12000,
          lan_bandwidth: 12000,
          wan_bandwidth: 0,
          sessions: [
            {
              session_key: '1',
              rating_key: '42',
              state: 'playing',
              media_type: 'movie',
              full_title: 'Orbite Basse',
              title: 'Orbite Basse',
              year: 2019,
              thumb: '/library/metadata/42/thumb/1',
              friendly_name: 'alice',
              player: 'Salon',
              product: 'Plex for TV',
              quality_profile: '1080p',
              video_full_resolution: '1080p',
              transcode_decision: 'direct play',
              video_codec: 'h264',
              audio_codec: 'eac3',
              location: 'lan',
              bandwidth: 12000,
              progress_percent: 37,
              duration: 6_720_000,
              view_offset: 2_520_000,
            },
          ],
        });
      case 'get_user_names':
        return ok([
          { friendly_name: 'alice', user_id: 1 },
          { friendly_name: 'bob', user_id: 2 },
        ]);
      case 'get_home_stats':
        return ok([
          {
            stat_id: 'top_movies',
            rows: [
              {
                rating_key: '42',
                title: 'Orbite Basse',
                year: 2019,
                thumb: '/library/metadata/42/thumb/1',
                total_plays: 12,
                total_duration: 86_400,
              },
            ],
          },
          {
            stat_id: 'top_tv',
            rows: [
              {
                rating_key: '90',
                title: 'Les Veilleurs',
                grandparent_thumb: '/library/metadata/90/thumb/1',
                total_plays: 30,
                total_duration: 72_000,
              },
            ],
          },
          {
            stat_id: 'top_users',
            rows: [{ friendly_name: 'alice', total_plays: 25, total_duration: 90_000 }],
          },
          {
            stat_id: 'top_platforms',
            rows: [{ platform: 'Android', total_plays: 18, total_duration: 64_800 }],
          },
          {
            stat_id: 'most_concurrent',
            rows: [{ title: 'Flux simultanés', count: 3, started: 1_795_811_400 }],
          },
        ]);
      case 'get_plays_by_date':
        return ok(chart(['Movies', 'TV']));
      case 'get_plays_by_stream_type':
      case 'get_concurrent_streams_by_stream_type':
        return ok(chart(['Direct Play', 'Transcode']));
      case 'get_plays_by_hourofday':
      case 'get_plays_by_dayofweek':
      case 'get_stream_type_by_top_10_platforms':
      case 'get_plays_by_source_resolution':
      case 'get_plays_by_stream_resolution':
      case 'get_stream_type_by_top_10_users':
        return ok(chart(['Movies']));
      case 'get_server_info':
        return ok({ pms_name: SERVER_NAME, pms_version: '1.41.0' });
      case 'get_history':
        return ok({ data: history(Number(q.start ?? 0), Number(q.length ?? 25)) });
      case 'get_libraries':
        return ok([
          { section_name: 'Films', section_type: 'movie', count: 16 },
          { section_name: 'Séries', section_type: 'show', count: 2, child_count: 24 },
        ]);
      case 'get_users_table':
        return ok({
          data: [{ friendly_name: 'alice', last_seen: 1_763_700_000, plays: 25, duration: 90_000 }],
        });
      case 'get_metadata':
        return ok(
          q.rating_key === '42' || Number(q.rating_key) >= 100
            ? {
                media_type: 'movie',
                title: q.rating_key === '42' ? 'Orbite Basse' : `Film Historique`,
                year: 2019,
                summary: 'Un équipage en orbite basse découvre un signal.',
                duration: 6_120_000,
                genres: ['Science-fiction'],
                guids: ['tmdb://424242'],
                media_info: [
                  {
                    video_full_resolution: '1080p',
                    video_codec: 'h264',
                    audio_codec: 'eac3',
                    container: 'mkv',
                  },
                ],
              }
            : {},
        );
      default:
        return { response: { result: 'error', message: 'unknown cmd' } };
    }
  });
};

function watchedHistory(user: string) {
  if (user !== 'u1') return [];
  return [
    {
      id: 'w1',
      media_type: 'movie',
      media_title: 'Orbite Basse',
      tmdb_id: 9001,
      started_at: '2026-11-20T20:00:00Z',
      percent_complete: 97,
      watched: true,
    },
    ...[1, 2].map((episode) => ({
      id: `w-e${episode}`,
      media_type: 'episode',
      show_media_id: TRACEARR_SHOW,
      season_number: 1,
      episode_number: episode,
      started_at: `2026-11-1${episode}T20:00:00Z`,
      percent_complete: 100,
      watched: true,
    })),
  ];
}

export const tracearrMock: FastifyPluginAsync = async (app) => {
  app.post('/__reset', async () => ({ ok: true }));
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.endsWith('/__reset')) return;
    if (request.headers.authorization !== `Bearer ${TRACEARR_API_KEY}`)
      await reply.code(401).send({ error: 'unauthorized' });
  });
  const stream = {
    id: TRACEARR_SESSION,
    mediaType: 'episode',
    showTitle: 'Les Veilleurs',
    seasonNumber: 1,
    episodeNumber: 3,
    mediaTitle: 'Le Guet',
    serverId: TRACEARR_SERVER,
    serverName: SERVER_NAME,
    thumbPath: '/library/metadata/90/thumb/1',
    username: 'bob',
    product: 'Plex Web',
    player: 'Firefox',
    resolution: '720p',
    isTranscode: true,
    bitrate: 4000,
    durationMs: 2_400_000,
    progressMs: 600_000,
    state: 'playing',
  };
  app.get('/api/v2/public/streams', async () => ({
    data: [stream],
    summary: {
      total: 1,
      directPlays: 0,
      directStreams: 0,
      transcodes: 1,
      totalBitrate: '4.0 Mbps',
    },
  }));
  // Sonde de santé de Hubarr (`diagnose.ts`) : sans elle, Tracearr passait pour
  // injoignable et ses onglets renvoyaient au résumé (P5c.7).
  app.get('/api/v1/public/health', async () => ({
    status: 'ok',
    version: '3.2.1',
    timestamp: new Date().toISOString(),
    servers: [],
  }));
  app.get('/api/v1/public/streams', async () => ({
    data: [stream],
    summary: { total: 1, transcodes: 1 },
  }));
  // Arrêt d'une lecture (v1 seulement) : sans état, la lecture reste listée.
  app.post<{ Params: { id: string } }>(
    '/api/v1/public/streams/:id/terminate',
    async (request, reply) =>
      request.params.id === TRACEARR_SESSION
        ? {
            success: true,
            sessionId: request.params.id,
            message: 'Session terminated successfully',
          }
        : reply.code(404).send({ error: 'Session not found' }),
  );
  app.get('/api/v1/public/stats', async () => ({
    activeStreams: 1,
    totalUsers: 4,
    totalSessions: 87,
    recentViolations: 2,
  }));
  app.get('/api/v1/public/stats/today', async () => ({
    todayPlays: 5,
    watchTimeHours: 3.25,
    activeUsersToday: 2,
    alertsLast24h: 0,
  }));
  app.get('/api/v1/public/activity', async () => ({
    plays: CATEGORIES.map((date, i) => ({ date: `${date}T00:00:00`, count: (i * 3) % 7 })),
    concurrent: CATEGORIES.map((date, i) => ({
      date: `${date}T20:00:00`,
      direct: i % 3,
      directStream: 1,
      transcode: i % 2,
    })),
    byHourOfDay: Array.from({ length: 24 }, (_, hour) => ({ hour, count: (hour * 5) % 9 })),
    byDayOfWeek: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((name, day) => ({
      day,
      name,
      count: day + 1,
    })),
    platforms: [
      { platform: 'Plex Web', count: 12 },
      { platform: 'Android TV', count: 7 },
    ],
    quality: {
      directPlay: 30,
      directStream: 10,
      transcode: 20,
      total: 60,
      directPlayPercent: 50,
      directStreamPercent: 17,
      transcodePercent: 33,
    },
  }));
  // « Vu » (lot 7) : identités v2, fiche d'une série et historique filtré par
  // identité (`watchedHistory`). alice a vu « Orbite Basse » (Radarr, TMDB 9001) et deux
  // épisodes des « Veilleurs » (Sonarr, TVDB 70001) ; bob n'a rien vu.
  app.get('/api/v2/public/users', async () => ({
    data: [
      { id: 'u1', username: 'alice', identity_name: 'alice' },
      { id: 'u2', username: 'bob' },
    ],
    meta: { nextCursor: null },
  }));
  app.get<{ Params: { id: string } }>('/api/v2/public/media/:id', async (request, reply) =>
    request.params.id === TRACEARR_SHOW
      ? {
          id: TRACEARR_SHOW,
          media_type: 'show',
          title: 'Les Veilleurs',
          tmdb_id: 7001,
          tvdb_id: 70_001,
        }
      : reply.code(404).send({ error: 'not found' }),
  );
  app.get<{ Querystring: { cursor?: string; user_id?: string } }>(
    '/api/v2/public/history',
    async (request) => {
      // Synchronisation « Vu » : historique filtré par identité.
      if (request.query.user_id !== undefined)
        return { data: watchedHistory(request.query.user_id), meta: { nextCursor: null } };
      const second = request.query.cursor === 'page2';
      // Lectures récentes, une toutes les 6 h depuis l'heure passée : la
      // semaine en cours (lectures par jour de l'accueil) et les périodes du
      // résumé restent remplies quelle que soit la date du passage.
      const anchor = sharedPlayStart() * 1000;
      return {
        // Une ligne sur trois est un épisode vu par bob (fiche utilisateur, P5d.2).
        data: Array.from({ length: second ? 4 : 24 }, (_, i) => ({
          id: `${second ? 'h2' : 'h1'}-${i}`,
          ...(i % 3 === 2
            ? {
                mediaType: 'episode',
                mediaTitle: `Épisode ${i + 1}`,
                showTitle: 'Les Veilleurs',
                seasonNumber: 1,
                episodeNumber: i + 1,
                user: { id: 'u2', username: 'bob' },
                platform: 'Android TV',
              }
            : {
                mediaType: 'movie',
                mediaTitle: `${second ? 'Suite' : 'Lecture'} ${i + 1}`,
                tmdbId: 1000 + i,
                user: { id: 'u1', username: 'alice' },
                platform: 'Plex Web',
                product: 'Plex Web',
                player: 'Firefox',
                resolution: '1080p',
                isTranscode: i % 2 === 0,
                bitrate: 8000,
              }),
          startedAt: new Date(anchor - i * 6 * 3_600_000).toISOString(),
          stoppedAt: new Date(anchor + 3_600_000 - i * 6 * 3_600_000).toISOString(),
          durationMs: 3_600_000,
          totalDurationMs: 3_600_000,
          progressMs: 3_600_000,
          watched: true,
        })),
        meta: { nextCursor: second ? null : 'page2' },
      };
    },
  );
  app.get('/api/v1/public/users', async () => ({
    data: [
      {
        id: 'u1',
        username: 'alice',
        serverName: SERVER_NAME,
        lastActivityAt: '2026-11-20T21:00:00Z',
        sessionCount: 50,
        trustScore: 98,
      },
      {
        id: 'u2',
        username: 'bob',
        serverName: SERVER_NAME,
        lastActivityAt: '2026-11-19T21:00:00Z',
        sessionCount: 37,
        trustScore: 72,
      },
    ],
  }));
  app.get('/api/v1/images/proxy', async (_request, reply) => reply.type('image/png').send(PIXEL));
};

/** Mots de passe des utilisateurs du faux Emby (connexion avec Emby, lot 29). */
export const EMBY_PASSWORDS = { alice: 'alice-emby', bob: 'bob-emby' } as const;

export const embyMock: FastifyPluginAsync = async (app) => {
  const auth = registerMediaAuth(app, {
    base: '/emby',
    header: 'x-emby-authorization',
    quickConnect: false,
    users: [
      { id: EMBY_ALICE, name: 'alice', password: EMBY_PASSWORDS.alice, admin: true },
      { id: EMBY_BOB, name: 'bob', password: EMBY_PASSWORDS.bob },
      { id: 'c'.repeat(32), name: 'ancien', password: 'ancien', disabled: true },
    ],
  });
  app.post('/__reset', async () => {
    auth.reset();
    return { ok: true };
  });
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.endsWith('/__reset') || isAuthRequest(request.url, '/emby')) return;
    if (request.headers['x-emby-token'] !== EMBY_API_KEY)
      await reply.code(401).send('Unauthorized');
  });
  app.get('/emby/System/Info', async () => ({ ServerName: 'Emby E2E', Version: '4.8' }));
  app.get('/emby/Sessions', async () => [
    { Id: 'idle', UserName: 'bob', Client: 'Emby Web' },
    {
      Id: 'e1',
      UserName: 'alice',
      Client: 'Emby Theater',
      DeviceName: 'Salon',
      RemoteEndPoint: '192.168.1.20',
      PlayState: { PlayMethod: 'DirectPlay', PositionTicks: 12_000_000_000, IsPaused: false },
      NowPlayingItem: {
        Id: '3001',
        Type: 'Movie',
        Name: 'Le Phare des Brumes',
        ProductionYear: 2018,
        RunTimeTicks: 60_000_000_000,
      },
    },
  ]);
  // Bibliothèques (fichiers orphelins, lot 16).
  app.get('/emby/Library/VirtualFolders', async () => [
    { Name: 'Films', CollectionType: 'movies', ItemId: '1', Locations: ['/media/movies'] },
    { Name: 'Séries', CollectionType: 'tvshows', ItemId: '2', Locations: ['/media/tv'] },
  ]);
  app.post('/emby/Library/Media/Updated', async (_request, reply) => reply.code(204).send());
  app.get<{ Querystring: { SortBy?: string; Fields?: string } }>('/emby/Items', async (request) =>
    // Chemins des films et épisodes (fichiers orphelins), derniers ajouts (tri
    // par date d'ajout), sinon fiche d'un élément (aperçu rapide).
    request.query.Fields === 'Path'
      ? { Items: embyMediaItems() }
      : request.query.SortBy === 'DateCreated'
        ? {
            Items: [
              {
                Id: '3001',
                Type: 'Movie',
                Name: 'Le Phare des Brumes',
                ProductionYear: 2018,
                DateCreated: '2026-11-20T18:00:00.0000000Z',
              },
              {
                Id: '3002',
                Type: 'Episode',
                Name: 'La Relève',
                SeriesName: 'Marées Hautes',
                SeriesId: '3100',
                ProductionYear: 2026,
                DateCreated: '2026-11-19T08:30:00.0000000Z',
              },
            ],
          }
        : { Items: [{ Id: '3001', Type: 'Movie', ProviderIds: { Tmdb: '303' } }] },
  );
  // Suivi de lecture (lot 8.2) : alice a un film commencé, un épisode à
  // suivre et une série à moitié vue ; bob n'a rien en cours.
  app.get('/emby/Users', async () => [
    // Dernière activité du compte : affichée dans la liste du suivi (lot 26.1).
    {
      Id: EMBY_ALICE,
      Name: 'alice',
      LastActivityDate: new Date(Date.now() - 3_600_000).toISOString(),
      Policy: { IsAdministrator: true, IsDisabled: false },
    },
    { Id: EMBY_BOB, Name: 'bob' },
    { Id: 'c'.repeat(32), Name: 'ancien', Policy: { IsDisabled: true } },
  ]);
  app.get<{ Params: { id: string } }>('/emby/Users/:id/Items/Resume', async (request) => ({
    Items:
      request.params.id === EMBY_ALICE
        ? [
            {
              Id: '3001',
              Type: 'Movie',
              Name: 'Le Phare des Brumes',
              ProductionYear: 2018,
              RunTimeTicks: 60_000_000_000,
              UserData: {
                PlaybackPositionTicks: 12_000_000_000,
                PlayedPercentage: 20,
                LastPlayedDate: '2026-11-20T21:00:00.0000000Z',
              },
            },
          ]
        : [],
  }));
  app.get<{ Querystring: { UserId?: string } }>('/emby/Shows/NextUp', async (request) => ({
    Items:
      request.query.UserId === EMBY_ALICE
        ? [
            {
              Id: '3002',
              Type: 'Episode',
              Name: 'La Relève',
              SeriesName: 'Marées Hautes',
              SeriesId: '3100',
              ParentIndexNumber: 1,
              IndexNumber: 3,
            },
          ]
        : [],
  }));
  // Séries d'alice : une vue il y a deux jours, une en pause depuis trois mois.
  // Titres vus (« Vu », lot 30) : alice a vu Orbite Basse (film n° 1 du faux
  // Radarr) et les trois premiers épisodes des Veilleurs (série n° 1 du faux Sonarr).
  app.get<{ Params: { id: string }; Querystring: Record<string, string | undefined> }>(
    '/emby/Users/:id/Items',
    async (request) => {
      const viewed = embyViewed(request.params.id === EMBY_ALICE, request.query);
      if (viewed !== null) return { Items: viewed, TotalRecordCount: viewed.length };
      return embyUserSeries(request.params.id);
    },
  );
  app.get('/emby/Items/:id/Images/Primary', async (_request, reply) =>
    reply.type('image/png').send(PIXEL),
  );
};

/**
 * Titres vus par alice (`IsPlayed=true`) et séries avec leurs identifiants
 * (`Fields=ProviderIds`) ; `null` pour les autres lectures.
 */
function embyViewed(
  alice: boolean,
  query: Record<string, string | undefined>,
): Record<string, unknown>[] | null {
  const type = query.IncludeItemTypes;
  if (query.IsPlayed === 'true' && type === 'Movie') {
    return alice
      ? [
          {
            Id: '3010',
            Type: 'Movie',
            ProviderIds: { Tmdb: '9001' },
            UserData: { Played: true, LastPlayedDate: '2026-11-20T21:00:00.0000000Z' },
          },
        ]
      : [];
  }
  if (query.IsPlayed === 'true' && type === 'Episode') {
    return alice
      ? [1, 2, 3].map((index) => ({
          Id: `33${String(index).padStart(2, '0')}`,
          Type: 'Episode',
          SeriesId: '3300',
          ParentIndexNumber: 1,
          IndexNumber: index,
          UserData: { Played: true, LastPlayedDate: `2026-11-1${index}T21:00:00.0000000Z` },
        }))
      : [];
  }
  if (type === 'Series' && query.IsPlayed === undefined) {
    return alice
      ? [{ Id: '3300', Type: 'Series', ProviderIds: { Tvdb: '70001', Imdb: 'tt9000100' } }]
      : [];
  }
  return null;
}

/** Séries d'un utilisateur du faux Emby (séries en pause). */
function embyUserSeries(id: string) {
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  return {
    Items:
      id === EMBY_ALICE
        ? [
            {
              Id: '3100',
              Type: 'Series',
              Name: 'Marées Hautes',
              UserData: {
                PlayedPercentage: 25,
                UnplayedItemCount: 6,
                LastPlayedDate: daysAgo(2),
              },
            },
            {
              Id: '3200',
              Type: 'Series',
              Name: 'Brumes du Nord',
              UserData: {
                PlayedPercentage: 60,
                UnplayedItemCount: 4,
                LastPlayedDate: daysAgo(90),
              },
            },
          ]
        : [],
  };
}

/**
 * Bibliothèques du faux Plex : « Orbite Basse » (film n° 1 du faux Radarr,
 * TMDB 9001) et « Les Veilleurs » (série n° 1 du faux Sonarr, TVDB 70001),
 * pour le lien « Ouvrir dans Plex » des fiches.
 */
const PLEX_SECTIONS = [
  { key: '1', title: 'Films', type: 'movie', episodes: 0 },
  { key: '2', title: 'Séries', type: 'show', episodes: 18 },
  { key: '3', title: 'Musique', type: 'artist', episodes: 0 },
] as const;
/** Durées des films du faux Plex (temps de visionnage de l'historique). */
const PLEX_DURATIONS: Record<string, { duration: number }> = {
  '5001': { duration: 6_000_000 },
  '5002': { duration: 5_400_000 },
};
const PLEX_ITEMS: Record<string, Record<string, unknown>[]> = {
  '1': [
    {
      ratingKey: '5001',
      type: 'movie',
      title: 'Orbite Basse',
      year: 2019,
      Guid: [{ id: 'imdb://tt9000001' }, { id: 'tmdb://9001' }],
    },
    {
      ratingKey: '5002',
      type: 'movie',
      title: 'Le Phare des Brumes',
      year: 2018,
      guid: 'com.plexapp.agents.themoviedb://303?lang=fr',
    },
  ],
  '2': [
    {
      ratingKey: '5100',
      type: 'show',
      title: 'Les Veilleurs',
      year: 2021,
      Guid: [{ id: 'tvdb://70001' }, { id: 'tmdb://8101' }],
      leafCount: 18,
    },
  ],
  '3': [{ ratingKey: '5200', type: 'artist', title: 'Les Ondes' }],
};

/**
 * Films et épisodes ajoutés (actualisation des métadonnées, lot 42), datés de
 * la requête : toujours dans la fenêtre, quel que soit le dernier passage.
 */
function plexRecentAdditions(): {
  ratingKey: string;
  type: string;
  title: string;
  addedAt: number;
}[] {
  const now = Math.floor(Date.now() / 1000);
  return [
    { ratingKey: '5002', type: 'movie', title: 'Le Phare des Brumes', addedAt: now },
    { ratingKey: '5110', type: 'episode', title: 'TBA', addedAt: now },
    { ratingKey: '5111', type: 'episode', title: 'Episode 11', addedAt: now },
  ];
}

/**
 * Épisodes des Veilleurs listés en pages (tâche `plex_episode_tba_refresh`) :
 * deux saisons de 9 épisodes, dont le dernier encore en « TBA » et un ancien
 * resté en « tbd » ; les autres ont un titre, ou le titre par défaut de Plex.
 */
function plexShowEpisodes(): { ratingKey: string; type: string; title: string }[] {
  return Array.from({ length: 18 }, (_, i) => ({
    ratingKey: String(5200 + i),
    type: 'episode',
    title: i === 17 ? 'TBA' : i === 3 ? ' tbd ' : i === 16 ? 'Episode 17' : `Veille ${i + 1}`,
  }));
}

/** Épisodes des Veilleurs vus par utilisateur (suivi de lecture, lot 8.2). */
const PLEX_VIEWED: Record<string, number> = { [PLEX_TOKEN]: 18, [plexShareToken(101)]: 5 };

/** « Reprendre » / « À suivre » de chaque utilisateur du faux Plex. */
function plexOnDeck(token: string): Record<string, unknown>[] {
  if (token === PLEX_TOKEN) {
    return [
      {
        ratingKey: '5002',
        type: 'movie',
        title: 'Le Phare des Brumes',
        year: 2018,
        duration: 6_000_000,
        viewOffset: 4_500_000,
        lastViewedAt: 1_795_100_000,
      },
    ];
  }
  if (token === plexShareToken(101)) {
    return [
      {
        ratingKey: '5106',
        type: 'episode',
        title: 'Le Guet',
        grandparentTitle: 'Les Veilleurs',
        grandparentRatingKey: '5100',
        parentIndex: 1,
        index: 6,
        duration: 2_700_000,
      },
    ];
  }
  return [];
}

export const plexMock: FastifyPluginAsync = async (app) => {
  // Jetons acceptés : celui du service, et ceux des partages (lectures d'un utilisateur).
  const userTokens = new Set([PLEX_TOKEN, plexShareToken(101), plexShareToken(102)]);
  const USER_ROUTES =
    /^\/plex\/library\/(onDeck|sections(\/\d+\/all)?|metadata\/\d+(\/allLeaves)?|parts\/\d+)(\?|$)/;
  app.post('/__reset', async () => {
    streams.reset();
    return { ok: true };
  });
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.endsWith('/__reset') || request.url.endsWith('/__play-episode')) return;
    const token = request.headers['x-plex-token'];
    const allowed =
      token === PLEX_TOKEN ||
      (typeof token === 'string' && userTokens.has(token) && USER_ROUTES.test(request.url));
    if (!allowed) await reply.code(401).send('Unauthorized');
  });
  // Pistes des épisodes et WebSocket (langues automatiques, lot 17).
  const streams = plexStreamsMock(app, {
    prefix: '/plex',
    serviceToken: PLEX_TOKEN,
    tokens: { owner: PLEX_TOKEN, carol: plexShareToken(101) },
  });
  app.get('/', async () => ({
    MediaContainer: {
      friendlyName: SERVER_NAME,
      machineIdentifier: PLEX_MACHINE_ID,
      version: '1.41.3.9314-a0bfb8370',
    },
  }));
  // Aucune mise à jour proposée.
  app.get('/updater/status', async () => ({ MediaContainer: { size: 0 } }));
  app.get('/status/sessions', async () => {
    // Épisode lu après `POST /plex/__play-episode` (langues automatiques).
    const episode = streams.playing();
    const metadata: Record<string, unknown>[] = [
      {
        sessionKey: '7',
        ratingKey: '5001',
        type: 'movie',
        title: 'Orbite Basse',
        year: 2019,
        duration: 6_000_000,
        viewOffset: 1_800_000,
        Media: [
          {
            videoResolution: '1080',
            videoCodec: 'hevc',
            audioCodec: 'eac3',
            selected: true,
            Part: [{ Stream: [{ streamType: 1, codec: 'hevc', colorTrc: 'bt709' }] }],
          },
        ],
        User: { title: 'carol' },
        Player: {
          title: 'Salon',
          product: 'Plex for Android (TV)',
          platform: 'Android',
          state: 'playing',
        },
        Session: { id: 'plex-session-1', bandwidth: 12_000, location: 'lan' },
        TranscodeSession: {
          videoDecision: 'transcode',
          audioDecision: 'copy',
          sourceVideoCodec: 'hevc',
          videoCodec: 'h264',
        },
      },
    ];
    if (episode !== null) metadata.push(episode);
    return { MediaContainer: { size: metadata.length, Metadata: metadata } };
  });
  app.get('/library/sections', async () => ({
    MediaContainer: {
      size: PLEX_SECTIONS.length,
      // Dossiers des bibliothèques vus par Plex (fichiers orphelins, lot 16).
      Directory: PLEX_SECTIONS.map(({ key, title, type }) => ({
        key,
        title,
        type,
        Location: [
          {
            id: Number(key),
            path: type === 'movie' ? '/data/movies' : type === 'show' ? '/data/tv' : '/data/music',
          },
        ],
      })),
    },
  }));
  // Analyse d'un dossier (fichiers orphelins, lot 16).
  app.get('/library/sections/:key/refresh', async (_request, reply) => reply.code(200).send(''));
  app.get<{ Params: { key: string }; Querystring: Record<string, string | undefined> }>(
    '/library/sections/:key/all',
    async (request, reply) => {
      const section = PLEX_SECTIONS.find((entry) => entry.key === request.params.key);
      if (section === undefined) return reply.code(404).send('Not Found');
      const items = PLEX_ITEMS[section.key] ?? [];
      if (request.query['X-Plex-Container-Size'] === '0') {
        const total = request.query.type === '4' ? section.episodes : items.length;
        return { MediaContainer: { size: 0, totalSize: total } };
      }
      // Liste paginée des épisodes (épisodes restés en TBA, `X-Plex-Container-Start`) :
      // titres et identifiants, dont deux encore en TBA/TBD.
      const start = request.query['X-Plex-Container-Start'];
      if (
        start !== undefined &&
        request.query['viewCount>>'] === undefined &&
        request.query.type === '4' &&
        section.type === 'show'
      ) {
        const all = plexShowEpisodes();
        const from = Number(start);
        const page = all.slice(from, from + Number(request.query['X-Plex-Container-Size'] ?? 50));
        return { MediaContainer: { size: page.length, totalSize: all.length, Metadata: page } };
      }
      // Ajouts récents (actualisation des métadonnées, lot 42, filtre `addedAt>>=`) :
      // un film et deux épisodes des Veilleurs, ajoutés à l'instant.
      const addedSince = request.query['addedAt>>'];
      if (addedSince !== undefined) {
        const recent = plexRecentAdditions().filter(
          (item) =>
            item.addedAt >= Number(addedSince) &&
            ((request.query.type === '1' && section.type === 'movie' && item.type === 'movie') ||
              (request.query.type === '4' && section.type === 'show' && item.type === 'episode')),
        );
        return { MediaContainer: { size: recent.length, Metadata: recent } };
      }
      // Titres vus par l'utilisateur du jeton (« Vu », lot 30, filtre `viewCount>>=0`) :
      // le propriétaire a vu Orbite Basse ; épisodes des Veilleurs selon `PLEX_VIEWED`.
      if (request.query['viewCount>>'] === '0') {
        const token = String(request.headers['x-plex-token']);
        const seen =
          request.query.type === '1' && section.type === 'movie'
            ? items
                .filter((item) => token === PLEX_TOKEN && item.ratingKey === '5001')
                .map((item) => ({ ...item, viewCount: 1, lastViewedAt: 1_795_200_000 }))
            : request.query.type === '4' && section.type === 'show'
              ? Array.from({ length: PLEX_VIEWED[token] ?? 0 }, (_, i) => ({
                  ratingKey: String(5300 + i),
                  type: 'episode',
                  grandparentRatingKey: '5100',
                  parentIndex: Math.floor(i / 9) + 1,
                  index: (i % 9) + 1,
                  viewCount: 1,
                  lastViewedAt: 1_795_000_000 + i * 60,
                }))
              : [];
        return { MediaContainer: { size: seen.length, Metadata: seen } };
      }
      // Épisodes (`type=4`) : fichiers des épisodes (fichiers orphelins, lot 16).
      if (request.query.type === '4' && section.type === 'show') {
        const episodes = plexMediaRows('show');
        return { MediaContainer: { size: episodes.length, Metadata: episodes } };
      }
      // Séries vues par l'utilisateur du jeton (suivi de lecture).
      const viewed = PLEX_VIEWED[String(request.headers['x-plex-token'])] ?? 0;
      // Saisons (`type=3`, suggestions de nettoyage) : les Veilleurs en deux saisons de 9 épisodes.
      if (request.query.type === '3') {
        const seasons = items.flatMap((item) =>
          item.type === 'show'
            ? [1, 2].map((index) => ({
                ratingKey: `${String(item.ratingKey)}${index}`,
                type: 'season',
                parentRatingKey: item.ratingKey,
                index,
                leafCount: 9,
                viewedLeafCount: Math.min(9, Math.max(0, viewed - (index - 1) * 9)),
                lastViewedAt: 1_795_000_000,
              }))
            : [],
        );
        return { MediaContainer: { size: seasons.length, Metadata: seasons } };
      }
      const rows = items.map((item) =>
        item.type === 'show'
          ? { ...item, viewedLeafCount: viewed, lastViewedAt: 1_795_000_000 }
          : item,
      );
      // Films (`type=1`) : fichiers des films vus par Plex (fichiers orphelins, lot 16).
      if (request.query.type === '1' && section.type === 'movie')
        rows.push(...plexMediaRows('movie'));
      return { MediaContainer: { size: rows.length, Metadata: rows } };
    },
  );
  // Actualisation des métadonnées d'un élément (lot 42).
  app.put<{ Params: { id: string } }>('/library/metadata/:id/refresh', async (_request, reply) =>
    reply.code(200).send(''),
  );
  app.get('/library/onDeck', async (request) => {
    const metadata = plexOnDeck(String(request.headers['x-plex-token']));
    return { MediaContainer: { size: metadata.length, Metadata: metadata } };
  });
  // Historique : lectures récentes du propriétaire (compte local n° 1) et de Carol
  // (trois sur 30 jours, un épisode au-delà) ; pages et filtre par compte (lot 26.2).
  app.get<{ Querystring: Record<string, string | undefined> }>(
    '/status/sessions/history/all',
    async (request) => {
      const now = Math.floor(Date.now() / 1000);
      // `historyKey` stable d'une lecture à l'autre, comme sur un vrai Plex :
      // Hubarr garde l'historique en base et le remplace par cette clé (#336).
      const movie = (accountID: number, ratingKey: string, title: string, ago: number) => ({
        historyKey: `/status/sessions/history/${String(accountID)}-${ratingKey}-${String(
          ratingKey === '5003' ? 0 : ago,
        )}`,
        accountID,
        ratingKey,
        key: `/library/metadata/${ratingKey}`,
        type: 'movie',
        title,
        viewedAt: now - ago,
      });
      const all = [
        // Lecture commune (`sharedPlayStart`) : Plex la date à sa fin.
        movie(102, '5003', 'Lecture 1', now - (sharedPlayStart() + 3_600)),
        movie(1, '5002', 'Le Phare des Brumes', 3_600),
        movie(101, '5001', 'Orbite Basse', 86_400),
        movie(101, '5001', 'Orbite Basse', 2 * 86_400),
        {
          historyKey: '/status/sessions/history/e1',
          accountID: 101,
          ratingKey: '5106',
          type: 'episode',
          title: 'Le Guet',
          grandparentTitle: 'Les Veilleurs',
          grandparentKey: '/library/metadata/5100',
          parentIndex: 1,
          index: 6,
          viewedAt: now - 40 * 86_400,
        },
      ];
      const account = request.query.accountID;
      const rows =
        account === undefined ? all : all.filter((row) => String(row.accountID) === account);
      const start = Number(request.query['X-Plex-Container-Start'] ?? 0);
      const size = Number(request.query['X-Plex-Container-Size'] ?? rows.length);
      const page = rows.slice(start, start + size);
      return { MediaContainer: { size: page.length, totalSize: rows.length, Metadata: page } };
    },
  );
  // Comptes du serveur (noms de l'historique) : 0 est le compte système de Plex.
  app.get('/accounts', async () => ({
    MediaContainer: {
      Account: [
        { id: 0, name: '' },
        { id: 1, name: 'e2e-owner' },
        { id: 101, name: 'carol' },
        { id: 102, name: 'alice' },
      ],
    },
  }));
  app.get('/library/recentlyAdded', async () => ({
    MediaContainer: {
      Metadata: [
        {
          ratingKey: '5001',
          type: 'movie',
          title: 'Orbite Basse',
          year: 2019,
          addedAt: 1_795_000_000,
        },
        {
          ratingKey: '5101',
          type: 'season',
          title: 'Saison 2',
          parentTitle: 'Les Veilleurs',
          parentRatingKey: '5100',
          parentYear: 2021,
          addedAt: 1_794_900_000,
        },
        // Écarté de la page : la musique n'est pas montrée.
        { ratingKey: '5201', type: 'album', title: 'Fréquences', addedAt: 1_794_800_000 },
      ],
    },
  }));
  app.get<{ Params: { id: string } }>('/library/metadata/:id', async (request, reply) => {
    // Épisodes avec leurs pistes, vus par l'utilisateur du jeton (lot 17).
    const episode = streams.episode(request.params.id, String(request.headers['x-plex-token']));
    if (episode !== null) return { MediaContainer: { size: 1, Metadata: [episode] } };
    const all = Object.values(PLEX_ITEMS).flat();
    const season = { ratingKey: '5101', type: 'season', parentRatingKey: '5100' };
    // Plusieurs éléments à la fois (`5001,5002`) : durées pour l'historique.
    const found = request.params.id
      .split(',')
      .map((id) => (id === '5101' ? season : all.find((entry) => entry.ratingKey === id)))
      .filter((entry) => entry !== undefined)
      .map((entry) => ({ ...entry, ...(PLEX_DURATIONS[String(entry.ratingKey)] ?? {}) }));
    if (found.length === 0) return reply.code(404).send('Not Found');
    return { MediaContainer: { size: found.length, Metadata: found } };
  });
  app.get('/photo/::/transcode', async (_request, reply) => reply.type('image/png').send(PIXEL));
};
