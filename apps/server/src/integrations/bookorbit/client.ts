// SPDX-License-Identifier: AGPL-3.0-or-later
// Client de l'API REST de BookOrbit (#507), sur `integrations/http` : clé
// `bok_…` en en-tête `X-Api-Key` (jamais en paramètre d'URL, ignoré par
// BookOrbit). Hors des demandes (#509), de l'import des livres audio (#511) et
// des actions de Découvrir (Vikunja #302, clé personnelle du compte), Hubarr ne
// fait que lire : une clé en lecture seule suffit, et elle peut être
// limitée à certaines bibliothèques (BookOrbit filtre alors lui-même livres,
// chiffres et couvertures).
//
// Routes lisibles par une clé (relevé sur BookOrbit 3.12, revu en 3.13) : rayons du tableau
// de bord (`dashboard/scrollers/*`), bibliothèques et leurs statistiques,
// couvertures, `auth/me`, `app-info` ; pour l'onglet Lecture (#508), parcours
// (`POST books/query` et `libraries/{id}/books`, autorisés à une clé en
// lecture), fiche et progression d'un livre, livres d'une série ou d'un auteur ;
// pour la fiche d'un livre de Chaptarr (#528), recherche et identifiants ;
// pour l'onglet « Mon BookOrbit » de la page Activité (#527), avec la clé
// personnelle du compte, `user-statistics/summary` et les routes de l'onglet
// « My Reading » de BookOrbit 3.13 (`reading-year`, `reading-calendar`,
// `reading-rhythm`, `genre-hours`, `where-you-stop`, `session-length`, #578 ;
// BookOrbit 3.13 au moins), et ses livres (#579) : `user-statistics/nightstand`,
// `reading-history` et son bilan, rayon `up-next-in-series`. Les widgets `dashboard/widgets/*` (lecture en
// cours, série de jours…) et `user-statistics/activity-*` refusent les clés
// (`API_KEY_ROUTE_FORBIDDEN`) et `libraries/overview` exige la permission
// `manage_libraries` : ils ne sont pas utilisés.
//
// Demandes de livres (#509) : file des approbateurs (`admin/book-requests`),
// qui exige une clé portant la permission « Manage book requests » (403
// sinon, même en lecture) ; approuver ou refuser exige en plus une clé en
// écriture (403 `API_KEY_READ_ONLY` sinon). Ces refus remontent en
// `BookorbitRefusedError`, traduits par le module.
//
// Découvrir de BookOrbit 3.14 (Vikunja #298, `discover.ts`), avec la clé
// personnelle du compte : `discover/status`, `discover/library`,
// `discover/releases`, `discover/books/{id}` et `discover/covers/*`, ouverts à
// une clé en lecture qui porte la permission `discover_external`.
//
// Import de la chaîne « Livres audio » (#511) : envoi de fichiers par l'API
// d'upload (`upload.ts`), qui exige une clé en écriture portant la permission
// `library_upload`.

import {
  BOOKORBIT_GROUP_LIMIT,
  BOOKORBIT_HISTORY_PAGE_SIZE,
  BOOKORBIT_OUTCOMES,
  BOOKORBIT_ROLLING_PERIOD,
  type BookorbitAuthor,
  type BookorbitAuthorsPage,
  type BookorbitBook,
  type BookorbitBookDetail,
  type BookorbitBookKind,
  type BookorbitBooksPage,
  type BookorbitBooksQuery,
  type BookGroupsQuery,
  type BookorbitDiscoverCover,
  type BookorbitDiscoverHidden,
  type BookorbitDiscoverHide,
  type BookorbitDiscoverMuteChange,
  type BookorbitDiscoverPage,
  type BookorbitDiscoverQuery,
  type BookorbitDiscoverRequest,
  type BookorbitDiscoverRequestState,
  type BookorbitDiscoverRequested,
  type BookorbitDiscoverSave,
  type BookorbitDiscoverStatus,
  type BookorbitDiscoverWork,
  type BookorbitHistoryPage,
  type BookorbitHistoryQuery,
  type BookorbitHistorySummary,
  type BookorbitLibrary,
  type BookorbitLibraryBook,
  type BookorbitNightstand,
  type BookorbitPeriodKey,
  type BookorbitPeriodStats,
  type BookorbitReadingStats,
  type BookorbitRequest,
  type BookorbitRequestCounts,
  type BookorbitRequestDecision,
  type BookorbitRequestsQuery,
  type BookorbitSeries,
  type BookorbitSeriesPage,
  type BookorbitShelves,
  type BookorbitStats,
  type ServiceTestWarning,
} from '@hubarr/shared';
import { fetchImage, type ProxiedImage } from '../activity/common';
import { isUpstreamError, type HttpClient, type Query } from '../http';
import {
  BOOKORBIT_DISCOVER_TIMEOUT_MS,
  REQUEST_LOOKUP_SIZE,
  availabilityBodyOf,
  discoverStatusOf,
  normalizeAvailability,
  normalizeDiscoverPage,
  normalizeHidden,
  normalizeRequested,
  normalizeSavedPage,
  requestBodyOf,
  workBodyOf,
} from './discover';
import {
  bookQueryOf,
  candidatesQueryOf,
  groupsParamsOf,
  identifiersOf,
  libraryNames,
  normalizeAuthor,
  normalizeAuthorsPage,
  normalizeBookDetail,
  normalizeBooksPage,
  normalizeCandidates,
  normalizeLibraryShelf,
  normalizeSeries,
  normalizeSeriesPage,
  progressFrom,
  type BookorbitCandidate,
  type BookorbitIdentifiers,
} from './library';
import {
  needsAudioProgress,
  normalizeHistoryPage,
  normalizeHistorySummary,
  normalizeNightstand,
  withAudioProgress,
} from './mine';
import {
  BookorbitRefusedError,
  countsParamsOf,
  normalizeRequest,
  normalizeRequestCounts,
  normalizeRequestsPage,
  refusalOf,
  requestsParamsOf,
} from './requests';
import { normalizePeriodStats } from './period';
import {
  BOOKORBIT_SERIES_SCAN_MAX_PAGES,
  BOOKORBIT_SERIES_SCAN_SIZE,
  aggregateSeries,
  seriesScanPage,
  seriesScanQueryOf,
  type BookorbitKindSeries,
} from './series-kind';
import { normalizeReadingCalendar, normalizeReadingStats } from './stats';
import {
  BOOKORBIT_LIBRARY_UPLOAD,
  appendChunk,
  bookFiles,
  cancelUpload,
  completeUpload,
  createUpload,
  getUpload,
  keyPermissions,
  setBookMetadata,
  uploadCapabilities,
  type BookorbitBookMetadata,
  type BookorbitUploadCapabilities,
  type BookorbitUploadCreate,
  type BookorbitUploadSession,
} from './upload';
import {
  invalid,
  isRecord,
  libraryIds,
  mergeReading,
  normalizeLibraryStats,
  normalizeScroller,
  sumStats,
  versionOf,
} from './normalize';

export const BOOKORBIT_API = '/api/v1';
export const BOOKORBIT_DEFAULT_TIMEOUT_MS = 8_000;
/** Livres demandés par rayon (BookOrbit plafonne à 50). */
export const BOOKORBIT_SHELF_LIMIT = 20;

type Shelf =
  | 'recently-added'
  | 'continue-reading'
  | 'continue-listening'
  | 'want-to-read'
  | 'up-next-in-series';

/** Permission BookOrbit de la file des approbateurs (`Permission.ManageBookRequests`). */
export const BOOKORBIT_MANAGE_REQUESTS = 'manage_book_requests';
/** Demandes relues par le sondeur des notifications (plafond de BookOrbit). */
export const BOOKORBIT_WATCH_DEPTH = 100;

export class BookorbitClient {
  constructor(private readonly http: HttpClient) {}

  /**
   * Appel d'une route des demandes ou d'une action de Découvrir : un refus de BookOrbit (400, 403, 404)
   * lève `BookorbitRefusedError` avec son `errorCode`, et non l'erreur amont
   * générique, pour être traduit au navigateur.
   */
  async #requestsCall(
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    options: { query?: Query; json?: unknown } = {},
  ): Promise<unknown> {
    const response = await this.http.request({
      method,
      path,
      ...(options.query === undefined ? {} : { query: options.query }),
      ...(options.json === undefined ? {} : { json: options.json }),
      acceptStatus: (status) => status === 400 || status === 403 || status === 404,
    });
    if (response.status >= 400)
      throw new BookorbitRefusedError(refusalOf(response.status, response.data));
    return response.data;
  }

  /** File des approbateurs : une page de la section demandée, et les compteurs des sections. */
  async requests(
    query: BookorbitRequestsQuery,
  ): Promise<{ items: BookorbitRequest[]; total: number; counts: BookorbitRequestCounts }> {
    const path = `${BOOKORBIT_API}/admin/book-requests`;
    const [page, counts] = await Promise.all([
      this.#requestsCall('GET', path, { query: requestsParamsOf(query) }),
      this.#requestsCall('GET', `${path}/view-counts`, { query: countsParamsOf(query) }),
    ]);
    return {
      ...normalizeRequestsPage(page, path),
      counts: normalizeRequestCounts(counts, `${path}/view-counts`),
    };
  }

  /** Approuve ou refuse une demande en attente ; renvoie la demande mise à jour. */
  async decide(
    id: number,
    action: 'approve' | 'reject',
    decision: BookorbitRequestDecision,
  ): Promise<BookorbitRequest> {
    const path = `${BOOKORBIT_API}/admin/book-requests/${String(id)}/${action}`;
    const json = {
      ...(decision.note === undefined || decision.note === ''
        ? {}
        : { decisionNote: decision.note }),
      ...(action === 'approve' && decision.library !== undefined
        ? { targetLibraryId: decision.library }
        : {}),
    };
    const request = normalizeRequest(await this.#requestsCall('POST', path, { json }));
    if (request === null) throw invalid(path);
    return request;
  }

  /**
   * Dernières demandes d'un état (sondeur des notifications), la plus récente
   * d'abord. Une clé sans la permission des demandes lève `BookorbitRefusedError`.
   */
  async latestRequests(status: 'pending' | 'available'): Promise<BookorbitRequest[]> {
    const path = `${BOOKORBIT_API}/admin/book-requests`;
    const raw = await this.#requestsCall('GET', path, {
      query: { status, limit: BOOKORBIT_WATCH_DEPTH, sortBy: 'createdAt', sortDir: 'desc' },
    });
    return normalizeRequestsPage(raw, path).items;
  }

  /**
   * La clé peut-elle écrire ? Écriture sans effet (`PUT /reading-progress` à
   * corps vide) : 403 `API_KEY_READ_ONLY` pour une clé en lecture, 400
   * (validation) pour une clé en écriture, rien n'est enregistré.
   */
  async canWrite(): Promise<boolean> {
    const write = await this.http.probe({
      method: 'PUT',
      path: `${BOOKORBIT_API}/reading-progress`,
      json: {},
    });
    return write.status === 400;
  }

  async #shelf(shelf: Shelf, limit: number): Promise<BookorbitBook[]> {
    const path = `${BOOKORBIT_API}/dashboard/scrollers/${shelf}`;
    return normalizeScroller(await this.http.get(path, { limit }), path);
  }

  /** Derniers livres ajoutés, le plus récent d'abord. */
  recent(limit = BOOKORBIT_SHELF_LIMIT): Promise<BookorbitBook[]> {
    return this.#shelf('recently-added', limit);
  }

  /** Lectures (ebooks) et écoutes (livres audio) en cours, la plus récente d'abord. */
  async reading(limit = BOOKORBIT_SHELF_LIMIT): Promise<BookorbitBook[]> {
    const [reading, listening] = await Promise.all([
      this.#shelf('continue-reading', limit),
      this.#shelf('continue-listening', limit),
    ]);
    return mergeReading(reading, listening, limit);
  }

  /** Chiffres des bibliothèques visibles par la clé. */
  async stats(): Promise<BookorbitStats> {
    const path = `${BOOKORBIT_API}/libraries`;
    const ids = libraryIds(await this.http.get(path), path);
    const stats = await Promise.all(ids.map((id) => this.#libraryStats(id)));
    return sumStats(stats);
  }

  /** Statistiques de lecture du propriétaire de la clé, sur une année (#527). */
  /**
   * Utilisateur BookOrbit de la clé (`auth/me`), pour la clé personnelle du
   * Profil (#527) : `invalid_key` si BookOrbit la refuse (401, 403),
   * `unreachable` s'il ne répond pas comme prévu.
   */
  async account(): Promise<
    { status: 'ok'; name: string | null } | { status: 'invalid_key' | 'unreachable' }
  > {
    const me = await this.http.probe({ path: `${BOOKORBIT_API}/auth/me` });
    if (me.status === 401 || me.status === 403) return { status: 'invalid_key' };
    if (me.status !== 200 || me.body === null) return { status: 'unreachable' };
    const profile = parseJson(me.body);
    if (!isRecord(profile)) return { status: 'unreachable' };
    const name = [profile.displayName, profile.name, profile.username].find(
      (value): value is string => typeof value === 'string' && value.trim() !== '',
    );
    return { status: 'ok', name: name?.trim() ?? null };
  }

  async readingStats(): Promise<BookorbitReadingStats> {
    const summary = `${BOOKORBIT_API}/user-statistics/summary`;
    const calendar = `${BOOKORBIT_API}/user-statistics/reading-calendar`;
    const [rawSummary, rawCalendar] = await Promise.all([
      this.http.get(summary),
      this.http.get(calendar, { period: BOOKORBIT_ROLLING_PERIOD }),
    ]);
    return normalizeReadingStats(
      rawSummary,
      normalizeReadingCalendar(rawCalendar, calendar),
      summary,
    );
  }

  /**
   * Statistiques d'une période du propriétaire de la clé (#578) : six routes
   * de l'onglet « My Reading » de BookOrbit, lues ensemble.
   */
  async periodStats(period: BookorbitPeriodKey): Promise<BookorbitPeriodStats> {
    const stats = `${BOOKORBIT_API}/user-statistics`;
    const paths = {
      year: `${stats}/reading-year`,
      calendar: `${stats}/reading-calendar`,
      rhythm: `${stats}/reading-rhythm`,
      genres: `${stats}/genre-hours`,
      stops: `${stats}/where-you-stop`,
      sessions: `${stats}/session-length`,
    };
    const [year, calendar, rhythm, genres, stops, sessions] = await Promise.all(
      [paths.year, paths.calendar, paths.rhythm, paths.genres, paths.stops, paths.sessions].map(
        (path) => this.http.get(path, { period }),
      ),
    );
    return normalizePeriodStats(
      { year, calendar, rhythm, genres, stops, sessions },
      period,
      normalizeReadingCalendar(calendar, paths.calendar),
      paths,
    );
  }

  /**
   * Livres en cours du propriétaire de la clé (#579), le plus récemment lu
   * d'abord (25 au plus). L'avancement des livres audio se lit livre par livre
   * (Vikunja #299) ; une lecture en échec garde celui de `nightstand`.
   */
  async nightstand(): Promise<BookorbitNightstand> {
    const path = `${BOOKORBIT_API}/user-statistics/nightstand`;
    const { total, books } = normalizeNightstand(await this.http.get(path), path);
    return {
      total,
      books: await Promise.all(
        books.map(async (book) => {
          if (!needsAudioProgress(book)) return book;
          const audio = await this.http
            .get(`${BOOKORBIT_API}/books/${String(book.id)}/audio-progress`)
            .catch(() => null);
          return withAudioProgress(book, audio);
        }),
      ),
    };
  }

  /** Tome suivant de chaque série commencée par le propriétaire de la clé (#579). */
  upNext(limit = BOOKORBIT_SHELF_LIMIT): Promise<BookorbitLibraryBook[]> {
    return this.#libraryShelf('up-next-in-series', limit);
  }

  /**
   * Lectures finies du propriétaire de la clé (#579), la plus récente
   * d'abord ; toutes les fins (BookOrbit ne donne que les terminées par défaut).
   */
  async history(query: BookorbitHistoryQuery): Promise<BookorbitHistoryPage> {
    const path = `${BOOKORBIT_API}/reading-history`;
    const params: Query = {
      outcomes: query.outcome === 'all' ? BOOKORBIT_OUTCOMES.join(',') : query.outcome,
      sort: 'newest',
      offset: query.offset,
      limit: BOOKORBIT_HISTORY_PAGE_SIZE,
    };
    if (query.year !== undefined) params.year = query.year;
    return normalizeHistoryPage(await this.http.get(path, params), path);
  }

  /** Bilan des lectures d'une année (toutes les années sans `year`, #579). */
  async historySummary(year?: number): Promise<BookorbitHistorySummary> {
    const path = `${BOOKORBIT_API}/reading-history/summary`;
    return normalizeHistorySummary(
      await this.http.get(path, year === undefined ? {} : { year }),
      path,
    );
  }

  /** Discover est-il utilisable avec cette clé, et sinon pourquoi (Vikunja #298) ? */
  async discoverStatus(): Promise<BookorbitDiscoverStatus> {
    const path = `${BOOKORBIT_API}/discover/status`;
    const [status, me] = await Promise.all([
      this.http.probe({ path }),
      this.http.probe({ path: `${BOOKORBIT_API}/auth/me` }),
    ]);
    const result = discoverStatusOf(status, me, path);
    return result.state === 'ready'
      ? discoverStatusOf(status, me, path, await this.canWrite())
      : result;
  }

  /**
   * Suggestions ou sorties du propriétaire de la clé. Sans curseur, BookOrbit
   * ne rend que ses réponses gardées ; avec, il interroge les sites. Curseur
   * périmé (409, lectures changées depuis) : la liste repart du début.
   */
  async discover({ list, cursor }: BookorbitDiscoverQuery): Promise<BookorbitDiscoverPage> {
    if (list === 'saved') {
      const saved = `${BOOKORBIT_API}/discover/saved`;
      return normalizeSavedPage(await this.http.get(saved, { offset: cursor ?? 0 }), saved);
    }
    const path = `${BOOKORBIT_API}/discover/${list === 'releases' ? 'releases' : 'library'}`;
    const read = (query: Query) =>
      this.http.get(path, query, { timeoutMs: BOOKORBIT_DISCOVER_TIMEOUT_MS });
    if (cursor === undefined) return normalizeDiscoverPage(await read({ cached: true }), path);
    try {
      return normalizeDiscoverPage(await read({ cursor }), path);
    } catch (error) {
      if (!isUpstreamError(error) || error.info.status !== 409) throw error;
      return normalizeDiscoverPage(await read({}), path, true);
    }
  }

  /** Suggestions à partir d'un livre de la bibliothèque : BookOrbit interroge les sites. */
  async discoverFromBook(id: number): Promise<BookorbitDiscoverPage> {
    const path = `${BOOKORBIT_API}/discover/books/${String(id)}`;
    const raw = await this.http.get(path, {}, { timeoutMs: BOOKORBIT_DISCOVER_TIMEOUT_MS });
    return normalizeDiscoverPage(raw, path);
  }

  /** Livres masqués à partir de `offset`, et avec les premiers les auteurs et séries masqués. */
  async discoverHidden(offset: number): Promise<BookorbitDiscoverHidden> {
    const path = `${BOOKORBIT_API}/discover/hidden`;
    const [hidden, mutes] = await Promise.all([
      this.http.get(path, { offset }),
      offset === 0 ? this.http.get(`${BOOKORBIT_API}/discover/mutes`) : [],
    ]);
    return normalizeHidden(hidden, mutes, path);
  }

  /** Garde un livre pour plus tard, ou le retire. */
  async setDiscoverSaved({ saved, work }: BookorbitDiscoverSave): Promise<void> {
    await this.#requestsCall('PUT', `${BOOKORBIT_API}/discover/saved`, {
      json: { workKey: work.key, saved, ...(saved ? { work: workBodyOf(work) } : {}) },
    });
  }

  /** Masque un livre dans Découvrir, ou le rétablit. */
  async setDiscoverHidden({ hidden, reason, work }: BookorbitDiscoverHide): Promise<void> {
    await this.#requestsCall('PUT', `${BOOKORBIT_API}/discover/dismissal`, {
      json: {
        workKey: work.key,
        dismissed: hidden,
        ...(hidden ? { reason: reason ?? 'hidden', work: workBodyOf(work) } : {}),
      },
    });
  }

  /** Masque tous les livres d'un auteur ou d'une série, ou les rétablit. */
  async setDiscoverMuted({ kind, name, muted }: BookorbitDiscoverMuteChange): Promise<void> {
    await this.#requestsCall('PUT', `${BOOKORBIT_API}/discover/mute`, {
      json: { kind, name, muted },
    });
  }

  /** Livres déjà demandés ou présents, par type. */
  async discoverRequestStates(
    works: readonly BookorbitDiscoverWork[],
  ): Promise<BookorbitDiscoverRequestState[]> {
    const path = `${BOOKORBIT_API}/book-requests/availability`;
    const states: BookorbitDiscoverRequestState[] = [];
    for (let start = 0; start < works.length; start += REQUEST_LOOKUP_SIZE) {
      const part = works.slice(start, start + REQUEST_LOOKUP_SIZE);
      const raw = await this.#requestsCall('POST', path, { json: availabilityBodyOf(part) });
      states.push(...normalizeAvailability(raw, part, path));
    }
    return states;
  }

  /** Demande un livre au nom du propriétaire de la clé. */
  async requestBook({ work, kind }: BookorbitDiscoverRequest): Promise<BookorbitDiscoverRequested> {
    const path = `${BOOKORBIT_API}/book-requests`;
    return normalizeRequested(
      await this.#requestsCall('POST', path, { json: requestBodyOf(work, kind) }),
      path,
    );
  }

  /** Couverture d'une suggestion, que BookOrbit va chercher sur le site. */
  discoverCover({ source, image }: BookorbitDiscoverCover): Promise<ProxiedImage | null> {
    const path = `${BOOKORBIT_API}/discover/covers/${source}/${encodeURIComponent(image)}`;
    return fetchImage(this.http, path, {});
  }

  async #libraryStats(id: number) {
    const path = `${BOOKORBIT_API}/libraries/${String(id)}/stats`;
    return normalizeLibraryStats(await this.http.get(path), path);
  }

  /** Bibliothèques visibles par la clé, chacune avec ses chiffres (ordre de BookOrbit). */
  async libraries(): Promise<BookorbitLibrary[]> {
    const path = `${BOOKORBIT_API}/libraries`;
    const libraries = libraryNames(await this.http.get(path), path);
    return Promise.all(
      libraries.map(async ({ id, name }) => {
        const { books, ebooks, audiobooks, sizeBytes } = sumStats([await this.#libraryStats(id)]);
        return { id, name, books, ebooks, audiobooks, sizeBytes };
      }),
    );
  }

  async #libraryShelf(shelf: Shelf, limit: number): Promise<BookorbitLibraryBook[]> {
    const path = `${BOOKORBIT_API}/dashboard/scrollers/${shelf}`;
    return normalizeLibraryShelf(await this.http.get(path, { limit }), path);
  }

  /** Rayons de l'onglet Lecture : en cours (lecture et écoute), à lire, suite d'une série. */
  async shelves(limit = BOOKORBIT_SHELF_LIMIT): Promise<BookorbitShelves> {
    const [reading, listening, wantToRead, upNext] = await Promise.all([
      this.#libraryShelf('continue-reading', limit),
      this.#libraryShelf('continue-listening', limit),
      this.#libraryShelf('want-to-read', limit),
      this.#libraryShelf('up-next-in-series', limit),
    ]);
    return { reading: mergeReading(reading, listening, limit), wantToRead, upNext };
  }

  /** Parcours paginé : toutes les bibliothèques de la clé, ou une seule. */
  async books(query: BookorbitBooksQuery): Promise<BookorbitBooksPage> {
    const path =
      query.library === undefined
        ? `${BOOKORBIT_API}/books/query`
        : `${BOOKORBIT_API}/libraries/${String(query.library)}/books`;
    return normalizeBooksPage(await this.http.post(path, bookQueryOf(query)), path, query.page);
  }

  /** Livres présents trouvés par la recherche de BookOrbit (#528 : correspondance d'un livre Chaptarr). */
  async candidates(q: string, size: number): Promise<BookorbitCandidate[]> {
    const path = `${BOOKORBIT_API}/books/query`;
    return normalizeCandidates(await this.http.post(path, candidatesQueryOf(q, size)), path);
  }

  /** Identifiants d'un livre d'après sa fiche (l'ASIN n'est pas sur les cartes). */
  async identifiers(id: number): Promise<BookorbitIdentifiers> {
    const path = `${BOOKORBIT_API}/books/${String(id)}`;
    const raw = await this.http.get(path);
    if (!isRecord(raw)) throw invalid(path);
    return identifiersOf(raw);
  }

  /** Fiche d'un livre et son avancement (écoute pour un livre audio, sinon lecture). */
  async book(id: number): Promise<BookorbitBookDetail> {
    const base = `${BOOKORBIT_API}/books/${String(id)}`;
    const [detail, files, audio] = await Promise.all([
      this.http.get(base),
      this.http.get(`${base}/progress`),
      this.http.get(`${base}/audio-progress`),
    ]);
    return normalizeBookDetail(detail, progressFrom(audio, files), base);
  }

  /** Livres d'une série, dans l'ordre de la série. */
  async series(id: number): Promise<BookorbitSeries> {
    const path = `${BOOKORBIT_API}/series/${String(id)}/books`;
    const raw = await this.http.get(path, { size: BOOKORBIT_GROUP_LIMIT, sort: 'seriesIndex' });
    return normalizeSeries(raw, id, path);
  }

  /** Auteur et ses livres, le plus récemment ajouté d'abord. */
  async author(id: number): Promise<BookorbitAuthor> {
    const path = `${BOOKORBIT_API}/authors/${String(id)}`;
    const [author, books] = await Promise.all([
      this.http.get(path),
      this.http.get(`${path}/books`, { size: BOOKORBIT_GROUP_LIMIT }),
    ]);
    return normalizeAuthor(author, books, id, path);
  }

  /** Liste paginée des auteurs des bibliothèques de la clé. */
  async authors(query: BookGroupsQuery): Promise<BookorbitAuthorsPage> {
    const path = `${BOOKORBIT_API}/authors`;
    return normalizeAuthorsPage(await this.http.get(path, groupsParamsOf(query)), path, query.page);
  }

  /** Liste paginée des séries des bibliothèques de la clé. */
  async seriesList(query: BookGroupsQuery): Promise<BookorbitSeriesPage> {
    const path = `${BOOKORBIT_API}/series`;
    return normalizeSeriesPage(await this.http.get(path, groupsParamsOf(query)), path, query.page);
  }

  /**
   * Séries qui contiennent des livres du type (#626), chiffres restreints à
   * ces livres : lecture de tous les livres du type rangés dans une série, puis
   * regroupement (`series-kind.ts`), `GET /series` ne filtrant pas par format.
   */
  async seriesOfKind(kind: BookorbitBookKind): Promise<BookorbitKindSeries[]> {
    const path = `${BOOKORBIT_API}/books/query`;
    const cards: unknown[] = [];
    for (let page = 0; page < BOOKORBIT_SERIES_SCAN_MAX_PAGES; page += 1) {
      const { items, total } = seriesScanPage(
        await this.http.post(path, seriesScanQueryOf(kind, page)),
        path,
      );
      cards.push(...items);
      if (items.length < BOOKORBIT_SERIES_SCAN_SIZE || cards.length >= total) break;
    }
    return aggregateSeries(cards);
  }

  /** Portrait d'un auteur (miniature), `null` s'il n'en a pas (404 de BookOrbit). */
  authorThumbnail(id: number): Promise<ProxiedImage | null> {
    return fetchImage(this.http, `${BOOKORBIT_API}/authors/${String(id)}/thumbnail`, {});
  }

  /**
   * Miniature d'un livre (JPEG), `null` si le livre n'en a pas ou n'est pas
   * visible par la clé (404 de BookOrbit). `version` (`coverVersion`) ne sert
   * qu'à distinguer deux versions de la couverture dans les caches.
   */
  thumbnail(id: number, version?: string): Promise<ProxiedImage | null> {
    return fetchImage(
      this.http,
      `${BOOKORBIT_API}/books/${String(id)}/thumbnail`,
      version === undefined || version === '' ? {} : { t: version },
    );
  }

  /** Version installée (`v3.12.0`), `null` si BookOrbit ne la donne pas. */
  async version(): Promise<string | null> {
    return versionOf(await this.http.get(`${BOOKORBIT_API}/app-info`));
  }

  // ── Envoi de fichiers (chaîne « Livres audio », #511) : voir `upload.ts`. ──

  uploadCapabilities(): Promise<BookorbitUploadCapabilities> {
    return uploadCapabilities(this.http);
  }
  createUpload(input: BookorbitUploadCreate): Promise<BookorbitUploadSession> {
    return createUpload(this.http, input);
  }
  appendChunk(input: {
    id: string;
    offset: number;
    chunk: Buffer;
    sha256: string;
  }): Promise<BookorbitUploadSession> {
    return appendChunk(this.http, input);
  }
  completeUpload(id: string): Promise<BookorbitUploadSession> {
    return completeUpload(this.http, id);
  }
  getUpload(id: string): Promise<BookorbitUploadSession> {
    return getUpload(this.http, id);
  }
  cancelUpload(id: string): Promise<void> {
    return cancelUpload(this.http, id);
  }
  bookFiles(bookId: number): Promise<{ present: boolean; files: string[] }> {
    return bookFiles(this.http, bookId);
  }
  setBookMetadata(bookId: number, metadata: BookorbitBookMetadata): Promise<void> {
    return setBookMetadata(this.http, bookId, metadata);
  }
  keyPermissions(): Promise<string[]> {
    return keyPermissions(this.http);
  }

  /**
   * Droits de la clé plus larges que nécessaire. `auth/me` ne dit que si la
   * clé est administrateur (`isSuperuser`) ; l'accès en écriture se déduit
   * d'une écriture sans effet (`PUT /reading-progress` à corps vide) : une
   * clé en lecture est refusée avant la validation (403 `API_KEY_READ_ONLY`),
   * une clé en écriture reçoit l'erreur de validation (400) et rien n'est
   * enregistré. Une réponse imprévue ne donne aucun avertissement. L'écriture
   * est justifiée si la clé porte la permission des demandes (#509), dont
   * Hubarr se sert pour approuver ou refuser, ou celle de l'envoi dans une
   * bibliothèque (#511), pour l'import de la chaîne « Livres audio ».
   */
  async keyWarnings(): Promise<ServiceTestWarning[]> {
    const [me, write] = await Promise.all([
      this.http.probe({ path: `${BOOKORBIT_API}/auth/me` }),
      this.http.probe({
        method: 'PUT',
        path: `${BOOKORBIT_API}/reading-progress`,
        json: {},
      }),
    ]);
    const warnings: ServiceTestWarning[] = [];
    const profile = me.status === 200 && me.body !== null ? parseJson(me.body) : null;
    const granted = permissions(profile);
    if (
      write.status === 400 &&
      !granted.includes(BOOKORBIT_MANAGE_REQUESTS) &&
      !granted.includes(BOOKORBIT_LIBRARY_UPLOAD)
    ) {
      warnings.push('key_write');
    }
    if (isRecord(profile) && profile.isSuperuser === true) warnings.push('key_admin');
    return warnings;
  }
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

/** Permissions effectives de la clé d'après `auth/me`. */
function permissions(profile: unknown): string[] {
  if (!isRecord(profile) || !Array.isArray(profile.permissions)) return [];
  return profile.permissions.filter((entry): entry is string => typeof entry === 'string');
}
