// SPDX-License-Identifier: AGPL-3.0-or-later
// File d'attente des livres audio (#539) : éléments montrés comme dans Sonarr
// (chez le client, fini en attente d'import, import raté ; ni échec ni
// téléchargement disparu), progression lue chez le client, passage de
// la surveillance déclenché par la file, retrait du client (avec ou sans
// fichiers, version écartée et autre version cherchée), droits.

import { audiobookQueueResponseSchema, type AudiobookQueueResponse } from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { auditLog, audiobookDownloads } from '../../../src/db/schema';
import {
  missingBooks,
  pickRelease,
  rejectedReleases,
} from '../../../src/modules/audiobooks/auto-search';
import {
  insertDownload,
  latestDownload,
  updateDownload,
} from '../../../src/modules/audiobooks/download-store';
import { applyServicePatch } from '../../../src/modules/services/config';
import { SETTING_KEYS, setSetting } from '../../../src/modules/settings/settings';
import { BOOK_ASIN } from './audiobooks-env';
import { HASH, closeImport, readyImport, settled, torrent } from './import-env';

const QUEUE_URL = '/api/audible/file-d-attente';
const removeUrl = (id: number) => `${QUEUE_URL}/${String(id)}/retirer`;

let fixture: Awaited<ReturnType<typeof readyImport>> | undefined;
afterEach(async () => {
  await closeImport(fixture);
  fixture = undefined;
});

async function ready(...args: Parameters<typeof readyImport>) {
  fixture = await readyImport(...args);
  return fixture;
}

type Env = Awaited<ReturnType<typeof readyImport>>['env'];

async function queue(env: Env): Promise<AudiobookQueueResponse> {
  const response = await env.browser.get(QUEUE_URL);
  expect(response.statusCode).toBe(200);
  return audiobookQueueResponseSchema.parse(response.json());
}

/** Import non réglé : chaîne prête, sans bibliothèque BookOrbit ni correspondances. */
function withoutImport(env: Env): void {
  setSetting(env.database.db, SETTING_KEYS.audiobooks, {
    enabled: true,
    tagId: 7,
    client: 'qbittorrent',
    category: 'audiobooks',
    categories: [3030],
    languages: [],
  });
}

describe('contenu de la file', () => {
  it('téléchargement en cours : progression lue chez le client, titre et lien vers le suivi', async () => {
    const { env, qbit, row, followId } = await ready({});
    torrent(qbit, { progress: 0.4, state: 'downloading' });
    const body = await queue(env);
    expect(body).toMatchObject({ unreachable: [], canSearch: true });
    expect(body.items).toEqual([
      expect.objectContaining({
        id: row.id,
        asin: BOOK_ASIN,
        title: 'The Way of Kings',
        series: { name: 'The Stormlight Archive', sequence: '1' },
        followId,
        client: 'qbittorrent',
        state: 'downloading',
        progress: 40,
        importError: null,
      }),
    ]);
    // Rien de fini : la base ne bouge pas.
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)?.state).toBe('downloading');
  });

  it('client injoignable : progression inconnue, client signalé', async () => {
    const { env, qbit } = await ready({});
    qbit.on('GET /api/v2/torrents/info', { status: 500, text: 'boom' });
    const body = await queue(env);
    expect(body.unreachable).toEqual(['qbittorrent']);
    expect(body.items[0]).toMatchObject({ state: 'downloading', progress: null });
  });

  it('téléchargement fini : la file déclenche la surveillance, qui importe le livre', async () => {
    const { env, qbit, bookorbit } = await ready({
      'audiobooks/The Way of Kings/The Way of Kings.m4b': 'audio',
    });
    torrent(qbit);
    expect((await queue(env)).items[0]).toMatchObject({ state: 'completed', progress: 100 });
    await env.app.audiobookImports.idle();
    expect(await settled(env)).toMatchObject({ state: 'imported' });
    expect(bookorbit.sessions()).toHaveLength(1);
    // Importé : plus dans la file.
    expect((await queue(env)).items).toEqual([]);
  });

  it('sans import réglé : l’état suit, puis le livre fini sort de la file', async () => {
    const { env, qbit } = await ready({});
    withoutImport(env);
    torrent(qbit);
    expect((await queue(env)).items[0]).toMatchObject({ state: 'completed' });
    await env.app.audiobookImports.idle();
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'completed',
      importError: null,
    });
    expect((await queue(env)).items).toEqual([]);
  });

  it('en échec ou disparu chez le client : hors de la file, la base suit', async () => {
    const { env, qbit } = await ready({});
    torrent(qbit, { progress: 0.4, state: 'error' });
    expect((await queue(env)).items).toEqual([]);
    await env.app.audiobookImports.idle();
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({ state: 'failed' });
  });

  it('import raté gardé ; disparu, en échec, retiré et importé hors de la file', async () => {
    const { env, qbit, row } = await ready({});
    torrent(qbit);
    const db = env.database.db;
    const set = (patch: Partial<typeof audiobookDownloads.$inferInsert>) =>
      db.update(audiobookDownloads).set(patch).where(eq(audiobookDownloads.id, row.id)).run();

    set({ importError: 'download_missing' });
    expect((await queue(env)).items).toEqual([]);
    set({ state: 'completed', importError: 'already_exists' });
    expect((await queue(env)).items[0]).toMatchObject({
      state: 'import_failed',
      progress: 100,
      importError: 'already_exists',
    });
    set({ state: 'failed', importError: null, error: 'client_failed' });
    expect((await queue(env)).items).toEqual([]);
    set({ state: 'imported', error: null, bookorbitBookId: 4 });
    expect((await queue(env)).items).toEqual([]);
  });

  it('import raté d’abord, puis le dernier téléchargement de chaque livre seulement', async () => {
    const { env, qbit, row } = await ready({});
    torrent(qbit, { progress: 0.2, state: 'downloading' });
    const { id: _id, createdAt: _c, updatedAt: _u, ...base } = row;
    const other = insertDownload(env.database.db, {
      ...base,
      asin: 'B00OTHER01',
      guid: 'other',
      release: 'Other book',
      downloadId: null,
      state: 'completed',
    });
    updateDownload(env.database.db, other.id, { importError: 'already_exists' });
    const items = (await queue(env)).items;
    expect(items.map((item) => item.id)).toEqual([other.id, row.id]);
    // Sans suivi du compte : pas de lien, titre tiré de la version.
    expect(items[0]).toMatchObject({ followId: null, title: 'Other book', series: null });
  });
});

describe('retrait', () => {
  it('retire du client avec les fichiers ; plus cherché par la recherche planifiée', async () => {
    const { env, qbit, row } = await ready({});
    torrent(qbit, { progress: 0.4, state: 'downloading' });
    qbit.on('POST /api/v2/torrents/delete', { text: '' });
    const response = await env.browser.post(removeUrl(row.id), {
      deleteFiles: true,
      search: false,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ searched: 0 });
    const [call] = qbit.callsTo('POST /api/v2/torrents/delete');
    expect(String(call?.raw)).toContain(`hashes=${HASH}`);
    expect(String(call?.raw)).toContain('deleteFiles=true');
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'failed',
      error: 'removed',
    });
    // Recherche planifiée : le tome retiré n'est plus cherché ; sur demande, si.
    expect(missingBooks(env.app, null, Date.now(), { due: true })).toEqual([]);
    expect(missingBooks(env.app, null, Date.now(), { due: false })).toHaveLength(1);
    // Journal : titre du tome, version et choix.
    expect(
      env.database.db.select().from(auditLog).where(eq(auditLog.action, 'audiobook.remove')).all(),
    ).toEqual([
      expect.objectContaining({
        targetId: BOOK_ASIN,
        targetLabel: 'The Way of Kings',
        service: 'qbittorrent',
        success: true,
      }),
    ]);
  });

  it('supprimé du client hors de Hubarr (#582) : en échec, plus cherché par la recherche planifiée', async () => {
    const { env, qbit } = await ready({});
    qbit.on('GET /api/v2/torrents/info', { body: [] });
    expect((await queue(env)).items).toEqual([]);
    await env.app.audiobookImports.idle();
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'failed',
      error: 'missing',
      importError: 'download_missing',
    });
    expect(missingBooks(env.app, null, Date.now(), { due: true })).toEqual([]);
    expect(missingBooks(env.app, null, Date.now(), { due: false })).toHaveLength(1);
  });

  it('retirer et chercher une autre version : version écartée, tome mis en recherche', async () => {
    const { env, qbit, row } = await ready({});
    // Sans BookOrbit : présence des tomes tirée des seuls téléchargements.
    withoutImport(env);
    applyServicePatch(env.database.db, 'bookorbit', { url: '', apiKey: '' });
    torrent(qbit, { progress: 0.4, state: 'downloading' });
    qbit.on('POST /api/v2/torrents/delete', { text: '' });
    const response = await env.browser.post(removeUrl(row.id), {
      deleteFiles: false,
      search: true,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ searched: 1 });
    expect(String(qbit.callsTo('POST /api/v2/torrents/delete')[0]?.raw)).toContain(
      'deleteFiles=false',
    );
    await env.app.audiobookSearch.idle();
    const rejected = rejectedReleases(env.database.db, { market: 'us', asin: BOOK_ASIN });
    expect([...rejected]).toEqual(['best']);
    const release = (guid: string, score: number) => ({
      guid,
      title: guid,
      indexerId: 1,
      indexer: 'Audio',
      protocol: 'torrent',
      size: 1,
      ageHours: 1,
      seeders: 5,
      leechers: 0,
      format: null,
      language: null,
      authorMatch: true,
      unabridged: false,
      score,
      rejections: [],
      excludedWord: null,
    });
    expect(pickRelease([release('best', 90), release('next', 70)], rejected)).toEqual({
      release: release('next', 70),
    });
  });

  it('élément inconnu ou déjà retiré : 404 ; import en cours : 409', async () => {
    const { env, qbit, row } = await ready({});
    torrent(qbit);
    expect(
      (await env.browser.post(removeUrl(row.id + 1), { deleteFiles: false, search: false }))
        .statusCode,
    ).toBe(404);
    env.database.db
      .update(audiobookDownloads)
      .set({ state: 'importing' })
      .where(eq(audiobookDownloads.id, row.id))
      .run();
    const response = await env.browser.post(removeUrl(row.id), {
      deleteFiles: false,
      search: false,
    });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ message: 'audiobooks.queue.importing' });
  });
});

describe('droits', () => {
  it('lecture de Prowlarr et du client : file lisible, retrait refusé sans écriture', async () => {
    const { env, qbit, row } = await ready({}, {}, 'qbittorrent', {
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'read', qbittorrent: 'read' },
    });
    torrent(qbit, { progress: 0.4, state: 'downloading' });
    const body = await queue(env);
    expect(body.canSearch).toBe(false);
    expect(body.items).toHaveLength(1);
    const response = await env.browser.post(removeUrl(row.id), {
      deleteFiles: false,
      search: false,
    });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ service: 'qbittorrent' });
  });

  it('écriture sur le client sans Prowlarr en écriture : retrait permis, recherche refusée', async () => {
    const { env, qbit, row } = await ready({}, {}, 'qbittorrent', {
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'read', qbittorrent: 'write' },
    });
    torrent(qbit, { progress: 0.4, state: 'downloading' });
    qbit.on('POST /api/v2/torrents/delete', { text: '' });
    expect(
      (await env.browser.post(removeUrl(row.id), { deleteFiles: false, search: true })).statusCode,
    ).toBe(403);
    expect(
      (await env.browser.post(removeUrl(row.id), { deleteFiles: false, search: false })).statusCode,
    ).toBe(200);
  });

  it('sans lecture de Prowlarr : 403, onglet masqué', async () => {
    const { env } = await ready({}, {}, 'qbittorrent', {
      role: 'user',
      permissions: { audible: 'read', qbittorrent: 'read' },
    });
    expect((await env.browser.get(QUEUE_URL)).statusCode).toBe(403);
    const follows = await env.browser.get('/api/audible');
    expect(follows.json()).toMatchObject({ audiobooksQueue: false });
  });
});
