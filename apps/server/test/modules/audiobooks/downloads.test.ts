// SPDX-License-Identifier: AGPL-3.0-or-later
// « Télécharger » une version (chaîne « Livres audio », #531) : la version de
// la dernière recherche est récupérée par Prowlarr (`.torrent`, magnet par
// redirection, `.nzb`) puis envoyée au client avec la catégorie du réglage ;
// identifiant du téléchargement gardé (hash, `nzo_id`), état sur le tome,
// échecs consignés, droits (écriture sur le client), journal d'activité.

import {
  audibleFollowsResponseSchema,
  audiobookDownloadSchema,
  audiobookSearchResponseSchema,
} from '@hubarr/shared';
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { auditLog, audiobookDownloads } from '../../../src/db/schema';
import type { ProwlarrEnv } from '../prowlarr/prowlarr-env';
import { fakeUpstream } from '../torrents/torrent-env';
import {
  audiobooksEnv,
  configure,
  downloadUrl,
  versionsUrl,
  withQbittorrent,
} from './audiobooks-env';

const INFO =
  'd6:lengthi1024e4:name8:book.m4b12:piece lengthi16384e6:pieces20:aaaaaaaaaaaaaaaaaaaae';
const TORRENT = `d8:announce10:http://t/a4:info${INFO}e`;
const INFO_HASH = createHash('sha1').update(INFO).digest('hex');
const MAGNET_HASH = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';
const PROWLARR_LINK = 'http://prowlarr.local:9696/1/download?apikey=prowlarr-key&link=abc';

let env: ProwlarrEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

function release(guid: string, overrides: Record<string, unknown> = {}) {
  return {
    guid,
    title: 'Brandon Sanderson - The Way of Kings (Book 1) m4b',
    size: 900_000_000,
    indexerId: 1,
    indexer: 'Audio',
    seeders: 30,
    protocol: 'torrent',
    downloadUrl: PROWLARR_LINK,
    ...overrides,
  };
}

/** Chaîne prête sur qBittorrent, recherche faite (liens gardés). */
async function searched(
  releases: Record<string, unknown>[] = [release('best')],
  options: Parameters<typeof audiobooksEnv>[0] = {},
) {
  const opened = await audiobooksEnv(options);
  env = opened.env;
  withQbittorrent(env);
  configure(env.database, 'qbittorrent');
  env.prowlarr.on('GET', '/api/v1/search', releases);
  opened.qbit.on('POST /api/v2/torrents/add', { text: 'Ok.' });
  const response = await env.browser.get(versionsUrl(opened.followId));
  expect(response.statusCode).toBe(200);
  return { ...opened, env, search: audiobookSearchResponseSchema.parse(response.json()) };
}

function rows(current: ProwlarrEnv) {
  return current.database.db.select().from(audiobookDownloads).all();
}

describe('envoi d’un torrent', () => {
  it('`.torrent` par Prowlarr, hash calculé, catégorie, état sur le tome, journal', async () => {
    const { env, qbit, followId, search } = await searched();
    expect(search).toMatchObject({ client: 'qbittorrent', canDownload: true });
    env.prowlarr.onCall('GET', '/1/download', () => ({
      status: 200,
      raw: TORRENT,
      headers: {
        'content-type': 'application/x-bittorrent',
        'content-disposition': 'attachment; filename="Way of Kings.torrent"',
      },
    }));

    const response = await env.browser.post(downloadUrl(followId), { guid: 'best' });
    expect(response.statusCode).toBe(200);
    const body = audiobookDownloadSchema.parse(response.json());
    expect(body).toMatchObject({ state: 'downloading', client: 'qbittorrent', error: null });
    // Ni hash, ni lien, ni clé de Prowlarr renvoyés au navigateur.
    expect(response.body).not.toContain(INFO_HASH);
    expect(response.body).not.toContain('apikey');

    // Le lien est demandé à l'URL configurée de Prowlarr, avec ses paramètres.
    const [fetch] = env.prowlarr.callsTo('GET', '/1/download');
    expect(fetch?.query.get('link')).toBe('abc');
    const [add] = qbit.callsTo('POST /api/v2/torrents/add');
    expect(add?.raw).toContain('name="category"');
    expect(add?.raw).toContain('audiobooks');
    expect(add?.raw).toContain('filename="Way of Kings.torrent"');
    expect(rows(env)).toEqual([
      expect.objectContaining({
        asin: 'B003P2WO5E',
        market: 'us',
        guid: 'best',
        client: 'qbittorrent',
        category: 'audiobooks',
        downloadId: INFO_HASH,
        state: 'downloading',
      }),
    ]);

    const follows = audibleFollowsResponseSchema.parse(
      (await env.browser.get('/api/audible')).json(),
    );
    expect(follows.follows[0]?.books[0]?.download).toMatchObject({
      state: 'downloading',
      release: 'Brandon Sanderson - The Way of Kings (Book 1) m4b',
    });
    const entry = env.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'audiobook.download'))
      .get();
    expect(entry).toMatchObject({
      targetId: 'B003P2WO5E',
      targetLabel: 'The Way of Kings',
      success: true,
    });
  });

  it('même version déjà en téléchargement : pas de second envoi', async () => {
    const { env, qbit, followId } = await searched();
    env.prowlarr.onCall('GET', '/1/download', () => ({ status: 200, raw: TORRENT }));
    const first = await env.browser.post(downloadUrl(followId), { guid: 'best' });
    const second = await env.browser.post(downloadUrl(followId), { guid: 'best' });
    expect(second.json()).toEqual(first.json());
    expect(qbit.callsTo('POST /api/v2/torrents/add')).toHaveLength(1);
    expect(rows(env)).toHaveLength(1);
  });

  it('redirection de Prowlarr vers un magnet : envoyé tel quel', async () => {
    const { env, qbit, followId } = await searched();
    const magnet = `magnet:?xt=urn:btih:${MAGNET_HASH}&dn=Way`;
    env.prowlarr.onCall('GET', '/1/download', () => ({
      status: 301,
      raw: '',
      headers: { location: magnet },
    }));
    expect((await env.browser.post(downloadUrl(followId), { guid: 'best' })).statusCode).toBe(200);
    const [add] = qbit.callsTo('POST /api/v2/torrents/add');
    expect(add?.body).toMatchObject({ urls: magnet, category: 'audiobooks' });
    expect(rows(env)[0]?.downloadId).toBe(MAGNET_HASH);
  });

  it('version avec un magnet seul : rien à demander à Prowlarr', async () => {
    const magnet = `magnet:?xt=urn:btih:${MAGNET_HASH}`;
    const { env, qbit, followId } = await searched([
      release('magnet', { downloadUrl: null, magnetUrl: magnet }),
    ]);
    expect((await env.browser.post(downloadUrl(followId), { guid: 'magnet' })).statusCode).toBe(
      200,
    );
    expect(env.prowlarr.callsTo('GET', '/1/download')).toHaveLength(0);
    expect(qbit.callsTo('POST /api/v2/torrents/add')[0]?.body).toMatchObject({ urls: magnet });
  });

  it('redirection vers l’indexeur : fichier suivi, sans la clé de Prowlarr', async () => {
    const { env, followId } = await searched();
    const indexer = fakeUpstream(env.agent, 'http://indexer.test');
    indexer.on('GET /t/42.torrent', { text: TORRENT });
    env.prowlarr.onCall('GET', '/1/download', () => ({
      status: 302,
      raw: '',
      headers: { location: 'http://indexer.test/t/42.torrent?passkey=p' },
    }));
    expect((await env.browser.post(downloadUrl(followId), { guid: 'best' })).statusCode).toBe(200);
    const [call] = indexer.callsTo('GET /t/42.torrent');
    expect(call?.query.get('passkey')).toBe('p');
    expect(call?.headers['x-api-key']).toBeUndefined();
    expect(rows(env)[0]?.downloadId).toBe(INFO_HASH);
  });
});

describe('envoi usenet', () => {
  it('`.nzb` par Prowlarr, `nzo_id` de SABnzbd gardé', async () => {
    const opened = await audiobooksEnv();
    env = opened.env;
    configure(env.database, 'sabnzbd');
    env.prowlarr.on('GET', '/api/v1/search', [
      release('nzb', { protocol: 'usenet', seeders: null }),
    ]);
    env.prowlarr.onCall('GET', '/1/download', () => ({
      status: 200,
      raw: '<?xml version="1.0"?>\n<nzb xmlns="http://www.newzbin.com/DTD/2003/nzb"></nzb>',
      headers: { 'content-type': 'application/x-nzb' },
    }));
    opened.sab.on('POST', '/api', { status: true, nzo_ids: ['SABnzbd_nzo_abc'] });
    const search = audiobookSearchResponseSchema.parse(
      (await env.browser.get(versionsUrl(opened.followId))).json(),
    );
    expect(search.releases[0]?.rejections).toEqual([]);
    const response = await env.browser.post(downloadUrl(opened.followId), { guid: 'nzb' });
    expect(response.statusCode).toBe(200);
    const [add] = opened.sab.callsTo('POST', '/api');
    expect(add?.query.get('mode')).toBe('addfile');
    expect(add?.query.get('cat')).toBe('audiobooks');
    expect(rows(env)[0]).toMatchObject({ client: 'sabnzbd', downloadId: 'SABnzbd_nzo_abc' });
  });

  it('fichier qui n’est pas un NZB : échec `invalid_release`', async () => {
    const opened = await audiobooksEnv();
    env = opened.env;
    configure(env.database, 'sabnzbd');
    env.prowlarr.on('GET', '/api/v1/search', [release('nzb', { protocol: 'usenet' })]);
    env.prowlarr.onCall('GET', '/1/download', () => ({ status: 200, raw: '<html>login</html>' }));
    await env.browser.get(versionsUrl(opened.followId));
    const response = await env.browser.post(downloadUrl(opened.followId), { guid: 'nzb' });
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({
      message: 'audiobooks.download_error.invalid_release',
    });
    expect(opened.sab.callsTo('POST', '/api')).toHaveLength(0);
  });
});

describe('échecs', () => {
  it('sans recherche préalable (ou version inconnue) : 404 `expired`', async () => {
    const { env, followId } = await searched();
    const response = await env.browser.post(downloadUrl(followId), { guid: 'autre' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ message: 'audiobooks.download_error.expired' });
    expect(rows(env)).toEqual([]);
  });

  it('version usenet pour qBittorrent : 409 `protocol`', async () => {
    const { env, followId, search } = await searched([
      release('nzb', { protocol: 'usenet', seeders: null }),
    ]);
    expect(search.releases[0]?.rejections).toContain('protocol');
    const response = await env.browser.post(downloadUrl(followId), { guid: 'nzb' });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ message: 'audiobooks.download_error.protocol' });
  });

  it('Prowlarr ne fournit pas le fichier : 502 `fetch_failed`, échec consigné et affiché', async () => {
    const { env, qbit, followId } = await searched();
    env.prowlarr.on('GET', '/1/download', { message: 'indexer down' }, 500);
    const response = await env.browser.post(downloadUrl(followId), { guid: 'best' });
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({
      service: 'prowlarr',
      message: 'audiobooks.download_error.fetch_failed',
    });
    expect(qbit.callsTo('POST /api/v2/torrents/add')).toHaveLength(0);
    expect(rows(env)[0]).toMatchObject({
      state: 'failed',
      error: 'fetch_failed',
      downloadId: null,
    });
    const follows = audibleFollowsResponseSchema.parse(
      (await env.browser.get('/api/audible')).json(),
    );
    expect(follows.follows[0]?.books[0]?.download).toMatchObject({
      state: 'failed',
      error: 'fetch_failed',
    });
  });

  it('« Effacer l’échec » (#582) : échecs supprimés, tome sans téléchargement, journal', async () => {
    const { env, followId } = await searched();
    env.prowlarr.on('GET', '/1/download', { message: 'indexer down' }, 500);
    expect((await env.browser.post(downloadUrl(followId), { guid: 'best' })).statusCode).toBe(502);
    const dismissUrl = downloadUrl(followId).replace(/telecharger$/, 'effacer-echec');
    const response = await env.browser.post(dismissUrl, {});
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ dismissed: true });
    expect(rows(env)).toEqual([]);
    const follows = audibleFollowsResponseSchema.parse(
      (await env.browser.get('/api/audible')).json(),
    );
    expect(follows.follows[0]?.books[0]?.download).toBeNull();
    expect(
      env.database.db.select().from(auditLog).where(eq(auditLog.action, 'audiobook.dismiss')).all(),
    ).toEqual([expect.objectContaining({ success: true, service: 'qbittorrent' })]);
    // Plus rien à effacer.
    expect((await env.browser.post(dismissUrl, {})).json()).toEqual({ dismissed: false });
  });

  it('fichier illisible : `invalid_release` ; client qui refuse : `client_failed`', async () => {
    const { env, qbit, followId } = await searched();
    env.prowlarr.onCall('GET', '/1/download', () => ({ status: 200, raw: '<html>x</html>' }));
    let response = await env.browser.post(downloadUrl(followId), { guid: 'best' });
    expect(response.json()).toMatchObject({ message: 'audiobooks.download_error.invalid_release' });

    env.prowlarr.onCall('GET', '/1/download', () => ({ status: 200, raw: TORRENT }));
    qbit.on('POST /api/v2/torrents/add', { text: 'Fails.' });
    response = await env.browser.post(downloadUrl(followId), { guid: 'best' });
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({
      service: 'qbittorrent',
      message: 'audiobooks.download_error.client_failed',
    });
    expect(rows(env).map((row) => row.error)).toEqual(['invalid_release', 'client_failed']);
  });
});

describe('droits', () => {
  it('lecture seule sur le client : bouton masqué, envoi refusé (403)', async () => {
    const { env, followId, search } = await searched([release('best')], {
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'write', qbittorrent: 'read' },
    });
    expect(search.canDownload).toBe(false);
    const response = await env.browser.post(downloadUrl(followId), { guid: 'best' });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ service: 'qbittorrent' });
    const dismissUrl = downloadUrl(followId).replace(/telecharger$/, 'effacer-echec');
    expect((await env.browser.post(dismissUrl, {})).statusCode).toBe(403);
  });

  it('écriture sur Prowlarr et sur le client : envoi permis à un compte', async () => {
    const { env, followId, search } = await searched([release('best')], {
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'write', qbittorrent: 'write' },
    });
    expect(search.canDownload).toBe(true);
    env.prowlarr.onCall('GET', '/1/download', () => ({ status: 200, raw: TORRENT }));
    expect((await env.browser.post(downloadUrl(followId), { guid: 'best' })).statusCode).toBe(200);
  });

  it('chaîne indisponible : 409 ; suivi d’un autre compte : 404', async () => {
    const { env, followId } = await searched();
    expect((await env.browser.post(downloadUrl(followId + 1), { guid: 'best' })).statusCode).toBe(
      404,
    );
    configure(env.database, 'deluge');
    expect((await env.browser.post(downloadUrl(followId), { guid: 'best' })).statusCode).toBe(409);
  });
});
