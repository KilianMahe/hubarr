// SPDX-License-Identifier: AGPL-3.0-or-later
// Service Audible (#459) : recherche dans le catalogue, suivis par compte,
// relevé périodique et notifications `audible_release`.
//
// - Ajout d'un suivi : premier relevé aussitôt, qui pose l'état initial sans
//   notifier ; un échec (introuvable, catalogue injoignable) annule l'ajout.
// - Relevé (toutes les `intervalHours` heures, premier passage une minute après
//   le démarrage ; ou à la demande) : un seul appel au catalogue par élément
//   (type, ASIN, marché), quel que soit le nombre de comptes qui le suivent,
//   puis les règles de `sync.ts` appliquées à chaque suivi ; une pause d'une
//   seconde entre deux éléments ménage le catalogue. Un passage en cours est
//   réutilisé (verrou) ; la vérification d'un seul suivi attend sa fin.
// - Notifications de chaque événement :
//   - web push aux appareils du compte qui suit, qui ont coché « Sortie
//     Audible » et dont le compte a toujours accès au service ;
//   - canaux (ntfy, Discord, Pushover, webhook) actifs, prêts et qui ont coché
//     l'événement, pour les suivis d'un compte admin ; un même tome suivi par
//     deux admins n'est envoyé qu'une fois par canal.
//   Chaque événement laisse une ligne dans l'historique du compte.
// - Depuis Chaptarr (#461) : livre retrouvé par son ASIN, sinon par titre et
//   auteur ; séries d'un auteur (`chaptarr-match.ts`).
// - Suivi par tome (#533), comme Sonarr : suivi actif, suivi des nouveaux
//   tomes (option du suivi) et suivi de chaque tome ; présence des tomes dans
//   BookOrbit (`bookorbit-presence.ts`).
// - Après chaque relevé, les fonctions de `onChecked` sont appelées : la
//   recherche automatique des livres audio (#512) cherche aussitôt un tome
//   qui vient de sortir.
// - Couvertures : servies par le proxy (`image`), jamais une URL du catalogue
//   dans une réponse au navigateur ; les canaux reçoivent celle du CDN public.

import {
  AUDIBLE_FOLLOW_LIMIT,
  audibleAsinIn,
  audibleBookState,
  audibleDateKnown,
  audibleSequenceKey,
  audibleWebUrl,
  hasAccess,
  type AccessSubject,
  type AudibleAuthorMatchResponse,
  type AudibleBookMatchResponse,
  type AudibleBooksMonitor,
  type AudibleFollow,
  type AudibleFollowCreate,
  type AudibleFollowMonitor,
  type AudibleFollowsMonitor,
  type AudibleMarket,
  type AudibleProduct,
  type AudibleSearchResult,
  type Book,
  type AudibleBookDetails,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import { AudibleClient, type AudibleImage } from '../../integrations/audible/client';
import { audibleApiBase, audibleImageBase } from '../../integrations/audible/origin';
import { HttpClient, UpstreamError } from '../../integrations/http';
import { isChannelReady, listChannels, type ChannelRow } from '../notifications/channels';
import { allowedEvents, listDevices, type DeviceRow } from '../notifications/web-push';
import { bookorbitClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import { readUserPermissions } from '../users/users';
import { BookorbitPresence } from './bookorbit-presence';
import { authorSeries, bookKeywords, bookMatches, normalizeTitle } from './chaptarr-match';
import { readAudibleSettings } from './settings';
import {
  applyPlan,
  booksOf,
  countFollows,
  deleteFollow,
  findFollow,
  findFollowByItem,
  insertFollow,
  itemKey,
  listFollowRows,
  markFollowError,
  setBooksMonitored,
  setFollowMonitoring,
  setFollowsMonitoring,
  type FollowMeta,
  type FollowRow,
} from './store';
import {
  addMonitored,
  dropPlaceholders,
  fetchedFrom,
  nextAnnounced,
  planSync,
  type FetchedBook,
  type KnownBook,
  type SyncEvent,
} from './sync';

const MINUTE = 60_000;
/** Durée de garde d'une fiche détaillée de tome (#532) : le catalogue bouge peu. */
export const AUDIBLE_DETAILS_TTL_MS = 6 * 60 * MINUTE;
/** Fiches détaillées gardées au plus (les plus anciennes sortent d'abord). */
export const AUDIBLE_DETAILS_MAX = 500;
const HOUR = 60 * MINUTE;
export const AUDIBLE_START_DELAY_MS = MINUTE;
/** Pause entre deux éléments relevés. */
export const AUDIBLE_PAUSE_MS = 1_000;
/** Page de Hubarr ouverte au clic d'une notification. */
export const AUDIBLE_PAGE_PATH = '/audible';

/** Motif d'un relevé en échec (`audible.error.<code>`). */
export type AudibleErrorCode = 'not_found' | 'unreachable' | 'failed';

export function audibleErrorCode(error: unknown): AudibleErrorCode {
  if (error instanceof UpstreamError) {
    if (error.kind === 'http' && error.info.status === 404) return 'not_found';
    if (error.unreachable) return 'unreachable';
  }
  return 'failed';
}

/** Date du jour (`AAAA-MM-JJ`) dans le fuseau du serveur. */
export function localDay(ms: number): string {
  const date = new Date(ms);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Titre d'un tome affiché : « Titre — Sous-titre ». */
export function bookLabel(book: Pick<FetchedBook, 'title' | 'subtitle'>): string {
  return book.subtitle === null ? book.title : `${book.title} — ${book.subtitle}`;
}

export { normalizeTitle };

/**
 * Livre de Chaptarr correspondant à un tome : même ASIN, sinon même titre et
 * un auteur commun. `null` s'il n'y est pas.
 */
export function matchChaptarr(
  book: Pick<FetchedBook, 'asin' | 'title' | 'authors'>,
  library: readonly Pick<Book, 'id' | 'asin' | 'title' | 'authorName'>[],
): number | null {
  const asin = book.asin.toUpperCase();
  const byAsin = library.find((item) => item.asin?.toUpperCase() === asin);
  if (byAsin !== undefined) return byAsin.id;
  const title = normalizeTitle(book.title);
  const authors = book.authors
    .split(',')
    .map((name) => normalizeTitle(name))
    .filter((name) => name !== '');
  const byTitle = library.find(
    (item) =>
      normalizeTitle(item.title) === title &&
      item.authorName !== null &&
      (authors.length === 0 || authors.includes(normalizeTitle(item.authorName))),
  );
  return byTitle?.id ?? null;
}

interface Fetched {
  meta: FollowMeta;
  books: FetchedBook[];
}

export type Sleep = (ms: number) => Promise<void>;

export interface AudibleServiceOptions {
  now?: () => number;
  /** Pause entre deux éléments (tests : immédiate). */
  sleep?: Sleep;
}

export class AudibleService {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  readonly #sleep: Sleep;
  #running: Promise<void> | null = null;
  #queue: Promise<unknown> = Promise.resolve();
  #timer: NodeJS.Timeout | null = null;
  #stopped = true;
  /** Présence des tomes dans BookOrbit (#533). */
  readonly presence: BookorbitPresence;
  /** Fiches détaillées des tomes, par `marché:ASIN` (#532). */
  readonly #details = new Map<string, { at: number; value: AudibleBookDetails }>();
  /** Appelés après chaque relevé (recherche automatique des livres audio, #512). */
  readonly #checked: (() => void)[] = [];

  constructor(app: FastifyInstance, options: AudibleServiceOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
    this.presence = new BookorbitPresence({
      client: () => bookorbitClient(app),
      log: app.log,
      now: this.#now,
    });
    this.#sleep =
      options.sleep ??
      ((ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms).unref();
        }));
  }

  configured(): boolean {
    return isServiceConfigured(this.#app.db, 'audible');
  }

  /** Relevé de tous les suivis en cours. */
  get checking(): boolean {
    return this.#running !== null;
  }

  client(): AudibleClient {
    const app = this.#app;
    const common = {
      service: 'audible' as const,
      health: app.upstream.health,
      logger: app.log,
      headers: { accept: 'application/json' },
      ...(app.upstream.dispatcher ? { dispatcher: app.upstream.dispatcher } : {}),
    };
    return new AudibleClient({
      api: (market) =>
        new HttpClient({ ...common, instance: market, baseUrl: audibleApiBase(market) }),
      images: () =>
        new HttpClient({ ...common, instance: 'images', baseUrl: audibleImageBase(), headers: {} }),
    });
  }

  // ── Recherche ──────────────────────────────────────────────────────────────

  /**
   * Recherche par mots-clés, ou fiche d'un ASIN (seul ou dans un lien collé).
   * `signal` : navigateur parti, les appels au catalogue s'interrompent (#624).
   */
  async search(
    userId: number,
    query: string,
    market: AudibleMarket,
    signal?: AbortSignal,
  ): Promise<AudibleSearchResult[]> {
    const client = this.client();
    let items: AudibleProduct[] | null = null;
    const asin = audibleAsinIn(query);
    if (asin !== null) {
      try {
        items = [(await client.product(market, asin, false, signal)).product];
      } catch (error) {
        if (audibleErrorCode(error) !== 'not_found') throw error;
      }
    }
    items ??= await client.search(market, query, signal);
    return items.map((item) => ({
      ...item,
      following: findFollowByItem(this.#app.db, userId, { ...item, market }) !== null,
    }));
  }

  // ── Depuis Chaptarr (#461) ─────────────────────────────────────────────────

  #followId(userId: number, item: Pick<FollowRow, 'kind' | 'asin' | 'market'>): number | null {
    return findFollowByItem(this.#app.db, userId, item)?.id ?? null;
  }

  /**
   * Livre de Chaptarr sur Audible : par son ASIN (fiche du marché), sinon par
   * titre et auteur ; avec l'état de suivi du livre et de ses séries.
   */
  async matchBook(
    userId: number,
    book: Pick<Book, 'asin' | 'title' | 'authorName'>,
    market: AudibleMarket,
  ): Promise<AudibleBookMatchResponse> {
    const client = this.client();
    let items: AudibleProduct[] | null = null;
    const asin = book.asin ?? null;
    if (asin !== null) {
      try {
        const { product } = await client.product(market, asin);
        if (product.kind === 'book') items = [product];
      } catch (error) {
        if (audibleErrorCode(error) !== 'not_found') throw error;
      }
    }
    const byAsin = items !== null;
    items ??= bookMatches(book, await client.search(market, bookKeywords(book)));
    return {
      market,
      byAsin,
      items: items.map((item) => ({
        ...item,
        followId: this.#followId(userId, { kind: 'book', asin: item.asin, market }),
        series: item.series.map((series) => ({
          ...series,
          followId: this.#followId(userId, { kind: 'series', asin: series.asin, market }),
        })),
      })),
    };
  }

  /** Séries d'un auteur de Chaptarr sur Audible, avec leur état de suivi. */
  async matchAuthor(
    userId: number,
    authorName: string,
    market: AudibleMarket,
  ): Promise<AudibleAuthorMatchResponse> {
    const products = await this.client().searchAuthor(market, authorName);
    return {
      market,
      items: authorSeries(authorName, products).map((series) => ({
        ...series,
        followId: this.#followId(userId, { kind: 'series', asin: series.asin, market }),
      })),
    };
  }

  // ── Suivis ─────────────────────────────────────────────────────────────────

  async #fetch(item: Pick<FollowRow, 'kind' | 'asin' | 'market'>): Promise<Fetched> {
    const client = this.client();
    if (item.kind === 'series') {
      const { series, books } = await client.seriesBooks(item.market, item.asin);
      const kept = dropPlaceholders(books.map((book) => fetchedFrom(book, book.sequence)));
      return {
        meta: {
          title: series.title,
          authors: series.authors || (kept[0]?.authors ?? ''),
          image: series.image,
        },
        books: kept,
      };
    }
    const { product } = await client.product(item.market, item.asin);
    return {
      meta: { title: product.title, authors: product.authors, image: product.image },
      books: [fetchedFrom(product, null)],
    };
  }

  /** Suit une série ou un livre (premier relevé sans notification) ; déjà suivi : rien. */
  async add(userId: number, input: AudibleFollowCreate): Promise<void> {
    const db = this.#app.db;
    if (findFollowByItem(db, userId, input) !== null) return;
    if (countFollows(db, userId) >= AUDIBLE_FOLLOW_LIMIT) {
      throw new ApiError(400, 'VALIDATION', { message: 'audible.error.limit' });
    }
    let fetched: Fetched;
    try {
      fetched = await this.#fetch(input);
    } catch (error) {
      if (audibleErrorCode(error) === 'not_found') {
        throw new ApiError(404, 'NOT_FOUND', {
          service: 'audible',
          message: 'audible.error.not_found',
        });
      }
      throw error;
    }
    const now = new Date(this.#now());
    const today = localDay(this.#now());
    const plan = planSync([], fetched.books, today, true);
    // Tomes suivis selon le formulaire d'ajout (#544).
    const mode = input.monitor ?? 'all';
    plan.upserts = plan.upserts.map((book) => ({
      ...book,
      monitored: addMonitored(mode, book.releaseDate, today),
    }));
    const item = { kind: input.kind, asin: input.asin, market: input.market };
    db.transaction((tx) => {
      // Ajout concurrent du même élément : le premier gagne.
      if (findFollowByItem(tx, userId, item) !== null) return;
      const id = insertFollow(tx, userId, item, fetched.meta, input.monitorNew ?? true);
      applyPlan(tx, id, plan, fetched.meta, now);
    });
  }

  remove(userId: number, id: number): boolean {
    return deleteFollow(this.#app.db, userId, id);
  }

  /** Suivi actif et suivi des nouveaux tomes (#533) ; suivi inconnu du compte : 404. */
  setMonitoring(userId: number, id: number, change: AudibleFollowMonitor): void {
    if (!setFollowMonitoring(this.#app.db, userId, id, change)) {
      throw new ApiError(404, 'NOT_FOUND', { message: 'audible.error.follow_not_found' });
    }
  }

  /**
   * Modification en masse depuis la bibliothèque (#544) : suivi actif et suivi
   * des nouveaux tomes de plusieurs suivis du compte. Un suivi d'un autre
   * compte ou inconnu est ignoré ; nombre de suivis modifiés.
   */
  setManyMonitoring(userId: number, input: AudibleFollowsMonitor): number {
    return setFollowsMonitoring(this.#app.db, userId, input.ids, input);
  }

  /**
   * Suivi d'un tome ou d'une plage de tomes d'un suivi du compte (#533) ;
   * suivi inconnu du compte : 404. Un ASIN absent du suivi est ignoré.
   */
  setBooksMonitoring(userId: number, id: number, input: AudibleBooksMonitor): void {
    const db = this.#app.db;
    if (findFollow(db, userId, id) === null) {
      throw new ApiError(404, 'NOT_FOUND', { message: 'audible.error.follow_not_found' });
    }
    setBooksMonitored(db, id, input.asins, input.monitored);
  }

  /** Fonction appelée après chaque relevé, réussi ou non. */
  onChecked(listener: () => void): void {
    this.#checked.push(listener);
  }

  /** Un relevé à la fois : les suivants attendent la fin du précédent. */
  #exclusive<T>(job: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(job, job);
    this.#queue = run.catch(() => undefined);
    return run;
  }

  /** Relève tous les suivis (passage complet en cours réutilisé). */
  checkAll(): Promise<void> {
    if (this.#running !== null) return this.#running;
    const run = this.#exclusive(() => this.#check(listFollowRows(this.#app.db))).finally(() => {
      this.#running = null;
    });
    this.#running = run;
    return run;
  }

  /** Relève les suivis d'un compte (tous, ou un seul), après le relevé en cours. */
  async checkUser(userId: number, followId?: number): Promise<void> {
    const db = this.#app.db;
    if (followId !== undefined && findFollow(db, userId, followId) === null) {
      throw new ApiError(404, 'NOT_FOUND', { message: 'audible.error.follow_not_found' });
    }
    await this.#exclusive(() =>
      this.#check(
        followId === undefined
          ? listFollowRows(db, userId)
          : [findFollow(db, userId, followId)].filter((row) => row !== null),
      ),
    );
  }

  async #check(rows: readonly FollowRow[]): Promise<void> {
    const groups = new Map<string, FollowRow[]>();
    for (const row of rows) {
      const list = groups.get(itemKey(row)) ?? [];
      list.push(row);
      groups.set(itemKey(row), list);
    }
    let first = true;
    for (const group of groups.values()) {
      const [head] = group;
      if (head === undefined) continue;
      if (!first) await this.#sleep(AUDIBLE_PAUSE_MS);
      first = false;
      let fetched: Fetched;
      try {
        fetched = await this.#fetch(head);
      } catch (error) {
        this.#app.log.warn({ err: error, item: itemKey(head) }, 'audible : relevé en échec');
        markFollowError(
          this.#app.db,
          group.map((row) => row.id),
          audibleErrorCode(error),
          new Date(this.#now()),
        );
        continue;
      }
      this.#apply(group, fetched);
    }
    for (const listener of this.#checked) listener();
  }

  #apply(group: readonly FollowRow[], fetched: Fetched): void {
    const db = this.#app.db;
    const today = localDay(this.#now());
    const now = new Date(this.#now());
    const known = booksOf(
      db,
      group.map((row) => row.id),
    );
    const pending: { row: FollowRow; events: SyncEvent[] }[] = [];
    db.transaction((tx) => {
      for (const row of group) {
        // Suivi retiré pendant le relevé : rien à faire.
        if (findFollow(tx, row.userId, row.id) === null) continue;
        const plan = planSync(known.get(row.id) ?? [], fetched.books, today, false, row.monitorNew);
        applyPlan(tx, row.id, plan, fetched.meta, now);
        if (plan.events.length > 0) pending.push({ row, events: plan.events });
      }
    });
    for (const { row, events } of pending) {
      for (const event of events) void this.#notify(row, fetched.meta, event);
    }
  }

  // ── Notifications ──────────────────────────────────────────────────────────

  #subject(userId: number): AccessSubject | null {
    const db = this.#app.db;
    const user = db.select({ role: users.role }).from(users).where(eq(users.id, userId)).get();
    if (user === undefined) return null;
    return {
      role: user.role,
      permissions: user.role === 'admin' ? {} : readUserPermissions(db, userId),
    };
  }

  /** Destinataires d'un événement du suivi d'un compte (voir l'en-tête). */
  recipients(userId: number): { devices: DeviceRow[]; channels: ChannelRow[] } {
    const db = this.#app.db;
    const subject = this.#subject(userId);
    if (!hasAccess(subject, 'audible', null, 'read')) return { devices: [], channels: [] };
    const devices = allowedEvents(db, userId).includes('audible_release')
      ? listDevices(db, userId).filter((device) => device.events.includes('audible_release'))
      : [];
    const channels =
      subject?.role === 'admin'
        ? listChannels(db).filter(
            (channel) =>
              channel.enabled &&
              channel.events.audible_release.enabled &&
              isChannelReady(channel.target),
          )
        : [];
    return { devices, channels };
  }

  async #notify(row: FollowRow, meta: FollowMeta, event: SyncEvent): Promise<void> {
    const app = this.#app;
    const { book } = event;
    const date = book.releaseDate;
    const values = {
      variant: event.variant,
      series: meta.title,
      kind: row.kind,
      title: bookLabel(book),
      sequence: book.sequence ?? 'none',
      dated: audibleDateKnown(date) ? 'yes' : 'no',
      date: dayDate(audibleDateKnown(date) ? date : null),
      previous: dayDate(audibleDateKnown(event.previousDate) ? event.previousDate : null),
      previousDated: audibleDateKnown(event.previousDate) ? 'yes' : 'no',
    };
    const url = audibleWebUrl(row.market, book.asin);
    const common = {
      values,
      path: AUDIBLE_PAGE_PATH,
      ...(book.image === null ? {} : { image: `${audibleImageBase()}/images/I/${book.image}` }),
      link: { url, labelKey: 'notifications.link.audible' },
    };
    const item = `${row.market}:${book.asin}:${event.variant}:${date ?? 'none'}`;
    const { devices, channels } = this.recipients(row.userId);
    await Promise.all([
      devices.length === 0
        ? Promise.resolve()
        : app.notifications.emit('audible_release', {
            ...common,
            key: `${String(row.userId)}:${item}`,
            recipients: { channels: [], devices },
          }),
      channels.length === 0
        ? Promise.resolve()
        : app.notifications.emit('audible_release', {
            ...common,
            key: item,
            recipients: { channels, devices: [] },
          }),
    ]);
  }

  // ── Lecture pour la page ───────────────────────────────────────────────────

  /**
   * Suivis du compte avec leurs tomes ; `library` : livres de Chaptarr (badge
   * « Dans Chaptarr »), `null` si Chaptarr n'est pas lisible.
   */
  follows(userId: number, library: readonly Book[] | null): AudibleFollow[] {
    const db = this.#app.db;
    const today = localDay(this.#now());
    const rows = listFollowRows(db, userId);
    const books = booksOf(
      db,
      rows.map((row) => row.id),
    );
    return rows.map((row) => {
      const list = sortBooks(books.get(row.id) ?? []);
      return {
        id: row.id,
        kind: row.kind,
        asin: row.asin,
        market: row.market,
        title: row.title,
        authors: row.authors,
        image: row.image,
        url: audibleWebUrl(row.market, row.asin),
        books: list.map((book) => ({
          asin: book.asin,
          title: book.title,
          subtitle: book.subtitle,
          sequence: book.sequence,
          releaseDate: book.releaseDate,
          state: audibleBookState(book.releaseDate, today),
          image: book.image,
          url: audibleWebUrl(row.market, book.asin),
          ...(library === null ? {} : { chaptarrId: matchChaptarr(book, library) }),
          monitored: book.monitored,
        })),
        nextAsin: nextAnnounced(list, today)?.asin ?? null,
        lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
        lastError: row.lastError,
        monitored: row.monitored,
        monitorNew: row.monitorNew,
        createdAt: row.createdAt.toISOString(),
      };
    });
  }

  /**
   * Fiche détaillée d'un tome d'un suivi du compte (#532), lue dans le
   * catalogue du marché du suivi et gardée `AUDIBLE_DETAILS_TTL_MS` ; `null`
   * si le suivi n'est pas au compte ou ne contient pas ce tome.
   */
  async bookDetails(
    userId: number,
    followId: number,
    asin: string,
  ): Promise<AudibleBookDetails | null> {
    const db = this.#app.db;
    const row = findFollow(db, userId, followId);
    if (row === null) return null;
    if (!(booksOf(db, [row.id]).get(row.id) ?? []).some((book) => book.asin === asin)) return null;
    const key = `${row.market}:${asin}`;
    const now = this.#now();
    const cached = this.#details.get(key);
    if (cached !== undefined && now - cached.at < AUDIBLE_DETAILS_TTL_MS) return cached.value;
    const value = await this.client().details(row.market, asin);
    this.#details.delete(key);
    if (this.#details.size >= AUDIBLE_DETAILS_MAX) {
      const oldest = this.#details.keys().next().value;
      if (oldest !== undefined) this.#details.delete(oldest);
    }
    this.#details.set(key, { at: now, value });
    return value;
  }

  image(file: string): Promise<AudibleImage | null> {
    return this.client().image(file);
  }

  // ── Planification ──────────────────────────────────────────────────────────

  start(startDelayMs = AUDIBLE_START_DELAY_MS): () => void {
    this.#stopped = false;
    this.#schedule(startDelayMs);
    return () => {
      this.#stopped = true;
      if (this.#timer !== null) clearTimeout(this.#timer);
      this.#timer = null;
    };
  }

  /** Intervalle modifié : prochain passage replanifié d'après le nouveau réglage. */
  reschedule(): void {
    if (!this.#stopped && this.#running === null) {
      this.#schedule(readAudibleSettings(this.#app.db).intervalHours * HOUR);
    }
  }

  async idle(): Promise<void> {
    await this.#running?.catch(() => undefined);
  }

  #schedule(delayMs: number): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      const run = this.configured() ? this.checkAll() : Promise.resolve();
      void run
        .catch((error: unknown) => {
          this.#app.log.warn({ err: error }, 'audible : passage en échec');
        })
        .finally(() => {
          if (!this.#stopped) {
            this.#schedule(readAudibleSettings(this.#app.db).intervalHours * HOUR);
          }
        });
    }, delayMs);
    this.#timer.unref();
  }
}

/** Date d'un jour `AAAA-MM-JJ` (midi UTC : même jour dans tous les fuseaux courants). */
function dayDate(day: string | null): Date {
  return new Date(day === null ? 0 : `${day.slice(0, 10)}T12:00:00Z`);
}

function sortBooks(books: KnownBook[]): KnownBook[] {
  return [...books].sort((a, b) => {
    const diff = audibleSequenceKey(a.sequence) - audibleSequenceKey(b.sequence);
    return diff !== 0 ? diff : (a.releaseDate ?? '').localeCompare(b.releaseDate ?? '');
  });
}
