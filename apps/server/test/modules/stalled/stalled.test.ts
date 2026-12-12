// SPDX-License-Identifier: AGPL-3.0-or-later
// Téléchargements bloqués (lot 4) : détection par client et par file *arr,
// rapprochement par identifiant ; sondeur (seuil, notification unique,
// reprise après redémarrage, source injoignable, ligne oubliée au retour),
// actions (relancer, supprimer + liste noire + rechercher, ignorer) et droits,
// action automatique (horloge simulée), réglages ; files Lidarr (lot 35c) et
// Chaptarr (lot 36c).

import {
  dashboardAttentionSchema,
  type BookQueueItem,
  stalledSettingsResponseSchema,
  type MovieQueueItem,
  type MusicQueueItem,
  type StalledDownload,
  type Torrent,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { createInstance } from '../../../src/modules/instances/instances';
import { applyServicePatch } from '../../../src/modules/services/config';
import {
  detectStalled,
  isQueueItemStalled,
  isTorrentStalled,
} from '../../../src/modules/stalled/detect';
import { saveStalledSettings } from '../../../src/modules/stalled/settings';
import { accessScope } from '../../../src/modules/users/access-scope';
import { StalledWatcher, stalledPath } from '../../../src/modules/stalled/watcher';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTestDatabase,
  createUser,
  demoteUser,
} from '../../helpers';
import { EMAIL, PASSWORD, fakeRadarr, noDns, type FakeRadarr } from '../movies/radarr-env';

const MINUTE = 60_000;
const HASH = 'abcdef0123456789abcdef0123456789abcdef01';

function torrent(overrides: Partial<Torrent> = {}): Torrent {
  return {
    hash: HASH,
    name: 'Film.2026.1080p',
    size: 1000,
    totalSize: 1000,
    downloaded: 400,
    uploaded: 0,
    progress: 40,
    dlSpeed: 0,
    upSpeed: 0,
    eta: null,
    state: 'downloading',
    rawState: 'downloading',
    category: 'radarr',
    tags: [],
    ratio: 0,
    seeds: 0,
    leechs: 0,
    addedOn: null,
    completedOn: null,
    savePath: '',
    tracker: '',
    dlLimit: null,
    upLimit: null,
    forceStart: false,
    sequential: false,
    firstLast: false,
    ...overrides,
  };
}

function queueItem(overrides: Partial<MovieQueueItem> = {}): MovieQueueItem {
  return {
    id: 7,
    movieId: 1,
    title: 'Film',
    year: 2026,
    size: 1000,
    sizeleft: 600,
    status: 'downloading',
    trackedStatus: 'ok',
    trackedState: 'downloading',
    quality: '1080p',
    protocol: 'torrent',
    eta: null,
    indexer: null,
    downloadId: HASH.toUpperCase(),
    outputPath: null,
    downloadClient: 'Transmission',
    statusMessages: [],
    infoUrl: null,
    ...overrides,
  };
}

function musicItem(overrides: Partial<MusicQueueItem> = {}): MusicQueueItem {
  return {
    id: 9,
    artistId: 1,
    albumId: 2,
    artistName: 'Artiste',
    albumTitle: 'Album',
    title: 'Artiste-Album-FLAC',
    status: 'downloading',
    trackedDownloadState: 'downloading',
    trackedDownloadStatus: 'warning',
    size: 1000,
    sizeleft: 750,
    progress: 25,
    timeleft: null,
    estimatedCompletionTime: null,
    protocol: 'usenet',
    downloadClient: 'SABnzbd',
    quality: 'FLAC',
    errorMessage: null,
    statusMessages: ['Artiste-Album-FLAC', 'Téléchargement sans progression'],
    downloadId: 'SABnzbd_nzo_1',
    ...overrides,
  };
}

describe('détection', () => {
  it('par client', () => {
    expect(isTorrentStalled(torrent({ state: 'stalled' }), 'qbittorrent')).toBe(true);
    // qBittorrent dit lui-même quand un torrent est bloqué.
    expect(isTorrentStalled(torrent(), 'qbittorrent')).toBe(false);
    expect(isTorrentStalled(torrent(), 'transmission')).toBe(true);
    expect(isTorrentStalled(torrent({ seeds: 2 }), 'deluge')).toBe(false);
    expect(isTorrentStalled(torrent({ dlSpeed: 10 }), 'deluge')).toBe(false);
    expect(isTorrentStalled(torrent({ state: 'paused' }), 'transmission')).toBe(false);
  });

  it('file *arr : avertissement pendant le téléchargement seulement', () => {
    expect(isQueueItemStalled(queueItem({ trackedStatus: 'warning' }))).toBe(true);
    expect(
      isQueueItemStalled(queueItem({ trackedStatus: 'warning', trackedState: 'importPending' })),
    ).toBe(false);
    expect(isQueueItemStalled(queueItem())).toBe(false);
  });

  it('un torrent et son élément de file ne font qu’un', () => {
    const queue = {
      service: 'radarr' as const,
      slug: 'films',
      instance: 'Films',
      items: [
        queueItem({
          trackedStatus: 'warning',
          statusMessages: [{ title: 'x', messages: ['Aucune source'] }],
        }),
        queueItem({ id: 8, downloadId: 'ZZ', trackedStatus: 'warning', title: 'Autre' }),
      ],
    };
    const result = detectStalled(
      [{ client: 'transmission', label: 'Transmission', torrents: [torrent()] }],
      [queue],
    );
    expect(result).toEqual([
      expect.objectContaining({
        key: `torrent:transmission:${HASH}`,
        reason: 'no_peers',
        message: 'Aucune source',
        arr: { service: 'radarr', slug: 'films', instance: 'Films', queueId: 7, itemId: 1 },
      }),
      expect.objectContaining({
        key: 'arr:radarr:films:zz',
        reason: 'arr_warning',
        name: 'Autre',
        progress: 40,
        client: null,
      }),
    ]);
  });
});

function bookItem(overrides: Partial<BookQueueItem> = {}): BookQueueItem {
  return {
    id: 11,
    authorId: 1,
    bookId: 3,
    authorName: 'Ursula Le Guin',
    bookTitle: 'Terremer',
    mediaType: 'audiobook',
    title: 'Le.Guin-Terremer-M4B',
    status: 'downloading',
    trackedDownloadState: 'downloading',
    trackedDownloadStatus: 'warning',
    awaitingImportConfirmation: false,
    size: 1000,
    sizeleft: 500,
    progress: 50,
    timeleft: null,
    estimatedCompletionTime: null,
    protocol: 'usenet',
    downloadClient: 'SABnzbd',
    quality: 'M4B',
    errorMessage: null,
    statusMessages: ['Le.Guin-Terremer-M4B', 'Aucune progression'],
    downloadId: 'SABnzbd_nzo_2',
    ...overrides,
  };
}

describe('lien des notifications (#488)', () => {
  const link = { instance: 'X', queueId: 1 };
  it('fiche de l’élément de file, sinon page Téléchargements', () => {
    expect(stalledPath({ arr: { ...link, service: 'sonarr', slug: 'series', itemId: 4 } })).toBe(
      '/medias/series/series/4',
    );
    expect(stalledPath({ arr: { ...link, service: 'lidarr', slug: 'musique', itemId: 2 } })).toBe(
      '/medias/musique/musique/albums/2',
    );
    expect(
      stalledPath({ arr: { ...link, service: 'chaptarr', slug: 'chaptarr', itemId: 3 } }),
    ).toBe('/livres/3');
    expect(stalledPath({ arr: { ...link, service: 'radarr', slug: 'films', itemId: null } })).toBe(
      '/telechargements',
    );
    expect(stalledPath({ arr: null })).toBe('/telechargements');
  });
});

describe('détection Chaptarr (lot 36c)', () => {
  it('avertissement de la file : auteur · livre, lien vers la file Chaptarr', () => {
    expect(isQueueItemStalled(bookItem())).toBe(true);
    expect(isQueueItemStalled(bookItem({ trackedDownloadState: 'importPending' }))).toBe(false);
    const result = detectStalled(
      [],
      [{ service: 'chaptarr', slug: 'chaptarr', instance: 'Chaptarr', items: [bookItem()] }],
    );
    expect(result).toEqual([
      expect.objectContaining({
        key: 'arr:chaptarr:chaptarr:sabnzbd_nzo_2',
        name: 'Ursula Le Guin · Terremer',
        progress: 50,
        message: 'Le.Guin-Terremer-M4B',
        arr: {
          service: 'chaptarr',
          slug: 'chaptarr',
          instance: 'Chaptarr',
          queueId: 11,
          itemId: 3,
        },
      }),
    ]);
  });
});

describe('détection Lidarr (lot 35c)', () => {
  it('avertissement de la file : artiste · album, lien vers la file Lidarr', () => {
    expect(isQueueItemStalled(musicItem())).toBe(true);
    expect(isQueueItemStalled(musicItem({ trackedDownloadState: 'importPending' }))).toBe(false);
    expect(isQueueItemStalled(musicItem({ trackedDownloadStatus: null }))).toBe(false);
    const result = detectStalled(
      [],
      [{ service: 'lidarr', slug: 'musique', instance: 'Musique', items: [musicItem()] }],
    );
    expect(result).toEqual([
      expect.objectContaining({
        key: 'arr:lidarr:musique:sabnzbd_nzo_1',
        name: 'Artiste · Album',
        progress: 25,
        message: 'Artiste-Album-FLAC',
        arr: { service: 'lidarr', slug: 'musique', instance: 'Musique', queueId: 9, itemId: 2 },
      }),
    ]);
  });
});

const RADARR = 'http://radarr.test';
const TRANSMISSION = 'http://tr.test';

let app: FastifyInstance;
let database: AppDatabase;
let agent: MockAgent;
let browser: TestBrowser;
let now: number;
let radarr: FakeRadarr;
let transmission: FakeRadarr;
/** Lectures partagées simulées (`torrents.transmission`, `queue.radarr.films`). */
let shared: Map<string, unknown>;
let emitted: { event: string; key: string; values: unknown; path: string | undefined }[];

function build(): FastifyInstance {
  const instance = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    now: () => now,
    watchSyncIntervalMs: 0,
    ...noDns,
  });
  const real = instance.live.shared.bind(instance.live);
  vi.spyOn(instance.live, 'shared').mockImplementation(
    (key: string, ttl: number, load: () => Promise<unknown>) => {
      if (!shared.has(key)) return real(key, ttl, load);
      const value = shared.get(key);
      return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
    },
  );
  vi.spyOn(instance.notifications, 'emit').mockImplementation((event, payload) => {
    emitted.push({ event, key: payload.key, values: payload.values, path: payload.path });
    return Promise.resolve('sent');
  });
  return instance;
}

beforeEach(async () => {
  now = Date.UTC(2026, 10, 30, 12);
  emitted = [];
  agent = new MockAgent();
  agent.disableNetConnect();
  database = await createTestDatabase();
  await createInstance(database.db, 'radarr', { name: 'Films', url: RADARR, apiKey: 'k' }, noDns);
  applyServicePatch(database.db, 'transmission', { url: TRANSMISSION, user: 'u', password: 'p' });
  radarr = fakeRadarr(agent, RADARR);
  radarr.on('DELETE', '/api/v3/queue/7', {});
  transmission = fakeRadarr(agent, TRANSMISSION);
  transmission.on('POST', '/transmission/rpc', { result: 'success', arguments: {} });
  shared = new Map<string, unknown>([
    ['torrents.transmission', [torrent()]],
    ['queue.radarr.films', [queueItem()]],
  ]);
  app = build();
  await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
  browser = new TestBrowser(() => app);
  expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await app.close();
  await agent.close();
});

async function stalled(): Promise<StalledDownload[]> {
  const response = await browser.get('/api/tableau-de-bord/widget/attention');
  expect(response.statusCode).toBe(200);
  return dashboardAttentionSchema.parse(response.json()).stalled;
}

/** Passages du sondeur, `minutes` minutes d'écart. */
async function ticks(count: number, minutes = 10, watcher = app.stalled): Promise<void> {
  for (let i = 0; i < count; i++) {
    await watcher.tick();
    now += minutes * MINUTE;
  }
}

describe('sondeur', () => {
  it('listé et notifié une fois le seuil franchi, une seule fois', async () => {
    await ticks(2);
    expect(await stalled()).toEqual([]);
    await ticks(1);
    const [row] = await stalled();
    expect(row).toMatchObject({
      key: `torrent:transmission:${HASH}`,
      name: 'Film.2026.1080p',
      client: 'transmission',
      arr: { service: 'radarr', slug: 'films', queueId: 7 },
      since: new Date(Date.UTC(2026, 10, 30, 12)).toISOString(),
      autoActionAt: null,
      actions: { retry: true, remove: true, ignore: true },
    });
    await ticks(3);
    const notified = emitted.filter((e) => e.event === 'download_stalled');
    expect(notified).toHaveLength(1);
    expect(notified[0]?.values).toEqual({
      name: 'Film.2026.1080p',
      minutes: 30,
      client: 'Transmission',
    });
    // Lien (#488) : fiche du film suivi par la file Radarr.
    expect(notified[0]?.path).toBe('/medias/films/films/1');
  });

  it('le premier constat survit au redémarrage ; la ligne disparaît au retour', async () => {
    await ticks(2);
    const restarted = new StalledWatcher(app, { now: () => now });
    await ticks(2, 10, restarted);
    expect(restartedList(restarted).map((row) => row.key)).toEqual([
      `torrent:transmission:${HASH}`,
    ]);
    shared.set('torrents.transmission', [torrent({ dlSpeed: 500, seeds: 3 })]);
    await ticks(1, 10, restarted);
    expect(restartedList(restarted)).toEqual([]);
  });

  it('source injoignable : la ligne est gardée', async () => {
    await ticks(4);
    shared.set('torrents.transmission', new Error('ECONNREFUSED'));
    await ticks(1);
    expect(await stalled()).toHaveLength(1);
  });
});

/** Liste d'un sondeur donné, vue par un admin. */
function restartedList(watcher: StalledWatcher): StalledDownload[] {
  return watcher.list(
    accessScope(database.db, {
      id: 1,
      email: EMAIL,
      role: 'admin',
      displayName: 'Admin',
      avatarUrl: null,
      permissions: {},
    }),
  );
}

/** Liste d'un sondeur donné, vue par un compte `user` aux droits donnés. */
function restartedListFor(
  watcher: StalledWatcher,
  permissions: Record<string, 'read' | 'write'>,
): StalledDownload[] {
  return watcher.list(
    accessScope(database.db, {
      id: 1,
      email: EMAIL,
      role: 'user',
      displayName: 'Admin',
      avatarUrl: null,
      permissions,
    }),
  );
}

describe('actions', () => {
  const key = `torrent:transmission:${HASH}`;

  it('relancer : reannounce, puis le seuil repart de zéro', async () => {
    await ticks(4);
    const response = await browser.post('/api/tableau-de-bord/stalled/retry', { key });
    expect(response.statusCode).toBe(200);
    const call = transmission.callsTo('POST', '/transmission/rpc').at(-1);
    expect(call?.body).toMatchObject({ method: 'torrent-reannounce', arguments: { ids: [HASH] } });
    expect(await stalled()).toEqual([]);
  });

  it('supprimer : suppression du client, liste noire, nouvelle recherche', async () => {
    await ticks(4);
    expect((await browser.post('/api/tableau-de-bord/stalled/remove', { key })).statusCode).toBe(
      200,
    );
    const call = radarr.callsTo('DELETE', '/api/v3/queue/7')[0];
    expect(Object.fromEntries(call?.query ?? [])).toEqual({
      removeFromClient: 'true',
      blocklist: 'true',
      skipRedownload: 'false',
    });
    expect(await stalled()).toEqual([]);
    expect(app.audit.page({ action: 'stalled.remove' }, undefined, 1).entries[0]).toMatchObject({
      targetId: key,
      targetLabel: 'Film.2026.1080p',
      service: 'radarr',
      result: 'success',
    });
  });

  it('supprimer par la file Lidarr (lot 35c)', async () => {
    const LIDARR = 'http://lidarr.test';
    await createInstance(
      database.db,
      'lidarr',
      { name: 'Musique', url: LIDARR, apiKey: 'k' },
      noDns,
    );
    const lidarr = fakeRadarr(agent, LIDARR);
    lidarr.on('DELETE', '/api/v1/queue/9', {});
    shared.set('queue.lidarr.musique', [musicItem()]);
    await ticks(4);
    const lidarrKey = 'arr:lidarr:musique:sabnzbd_nzo_1';
    expect((await stalled()).map((row) => row.key)).toContain(lidarrKey);
    expect(
      (await browser.post('/api/tableau-de-bord/stalled/remove', { key: lidarrKey })).statusCode,
    ).toBe(200);
    expect(lidarr.callsTo('DELETE', '/api/v1/queue/9')).toHaveLength(1);
    expect((await stalled()).map((row) => row.key)).not.toContain(lidarrKey);
  });

  it('supprimer par la file Chaptarr (lot 36c) ; droit d’écriture sur Chaptarr exigé', async () => {
    const CHAPTARR = 'http://chaptarr.test';
    applyServicePatch(database.db, 'chaptarr', { url: CHAPTARR, apiKey: 'k' });
    const chaptarr = fakeRadarr(agent, CHAPTARR);
    chaptarr.on('DELETE', '/api/v1/queue/11', {});
    shared.set('queue.chaptarr.chaptarr', [bookItem()]);
    await ticks(4);
    const bookKey = 'arr:chaptarr:chaptarr:sabnzbd_nzo_2';
    const row = (await stalled()).find((item) => item.key === bookKey);
    expect(row).toMatchObject({
      name: 'Ursula Le Guin · Terremer',
      arr: { service: 'chaptarr', instance: 'Chaptarr', queueId: 11 },
      actions: { retry: false, remove: true, ignore: true },
    });
    // Lecture seule : aucune action, la ligne n'est plus proposée dans « À faire » (#413).
    demoteUser(database, EMAIL, { chaptarr: 'read' });
    expect((await stalled()).map((item) => item.key)).not.toContain(bookKey);
    expect(
      (await browser.post('/api/tableau-de-bord/stalled/remove', { key: bookKey })).statusCode,
    ).toBe(403);
    demoteUser(database, EMAIL, { chaptarr: 'write' });
    expect(
      (await browser.post('/api/tableau-de-bord/stalled/remove', { key: bookKey })).statusCode,
    ).toBe(200);
    const call = chaptarr.callsTo('DELETE', '/api/v1/queue/11')[0];
    expect(Object.fromEntries(call?.query ?? [])).toMatchObject({
      removeFromClient: 'true',
      blocklist: 'true',
    });
    expect((await stalled()).map((item) => item.key)).not.toContain(bookKey);
  });

  it('ignorer : masqué jusqu’à ce qu’il ne soit plus bloqué', async () => {
    await ticks(4);
    expect((await browser.post('/api/tableau-de-bord/stalled/ignore', { key })).statusCode).toBe(
      200,
    );
    await ticks(2);
    expect(await stalled()).toEqual([]);
    // Débloqué puis de nouveau bloqué : nouvelle ligne, de nouveau visible après le seuil.
    shared.set('torrents.transmission', [torrent({ dlSpeed: 1 })]);
    await ticks(1);
    shared.set('torrents.transmission', [torrent()]);
    await ticks(4);
    expect(await stalled()).toHaveLength(1);
  });

  it('droits : lecture seule sans action ni ligne, aucune action sans droit d’écriture', async () => {
    await ticks(4);
    demoteUser(database, EMAIL, { 'radarr:films': 'read', transmission: 'read' });
    // Le sondeur la voit, sans action : « À faire » ne la propose pas (#413).
    const [row] = restartedListFor(app.stalled, {
      'radarr:films': 'read',
      transmission: 'read',
    });
    expect(row?.actions).toEqual({ retry: false, remove: false, ignore: false });
    expect(await stalled()).toEqual([]);
    // Une seule action suffit : relancer, avec l'écriture sur le client.
    demoteUser(database, EMAIL, { 'radarr:films': 'read', transmission: 'write' });
    expect((await stalled())[0]?.actions).toEqual({ retry: true, remove: false, ignore: true });
    expect((await browser.post('/api/tableau-de-bord/stalled/remove', { key })).statusCode).toBe(
      403,
    );
    demoteUser(database, EMAIL, {});
    expect(await stalled()).toEqual([]);
    expect(
      (await browser.post('/api/tableau-de-bord/stalled/ignore', { key: 'inconnue' })).statusCode,
    ).toBe(404);
  });
});

describe('action automatique', () => {
  it('désactivée par défaut ; active, remplace après le délai supplémentaire', async () => {
    await ticks(8);
    expect(radarr.callsTo('DELETE', '/api/v3/queue/7')).toEqual([]);

    saveStalledSettings(database.db, { autoAction: true, autoActionMinutes: 15 });
    const [row] = await stalled();
    expect(row?.autoActionAt).toBe(new Date(Date.UTC(2026, 10, 30, 12, 45)).toISOString());
    await ticks(1);
    expect(radarr.callsTo('DELETE', '/api/v3/queue/7')).toHaveLength(1);
    expect(emitted.filter((e) => e.event === 'auto_action')).toEqual([
      {
        event: 'auto_action',
        key: `stalled:torrent:transmission:${HASH}`,
        values: {
          action: 'Removed, blocklisted and searched again',
          name: 'Film.2026.1080p',
        },
        path: '/medias/films/films/1',
      },
    ]);
    // Consignée au journal d'activité, au nom de Hubarr.
    expect(app.audit.page({ action: 'stalled.auto' }, undefined, 10).entries).toMatchObject([
      {
        role: 'system',
        service: 'radarr',
        targetLabel: 'Film.2026.1080p',
        result: 'success',
      },
    ]);
    await ticks(1);
    expect(radarr.callsTo('DELETE', '/api/v3/queue/7')).toHaveLength(1);
  });
});

describe('réglages', () => {
  it('valeurs par défaut, enregistrement, bornes', async () => {
    const read = await browser.get('/api/admin/settings/stalled');
    expect(stalledSettingsResponseSchema.parse(read.json()).settings).toEqual({
      thresholdMinutes: 30,
      autoAction: false,
      autoActionMinutes: 60,
    });
    const saved = await browser.post('/api/admin/settings/stalled', { thresholdMinutes: 45 });
    expect(stalledSettingsResponseSchema.parse(saved.json()).settings.thresholdMinutes).toBe(45);
    expect(
      (await browser.post('/api/admin/settings/stalled', { thresholdMinutes: 0 })).statusCode,
    ).toBe(400);
    expect((await browser.post('/api/admin/settings/stalled/check', {})).statusCode).toBe(200);
  });
});
