// SPDX-License-Identifier: AGPL-3.0-or-later
// « Recherche automatique » d'un tome à la demande (#628) : meilleure version
// acceptée envoyée au client (même choix que #512), au nom du compte, même si
// le tome a déjà un téléchargement ; aucune version (acceptable) : rien
// d'envoyé ni de consigné ; versions écartées depuis la file exclues ;
// calendrier des essais effacé après un envoi ; journal ; droits et CSRF.

import { audiobookAutoSearchResponseSchema } from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { auditLog, audiobookDownloads } from '../../../src/db/schema';
import { insertDownload } from '../../../src/modules/audiobooks/download-store';
import { findSearch, recordSearchFailure } from '../../../src/modules/audiobooks/search-store';
import { TestBrowser } from '../../helpers';
import type { ProwlarrEnv } from '../prowlarr/prowlarr-env';
import { BOOK_ASIN, audiobooksEnv, autoSearchUrl, configure } from './audiobooks-env';

const NZB = '<?xml version="1.0"?>\n<nzb xmlns="http://www.newzbin.com/DTD/2003/nzb"></nzb>';
const GOOD = {
  guid: 'nzb',
  title: 'Brandon Sanderson - The Way of Kings (Book 1) m4b',
  size: 900_000_000,
  indexerId: 1,
  indexer: 'Audio',
  seeders: null,
  protocol: 'usenet',
  downloadUrl: 'http://prowlarr.local:9696/1/download?apikey=prowlarr-key&link=abc',
};
/** Titre seul, sans auteur : acceptée mais sous le score minimal. */
const WEAK = { ...GOOD, guid: 'weak', title: 'The Way of Kings mp3' };

let env: ProwlarrEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

/** Chaîne prête sur SABnzbd. */
async function ready(
  releases: Record<string, unknown>[] = [GOOD],
  options: Parameters<typeof audiobooksEnv>[0] = {},
) {
  const opened = await audiobooksEnv(options);
  env = opened.env;
  configure(env.database, 'sabnzbd');
  env.prowlarr.on('GET', '/api/v1/search', releases);
  env.prowlarr.onCall('GET', '/1/download', () => ({
    status: 200,
    raw: NZB,
    headers: { 'content-type': 'application/x-nzb' },
  }));
  opened.sab.on('POST', '/api', { status: true, nzo_ids: ['SABnzbd_nzo_manual'] });
  return { ...opened, env };
}

const downloads = (current: ProwlarrEnv) =>
  current.database.db.select().from(audiobookDownloads).all();
const audits = (current: ProwlarrEnv) =>
  current.database.db
    .select()
    .from(auditLog)
    .where(eq(auditLog.action, 'audiobook.download'))
    .all();

describe('recherche automatique d’un tome', () => {
  it('meilleure version acceptée envoyée au nom du compte, journal, essais effacés', async () => {
    const { env, followId, userId } = await ready([WEAK, GOOD]);
    recordSearchFailure(env.database.db, { market: 'us', asin: BOOK_ASIN }, 'no_result', 0);

    const response = await env.browser.post(autoSearchUrl(followId));
    expect(response.statusCode).toBe(200);
    const body = audiobookAutoSearchResponseSchema.parse(response.json());
    expect(body).toMatchObject({
      result: 'sent',
      download: { state: 'downloading', client: 'sabnzbd', release: GOOD.title },
    });
    expect(response.body).not.toContain('apikey');
    expect(downloads(env)).toEqual([
      expect.objectContaining({ guid: 'nzb', userId, downloadId: 'SABnzbd_nzo_manual' }),
    ]);
    expect(findSearch(env.database.db, 'us', BOOK_ASIN)).toBeNull();
    expect(audits(env)).toEqual([
      expect.objectContaining({ targetId: BOOK_ASIN, service: 'sabnzbd', success: true }),
    ]);
  });

  it('tome déjà en téléchargement : cherché quand même', async () => {
    const { env, followId, userId } = await ready();
    insertDownload(env.database.db, {
      asin: BOOK_ASIN,
      market: 'us',
      userId,
      guid: 'old',
      release: 'Old',
      indexerId: 1,
      indexer: 'Audio',
      protocol: 'usenet',
      size: 1,
      client: 'sabnzbd',
      category: 'audiobooks',
      downloadId: 'SABnzbd_nzo_old',
      state: 'downloading',
      error: null,
    });
    const response = await env.browser.post(autoSearchUrl(followId));
    expect(response.json()).toMatchObject({ result: 'sent' });
    expect(downloads(env).map((row) => row.guid)).toEqual(['old', 'nzb']);
  });

  it('aucune version, ou aucune acceptable : rien d’envoyé ni de consigné', async () => {
    const { env, followId } = await ready([]);
    let response = await env.browser.post(autoSearchUrl(followId));
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ result: 'no_result', download: null });

    env.prowlarr.on('GET', '/api/v1/search', [WEAK]);
    response = await env.browser.post(autoSearchUrl(followId));
    expect(response.json()).toEqual({ result: 'no_acceptable', download: null });
    expect(downloads(env)).toEqual([]);
    expect(findSearch(env.database.db, 'us', BOOK_ASIN)).toBeNull();
    expect(audits(env)).toEqual([]);
  });

  it('version écartée depuis la file : exclue', async () => {
    const { env, followId, userId } = await ready();
    insertDownload(env.database.db, {
      asin: BOOK_ASIN,
      market: 'us',
      userId,
      guid: 'nzb',
      release: GOOD.title,
      indexerId: 1,
      indexer: 'Audio',
      protocol: 'usenet',
      size: 1,
      client: 'sabnzbd',
      category: 'audiobooks',
      downloadId: null,
      state: 'failed',
      error: 'rejected',
    });
    const response = await env.browser.post(autoSearchUrl(followId));
    expect(response.json()).toEqual({ result: 'no_acceptable', download: null });
  });

  it('client qui refuse : erreur du client, échec consigné', async () => {
    const { env, followId, sab } = await ready();
    sab.on('POST', '/api', { status: false, error: 'nope' });
    const response = await env.browser.post(autoSearchUrl(followId));
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({
      service: 'sabnzbd',
      message: 'audiobooks.download_error.client_failed',
    });
    expect(downloads(env).map((row) => row.state)).toEqual(['failed']);
  });
});

describe('droits', () => {
  it('écriture sur le client exigée ; suivi d’un autre compte : 404', async () => {
    const { env, followId } = await ready([GOOD], {
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'write', sabnzbd: 'read' },
    });
    const response = await env.browser.post(autoSearchUrl(followId));
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ service: 'sabnzbd' });
    expect((await env.browser.post(autoSearchUrl(followId + 100))).statusCode).toBe(404);
    expect(env.prowlarr.callsTo('GET', '/api/v1/search')).toHaveLength(0);
  });

  it('écriture sur Prowlarr exigée', async () => {
    const { env, followId } = await ready([GOOD], {
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'read', sabnzbd: 'write' },
    });
    const response = await env.browser.post(autoSearchUrl(followId));
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ service: 'prowlarr' });
  });

  it('chaîne indisponible : 409', async () => {
    const { env, followId } = await ready();
    configure(env.database, 'deluge');
    expect((await env.browser.post(autoSearchUrl(followId))).statusCode).toBe(409);
  });

  it('sans jeton CSRF : refusé', async () => {
    const { env, followId } = await ready();
    const noCsrf = new TestBrowser(() => env.app);
    noCsrf.cookie = env.browser.cookie;
    expect((await noCsrf.post(autoSearchUrl(followId))).statusCode).toBe(403);
    expect(downloads(env)).toEqual([]);
  });
});
