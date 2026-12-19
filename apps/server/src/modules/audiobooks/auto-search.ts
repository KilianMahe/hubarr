// SPDX-License-Identifier: AGPL-3.0-or-later
// Recherche et téléchargement automatiques des tomes Audible suivis (#512).
//
// - Activation : la tâche planifiée `audiobook_search` (Réglages ›
//   Automatisation › Tâches), active par défaut, toutes les heures ; un passage
//   suit aussi chaque relevé Audible (un tome qui vient de sortir est cherché
//   aussitôt). « Lancer » et « Chercher les manquants » passent même tâche
//   désactivée. Rien n'est fait tant que la chaîne « Livres audio » n'est pas
//   réglée (`audiobooksConfigured`).
// - Tomes cherchés : suivis (le tome et son suivi), sortis, absents de
//   BookOrbit (même correspondance que le statut « présent » de #533) et sans
//   téléchargement de la chaîne, sauf un téléchargement en échec ; un
//   téléchargement retiré de la file sans nouvelle recherche (#539, motif
//   `removed`) n'est plus cherché que sur demande. Seuls les
//   suivis des comptes autorisés à télécharger (écriture sur Prowlarr et sur le
//   client de la chaîne) comptent. Au premier passage, tous les tomes manquants
//   sont donc cherchés (rattrapage). BookOrbit configuré mais illisible : pas
//   de passage, pour ne pas télécharger un livre déjà présent.
// - Au plus `AUTO_SEARCH_MAX_PER_PASS` tomes par passage, une pause entre deux
//   recherches pour ménager les indexeurs ; les suivants attendent le passage
//   d'après.
// - Choix : la meilleure version sans motif de rejet et de score au moins
//   `AUDIOBOOK_AUTO_MIN_SCORE` (classement de #510), hors des versions
//   écartées depuis la file (#539, motif `rejected`), envoyée par le même
//   chemin que « Télécharger » (#531), sous le compte système (journal).
//   Sinon, l'essai est consigné (`search-store.ts`) et le tome repassera
//   selon le calendrier des nouveaux essais.
// - Prowlarr injoignable ou sans indexeur du tag : passage arrêté, sans
//   compter d'essai.
// - Notifications : `audiobook_download_started` à chaque envoi,
//   `audiobook_not_found` au premier essai sans version acceptable d'un tome.
// - À la demande (#628, « Recherche automatique » d'un tome) : `searchBookNow`,
//   même choix de version, au nom du compte et hors des passages.

import {
  AUDIOBOOK_AUTO_MIN_SCORE,
  SERVICE_SETTINGS,
  audibleBookState,
  audibleSequenceKey,
  type AccessSubject,
  type AudiobookAutoSearchResponse,
  type AudiobookRelease,
  type AudiobookSearchFailure,
} from '@hubarr/shared';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { DbExecutor } from '../../db/client';
import { audiobookDownloads, users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import { isUpstreamError } from '../../integrations/http';
import { translator } from '../../i18n/translator';
import type { PresenceIndex } from '../audible/bookorbit-presence';
import { AUDIBLE_PAGE_PATH, localDay } from '../audible/service';
import { booksOf, listFollowRows, type FollowRow } from '../audible/store';
import type { KnownBook } from '../audible/sync';
import { isServiceConfigured } from '../services/config';
import { readResolvedPreferences } from '../settings/preferences';
import type { TaskOutcome } from '../tasks/scheduler';
import { readUserPermissions } from '../users/users';
import { bookKey, latestDownloads } from './download-store';
import { downloadRelease, searchKey } from './downloads';
import type { AudiobookTarget } from './ranking';
import { clearSearches, recordSearchFailure, searchesOf } from './search-store';
import { audiobookDownloadAllowed, audiobooksConfigured, searchAudiobook } from './service';

/** Tâche planifiée qui porte l'activation (#512). */
export const AUDIOBOOK_SEARCH_TASK = 'audiobook_search' as const;
/** Tomes cherchés au plus par passage. */
export const AUTO_SEARCH_MAX_PER_PASS = 10;
/** Pause entre deux recherches d'un passage. */
export const AUTO_SEARCH_PAUSE_MS = 2_000;

/** Tome à chercher, avec le suivi qui donne son contexte. */
export interface AutoCandidate {
  market: string;
  asin: string;
  title: string;
  sequence: string | null;
  authors: string;
  followId: number;
}

/** Livre désigné (marché, ASIN). */
export interface BookRef {
  market: string;
  asin: string;
}

/**
 * Meilleure version pour un envoi automatique : la première version classée
 * sans rejet et de score suffisant ; sinon le motif de l'essai sans envoi.
 */
export function pickRelease(
  releases: readonly AudiobookRelease[],
  excluded: ReadonlySet<string> = new Set(),
):
  | { release: AudiobookRelease }
  | { reason: Extract<AudiobookSearchFailure, 'no_result' | 'no_acceptable'> } {
  if (releases.length === 0) return { reason: 'no_result' };
  const release = releases.find(
    (item) =>
      item.rejections.length === 0 &&
      item.score >= AUDIOBOOK_AUTO_MIN_SCORE &&
      !excluded.has(item.guid),
  );
  return release === undefined ? { reason: 'no_acceptable' } : { release };
}

/** Versions d'un livre écartées depuis la file (#539, motif `rejected`). */
export function rejectedReleases(db: DbExecutor, book: BookRef): Set<string> {
  return new Set(
    db
      .select({ guid: audiobookDownloads.guid })
      .from(audiobookDownloads)
      .where(
        and(
          eq(audiobookDownloads.market, book.market),
          eq(audiobookDownloads.asin, book.asin),
          eq(audiobookDownloads.error, 'rejected'),
        ),
      )
      .all()
      .map((row) => row.guid),
  );
}

/**
 * Recherche automatique d'un tome à la demande (#628) : recherche Prowlarr,
 * puis envoi au client de la meilleure version acceptée (`pickRelease`,
 * versions écartées depuis la file exclues), au nom du compte. Faite même si
 * le tome est présent ou en téléchargement, hors de la file des passages et
 * sans consigner d'essai ; un envoi efface le calendrier des essais du tome.
 * Les liens restent sous la clé de recherche du compte : « Télécharger »
 * depuis la recherche interactive réutilise la même recherche.
 */
export async function searchBookNow(
  app: FastifyInstance,
  input: BookRef & AudiobookTarget & { userId: number },
): Promise<AudiobookAutoSearchResponse> {
  const linksKey = searchKey(input.userId, input.market, input.asin);
  const { releases } = await searchAudiobook(app, input, linksKey);
  const picked = pickRelease(releases, rejectedReleases(app.db, input));
  if ('reason' in picked) return { result: picked.reason, download: null };
  const download = await downloadRelease(app, {
    userId: input.userId,
    market: input.market,
    asin: input.asin,
    guid: picked.release.guid,
    linksKey,
  });
  clearSearches(app.db, [input]);
  return { result: 'sent', download };
}

/** Rôle et droits d'un compte, relus à chaque passage. */
function subjectOf(db: DbExecutor, userId: number): AccessSubject | null {
  const user = db.select({ role: users.role }).from(users).where(eq(users.id, userId)).get();
  if (user === undefined) return null;
  return {
    role: user.role,
    permissions: user.role === 'admin' ? {} : readUserPermissions(db, userId),
  };
}

/** Recherche automatique en service : tâche active et chaîne réglée. */
export function autoSearchActive(app: FastifyInstance): boolean {
  return app.tasks.config(AUDIOBOOK_SEARCH_TASK).enabled && audiobooksConfigured(app);
}

/**
 * Index de la bibliothèque BookOrbit pour la présence des tomes : `null` si
 * BookOrbit n'est pas configuré (seuls les téléchargements comptent),
 * `undefined` s'il est configuré mais illisible (aucune recherche).
 */
export async function presenceFor(app: FastifyInstance): Promise<PresenceIndex | null | undefined> {
  if (!isServiceConfigured(app.db, 'bookorbit')) return null;
  return (await app.audible.presence.index()) ?? undefined;
}

/**
 * Tomes manquants à chercher, du plus ancien suivi au plus récent et par
 * numéro. `followId` : ceux d'un seul suivi ; `due` : seulement ceux dont le
 * prochain essai est arrivé (sinon, tous les manquants, même abandonnés).
 */
export function missingBooks(
  app: FastifyInstance,
  index: PresenceIndex | null,
  now: number,
  options: { followId?: number | undefined; due: boolean },
): AutoCandidate[] {
  const db = app.db;
  const today = localDay(now);
  const allowed = new Map<number, boolean>();
  const canDownload = (userId: number) => {
    let value = allowed.get(userId);
    if (value === undefined) {
      value = audiobookDownloadAllowed(app, subjectOf(db, userId));
      allowed.set(userId, value);
    }
    return value;
  };
  const follows = listFollowRows(db)
    .filter((row) => row.monitored && canDownload(row.userId))
    .filter((row) => options.followId === undefined || row.id === options.followId)
    // Une série d'abord : son titre et le numéro du tome guident la recherche.
    .sort((a, b) => Number(a.kind !== 'series') - Number(b.kind !== 'series') || a.id - b.id);
  const books = booksOf(
    db,
    follows.map((row) => row.id),
  );
  const all = follows.flatMap((row) =>
    (books.get(row.id) ?? []).map((book) => ({ market: row.market, asin: book.asin })),
  );
  const latest = latestDownloads(db, all);
  const searches = searchesOf(db, all);
  const seen = new Set<string>();
  const out: AutoCandidate[] = [];
  for (const follow of follows) {
    const list = books.get(follow.id) ?? [];
    const matches =
      index === null ? null : index.matchAll(list.map((book) => target(follow, book)));
    const missing = list.filter((book, position) => {
      const key = bookKey(follow.market, book.asin);
      if (seen.has(key) || !book.monitored) return false;
      if (audibleBookState(book.releaseDate, today) !== 'released') return false;
      if (matches?.[position] != null) return false;
      const download = latest.get(key);
      if (download !== undefined && download.state !== 'failed') return false;
      // Retiré de la file sans nouvelle recherche (#539), ou supprimé du client
      // (#582) : sur demande seulement.
      if (options.due && (download?.error === 'removed' || download?.error === 'missing')) {
        return false;
      }
      const search = searches.get(key);
      if (
        options.due &&
        search !== undefined &&
        (search.nextAttemptAt === null || search.nextAttemptAt.getTime() > now)
      ) {
        return false;
      }
      return true;
    });
    for (const book of missing.sort(
      (a, b) => audibleSequenceKey(a.sequence) - audibleSequenceKey(b.sequence),
    )) {
      seen.add(bookKey(follow.market, book.asin));
      out.push({
        market: follow.market,
        asin: book.asin,
        title: book.title,
        sequence: book.sequence,
        authors: book.authors === '' ? follow.authors : book.authors,
        followId: follow.id,
      });
    }
  }
  return out;
}

/** Tome d'un suivi pour la correspondance BookOrbit (mêmes règles que la page). */
function target(follow: FollowRow, book: KnownBook) {
  return {
    asin: book.asin,
    title: book.title,
    authors: follow.authors,
    series:
      follow.kind === 'series' && book.sequence !== null
        ? { name: follow.title, sequence: book.sequence }
        : null,
  };
}

/** Passage arrêté : Prowlarr injoignable, ou chaîne plus prête. */
class PassAborted extends Error {
  constructor(readonly service: string) {
    super(service);
  }
}

export type Sleep = (ms: number) => Promise<void>;

export class AudiobookAutoSearch {
  readonly #app: FastifyInstance;
  readonly #sleep: Sleep;
  #running: Promise<TaskOutcome> | null = null;
  #queue: Promise<unknown> = Promise.resolve();
  /** Passages lancés et pas encore finis (en attente compris). */
  #pending = 0;

  constructor(app: FastifyInstance, options: { sleep?: Sleep } = {}) {
    this.#app = app;
    this.#sleep =
      options.sleep ??
      ((ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms).unref();
        }));
  }

  async idle(): Promise<void> {
    await this.#queue.catch(() => undefined);
  }

  /** Un passage est en cours ou attend son tour (relecture rapprochée de la page). */
  get searching(): boolean {
    return this.#pending > 0;
  }

  /**
   * Passage complet ; un passage complet en cours est réutilisé. `force` :
   * passage de la tâche (planifié ou « Lancer »), fait même tâche désactivée.
   */
  tick(force = false): Promise<TaskOutcome> {
    if (this.#running !== null) return this.#running;
    const run = this.#exclusive(() => this.#pass(force, null)).finally(() => {
      this.#running = null;
    });
    this.#running = run;
    return run;
  }

  /**
   * « Chercher les manquants » d'un suivi : efface le calendrier des essais de
   * ses tomes manquants et les cherche aussitôt (après le passage en cours),
   * même tâche désactivée. Renvoie le nombre de tomes mis en recherche.
   */
  async searchFollow(followId: number): Promise<number> {
    return this.#searchNow({ followId });
  }

  /**
   * Cherche aussitôt ces tomes s'ils sont suivis et manquants (« Retirer et
   * chercher une autre version » de la file, #539), même tâche désactivée.
   * Renvoie le nombre de tomes mis en recherche.
   */
  async searchBooks(refs: readonly BookRef[]): Promise<number> {
    return this.#searchNow({ refs });
  }

  async #searchNow(target: { followId?: number; refs?: readonly BookRef[] }): Promise<number> {
    const app = this.#app;
    const index = await presenceFor(app);
    if (index === undefined) {
      throw new ApiError(502, 'UPSTREAM_ERROR', { service: 'bookorbit' });
    }
    const wanted =
      target.refs === undefined
        ? null
        : new Set(target.refs.map((book) => bookKey(book.market, book.asin)));
    const books = missingBooks(app, index, Date.now(), {
      followId: target.followId,
      due: false,
    }).filter((book) => wanted === null || wanted.has(bookKey(book.market, book.asin)));
    clearSearches(app.db, books);
    if (books.length > 0) {
      void this.#exclusive(() => this.#pass(true, books)).catch((error: unknown) => {
        app.log.warn({ err: error }, 'livres audio : recherche des manquants en échec');
      });
    }
    return books.length;
  }

  /** Un passage à la fois : les suivants attendent la fin du précédent. */
  #exclusive<T>(job: () => Promise<T>): Promise<T> {
    this.#pending += 1;
    const run = this.#queue.then(job, job).finally(() => {
      this.#pending -= 1;
    });
    this.#queue = run.catch(() => undefined);
    return run;
  }

  async #pass(force: boolean, only: readonly BookRef[] | null): Promise<TaskOutcome> {
    const outcome: TaskOutcome = { processed: 0, failed: [] };
    const app = this.#app;
    if (!force && !app.tasks.config(AUDIOBOOK_SEARCH_TASK).enabled) return outcome;
    if (!audiobooksConfigured(app)) return outcome;
    const index = await presenceFor(app);
    if (index === undefined) {
      outcome.failed = [SERVICE_SETTINGS.bookorbit.label];
      return outcome;
    }
    const wanted =
      only === null ? null : new Set(only.map((book) => bookKey(book.market, book.asin)));
    // Tomes demandés : calendrier des essais déjà effacé, retirés compris.
    const books = missingBooks(app, index, Date.now(), { due: only === null })
      .filter((book) => wanted === null || wanted.has(bookKey(book.market, book.asin)))
      .slice(0, AUTO_SEARCH_MAX_PER_PASS);
    let first = true;
    for (const book of books) {
      if (!first) await this.#sleep(AUTO_SEARCH_PAUSE_MS);
      first = false;
      try {
        if (await this.#searchOne(book)) outcome.processed += 1;
      } catch (error) {
        if (!(error instanceof PassAborted)) throw error;
        outcome.failed = [error.service];
        break;
      }
    }
    return outcome;
  }

  /** Cherche un tome et envoie la meilleure version ; vrai si elle est partie. */
  async #searchOne(book: AutoCandidate): Promise<boolean> {
    const app = this.#app;
    const linksKey = `auto:${book.market}:${book.asin}`;
    let releases: AudiobookRelease[];
    try {
      releases = (
        await searchAudiobook(
          app,
          { title: book.title, sequence: book.sequence, authors: book.authors },
          linksKey,
        )
      ).releases;
    } catch (error) {
      if (isUpstreamError(error) || error instanceof ApiError) {
        app.log.warn({ err: error }, 'livres audio : recherche automatique arrêtée');
        throw new PassAborted(SERVICE_SETTINGS.prowlarr.label);
      }
      throw error;
    }
    const picked = pickRelease(releases, rejectedReleases(app.db, book));
    if ('reason' in picked) {
      await this.#failed(book, picked.reason);
      return false;
    }
    const { release } = picked;
    let client: string;
    try {
      const download = await downloadRelease(app, {
        userId: null,
        market: book.market,
        asin: book.asin,
        guid: release.guid,
        linksKey,
      });
      client = SERVICE_SETTINGS[download.client].label;
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      // Motif consigné sur le téléchargement en échec par `downloadRelease`.
      this.#audit(book, release, false, error.extra.service ?? null);
      await this.#failed(book, 'send_failed');
      return false;
    }
    clearSearches(app.db, [book]);
    this.#audit(book, release, true, null);
    await app.notifications.emit('audiobook_download_started', {
      key: `${book.market}:${book.asin}:${release.guid}`,
      values: { title: book.title, release: release.title, client },
      path: AUDIBLE_PAGE_PATH,
    });
    return true;
  }

  #audit(book: AutoCandidate, release: AudiobookRelease, ok: boolean, service: string | null) {
    this.#app.audit.recordSystem({
      action: 'audiobook.download',
      service: service ?? 'prowlarr',
      targetId: book.asin,
      targetLabel: book.title,
      success: ok,
      errorCode: ok ? null : 'UPSTREAM_ERROR',
      details: { release: release.title, score: release.score },
    });
  }

  /** Essai sans envoi : consigné, notifié au premier essai du tome. */
  async #failed(book: AutoCandidate, reason: AudiobookSearchFailure): Promise<void> {
    const app = this.#app;
    const row = recordSearchFailure(app.db, book, reason, Date.now());
    if (row.attempts !== 1) return;
    const t = await translator(readResolvedPreferences(app.db).display_language);
    await app.notifications.emit('audiobook_not_found', {
      key: `${book.market}:${book.asin}:${String(row.firstAttemptAt.getTime())}`,
      values: { title: book.title, reason: t(`audiobooks.auto_search.reason.${reason}`) },
      path: AUDIBLE_PAGE_PATH,
    });
  }
}
