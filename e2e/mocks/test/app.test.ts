// SPDX-License-Identifier: AGPL-3.0-or-later
// Serveur de faux upstreams : santé, faux Radarr (clé d'API, état
// réinitialisable, recherche qui remplit la file, pagination) et faux Sonarr.
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EMBY_ALICE,
  EMBY_API_KEY,
  PLEX_TOKEN,
  TAUTULLI_API_KEY,
  plexShareToken,
  SERVER_NAME,
  sharedPlayStart,
  TRACEARR_API_KEY,
} from '../src/activity/routes';
import { JELLYFIN_API_KEY } from '../src/activity/jellyfin';
import { AUDIBLE_SLOW_KEYWORD, AUDIBLE_SLOW_MS } from '../src/audible/routes';
import { buildMocks } from '../src/app';
import { SEERR_API_KEY } from '../src/seerr/routes';
import { RADARR_API_KEY } from '../src/radarr/routes';
import { SONARR_API_KEY } from '../src/sonarr/routes';
import { LIDARR_API_KEY } from '../src/lidarr/routes';
import { CHAPTARR_API_KEY } from '../src/chaptarr/routes';
import { TMDB_KEY } from '../src/tmdb/routes';
import { BAZARR_API_KEY } from '../src/bazarr/routes';
import { NTFY_TOKEN } from '../src/ntfy/routes';
import { DISCORD_WEBHOOK_PATH, PUSHOVER_APP_TOKEN, PUSHOVER_USER_KEY } from '../src/notify/routes';
import { TRUENAS_API_KEY } from '../src/truenas/routes';
import { GLANCES_PASSWORD, GLANCES_USER } from '../src/glances/routes';
import { GPU_KEY } from '../src/gpu/routes';
import {
  BOOKORBIT_ADMIN_KEY,
  BOOKORBIT_PERSONAL_KEY,
  BOOKORBIT_READ_KEY,
  BOOKORBIT_WRITE_KEY,
} from '../src/bookorbit/fixtures';
import { OIDC_CLIENT_ID, OIDC_CLIENT_SECRET } from '../src/oidc/routes';
import { PROWLARR_API_KEY } from '../src/prowlarr/routes';
import {
  NZBGET_CREDENTIALS,
  QBIT_CREDENTIALS,
  SABNZBD_API_KEY,
  TRANSMISSION_CREDENTIALS,
} from '../src/downloads/routes';

let app: ReturnType<typeof buildMocks>;
beforeEach(() => {
  app = buildMocks();
});
afterEach(async () => {
  await app.close();
});

const radarr = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
  app.inject({
    method,
    url: `/radarr${url}`,
    headers: { 'x-api-key': RADARR_API_KEY },
    ...(payload === undefined ? {} : { payload }),
  });

describe('buildMocks', () => {
  it('expose un point de santé avec les services simulés', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: 'ok',
      services: [
        'radarr',
        'sonarr',
        'lidarr',
        'chaptarr',
        'prowlarr',
        'bazarr',
        'qbittorrent',
        'transmission',
        'deluge',
        'sabnzbd',
        'nzbget',
        'gluetun',
        'tautulli',
        'tracearr',
        'emby',
        'jellyfin',
        'plex',
        'seerr',
        'tmdb',
        'ntfy',
        'discord',
        'pushover',
        'webhook',
        'webpush',
        'github',
        'plextv',
        'oidc',
        'truenas',
        'glances',
        'gpu',
        'audible',
        'anilist',
        'bookorbit',
        'audiobookshelf',
      ],
    });
  });
});

describe('faux Radarr', () => {
  it('exige la clé d’API', async () => {
    const response = await app.inject({ method: 'GET', url: '/radarr/api/v3/movie' });
    expect(response.statusCode).toBe(401);
  });

  it('bibliothèque, fiche et 404', async () => {
    const movies = (await radarr('GET', '/api/v3/movie')).json<
      { id: number; hasFile: boolean }[]
    >();
    expect(movies.length).toBeGreaterThan(10);
    expect(movies.some((movie) => movie.hasFile)).toBe(true);
    expect((await radarr('GET', '/api/v3/movie/1')).json()).toMatchObject({ id: 1 });
    expect((await radarr('GET', '/api/v3/movie/999')).statusCode).toBe(404);
  });

  it('une recherche place le film manquant dans la file et l’historique ; reset', async () => {
    const before = (await radarr('GET', '/api/v3/queue')).json<{ totalRecords: number }>()
      .totalRecords;
    const command = (
      await radarr('POST', '/api/v3/command', { name: 'MoviesSearch', movieIds: [7] })
    ).json<{
      id: number;
      message: string;
    }>();
    expect(command.message).toBe('Completed. 1 reports downloaded.');
    expect((await radarr('GET', `/api/v3/command/${command.id}`)).json()).toMatchObject({
      status: 'completed',
    });
    expect(
      (await radarr('GET', '/api/v3/queue')).json<{ totalRecords: number }>().totalRecords,
    ).toBe(before + 1);
    const history = (await radarr('GET', '/api/v3/history/movie?movieId=7')).json<
      { eventType: string }[]
    >();
    expect(history[0]?.eventType).toBe('grabbed');
    await app.inject({ method: 'POST', url: '/radarr/__reset' });
    expect(
      (await radarr('GET', '/api/v3/queue')).json<{ totalRecords: number }>().totalRecords,
    ).toBe(before);
  });

  it('ajout puis refus du doublon ; pagination des manquants', async () => {
    expect(
      (await radarr('POST', '/api/v3/movie', { tmdbId: 9501, title: 'Le Grand Détour' }))
        .statusCode,
    ).toBe(200);
    expect((await radarr('POST', '/api/v3/movie', { tmdbId: 9501 })).statusCode).toBe(400);
    const missing = (await radarr('GET', '/api/v3/wanted/missing?page=1&pageSize=2')).json<{
      records: unknown[];
      totalRecords: number;
    }>();
    expect(missing.records).toHaveLength(2);
    expect(missing.totalRecords).toBeGreaterThan(2);
  });
});

const lidarr = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
  app.inject({
    method,
    url: `/lidarr${url}`,
    headers: { 'x-api-key': LIDARR_API_KEY },
    ...(payload === undefined ? {} : { payload }),
  });

describe('faux Lidarr', () => {
  it('exige la clé d’API', async () => {
    const response = await app.inject({ method: 'GET', url: '/lidarr/api/v1/artist' });
    expect(response.statusCode).toBe(401);
  });

  it('artistes avec statistiques, albums, pistes et fichiers', async () => {
    const artists = (await lidarr('GET', '/api/v1/artist')).json<
      { id: number; statistics: { albumCount: number; trackFileCount: number } }[]
    >();
    expect(artists).toHaveLength(3);
    expect(artists[0]?.statistics).toMatchObject({ albumCount: 3, trackFileCount: 6 });
    const tracks = (await lidarr('GET', '/api/v1/track?albumId=12')).json<{ hasFile: boolean }[]>();
    expect(tracks.map((track) => track.hasFile)).toEqual([true, true, false, false]);
    const files = (await lidarr('GET', '/api/v1/trackfile?albumId=12')).json<unknown[]>();
    expect(files).toHaveLength(2);
  });

  it('recherche d’album : l’album incomplet entre dans la file', async () => {
    await lidarr('POST', '/__reset');
    await lidarr('PUT', '/api/v1/album/monitor', { albumIds: [22], monitored: true });
    await lidarr('POST', '/api/v1/command', { name: 'AlbumSearch', albumIds: [22] });
    const queue = (await lidarr('GET', '/api/v1/queue')).json<{ records: { albumId: number }[] }>();
    expect(queue.records.map((item) => item.albumId)).toEqual([12, 22]);
  });

  it('ajout d’un artiste trouvé par la recherche', async () => {
    await lidarr('POST', '/__reset');
    const found = (await lidarr('GET', '/api/v1/artist/lookup?term=orage')).json<
      { foreignArtistId: string }[]
    >();
    expect(found.map((artist) => artist.foreignArtistId)).toEqual(['mb-orage-lent']);
    const added = await lidarr('POST', '/api/v1/artist', { foreignArtistId: 'mb-orage-lent' });
    expect(added.statusCode).toBe(200);
    const again = await lidarr('POST', '/api/v1/artist', { foreignArtistId: 'mb-orage-lent' });
    expect(again.statusCode).toBe(400);
  });
});

const chaptarr = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
  app.inject({
    method,
    url: `/chaptarr${url}`,
    headers: { 'x-api-key': CHAPTARR_API_KEY },
    ...(payload === undefined ? {} : { payload }),
  });

describe('faux Chaptarr', () => {
  it('exige la clé d’API', async () => {
    const response = await app.inject({ method: 'GET', url: '/chaptarr/api/v1/book' });
    expect(response.statusCode).toBe(401);
  });

  it('livres et livres audio, un même titre dans les deux formats', async () => {
    await chaptarr('POST', '/__reset');
    const books = (await chaptarr('GET', '/api/v1/book')).json<
      { id: number; foreignBookId: string; mediaType: string }[]
    >();
    expect(books).toHaveLength(6);
    const tides = books.filter((book) => book.foreignBookId === 'hc:8011');
    expect(tides.map((book) => book.mediaType)).toEqual(['ebook', 'audiobook']);
    const files = (await chaptarr('GET', '/api/v1/bookfile?bookId=12')).json<unknown[]>();
    expect(files).toHaveLength(1);
  });

  it('ajout : créé, en attente (202), ambigu (409), refusé (422)', async () => {
    await chaptarr('POST', '/__reset');
    const add = (foreignBookId: string) =>
      chaptarr('POST', '/api/v1/book?mediaType=ebook', { foreignBookId });
    expect((await add('hc:7001')).statusCode).toBe(200);
    expect((await add('hc:7002')).statusCode).toBe(202);
    const ambiguous = await add('hc:7003');
    expect(ambiguous.statusCode).toBe(409);
    expect(ambiguous.json<{ candidates: unknown[] }>().candidates).toHaveLength(2);
    expect((await add('hc:7004')).statusCode).toBe(422);
  });

  it('ajout d’un nouvel auteur : série importée, `monitored` ignoré (#502)', async () => {
    await chaptarr('POST', '/__reset');
    const found = (await chaptarr('GET', '/api/v1/book/lookup?term=la%20lanterne%20ma%C3%ABlle'))
      .json<{ foreignBookId: string }[]>()
      .map((book) => book.foreignBookId);
    expect(found).toEqual(['hc:7005']);
    const added = await chaptarr('POST', '/api/v1/book?mediaType=audiobook', {
      foreignBookId: 'hc:7005',
      monitored: true,
    });
    expect(added.json<{ monitored: boolean }>().monitored).toBe(false);
    const books = (await chaptarr('GET', '/api/v1/book')).json<
      { foreignBookId: string; monitored: boolean; mediaType: string }[]
    >();
    const series = books.filter((book) => ['hc:7005', 'hc:7006'].includes(book.foreignBookId));
    expect(series.map((book) => [book.foreignBookId, book.monitored, book.mediaType])).toEqual([
      ['hc:7005', false, 'audiobook'],
      ['hc:7006', false, 'audiobook'],
    ]);
  });

  it('recherche : 503 quand le serveur de métadonnées est en panne', async () => {
    const response = await chaptarr('GET', '/api/v1/book/lookup?term=panne');
    expect(response.statusCode).toBe(503);
  });

  it('recherche de livre : le livre suivi sans fichier entre dans la file', async () => {
    await chaptarr('POST', '/__reset');
    await chaptarr('PUT', '/api/v1/book/monitor', { bookIds: [22], monitored: true });
    await chaptarr('POST', '/api/v1/command', { name: 'BookSearch', bookIds: [22] });
    const queue = (await chaptarr('GET', '/api/v1/queue?pageSize=50')).json<{
      records: { bookId: number }[];
    }>();
    expect(queue.records.map((item) => item.bookId)).toEqual([21, 13, 22]);
  });
});

const sonarr = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
  app.inject({
    method,
    url: `/sonarr${url}`,
    headers: { 'x-api-key': SONARR_API_KEY },
    ...(payload === undefined ? {} : { payload }),
  });

describe('faux Sonarr', () => {
  it('exige la clé d’API', async () => {
    const response = await app.inject({ method: 'GET', url: '/sonarr/api/v3/series' });
    expect(response.statusCode).toBe(401);
  });

  it('explorateur : dossiers de saison et fichiers suivis (fichiers orphelins)', async () => {
    const series = (await sonarr('GET', '/api/v3/series')).json<{ id: number; path: string }[]>();
    const first = series[0];
    const show = (
      await sonarr(
        'GET',
        `/api/v3/filesystem?path=${encodeURIComponent(`${first?.path}/`)}&includeFiles=true`,
      )
    ).json<{ directories: { path: string }[] }>();
    expect(show.directories.map((dir) => dir.path)).toContain(`${first?.path}/Season 99/`);
    const season = show.directories[0]?.path ?? '';
    const listed = (
      await sonarr('GET', `/api/v3/filesystem?path=${encodeURIComponent(season)}&includeFiles=true`)
    ).json<{ files: { path: string }[] }>();
    const files = (await sonarr('GET', `/api/v3/episodefile?seriesId=${first?.id}`)).json<
      { path: string }[]
    >();
    expect(listed.files.length).toBeGreaterThan(0);
    for (const entry of listed.files) {
      expect(files.map((file) => file.path)).toContain(entry.path);
    }
  });

  it('bibliothèque avec statistiques, épisodes et fichiers cohérents', async () => {
    const series = (await sonarr('GET', '/api/v3/series')).json<
      { id: number; title: string; statistics: { episodeFileCount: number } }[]
    >();
    expect(series.length).toBeGreaterThanOrEqual(6);
    const veilleurs = series.find((entry) => entry.title === 'Les Veilleurs');
    const episodes = (await sonarr('GET', `/api/v3/episode?seriesId=${veilleurs?.id}`)).json<
      { hasFile: boolean; episodeFileId: number }[]
    >();
    const files = (await sonarr('GET', `/api/v3/episodefile?seriesId=${veilleurs?.id}`)).json<
      { id: number }[]
    >();
    expect(episodes.filter((episode) => episode.hasFile)).toHaveLength(files.length);
    expect(veilleurs?.statistics.episodeFileCount).toBe(files.length);
  });

  it('une recherche d’épisode remplit la file ; l’import vide les bloqués ; remise à zéro', async () => {
    const missing = (await sonarr('GET', '/api/v3/wanted/missing')).json<{
      records: { id: number }[];
    }>();
    const target = missing.records[0];
    const before = (await sonarr('GET', '/api/v3/queue')).json<{ totalRecords: number }>();
    const command = (
      await sonarr('POST', '/api/v3/command', { name: 'EpisodeSearch', episodeIds: [target?.id] })
    ).json<{ message: string }>();
    expect(command.message).toMatch(/reports downloaded/);
    const after = (await sonarr('GET', '/api/v3/queue')).json<{ totalRecords: number }>();
    expect(after.totalRecords).toBeGreaterThanOrEqual(before.totalRecords);
    await sonarr('POST', '/api/v3/command', { name: 'ManualImport', files: [] });
    const imported = (await sonarr('GET', '/api/v3/queue')).json<{
      records: { trackedDownloadState: string }[];
    }>();
    expect(imported.records.some((item) => item.trackedDownloadState === 'importBlocked')).toBe(
      false,
    );
    await app.inject({ method: 'POST', url: '/sonarr/__reset' });
    const reset = (await sonarr('GET', '/api/v3/queue')).json<{ totalRecords: number }>();
    expect(reset.totalRecords).toBe(before.totalRecords);
  });

  it('torrent sans source : motif du client, import manuel en erreur comme Sonarr 4', async () => {
    await app.inject({ method: 'POST', url: '/sonarr/__stalled' });
    const queue = (await sonarr('GET', '/api/v3/queue')).json<{
      records: { status: string; errorMessage: string; downloadId: string }[];
    }>();
    expect(queue.records[0]).toMatchObject({
      status: 'warning',
      errorMessage: 'The download is stalled with no connections',
    });
    const preview = await sonarr(
      'GET',
      `/api/v3/manualimport?downloadId=${queue.records[0]?.downloadId ?? ''}`,
    );
    expect(preview.statusCode).toBe(500);
    await app.inject({ method: 'POST', url: '/sonarr/__reset' });
  });

  it('ajout : doublon refusé comme Sonarr', async () => {
    const response = await sonarr('POST', '/api/v3/series', {
      tvdbId: 70_001,
      title: 'Les Veilleurs',
    });
    expect(response.statusCode).toBe(400);
    const added = await sonarr('POST', '/api/v3/series', {
      tvdbId: 81_001,
      title: 'Archipel Nord',
    });
    expect(added.statusCode).toBe(201);
  });
});

describe('administration simulée (P3b.6)', () => {
  it('indexeurs : secrets en clair (ancien Radarr), ajout, test refusé, remise à zéro', async () => {
    const list = (await radarr('GET', '/api/v3/indexer')).json<
      { id: number; fields: { name: string; value: unknown }[] }[]
    >();
    expect(list.map((indexer) => indexer.id)).toEqual([1, 2]);
    expect(list[0]?.fields.find((entry) => entry.name === 'apiKey')?.value).toBe(
      'cle-secrete-indexeur',
    );
    const created = await radarr('POST', '/api/v3/indexer', { name: 'Nouveau', fields: [] });
    expect(created.statusCode).toBe(201);
    const refused = await radarr('POST', '/api/v3/indexer/test', {
      fields: [{ name: 'baseUrl', value: 'https://invalide' }],
    });
    expect(refused.statusCode).toBe(400);
    expect((await radarr('POST', '/api/v3/indexer/test', { fields: [] })).statusCode).toBe(200);
    await app.inject({ method: 'POST', url: '/radarr/__reset' });
    expect((await radarr('GET', '/api/v3/indexer')).json()).toHaveLength(2);
  });

  it('configuration et étiquettes partagées avec le faux service', async () => {
    const host = (await radarr('GET', '/api/v3/config/host')).json<{ port: number }>();
    expect(host.port).toBe(7878);
    await radarr('PUT', '/api/v3/config/host/1', { ...host, port: 9000 });
    expect((await radarr('GET', '/api/v3/config/host')).json<{ port: number }>().port).toBe(9000);
    const tag = (await radarr('POST', '/api/v3/tag', { label: 'hd' })).json<{ id: number }>();
    await radarr('PUT', `/api/v3/tag/${tag.id}`, { id: tag.id, label: 'uhd' });
    const details = (await radarr('GET', '/api/v3/tag/detail')).json<{ label: string }[]>();
    expect(details.map((detail) => detail.label)).toContain('uhd');
  });
});

describe('faux Prowlarr et faux Bazarr', () => {
  it('Prowlarr : clé exigée, indexeurs, test global en échec partiel, reset', async () => {
    expect((await app.inject({ method: 'GET', url: '/prowlarr/api/v1/indexer' })).statusCode).toBe(
      401,
    );
    const headers = { 'x-api-key': PROWLARR_API_KEY };
    const indexers = (
      await app.inject({ method: 'GET', url: '/prowlarr/api/v1/indexer', headers })
    ).json<unknown[]>();
    expect(indexers).toHaveLength(3);
    const testAll = await app.inject({
      method: 'POST',
      url: '/prowlarr/api/v1/indexer/testall',
      headers,
    });
    expect(testAll.statusCode).toBe(400);
    await app.inject({ method: 'DELETE', url: '/prowlarr/api/v1/indexer/1', headers });
    await app.inject({ method: 'POST', url: '/prowlarr/__reset' });
    expect(
      (await app.inject({ method: 'GET', url: '/prowlarr/api/v1/indexer', headers })).json<
        unknown[]
      >(),
    ).toHaveLength(3);
  });

  it('Prowlarr : tag « livres-audio », versions d’un livre audio dans la catégorie 3030 (#510)', async () => {
    const headers = { 'x-api-key': PROWLARR_API_KEY };
    const tags = (await app.inject({ method: 'GET', url: '/prowlarr/api/v1/tag', headers })).json<
      { label: string }[]
    >();
    expect(tags.map((tag) => tag.label)).toContain('livres-audio');
    const search = (url: string) =>
      app
        .inject({ method: 'GET', url: `/prowlarr/api/v1/search?${url}`, headers })
        .then((r) => r.json<{ guid: string; title: string }[]>());
    const audio = await search('query=La%20Lanterne&categories=3030&indexerIds=1');
    expect(audio.map((release) => release.guid)).toEqual([
      'audio-1',
      'audio-2',
      'audio-3',
      'audio-4',
    ]);
    expect(audio[0]?.title).toBe('La Lanterne T01 mp3');
    expect((await search('query=orbite')).map((release) => release.guid)).toEqual([
      'rel-1',
      'rel-2',
    ]);
  });

  it('Bazarr : filtre par ids répétés, téléchargement en formulaire', async () => {
    const headers = { 'x-api-key': BAZARR_API_KEY };
    const one = await app.inject({
      method: 'GET',
      url: '/bazarr/api/movies?radarrid%5B%5D=1',
      headers,
    });
    expect(one.json<{ data: unknown[] }>().data).toHaveLength(1);
    const download = await app.inject({
      method: 'POST',
      url: '/bazarr/api/providers/movies',
      headers: { ...headers, 'content-type': 'application/x-www-form-urlencoded' },
      payload: 'radarrid=1&provider=opensubtitles&subtitle=tok',
    });
    expect(download.statusCode).toBe(204);
    const after = (
      await app.inject({ method: 'GET', url: '/bazarr/api/movies?radarrid%5B%5D=1', headers })
    ).json<{
      data: { missing_subtitles: unknown[] }[];
    }>();
    expect(after.data[0]?.missing_subtitles).toEqual([]);
  });
});

describe('faux clients de téléchargement', () => {
  it('qBittorrent : connexion par cookie, liste, pause, ajout d’un magnet', async () => {
    const login = await app.inject({
      method: 'POST',
      url: '/qbittorrent/api/v2/auth/login',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: `username=${QBIT_CREDENTIALS.user}&password=${QBIT_CREDENTIALS.password}`,
    });
    expect(login.headers['set-cookie']).toContain('SID=e2e-sid');
    expect(
      (await app.inject({ method: 'GET', url: '/qbittorrent/api/v2/torrents/info' })).statusCode,
    ).toBe(403);
    const cookie = { cookie: 'SID=e2e-sid' };
    const list = await app.inject({
      method: 'GET',
      url: '/qbittorrent/api/v2/torrents/info',
      headers: cookie,
    });
    expect(list.json<unknown[]>()).toHaveLength(4);
    const added = await app.inject({
      method: 'POST',
      url: '/qbittorrent/api/v2/torrents/add',
      headers: { ...cookie, 'content-type': 'application/x-www-form-urlencoded' },
      payload: 'urls=magnet%3A%3Fxt%3Durn%3Abtih%3Aabc%26dn%3DNouveau.Film',
    });
    // Réponse JSON des qBittorrent 5.x récents.
    expect(added.json()).toMatchObject({ success_count: 1, failure_count: 0 });
    const after = await app.inject({
      method: 'GET',
      url: '/qbittorrent/api/v2/torrents/info',
      headers: cookie,
    });
    expect(after.json<{ name: string }[]>()[0]?.name).toBe('Nouveau.Film');
  });

  it('Transmission : jeton de session (409) puis liste', async () => {
    const auth = `Basic ${Buffer.from(`${TRANSMISSION_CREDENTIALS.user}:${TRANSMISSION_CREDENTIALS.password}`).toString('base64')}`;
    const first = await app.inject({
      method: 'POST',
      url: '/transmission-mock/transmission/rpc',
      headers: { authorization: auth },
      payload: { method: 'torrent-get' },
    });
    expect(first.statusCode).toBe(409);
    const session = String(first.headers['x-transmission-session-id']);
    const list = await app.inject({
      method: 'POST',
      url: '/transmission-mock/transmission/rpc',
      headers: { authorization: auth, 'x-transmission-session-id': session },
      payload: { method: 'torrent-get', arguments: {} },
    });
    expect(list.json<{ arguments: { torrents: unknown[] } }>().arguments.torrents).toHaveLength(4);

    // Scénario « bloqué » : plus de source ni de débit pour les torrents en cours.
    await app.inject({ method: 'POST', url: '/transmission-mock/__stall' });
    const stalled = await app.inject({
      method: 'POST',
      url: '/transmission-mock/transmission/rpc',
      headers: { authorization: auth, 'x-transmission-session-id': session },
      payload: { method: 'torrent-get', arguments: {} },
    });
    interface Row {
      status: number;
      rateDownload: number;
      peersSendingToUs: number;
    }
    const downloading = stalled
      .json<{ arguments: { torrents: Row[] } }>()
      .arguments.torrents.filter((row) => row.status === 4);
    expect(downloading.length).toBeGreaterThan(0);
    expect(downloading.every((row) => row.rateDownload === 0 && row.peersSendingToUs === 0)).toBe(
      true,
    );
  });

  it('SABnzbd et NZBGet : clé et Basic exigés, file', async () => {
    expect(
      (await app.inject({ method: 'GET', url: '/sabnzbd/api?mode=queue&apikey=x' })).statusCode,
    ).toBe(403);
    const queue = await app.inject({
      method: 'GET',
      url: `/sabnzbd/api?mode=queue&output=json&apikey=${SABNZBD_API_KEY}`,
    });
    expect(queue.json<{ queue: { slots: unknown[] } }>().queue.slots).toHaveLength(3);
    const auth = `Basic ${Buffer.from(`${NZBGET_CREDENTIALS.user}:${NZBGET_CREDENTIALS.password}`).toString('base64')}`;
    const groups = await app.inject({
      method: 'POST',
      url: '/nzbget/jsonrpc',
      headers: { authorization: auth },
      payload: { method: 'listgroups', params: [0] },
    });
    expect(groups.json<{ result: unknown[] }>().result).toHaveLength(3);
  });

  it('`__complete` : torrent à 100 %, NZB passé dans l’historique à date fixe (#356)', async () => {
    const cookie = { cookie: 'SID=e2e-sid' };
    const done = await app.inject({ method: 'POST', url: '/qbittorrent/__complete' });
    const hash = done.json<{ completed: { hash: string } }>().completed.hash;
    const list = await app.inject({
      method: 'GET',
      url: '/qbittorrent/api/v2/torrents/info',
      headers: cookie,
    });
    expect(
      list.json<{ hash: string; progress: number }[]>().find((t) => t.hash === hash)?.progress,
    ).toBe(1);
    await app.inject({ method: 'POST', url: '/qbittorrent/__reset' });

    const history = async () =>
      (
        await app.inject({
          method: 'GET',
          url: `/sabnzbd/api?mode=history&start=0&limit=2&apikey=${SABNZBD_API_KEY}`,
        })
      ).json<{ history: { slots: { nzo_id: string; completed: number }[] } }>().history.slots;
    const before = await history();
    // Date de fin fixe : deux lectures donnent la même.
    expect((await history())[0]?.completed).toBe(before[0]?.completed);
    const finished = await app.inject({ method: 'POST', url: '/sabnzbd/__complete' });
    const id = finished.json<{ completed: { id: string } }>().completed.id;
    expect((await history())[0]?.nzo_id).toBe(id);
    const queue = await app.inject({
      method: 'GET',
      url: `/sabnzbd/api?mode=queue&apikey=${SABNZBD_API_KEY}`,
    });
    expect(queue.json<{ queue: { slots: unknown[] } }>().queue.slots).toHaveLength(2);
    await app.inject({ method: 'POST', url: '/sabnzbd/__reset' });
  });
});

describe('faux serveurs d’activité', () => {
  it('Tautulli : clé exigée, activité, image PNG', async () => {
    const bad = await app.inject({
      method: 'GET',
      url: '/tautulli/api/v2?apikey=x&cmd=get_activity',
    });
    expect(bad.json<{ response: { result: string } }>().response.result).toBe('error');
    const ok = await app.inject({
      method: 'GET',
      url: `/tautulli/api/v2?apikey=${TAUTULLI_API_KEY}&cmd=get_activity`,
    });
    expect(
      ok.json<{ response: { data: { sessions: unknown[] } } }>().response.data.sessions,
    ).toHaveLength(1);
    const image = await app.inject({
      method: 'GET',
      url: `/tautulli/api/v2?apikey=${TAUTULLI_API_KEY}&cmd=pms_image_proxy&img=/library/x`,
    });
    expect(image.headers['content-type']).toBe('image/png');
  });

  it('lecture commune : la même « Lecture 1 » chez Tracearr, Tautulli et Plex, même serveur', async () => {
    const start = sharedPlayStart();
    const tracearr = await app.inject({
      method: 'GET',
      url: '/tracearr/api/v2/public/history',
      headers: { authorization: `Bearer ${TRACEARR_API_KEY}` },
    });
    const first = tracearr.json<{ data: { mediaTitle: string; startedAt: string }[] }>().data[0];
    expect(first).toMatchObject({ mediaTitle: 'Lecture 1' });
    expect(Date.parse(first?.startedAt ?? '') / 1000).toBe(start);
    const tautulli = await app.inject({
      method: 'GET',
      url: `/tautulli/api/v2?apikey=${TAUTULLI_API_KEY}&cmd=get_history&start=0&length=1000`,
    });
    const rows = tautulli.json<{
      response: { data: { data: { title: string; started?: number }[] } };
    }>().response.data.data;
    expect(rows[0]).toMatchObject({ title: 'Lecture 1', started: start });
    const info = await app.inject({
      method: 'GET',
      url: `/tautulli/api/v2?apikey=${TAUTULLI_API_KEY}&cmd=get_server_info`,
    });
    expect(info.json<{ response: { data: { pms_name: string } } }>().response.data.pms_name).toBe(
      SERVER_NAME,
    );
    const plex = await app.inject({
      method: 'GET',
      url: '/plex/status/sessions/history/all',
      headers: { 'x-plex-token': PLEX_TOKEN },
    });
    const viewed = plex.json<{
      MediaContainer: { Metadata: { title: string; viewedAt: number }[] };
    }>().MediaContainer.Metadata[0];
    expect(viewed).toEqual(
      expect.objectContaining({ title: 'Lecture 1', viewedAt: start + 3_600 }),
    );
  });

  it('Tracearr et Emby : jetons exigés', async () => {
    expect(
      (await app.inject({ method: 'GET', url: '/tracearr/api/v2/public/streams' })).statusCode,
    ).toBe(401);
    const streams = await app.inject({
      method: 'GET',
      url: '/tracearr/api/v2/public/streams',
      headers: { authorization: `Bearer ${TRACEARR_API_KEY}` },
    });
    expect(streams.json<{ data: unknown[] }>().data).toHaveLength(1);
    const sessions = await app.inject({
      method: 'GET',
      url: '/emby-mock/emby/Sessions',
      headers: { 'x-emby-token': EMBY_API_KEY },
    });
    expect(sessions.json<unknown[]>()).toHaveLength(2);
  });

  it('Jellyfin : jeton MediaBrowser exigé, X-Emby-Token refusé', async () => {
    const url = '/jellyfin/Sessions';
    expect((await app.inject({ method: 'GET', url })).statusCode).toBe(401);
    expect(
      (await app.inject({ method: 'GET', url, headers: { 'x-emby-token': JELLYFIN_API_KEY } }))
        .statusCode,
    ).toBe(401);
    const sessions = await app.inject({
      method: 'GET',
      url,
      headers: { authorization: `MediaBrowser Token="${JELLYFIN_API_KEY}"` },
    });
    expect(sessions.json<unknown[]>()).toHaveLength(2);
  });

  it('Emby : titres vus d’alice (« Vu », lot 30)', async () => {
    const items = async (query: string, user = EMBY_ALICE) =>
      (
        await app.inject({
          method: 'GET',
          url: `/emby-mock/emby/Users/${user}/Items?Recursive=true&${query}`,
          headers: { 'x-emby-token': EMBY_API_KEY },
        })
      ).json<{ Items: Record<string, unknown>[]; TotalRecordCount?: number }>();
    expect((await items('IncludeItemTypes=Movie&IsPlayed=true')).Items).toEqual([
      expect.objectContaining({ ProviderIds: { Tmdb: '9001' } }),
    ]);
    const episodes = await items('IncludeItemTypes=Episode&IsPlayed=true');
    expect(episodes.TotalRecordCount).toBe(3);
    expect(episodes.Items.map((item) => item.IndexNumber)).toEqual([1, 2, 3]);
    const series = (await items('IncludeItemTypes=Series&Fields=ProviderIds')).Items;
    expect(series.map((item) => item.Id)).toEqual(['3300']);
    expect(series[0]?.ProviderIds).toMatchObject({ Tvdb: '70001' });
    // Séries en pause : inchangées.
    expect((await items('IncludeItemTypes=Series&IsPlayed=false')).Items).toHaveLength(2);
    expect((await items('IncludeItemTypes=Movie&IsPlayed=true', 'b'.repeat(32))).Items).toEqual([]);
  });

  it('Plex : jeton exigé, compte seul d’une bibliothèque', async () => {
    expect((await app.inject({ method: 'GET', url: '/plex/status/sessions' })).statusCode).toBe(
      401,
    );
    const headers = { 'x-plex-token': PLEX_TOKEN };
    const sessions = await app.inject({ method: 'GET', url: '/plex/status/sessions', headers });
    expect(sessions.json<{ MediaContainer: { size: number } }>().MediaContainer.size).toBe(1);
    const count = await app.inject({
      method: 'GET',
      url: '/plex/library/sections/2/all?type=4&X-Plex-Container-Start=0&X-Plex-Container-Size=0',
      headers,
    });
    expect(count.json<{ MediaContainer: { totalSize: number } }>().MediaContainer.totalSize).toBe(
      18,
    );
  });

  it('Plex : ajouts récents filtrés par `addedAt>>=` et actualisation d’un élément', async () => {
    const headers = { 'x-plex-token': PLEX_TOKEN };
    const since = Math.floor(Date.now() / 1000) - 3600;
    const list = async (key: string, type: number) => {
      const response = await app.inject({
        method: 'GET',
        url: `/plex/library/sections/${key}/all?type=${String(type)}&addedAt%3E%3E=${String(since)}`,
        headers,
      });
      return response
        .json<{ MediaContainer: { Metadata: { ratingKey: string }[] } }>()
        .MediaContainer.Metadata.map((item) => item.ratingKey);
    };
    expect(await list('1', 1)).toEqual(['5002']);
    expect(await list('2', 4)).toEqual(['5110', '5111']);
    const refresh = await app.inject({
      method: 'PUT',
      url: '/plex/library/metadata/5110/refresh',
      headers,
    });
    expect(refresh.statusCode).toBe(200);
  });

  it('Plex : épisodes listés en pages, dont deux encore en TBA', async () => {
    const headers = { 'x-plex-token': PLEX_TOKEN };
    const page = async (start: number) =>
      (
        await app.inject({
          method: 'GET',
          url: `/plex/library/sections/2/all?type=4&X-Plex-Container-Start=${String(start)}&X-Plex-Container-Size=10`,
          headers,
        })
      ).json<{
        MediaContainer: { totalSize: number; Metadata: { ratingKey: string; title: string }[] };
      }>().MediaContainer;
    const first = await page(0);
    const second = await page(10);
    expect(first.totalSize).toBe(18);
    expect([first.Metadata.length, second.Metadata.length]).toEqual([10, 8]);
    const tba = [...first.Metadata, ...second.Metadata].filter((item) =>
      /^tb[ad]$/i.test(item.title.trim()),
    );
    expect(tba.map((item) => item.ratingKey)).toEqual(['5203', '5217']);
  });

  it('suivi de lecture : partages sur plex.tv, jeton d’un utilisateur limité à ses lectures', async () => {
    const shared = await app.inject({
      method: 'GET',
      url: '/plextv/api/servers/e2eplexmachine0001/shared_servers',
      headers: { 'x-plex-token': PLEX_TOKEN },
    });
    expect(shared.body).toContain(`accessToken="${plexShareToken(101)}"`);
    const carol = { 'x-plex-token': plexShareToken(101) };
    const deck = await app.inject({ method: 'GET', url: '/plex/library/onDeck', headers: carol });
    expect(deck.body).toContain('Le Guet');
    const shows = await app.inject({
      method: 'GET',
      url: '/plex/library/sections/2/all?type=2',
      headers: carol,
    });
    expect(shows.body).toContain('"viewedLeafCount":5');
    // Saisons (suggestions de nettoyage) : 5 épisodes vus, tous dans la saison 1.
    const seasons = await app.inject({
      method: 'GET',
      url: '/plex/library/sections/2/all?type=3',
      headers: carol,
    });
    expect(
      seasons
        .json<{ MediaContainer: { Metadata: { index: number; viewedLeafCount: number }[] } }>()
        .MediaContainer.Metadata.map((season) => [season.index, season.viewedLeafCount]),
    ).toEqual([
      [1, 5],
      [2, 0],
    ]);
    // Titres vus (« Vu », lot 30) : épisodes vus de Carol, sans film vu.
    const episodes = await app.inject({
      method: 'GET',
      url: '/plex/library/sections/2/all?type=4&viewCount%3E%3E=0&X-Plex-Container-Size=1000',
      headers: carol,
    });
    expect(
      episodes
        .json<{ MediaContainer: { Metadata: { parentIndex: number; index: number }[] } }>()
        .MediaContainer.Metadata.map((row) => `${row.parentIndex}:${row.index}`),
    ).toEqual(['1:1', '1:2', '1:3', '1:4', '1:5']);
    const movies = await app.inject({
      method: 'GET',
      url: '/plex/library/sections/1/all?type=1&includeGuids=1&viewCount%3E%3E=0',
      headers: carol,
    });
    expect(movies.json<{ MediaContainer: { size: number } }>().MediaContainer.size).toBe(0);
    // Le jeton d'un utilisateur n'ouvre ni l'historique ni les sessions.
    const history = await app.inject({
      method: 'GET',
      url: '/plex/status/sessions/history/all',
      headers: carol,
    });
    expect(history.statusCode).toBe(401);
  });
});

describe('faux Seerr', () => {
  it('clé exigée, approbation d’une demande, fiche TMDB', async () => {
    expect((await app.inject({ method: 'GET', url: '/seerr/api/v1/request' })).statusCode).toBe(
      401,
    );
    const headers = { 'x-api-key': SEERR_API_KEY };
    await app.inject({ method: 'POST', url: '/seerr/api/v1/request/1/approve', headers });
    const counts = await app.inject({ method: 'GET', url: '/seerr/api/v1/request/count', headers });
    expect(counts.json<{ pending: number }>().pending).toBe(1);
    const movie = await app.inject({ method: 'GET', url: '/seerr/api/v1/movie/501', headers });
    expect(movie.json<{ title: string }>().title).toBe('Orbite Basse');
  });

  it('nouvelle demande au nom de l’utilisateur de `X-API-User`', async () => {
    const headers = { 'x-api-key': SEERR_API_KEY, 'x-api-user': '2' };
    const created = await app.inject({
      method: 'POST',
      url: '/seerr/api/v1/request',
      headers,
      payload: { mediaType: 'tv', mediaId: 9602, seasons: [2] },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({
      status: 1,
      requestedBy: { id: 2 },
      seasons: [{ seasonNumber: 2 }],
    });
    const quota = await app.inject({ method: 'GET', url: '/seerr/api/v1/user/2/quota', headers });
    expect(quota.json<{ tv: { limit: number } }>().tv.limit).toBe(5);
  });

  it('`__request` : nouvelle demande d’un utilisateur, en tête de liste (#356)', async () => {
    const headers = { 'x-api-key': SEERR_API_KEY };
    const created = await app.inject({ method: 'POST', url: '/seerr/__request' });
    expect(created.statusCode).toBe(201);
    const id = created.json<{ id: number }>().id;
    const list = await app.inject({ method: 'GET', url: '/seerr/api/v1/request', headers });
    expect(list.json<{ results: { id: number }[] }>().results[0]?.id).toBe(id);
    await app.inject({ method: 'POST', url: '/seerr/__reset' });
  });

  it('`__request` : média et statuts choisis (suivi des demandes, #380)', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/seerr/__request',
      payload: { tmdbId: 9005, status: 2, mediaStatus: 3 },
    });
    expect(created.json()).toMatchObject({
      status: 2,
      type: 'movie',
      media: { tmdbId: 9005, status: 3, mediaType: 'movie' },
    });
    await app.inject({ method: 'POST', url: '/seerr/__reset' });
  });
});

describe('faux TMDB', () => {
  it('clé exigée, listes, fiche, recherche', async () => {
    expect((await app.inject({ method: 'GET', url: '/tmdb/3/trending/all/week' })).statusCode).toBe(
      401,
    );
    const key = `api_key=${TMDB_KEY}`;
    const trending = await app.inject({ method: 'GET', url: `/tmdb/3/trending/all/week?${key}` });
    expect(trending.json<{ results: unknown[] }>().results.length).toBeGreaterThan(3);
    const detail = await app.inject({ method: 'GET', url: `/tmdb/3/tv/9601?${key}` });
    expect(detail.json<{ external_ids: { tvdb_id: number } }>().external_ids.tvdb_id).toBe(90601);
    const search = await app.inject({
      method: 'GET',
      url: `/tmdb/3/search/multi?${key}&query=n%C3%A9bu`,
    });
    expect(search.json<{ results: unknown[] }>().results).toHaveLength(2);
    const calendar = await app.inject({
      method: 'GET',
      url: '/radarr/api/v3/calendar',
      headers: { 'x-api-key': RADARR_API_KEY },
    });
    expect(calendar.json<unknown[]>()).toHaveLength(4);
  });
});

describe('faux ntfy', () => {
  it('jeton exigé, topic obligatoire, messages relus puis remis à zéro', async () => {
    const publish = (payload: object, token = NTFY_TOKEN) =>
      app.inject({
        method: 'POST',
        url: '/ntfy/',
        headers: { authorization: `Bearer ${token}` },
        payload,
      });
    expect((await publish({ topic: 'hubarr' }, 'mauvais')).statusCode).toBe(401);
    expect((await publish({ message: 'sans topic' })).statusCode).toBe(400);
    expect((await publish({ topic: 'hubarr', title: 'T', message: 'M' })).statusCode).toBe(200);
    const messages = await app.inject({ method: 'GET', url: '/ntfy/__messages' });
    expect(messages.json()).toEqual([{ topic: 'hubarr', title: 'T', message: 'M' }]);
    await app.inject({ method: 'POST', url: '/ntfy/__reset' });
    expect((await app.inject({ method: 'GET', url: '/ntfy/__messages' })).json()).toEqual([]);
  });
});

describe('faux canaux de notification', () => {
  it('Discord : jeton du webhook exigé, 204, messages relus', async () => {
    const post = (url: string) =>
      app.inject({ method: 'POST', url, payload: { embeds: [{ title: 'T' }] } });
    expect((await post('/discord/api/webhooks/42/mauvais')).statusCode).toBe(401);
    expect((await post(`/discord${DISCORD_WEBHOOK_PATH}`)).statusCode).toBe(204);
    const messages = await app.inject({ method: 'GET', url: '/discord/__messages' });
    expect(messages.json()).toEqual([{ embeds: [{ title: 'T' }] }]);
  });

  it('Pushover : jeton et clé exigés, refus au format de Pushover', async () => {
    const post = (payload: object) =>
      app.inject({ method: 'POST', url: '/pushover/1/messages.json', payload });
    const badToken = await post({ token: 'x', user: PUSHOVER_USER_KEY });
    expect(badToken.statusCode).toBe(400);
    expect(badToken.json()).toMatchObject({ token: 'invalid', status: 0 });
    expect((await post({ token: PUSHOVER_APP_TOKEN, user: 'x' })).json()).toMatchObject({
      user: 'invalid',
    });
    const ok = await post({ token: PUSHOVER_APP_TOKEN, user: PUSHOVER_USER_KEY, title: 'T' });
    expect(ok.json()).toMatchObject({ status: 1 });
    await app.inject({ method: 'POST', url: '/pushover/__reset' });
    expect((await app.inject({ method: 'GET', url: '/pushover/__messages' })).json()).toEqual([]);
  });

  it('webhook : corps brut et en-têtes gardés', async () => {
    const raw = '{"version":1,"event":"test"}';
    await app.inject({
      method: 'POST',
      url: '/webhook/in',
      headers: { 'content-type': 'application/json', 'x-hubarr-signature': 'sha256=abc' },
      payload: raw,
    });
    const [received] = (await app.inject({ method: 'GET', url: '/webhook/__messages' })).json<
      { raw: string; headers: Record<string, string> }[]
    >();
    expect(received?.raw).toBe(raw);
    expect(received?.headers['x-hubarr-signature']).toBe('sha256=abc');
  });

  it('web push : jeton VAPID et corps chiffré exigés, 410 pour un abonnement expiré', async () => {
    const post = (url: string, headers: Record<string, string>) =>
      app.inject({
        method: 'POST',
        url,
        headers: { 'content-type': 'application/octet-stream', ...headers },
        payload: Buffer.from([1, 2, 3]),
      });
    const valid = { authorization: 'vapid t=a.b.c, k=key', 'content-encoding': 'aes128gcm' };
    expect((await post('/webpush/abc', {})).statusCode).toBe(400);
    expect((await post('/webpush/expired', valid)).statusCode).toBe(410);
    expect((await post('/webpush/abc', valid)).statusCode).toBe(201);
    const messages = (await app.inject({ method: 'GET', url: '/webpush/__messages' })).json<
      { id: string; size: number }[]
    >();
    expect(messages).toMatchObject([{ id: 'abc', size: 3 }]);
  });
});

describe('faux GitHub', () => {
  it('dernière release, tags, dépôt inconnu', async () => {
    const release = await app.inject({
      method: 'GET',
      url: '/github/repos/sabnzbd/sabnzbd/releases/latest',
    });
    expect(release.json()).toEqual({
      tag_name: '4.5.0',
      html_url: 'https://github.com/sabnzbd/sabnzbd/releases/tag/4.5.0',
    });
    const tags = await app.inject({
      method: 'GET',
      url: '/github/repos/qbittorrent/qBittorrent/tags?per_page=100',
    });
    expect(tags.json()).toContainEqual({ name: 'release-5.0.2' });
    const unknown = await app.inject({ method: 'GET', url: '/github/repos/a/b/releases/latest' });
    expect(unknown.statusCode).toBe(404);
  });
});

describe('faux TrueNAS (WebSocket)', () => {
  it('JSON-RPC sur /truenas/api/current, protocole historique, 24.10 sans /api/current', async () => {
    const { WebSocket } = await import('ws');
    const address = await app.listen({ port: 0, host: '127.0.0.1' });
    const base = address.replace(/^http/, 'ws');
    const exchange = (url: string, messages: object[], count: number) =>
      new Promise<unknown[]>((resolve, reject) => {
        const ws = new WebSocket(url);
        const received: unknown[] = [];
        ws.on('error', reject);
        ws.on('open', () => {
          for (const message of messages) ws.send(JSON.stringify(message));
        });
        ws.on('message', (raw: Buffer) => {
          received.push(JSON.parse(raw.toString()));
          if (received.length === count) {
            ws.close();
            resolve(received);
          }
        });
      });
    const jsonrpc = await exchange(
      `${base}/truenas/api/current`,
      [
        { jsonrpc: '2.0', id: 1, method: 'auth.login_with_api_key', params: [TRUENAS_API_KEY] },
        { jsonrpc: '2.0', id: 2, method: 'system.info', params: [] },
      ],
      2,
    );
    expect(jsonrpc[0]).toEqual({ jsonrpc: '2.0', id: 1, result: true });
    expect(jsonrpc[1]).toMatchObject({ jsonrpc: '2.0', id: 2, result: { version: '24.10.2' } });
    // Alerte ignorée puis rétablie (#409).
    const dismissedOf = (message: unknown) =>
      (message as { result: { uuid: string; dismissed: boolean }[] }).result
        .filter((alert) => alert.dismissed)
        .map((alert) => alert.uuid);
    const dismiss = await exchange(
      `${base}/truenas/api/current`,
      [
        { jsonrpc: '2.0', id: 1, method: 'auth.login_with_api_key', params: [TRUENAS_API_KEY] },
        { jsonrpc: '2.0', id: 2, method: 'alert.dismiss', params: ['a1'] },
        { jsonrpc: '2.0', id: 3, method: 'alert.list', params: [] },
        { jsonrpc: '2.0', id: 4, method: 'alert.restore', params: ['a1'] },
        { jsonrpc: '2.0', id: 5, method: 'alert.list', params: [] },
      ],
      5,
    );
    expect(dismissedOf(dismiss[2])).toEqual(['a1', 'a2']);
    expect(dismissedOf(dismiss[4])).toEqual(['a2']);
    const legacy = await exchange(
      `${base}/truenas-2410/websocket`,
      [
        { msg: 'connect', version: '1', support: ['1'] },
        { msg: 'method', id: 'a', method: 'auth.login_with_api_key', params: [TRUENAS_API_KEY] },
      ],
      2,
    );
    expect(legacy).toEqual([
      { msg: 'connected', session: 'e2e' },
      { msg: 'result', id: 'a', result: true },
    ]);
    await expect(exchange(`${base}/truenas-2410/api/current`, [], 1)).rejects.toThrow();
  });
});

describe('faux fournisseur OpenID Connect', () => {
  const basic = `Basic ${Buffer.from(`${OIDC_CLIENT_ID}:${OIDC_CLIENT_SECRET}`).toString('base64')}`;
  const verifier = 'v'.repeat(43);
  const challenge = createHash('sha256').update(verifier).digest('base64url');

  async function authorize(extra = '') {
    const response = await app.inject({
      method: 'GET',
      url: `/oidc/authorize?response_type=code&client_id=${OIDC_CLIENT_ID}&redirect_uri=${encodeURIComponent('http://hubarr.test/api/auth/oidc/callback')}&state=s1&nonce=n1&code_challenge=${challenge}&code_challenge_method=S256${extra}`,
    });
    expect(response.statusCode).toBe(302);
    return new URL(String(response.headers.location));
  }

  function token(code: string, codeVerifier = verifier) {
    return app.inject({
      method: 'POST',
      url: '/oidc/token',
      headers: { authorization: basic, 'content-type': 'application/x-www-form-urlencoded' },
      payload: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: 'http://hubarr.test/api/auth/oidc/callback',
        code_verifier: codeVerifier,
      }).toString(),
    });
  }

  it('découverte : émetteur de l’hôte, points et clés', async () => {
    const discovery = await app.inject({
      method: 'GET',
      url: '/oidc/.well-known/openid-configuration',
      headers: { host: 'e2e-mocks:7171' },
    });
    expect(discovery.json()).toMatchObject({
      issuer: 'http://e2e-mocks:7171/oidc',
      token_endpoint: 'http://e2e-mocks:7171/oidc/token',
    });
    const jwks = (await app.inject({ method: 'GET', url: '/oidc/jwks' })).json<{
      keys: { kty: string; kid: string }[];
    }>();
    expect(jwks.keys[0]).toMatchObject({ kty: 'RSA', kid: 'e2e-1' });
  });

  it('code à usage unique, PKCE vérifié, ID token et userinfo du compte choisi', async () => {
    // Objet sorti du payload : typé par inject, sa clé `sub` serait prise pour
    // String.prototype.sub (dépréciée) par la règle no-deprecated.
    const account = { sub: 'x1', name: 'Xavier', email: 'x@oidc.test', email_verified: false };
    await app.inject({ method: 'POST', url: '/oidc/__login-as', payload: account });
    const back = await authorize();
    expect(back.searchParams.get('state')).toBe('s1');
    const code = back.searchParams.get('code') ?? '';
    expect((await token(code, 'w'.repeat(43))).statusCode).toBe(400);
    const second = (await authorize()).searchParams.get('code') ?? '';
    const ok = await token(second);
    expect(ok.statusCode).toBe(200);
    const body = ok.json<{ id_token: string; access_token: string }>();
    const claims = JSON.parse(
      Buffer.from(body.id_token.split('.')[1] ?? '', 'base64url').toString(),
    ) as Record<string, unknown>;
    expect(claims).toMatchObject({ sub: 'x1', nonce: 'n1', aud: OIDC_CLIENT_ID });
    expect((await token(second)).statusCode).toBe(400);
    const info = await app.inject({
      method: 'GET',
      url: '/oidc/userinfo',
      headers: { authorization: `Bearer ${body.access_token}` },
    });
    expect(info.json()).toMatchObject({ sub: 'x1', email: 'x@oidc.test' });
  });

  it('refus du fournisseur, client inconnu', async () => {
    await app.inject({ method: 'POST', url: '/oidc/__deny' });
    expect((await authorize()).searchParams.get('error')).toBe('access_denied');
    const wrong = await app.inject({
      method: 'POST',
      url: '/oidc/token',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: 'grant_type=authorization_code&code=x',
    });
    expect(wrong.statusCode).toBe(401);
  });
});

describe('faux gpu-dashboard', () => {
  it('exige la clé, sert la version et les cartes', async () => {
    const get = (url: string, headers: Record<string, string> = {}) =>
      app.inject({ method: 'GET', url: `/gpu${url}`, headers });
    const auth = { 'x-api-key': GPU_KEY };
    expect((await get('/healthz')).statusCode).toBe(200);
    expect((await get('/api/v1/gpus')).statusCode).toBe(401);
    expect((await get('/api/v1/version', auth)).json()).toEqual({ version: '0.2.1' });
    expect((await get('/api/v1/gpus', auth)).json()).toMatchObject({
      gpus: [{ id: '0000:09:00.0', power: null }],
      warnings: [],
    });
    expect((await app.inject({ method: 'POST', url: '/gpu/__reset' })).statusCode).toBe(200);
  });
});

describe('faux Glances (API v5)', () => {
  const auth = `Basic ${Buffer.from(`${GLANCES_USER}:${GLANCES_PASSWORD}`).toString('base64')}`;
  const get = (url: string, authorization?: string) =>
    app.inject({
      method: 'GET',
      url,
      headers: authorization === undefined ? {} : { authorization },
    });

  it('exige le mot de passe, sert les plugins en objet ou en liste', async () => {
    expect((await get('/glances/api/5/version')).statusCode).toBe(401);
    expect((await get('/glances/api/5/version', auth)).json()).toMatchObject({ version: '5.0.0' });
    const containers = (await get('/glances/api/5/containers', auth)).json<{
      data: { name: string; status: string }[];
    }>();
    expect(containers.data).toHaveLength(8);
    expect(containers.data.find((item) => item.name === 'backup')?.status).toBe('exited');
    expect((await get('/glances/api/5/nope', auth)).statusCode).toBe(404);
    expect((await app.inject({ method: 'POST', url: '/glances/__reset' })).statusCode).toBe(200);
  });

  it("Glances 4 : pas d'API v5", async () => {
    expect((await get('/glances-v4/api/5/version')).statusCode).toBe(404);
    expect((await get('/glances-v4/api/4/version')).statusCode).toBe(200);
  });
});

describe('faux BookOrbit', () => {
  const get = (url: string, key?: string) =>
    app.inject({
      method: 'GET',
      url: `/bookorbit/api/v1${url}`,
      headers: key === undefined ? {} : { 'x-api-key': key },
    });

  it('exige une clé valide, sauf /health', async () => {
    expect((await get('/health')).statusCode).toBe(200);
    expect((await get('/auth/me')).statusCode).toBe(401);
    const invalid = await get('/auth/me', 'bok_nope');
    expect(invalid.statusCode).toBe(401);
    expect(invalid.json()).toMatchObject({ message: 'Invalid API key' });
    expect((await get('/auth/me', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      isSuperuser: false,
      authenticationMethod: 'api_key',
    });
    expect((await get('/auth/me', BOOKORBIT_ADMIN_KEY)).json()).toMatchObject({
      isSuperuser: true,
      permissions: ['*'],
    });
  });

  it('écriture refusée à une clé en lecture avant la validation du corps', async () => {
    const put = (key: string) =>
      app.inject({
        method: 'PUT',
        url: '/bookorbit/api/v1/reading-progress',
        headers: { 'x-api-key': key },
        payload: {},
      });
    const read = await put(BOOKORBIT_READ_KEY);
    expect(read.statusCode).toBe(403);
    expect(read.json()).toMatchObject({ errorCode: 'API_KEY_READ_ONLY' });
    expect((await put(BOOKORBIT_WRITE_KEY)).statusCode).toBe(400);
  });

  it('rayons, bibliothèques, statistiques et miniatures', async () => {
    const recent = (
      await get('/dashboard/scrollers/recently-added?limit=3', BOOKORBIT_READ_KEY)
    ).json<{
      books: { id: number }[];
    }>();
    expect(recent.books.map((book) => book.id)).toEqual([12, 11, 10]);
    const reading = (
      await get('/dashboard/scrollers/continue-reading?limit=10', BOOKORBIT_READ_KEY)
    ).json<{
      books: { id: number; readingProgress: number }[];
      total: number;
    }>();
    expect(reading.books.map((book) => book.id).sort()).toEqual([5, 7]);
    const listening = (
      await get('/dashboard/scrollers/continue-listening?limit=10', BOOKORBIT_READ_KEY)
    ).json<{
      books: { id: number }[];
    }>();
    expect(listening.books.map((book) => book.id)).toEqual([2]);
    expect(
      (await get('/dashboard/widgets/currently-reading', BOOKORBIT_READ_KEY)).json(),
    ).toMatchObject({
      errorCode: 'API_KEY_ROUTE_FORBIDDEN',
    });
    expect((await get('/libraries/2/stats', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      totalBooks: 2,
      formatCounts: { m4b: 1, mp3: 1 },
    });
    expect((await get('/books/5/thumbnail', BOOKORBIT_READ_KEY)).statusCode).toBe(200);
    expect((await get('/books/2/thumbnail', BOOKORBIT_READ_KEY)).statusCode).toBe(404);
    expect((await get('/app-info', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      version: 'v3.14.0',
    });
  });

  it('statistiques de lecture : résumé et routes « My Reading » (3.13), vue Activité refusée', async () => {
    expect((await get('/user-statistics/summary', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      trackedBooks: 6,
      completedBooks: 2,
    });
    const calendar = (
      await get('/user-statistics/reading-calendar?period=last-12-months', BOOKORBIT_READ_KEY)
    ).json<{
      period: { startDay: string; today: string };
      days: { day: string; readingSeconds: number; listeningSeconds: number }[];
    }>();
    const today = new Date().toISOString().slice(0, 10);
    expect(calendar.period.today).toBe(today);
    expect(calendar.period.startDay).toBe(
      new Date(Date.parse(`${today}T00:00:00Z`) - 364 * 86_400_000).toISOString().slice(0, 10),
    );
    // Jours lus seulement : les six derniers, puis un jour sur trois.
    expect(calendar.days.slice(-6).map((day) => day.day)).toEqual(
      [5, 4, 3, 2, 1, 0].map((ago) =>
        new Date(Date.parse(`${today}T00:00:00Z`) - ago * 86_400_000).toISOString().slice(0, 10),
      ),
    );
    expect(calendar.days.at(-1)).toMatchObject({ readingSeconds: 0, listeningSeconds: 1500 });
    expect(
      (await get('/user-statistics/reading-calendar?period=demain', BOOKORBIT_READ_KEY)).statusCode,
    ).toBe(400);
    expect(
      (await get('/user-statistics/reading-heatmap?days=30', BOOKORBIT_READ_KEY)).statusCode,
    ).toBe(404);
    // Onglet « My Reading » (#578) : bilan, rythme, genres, abandons et sessions d'une période.
    const year = (
      await get('/user-statistics/reading-year?period=last-12-months', BOOKORBIT_READ_KEY)
    ).json<{ period: { key: string }; daysRead: number; daysElapsed: number; goalBooks: number }>();
    expect(year).toMatchObject({
      period: { key: 'last-12-months' },
      daysElapsed: 365,
      goalBooks: 24,
    });
    expect(year.daysRead).toBe(calendar.days.length);
    const rhythm = (
      await get('/user-statistics/reading-rhythm?period=last-12-months', BOOKORBIT_READ_KEY)
    ).json<{ cells: { dayOfWeek: number; hour: number }[] }>();
    expect(rhythm.cells.length).toBeGreaterThan(0);
    expect(rhythm.cells.every((cell) => cell.dayOfWeek >= 0 && cell.dayOfWeek <= 6)).toBe(true);
    const genres = (
      await get('/user-statistics/genre-hours?period=last-12-months', BOOKORBIT_READ_KEY)
    ).json<{ genres: { name: string | null }[] }>();
    expect(genres.genres.map((genre) => genre.name)).toContain(null);
    expect(
      (
        await get('/user-statistics/where-you-stop?period=last-12-months', BOOKORBIT_READ_KEY)
      ).json(),
    ).toMatchObject({ current: { all: { started: 14, finished: 7 } } });
    const sessions = (
      await get('/user-statistics/session-length?period=last-12-months', BOOKORBIT_READ_KEY)
    ).json<{ buckets: { bucket: string }[]; weeks: unknown[] }>();
    expect(sessions.buckets.map((bucket) => bucket.bucket)).toEqual([
      'short',
      'medium',
      'long',
      'extended',
    ]);
    expect(sessions.weeks.length).toBeGreaterThanOrEqual(52);
    expect(
      (await get('/user-statistics/genre-hours?period=demain', BOOKORBIT_READ_KEY)).statusCode,
    ).toBe(400);
    expect(
      (await get('/user-statistics/activity-overview', BOOKORBIT_READ_KEY)).json(),
    ).toMatchObject({ errorCode: 'API_KEY_ROUTE_FORBIDDEN' });
  });

  it('livres du lecteur (#579) : en cours, historique filtré et paginé, bilan d’une année', async () => {
    const nightstand = (await get('/user-statistics/nightstand', BOOKORBIT_READ_KEY)).json<{
      total: number;
      books: { bookId: number; medium: string; stalled: boolean; percentage: number }[];
    }>();
    expect(nightstand.total).toBe(nightstand.books.length);
    expect(nightstand.books.map((book) => book.bookId)).toEqual([2, 5, 7]);
    // Livre audio à 0 % : l'écoute n'est que dans `audio-progress`, comme dans BookOrbit.
    expect(nightstand.books.find((book) => book.bookId === 2)).toMatchObject({
      medium: 'listening',
      percentage: 0,
    });
    expect(nightstand.books.find((book) => book.bookId === 7)?.stalled).toBe(true);

    interface History {
      items: { bookId: number | null; outcome: string; readNumber: number | null }[];
      total: number;
      months: { month: string; reads: number }[] | null;
    }
    // Lectures terminées seulement par défaut, comme BookOrbit.
    const completed = (await get('/reading-history', BOOKORBIT_READ_KEY)).json<History>();
    expect(completed.items.every((item) => item.outcome === 'completed')).toBe(true);
    const all = (
      await get('/reading-history?outcomes=completed,skimmed,abandoned', BOOKORBIT_READ_KEY)
    ).json<History>();
    expect(all.total).toBe(6);
    expect(all.months?.[0]).toEqual(expect.objectContaining({ month: '2026-12', reads: 1 }));
    expect(all.items.some((item) => item.bookId === null)).toBe(true);
    // « Alice » lue deux fois : la plus récente lecture terminée est la deuxième.
    expect(all.items.filter((item) => item.readNumber === 2)).toHaveLength(1);
    const page = (
      await get(
        '/reading-history?outcomes=abandoned&year=2026&offset=0&limit=1',
        BOOKORBIT_READ_KEY,
      )
    ).json<History>();
    expect(page).toMatchObject({ total: 1, items: [{ outcome: 'abandoned' }] });
    const next = (
      await get('/reading-history?outcomes=completed&offset=1&limit=1', BOOKORBIT_READ_KEY)
    ).json<History>();
    expect(next.months).toBeNull();
    expect((await get('/reading-history?outcomes=read', BOOKORBIT_READ_KEY)).statusCode).toBe(400);
    expect((await get('/reading-history?offset=-1', BOOKORBIT_READ_KEY)).statusCode).toBe(400);

    expect(
      (await get('/reading-history/summary?year=2026', BOOKORBIT_READ_KEY)).json(),
    ).toMatchObject({
      year: 2026,
      years: [{ year: 2026 }, { year: 2025 }],
      reads: 2,
      outcomes: { completed: 2, skimmed: 1, abandoned: 1 },
      goal: { target: 24, reached: 2 },
    });
    expect((await get('/reading-history/summary', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      year: null,
      reads: 4,
      rereads: 1,
      goal: null,
    });
  });

  it('clé personnelle (#527) : en lecture, d’un autre utilisateur BookOrbit', async () => {
    expect((await get('/auth/me', BOOKORBIT_PERSONAL_KEY)).json()).toMatchObject({
      username: 'alice',
      name: 'Alice',
      isSuperuser: false,
    });
    expect((await get('/auth/me', BOOKORBIT_READ_KEY)).json()).toMatchObject({ name: 'Reader' });
    expect((await get('/user-statistics/summary', BOOKORBIT_PERSONAL_KEY)).statusCode).toBe(200);
  });

  it('pages BookOrbit de Livres : parcours permis à une clé en lecture, fiches, listes', async () => {
    const query = (url: string, payload: object) =>
      app.inject({
        method: 'POST',
        url: `/bookorbit/api/v1${url}`,
        headers: { 'x-api-key': BOOKORBIT_READ_KEY },
        payload,
      });
    const ids = (response: { json: () => unknown }) =>
      (response.json() as { items: { id: number }[] }).items.map((book) => book.id);

    const all = await query('/books/query', { sort: [{ field: 'addedAt', dir: 'desc' }] });
    expect(all.statusCode).toBe(201);
    expect(ids(all)).toEqual([12, 11, 10, 7, 5, 6, 2, 3]);
    expect(ids(await query('/books/query', { q: 'stoker' }))).toEqual([11]);
    const audio = {
      type: 'group',
      join: 'AND',
      rules: [{ type: 'rule', field: 'format', operator: 'includesAny', value: ['m4b', 'mp3'] }],
    };
    expect(ids(await query('/books/query', { filter: audio }))).toEqual([12, 2]);
    const wanted = {
      type: 'group',
      join: 'AND',
      rules: [
        { type: 'rule', field: 'readStatus', operator: 'includesAny', value: ['want_to_read'] },
      ],
    };
    expect(ids(await query('/libraries/1/books', { filter: wanted }))).toEqual([10]);
    const page = (await query('/books/query', { pagination: { page: 1, size: 3 } })).json<{
      items: unknown[];
      total: number;
    }>();
    expect(page).toMatchObject({ total: 8, page: 1, size: 3 });
    expect(page.items).toHaveLength(3);

    expect(
      (await get('/dashboard/scrollers/want-to-read?limit=10', BOOKORBIT_READ_KEY)).json(),
    ).toMatchObject({ books: [{ id: 10 }] });
    expect(
      (await get('/dashboard/scrollers/up-next-in-series?limit=10', BOOKORBIT_READ_KEY)).json(),
    ).toMatchObject({ books: [{ id: 11, seriesName: 'Gothic Tales', seriesIndex: '2' }] });

    const detail = (await get('/books/2', BOOKORBIT_READ_KEY)).json<{
      folderPath: string;
      authors: { id: number; name: string }[];
      audioMetadata: { narrators: { name: string }[] };
    }>();
    expect(detail.folderPath).toMatch(/^\/books\//);
    expect(detail.authors).toEqual([{ id: 7, name: 'Oscar Wilde', sortName: null }]);
    expect(detail.audioMetadata.narrators[0]?.name).toBe('Mil Nicholson');
    expect((await get('/books/99', BOOKORBIT_READ_KEY)).statusCode).toBe(404);
    expect((await get('/books/2/audio-progress', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      percentage: 31.2,
    });
    expect((await get('/books/5/audio-progress', BOOKORBIT_READ_KEY)).body).toBe('null');
    expect((await get('/books/5/progress', BOOKORBIT_READ_KEY)).json()).toMatchObject([
      { percentage: 42.5 },
    ]);

    const series = (await get('/series/1/books', BOOKORBIT_READ_KEY)).json<{
      items: { id: number }[];
      seriesInfo: { name: string };
    }>();
    expect(series.items.map((book) => book.id)).toEqual([7, 11, 2]);
    expect(series.seriesInfo.name).toBe('Gothic Tales');
    expect((await get('/series/9/books', BOOKORBIT_READ_KEY)).statusCode).toBe(404);
    expect((await get('/authors/2', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      name: 'Bram Stoker',
    });
    expect((await get('/authors/2/books', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      items: [{ id: 11 }],
      total: 1,
    });
    expect((await get('/authors/99', BOOKORBIT_READ_KEY)).statusCode).toBe(404);

    // Onglets Auteurs et Séries : listes paginées, recherche et tri ; portrait.
    const authors = (
      await get('/authors?sort=name&order=asc&page=0&size=3', BOOKORBIT_READ_KEY)
    ).json<{
      items: { id: number; name: string; imageUrl: string | null }[];
      total: number;
    }>();
    expect(authors.total).toBe(7);
    expect(authors.items.map((row) => row.name)).toEqual([
      'Bram Stoker',
      'H. G. Wells',
      'Herman Melville',
    ]);
    expect(authors.items[0]?.imageUrl).toMatch(/thumbnail/);
    expect(
      (await get('/authors?q=austen', BOOKORBIT_READ_KEY)).json<{ items: { id: number }[] }>()
        .items,
    ).toMatchObject([{ id: 6 }]);
    expect((await get('/authors/2/thumbnail', BOOKORBIT_READ_KEY)).statusCode).toBe(200);
    expect((await get('/authors/6/thumbnail', BOOKORBIT_READ_KEY)).statusCode).toBe(404);
    expect((await get('/series', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      items: [{ id: 1, name: 'Gothic Tales', bookCount: 3, coverBookIds: [7, 11, 2] }],
      total: 1,
    });
  });

  it('jumeaux des livres de Chaptarr (#528) : absents par défaut, retirés par __reset', async () => {
    const search = async (q: string) =>
      (
        await app.inject({
          method: 'POST',
          url: '/bookorbit/api/v1/books/query',
          headers: { 'x-api-key': BOOKORBIT_READ_KEY },
          payload: { q },
        })
      ).json<{ items: { id: number }[] }>().items;
    const twins = (on: boolean) =>
      app.inject({ method: 'POST', url: '/bookorbit/__chaptarr-twins', payload: { on } });

    expect(await search('lenteur')).toEqual([]);
    expect((await twins(true)).statusCode).toBe(200);
    expect(await search('lenteur')).toMatchObject([{ id: 101 }]);
    expect(await search('station vesper')).toMatchObject([{ id: 102 }]);
    expect((await get('/books/101', BOOKORBIT_READ_KEY)).json()).toMatchObject({
      title: 'Éloge de la lenteur numérique',
    });
    await twins(true);
    expect(await search('lenteur')).toHaveLength(1);
    await app.inject({ method: 'POST', url: '/bookorbit/__reset' });
    expect(await search('lenteur')).toEqual([]);
    expect((await get('/books/101', BOOKORBIT_READ_KEY)).statusCode).toBe(404);
  });
});

describe('faux catalogue Audible', () => {
  const audible = (url: string) => app.inject({ method: 'GET', url: `/audible${url}` });

  it('série avec ses tomes, fiche fantôme et 404', async () => {
    await app.inject({ method: 'POST', url: '/audible/__reset' });
    const series = (
      await audible('/fr/1.0/catalog/products/B0PHARE001?response_groups=relationships')
    ).json<{ product: { relationships: { asin: string }[] } }>();
    expect(series.product.relationships.map((r) => r.asin)).toContain('B0PHARE199');
    expect((await audible('/fr/1.0/catalog/products/B0INCONNU1')).statusCode).toBe(404);
    const batch = (await audible('/fr/1.0/catalog/products?asins=B0PHARE101,B0PHARE102')).json<{
      products: unknown[];
    }>();
    expect(batch.products).toHaveLength(2);
  });

  it('recherche, tome annoncé et couverture', async () => {
    await app.inject({ method: 'POST', url: '/audible/__state', payload: { tome4: true } });
    const found = (await audible('/us/1.0/catalog/products?keywords=marée%20haute')).json<{
      products: { asin: string }[];
    }>();
    expect(found.products.map((p) => p.asin)).toEqual(['B0PHARE104']);
    expect((await audible('/images/I/B0PHARE101._SL500_.jpg')).headers['content-type']).toBe(
      'image/png',
    );
    await app.inject({ method: 'POST', url: '/audible/__reset' });
  });

  it('recherche lente : réponse vide au bout de 15 s (#624)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      let done = false;
      const pending = audible(`/fr/1.0/catalog/products?keywords=${AUDIBLE_SLOW_KEYWORD}`).then(
        (response) => {
          done = true;
          return response;
        },
      );
      await vi.advanceTimersByTimeAsync(AUDIBLE_SLOW_MS - 1);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect((await pending).json()).toEqual({ products: [] });
    } finally {
      vi.useRealTimers();
    }
  });

  it('titre du tome 3 remplacé puis rétabli (#589)', async () => {
    const title = async () =>
      (await audible('/fr/1.0/catalog/products/B0PHARE103')).json<{ product: { title: string } }>()
        .product.title;
    await app.inject({
      method: 'POST',
      url: '/audible/__state',
      payload: { tome3Title: 'Un titre très long' },
    });
    expect(await title()).toBe('Un titre très long');
    await app.inject({ method: 'POST', url: '/audible/__reset' });
    expect(await title()).toBe('Le Dernier Gardien');
  });

  it('livre du faux Chaptarr par titre et auteur, séries d’une autrice (#461)', async () => {
    const asins = async (query: string) =>
      (await audible(`/fr/1.0/catalog/products?${query}`))
        .json<{ products: { asin: string }[] }>()
        .products.map((p) => p.asin);
    expect(
      await asins(`keywords=${encodeURIComponent('Les Marées de septembre Adèle Marronnier')}`),
    ).toEqual(['B0COTES101']);
    expect(await asins(`author=${encodeURIComponent('Adele Marronnier')}`)).toEqual([
      'B0COTES001',
      'B0COTES101',
      'B0COTES102',
    ]);
  });
});
