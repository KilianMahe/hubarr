// SPDX-License-Identifier: AGPL-3.0-or-later
// Recherche et téléchargement automatiques des tomes Audible suivis (#512) :
// calendrier des nouveaux essais et choix de la version (fonctions pures),
// passage de la tâche (tome suivi, sorti et absent cherché, meilleure version
// envoyée au client sous le compte système, notifications), doublons évités
// (téléchargement en cours, tome non suivi ou à venir), essai sans version
// consigné et non refait avant son heure, Prowlarr injoignable, tâche
// désactivée, droits du compte qui suit, statuts de la page et « Chercher les
// manquants ».

import {
  AUDIOBOOK_AUTO_MIN_SCORE,
  audibleFollowsResponseSchema,
  audibleMissingSearchResponseSchema,
  type AudiobookRelease,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { audibleBook, auditLog, audiobookDownloads } from '../../../src/db/schema';
import { AudiobookAutoSearch, pickRelease } from '../../../src/modules/audiobooks/auto-search';
import { insertDownload } from '../../../src/modules/audiobooks/download-store';
import {
  SEARCH_RETRY_FIRST_MS,
  SEARCH_RETRY_NEXT_MS,
  findSearch,
  nextAttemptAfter,
  recordSearchFailure,
} from '../../../src/modules/audiobooks/search-store';
import { TestBrowser } from '../../helpers';
import type { ProwlarrEnv } from '../prowlarr/prowlarr-env';
import { BOOK_ASIN, audiobooksEnv, configure } from './audiobooks-env';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const NZB = '<?xml version="1.0"?>\n<nzb xmlns="http://www.newzbin.com/DTD/2003/nzb"></nzb>';

describe('calendrier des nouveaux essais', () => {
  it('6 h après le premier essai, puis 24 h, plus rien après 30 jours', () => {
    const first = 1_000_000;
    expect(nextAttemptAfter(1, first, first)).toBe(first + SEARCH_RETRY_FIRST_MS);
    expect(nextAttemptAfter(2, first, first + 6 * HOUR)).toBe(
      first + 6 * HOUR + SEARCH_RETRY_NEXT_MS,
    );
    expect(nextAttemptAfter(5, first, first + 29 * DAY)).toBe(first + 30 * DAY);
    expect(nextAttemptAfter(6, first, first + 29 * DAY + HOUR)).toBeNull();
  });
});

describe('choix de la version', () => {
  const ranked = (score: number, rejections: AudiobookRelease['rejections'] = []) =>
    ({ guid: String(score), score, rejections }) as unknown as AudiobookRelease;

  it('meilleure version sans rejet et de score suffisant', () => {
    expect(
      pickRelease([ranked(AUDIOBOOK_AUTO_MIN_SCORE), ranked(30), ranked(95, ['language'])]),
    ).toEqual({ release: ranked(AUDIOBOOK_AUTO_MIN_SCORE) });
  });

  it('aucune version, ou aucune assez bonne', () => {
    expect(pickRelease([])).toEqual({ reason: 'no_result' });
    expect(pickRelease([ranked(AUDIOBOOK_AUTO_MIN_SCORE - 1), ranked(90, ['title'])])).toEqual({
      reason: 'no_acceptable',
    });
  });
});

let env: ProwlarrEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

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

/** Chaîne prête sur SABnzbd ; recherche automatique sans pause entre deux tomes. */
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
  opened.sab.on('POST', '/api', { status: true, nzo_ids: ['SABnzbd_nzo_auto'] });
  const search = new AudiobookAutoSearch(env.app, { sleep: () => Promise.resolve() });
  const emit = vi.spyOn(env.app.notifications, 'emit');
  return { ...opened, env, search, emit };
}

const downloads = (current: ProwlarrEnv) =>
  current.database.db.select().from(audiobookDownloads).all();
const searches = (current: ProwlarrEnv) => current.prowlarr.callsTo('GET', '/api/v1/search');

async function follows(current: ProwlarrEnv) {
  return audibleFollowsResponseSchema.parse((await current.browser.get('/api/audible')).json());
}

describe('passage de la tâche', () => {
  it('tome suivi, sorti et absent : meilleure version envoyée, notifiée, au journal', async () => {
    const { env, sab, search, emit } = await ready();
    expect(await search.tick(true)).toEqual({ processed: 1, failed: [] });

    expect(searches(env)[0]?.query.get('query')).toBe('The Way of Kings');
    const [add] = sab.callsTo('POST', '/api');
    expect(add?.query.get('mode')).toBe('addfile');
    expect(downloads(env)).toEqual([
      expect.objectContaining({
        asin: BOOK_ASIN,
        userId: null,
        guid: 'nzb',
        downloadId: 'SABnzbd_nzo_auto',
        state: 'downloading',
      }),
    ]);
    expect(emit).toHaveBeenCalledWith('audiobook_download_started', {
      key: `us:${BOOK_ASIN}:nzb`,
      values: { title: 'The Way of Kings', release: GOOD.title, client: 'SABnzbd' },
      path: '/audible',
    });
    const entry = env.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'audiobook.download'))
      .get();
    expect(entry).toMatchObject({ role: 'system', targetId: BOOK_ASIN, success: true });

    // Téléchargement en cours : pas de nouvelle recherche.
    await search.tick(true);
    expect(searches(env)).toHaveLength(1);
    expect((await follows(env)).follows[0]?.books[0]?.status).toBe('downloading');
  });

  it('aucune version acceptable : essai consigné, notifié une fois, refait à son heure', async () => {
    const { env, search, emit } = await ready([WEAK]);
    expect(await search.tick(true)).toEqual({ processed: 0, failed: [] });
    expect(downloads(env)).toEqual([]);
    const row = findSearch(env.database.db, 'us', BOOK_ASIN);
    expect(row).toMatchObject({ attempts: 1, reason: 'no_acceptable' });
    expect(row?.nextAttemptAt?.getTime()).toBe(
      (row?.lastAttemptAt.getTime() ?? 0) + SEARCH_RETRY_FIRST_MS,
    );
    expect(emit).toHaveBeenCalledWith(
      'audiobook_not_found',
      expect.objectContaining({
        values: {
          title: 'The Way of Kings',
          reason: 'No version good enough to download automatically.',
        },
      }),
    );

    // Avant le prochain essai : rien.
    await search.tick(true);
    expect(searches(env)).toHaveLength(1);

    const book = (await follows(env)).follows[0]?.books[0];
    expect(book?.status).toBe('not_found');
    expect(book?.autoSearch).toMatchObject({ attempts: 1, reason: 'no_acceptable' });

    // Heure venue : nouvel essai, sans nouvelle notification.
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + SEARCH_RETRY_FIRST_MS + 1 });
    try {
      emit.mockClear();
      await search.tick(true);
    } finally {
      vi.useRealTimers();
    }
    expect(searches(env)).toHaveLength(2);
    expect(findSearch(env.database.db, 'us', BOOK_ASIN)?.attempts).toBe(2);
    expect(emit).not.toHaveBeenCalledWith('audiobook_not_found', expect.anything());
  });

  it('version trouvée après un essai sans résultat : essai effacé', async () => {
    const { env, search } = await ready();
    recordSearchFailure(env.database.db, { market: 'us', asin: BOOK_ASIN }, 'no_result', 0);
    expect(await search.tick(true)).toEqual({ processed: 1, failed: [] });
    expect(findSearch(env.database.db, 'us', BOOK_ASIN)).toBeNull();
  });

  it('téléchargement en échec : le tome est cherché de nouveau', async () => {
    const { env, search, userId } = await ready();
    insertDownload(env.database.db, {
      asin: BOOK_ASIN,
      market: 'us',
      userId,
      guid: 'old',
      release: 'old',
      indexerId: 1,
      indexer: 'Audio',
      protocol: 'usenet',
      size: 1,
      client: 'sabnzbd',
      category: '',
      downloadId: null,
      state: 'failed',
      error: 'client_failed',
    });
    expect(await search.tick(true)).toEqual({ processed: 1, failed: [] });
  });

  it('tome non suivi, suivi inactif ou tome à venir : pas de recherche', async () => {
    const { env, search, followId } = await ready();
    const db = env.database.db;
    db.update(audibleBook).set({ monitored: false }).where(eq(audibleBook.asin, BOOK_ASIN)).run();
    await search.tick(true);
    db.update(audibleBook)
      .set({ monitored: true, releaseDate: '2099-01-01' })
      .where(eq(audibleBook.followId, followId))
      .run();
    await search.tick(true);
    expect(searches(env)).toHaveLength(0);
    expect((await follows(env)).follows[0]?.books[0]?.status).toBe('upcoming');
  });

  it('Prowlarr injoignable : passage arrêté, sans essai compté', async () => {
    const { env, search } = await ready();
    env.prowlarr.on('GET', '/api/v1/search', {}, 503);
    const outcome = await search.tick(true);
    expect(outcome).toEqual({ processed: 0, failed: ['Prowlarr'] });
    expect(findSearch(env.database.db, 'us', BOOK_ASIN)).toBeNull();
  });

  it('tâche désactivée : rien hors « Lancer » ; tome alors « manquant »', async () => {
    const { env, search } = await ready();
    expect((await follows(env)).follows[0]?.books[0]?.status).toBe('searching');
    env.app.tasks.save('audiobook_search', { enabled: false });
    expect(await search.tick()).toEqual({ processed: 0, failed: [] });
    expect(searches(env)).toHaveLength(0);
    expect((await follows(env)).follows[0]?.books[0]?.status).toBe('missing');
    expect(await search.tick(true)).toEqual({ processed: 1, failed: [] });
  });

  it('suivi d’un compte sans écriture sur le client : pas de recherche', async () => {
    const { env, search } = await ready([GOOD], {
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'write', sabnzbd: 'read' },
    });
    await search.tick(true);
    expect(searches(env)).toHaveLength(0);
    const body = await follows(env);
    expect(body.audiobooksDownload).toBe(false);
    expect(body.follows[0]?.books[0]?.status).toBe('missing');
  });
});

describe('« Chercher les manquants »', () => {
  const url = (followId: number) => `/api/audible/${String(followId)}/chercher-manquants`;

  it('relance un tome abandonné et le cherche aussitôt', async () => {
    const { env, followId } = await ready();
    const db = env.database.db;
    recordSearchFailure(db, { market: 'us', asin: BOOK_ASIN }, 'no_result', 0);
    recordSearchFailure(db, { market: 'us', asin: BOOK_ASIN }, 'no_result', 31 * DAY);
    expect(findSearch(db, 'us', BOOK_ASIN)?.nextAttemptAt).toBeNull();

    const response = await env.browser.post(url(followId));
    expect(response.statusCode).toBe(200);
    const body = audibleMissingSearchResponseSchema.parse(response.json());
    expect(body.queued).toBe(1);
    // Le passage part aussitôt : le tome peut déjà être en téléchargement.
    expect(['searching', 'downloading']).toContain(body.follows[0]?.books[0]?.status);

    await env.app.audiobookSearch.idle();
    expect(searches(env)).toHaveLength(1);
    expect(downloads(env)).toHaveLength(1);
    expect(findSearch(db, 'us', BOOK_ASIN)).toBeNull();
  });

  it('écriture sur le client exigée ; suivi d’un autre compte : 404', async () => {
    const { env, followId } = await ready([GOOD], {
      role: 'user',
      permissions: { audible: 'read', prowlarr: 'write', sabnzbd: 'read' },
    });
    expect((await env.browser.post(url(followId))).statusCode).toBe(403);
    expect((await env.browser.post(url(followId + 100))).statusCode).toBe(404);
    expect(searches(env)).toHaveLength(0);
  });

  it('sans jeton CSRF : refusé', async () => {
    const { env, followId } = await ready();
    const noCsrf = new TestBrowser(() => env.app);
    noCsrf.cookie = env.browser.cookie;
    expect((await noCsrf.post(url(followId))).statusCode).toBe(403);
  });
});
