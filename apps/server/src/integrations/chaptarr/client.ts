// SPDX-License-Identifier: AGPL-3.0-or-later
// Client Chaptarr (API native v1, lot 36) : auteurs, livres et livres audio,
// fichiers, séries (#500), recherche et ajout d'un livre, file d'attente,
// import manuel et historique du grab (lot 36d), calendrier des sorties,
// profils de qualité et de métadonnées et dossiers racine par type de média,
// commandes et images en cache de l'instance. Les ressources communes
// aux *arr (commandes, système, file d'attente) viennent de `ArrClient`,
// réécrites en `/api/v1/…`.
//
// Chaptarr n'est appelé que par son API native : jamais par ses routes de
// compatibilité Readarr (`/readarr/…`, `/audiobook`, `/ebook`), qui parlent un
// autre dialecte d'identifiants. Ses réponses propres à l'ajout sont traduites
// (`addBook`, qui pose ensuite le suivi du livre ajouté, #502) : 202
// (métadonnées en préparation : ajout en attente, pas un
// échec), 409 (identifiant ambigu : les exemplaires candidats), 422 (refus
// déclaré du serveur de métadonnées : ne pas réessayer) ; un 503 (panne
// temporaire des métadonnées) reste une `UpstreamError` de statut 503, que la
// route traduit en `METADATA_UNAVAILABLE`.

import type {
  Book,
  BookAddResponse,
  BookAuthor,
  BookFile,
  BookLookupItem,
  BookMediaType,
  BookQueueItem,
} from '@hubarr/shared';
import { ArrClient } from '../arr/client';
import { fetchImage, type ProxiedImage } from '../activity/common';
import { UpstreamError } from '../http';
import {
  normalizeAuthor,
  normalizeBook,
  normalizeBookFile,
  normalizeCandidates,
  normalizeLookup,
  normalizeQueueRecord,
} from './normalize';
import type {
  ChaptarrAuthorResource,
  ChaptarrBookResource,
  ChaptarrHistoryResource,
  ChaptarrManualImportResource,
  ChaptarrMetadataProfileResource,
  ChaptarrPaths,
  ChaptarrPendingBookRequestResource,
  ChaptarrQualityProfileResource,
  ChaptarrQueueResource,
  ChaptarrRootFolderResource,
  ChaptarrSeriesResource,
} from './types';

/** Bibliothèque complète : `/api/v1/book` peut être lent sur une grosse instance. */
export const CHAPTARR_LIBRARY_TIMEOUT_MS = 30_000;
/** Recherche de livres : Chaptarr interroge son serveur de métadonnées. */
export const CHAPTARR_LOOKUP_TIMEOUT_MS = 20_000;
/** Taille de page de la file d'attente. */
export const CHAPTARR_QUEUE_PAGE_SIZE = 100;

export interface BookRemovalOptions {
  deleteFiles?: boolean;
  addImportExclusion?: boolean;
}

export interface BookAddOptions {
  term: string;
  foreignBookId: string;
  mediaType: BookMediaType;
  rootFolderPath: string;
  qualityProfileId: number;
  metadataProfileId: number;
  monitored: boolean;
  searchForNewBook: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function messageOf(body: unknown): string | null {
  if (!isRecord(body)) return null;
  for (const key of ['message', 'error'] as const) {
    const value = body[key];
    if (typeof value === 'string' && value.trim() !== '') return value;
  }
  return null;
}

export class ChaptarrClient extends ArrClient<ChaptarrPaths> {
  constructor(http: ConstructorParameters<typeof ArrClient>[0]) {
    super(http, 'v1');
  }

  // ── Auteurs ────────────────────────────────────────────────────────────────

  async rawAuthors(timeoutMs?: number): Promise<ChaptarrAuthorResource[]> {
    return (
      (await this.api.get('/api/v1/author', timeoutMs === undefined ? {} : { timeoutMs })) ?? []
    );
  }

  async authors(timeoutMs?: number): Promise<BookAuthor[]> {
    return (await this.rawAuthors(timeoutMs)).map(normalizeAuthor);
  }

  async rawAuthor(id: number): Promise<ChaptarrAuthorResource> {
    const path = '/api/v1/author/{id}';
    return this.required(await this.api.get(path, { params: { id } }), path);
  }

  async author(id: number): Promise<BookAuthor> {
    return normalizeAuthor(await this.rawAuthor(id));
  }

  /** Suivi de l'auteur pour un format (route dédiée de Chaptarr). */
  async setAuthorMonitored(
    id: number,
    mediaType: BookMediaType,
    monitored: boolean,
  ): Promise<void> {
    await this.api.put('/api/v1/author/{id}/monitor/{mediaType}', {
      params: { id, mediaType },
      body: { monitored },
    });
  }

  async deleteAuthor(id: number, options: BookRemovalOptions = {}): Promise<void> {
    await this.api.delete('/api/v1/author/{id}', {
      params: { id },
      query: {
        deleteFiles: options.deleteFiles ?? false,
        addImportListExclusion: options.addImportExclusion ?? false,
        // Suppression de l'auteur entier, ses deux formats (route native sans préfixe).
        applyToBothFormats: true,
      },
    });
  }

  // ── Livres ─────────────────────────────────────────────────────────────────

  async rawBooks(timeoutMs?: number): Promise<ChaptarrBookResource[]> {
    return (await this.api.get('/api/v1/book', timeoutMs === undefined ? {} : { timeoutMs })) ?? [];
  }

  /** Livres de la bibliothèque, ou d'un auteur ; `authorNames` complète le nom de l'auteur. */
  async books(
    options: { authorId?: number; timeoutMs?: number } = {},
    authorNames?: ReadonlyMap<number, string>,
  ): Promise<Book[]> {
    const found = await this.api.get('/api/v1/book', {
      ...(options.authorId === undefined ? {} : { query: { authorId: options.authorId } }),
      ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
    });
    return (found ?? []).map((raw) => normalizeBook(raw, authorNames));
  }

  async rawBook(id: number): Promise<ChaptarrBookResource> {
    const path = '/api/v1/book/{id}';
    return this.required(await this.api.get(path, { params: { id } }), path);
  }

  async book(id: number): Promise<Book> {
    return normalizeBook(await this.rawBook(id));
  }

  async setBooksMonitored(bookIds: readonly number[], monitored: boolean): Promise<void> {
    await this.api.put('/api/v1/book/monitor', { body: { bookIds: [...bookIds], monitored } });
  }

  /** Supprime une ligne (un format) ; l'autre format du même titre est gardé. */
  async deleteBook(id: number, options: BookRemovalOptions = {}): Promise<void> {
    await this.api.delete('/api/v1/book/{id}', {
      params: { id },
      query: {
        deleteFiles: options.deleteFiles ?? false,
        addImportListExclusion: options.addImportExclusion ?? false,
      },
    });
  }

  /** Chemins des fichiers suivis d'un auteur (fichiers orphelins, lot 36c). */
  async bookFilePaths(authorId: number): Promise<string[]> {
    const files = await this.api.get('/api/v1/bookfile', {
      query: { authorId },
      timeoutMs: CHAPTARR_LIBRARY_TIMEOUT_MS,
    });
    return (files ?? []).flatMap((file) =>
      typeof file.path === 'string' && file.path !== '' ? [file.path] : [],
    );
  }

  async bookFiles(bookId: number): Promise<BookFile[]> {
    const found = await this.api.get('/api/v1/bookfile', { query: { bookId: [bookId] } });
    return (found ?? []).map(normalizeBookFile);
  }

  // ── Séries (#500) ──────────────────────────────────────────────────────────

  /**
   * Séries d'un auteur (une par type de média), brutes : la route les relie aux
   * livres. Comme Readarr, Chaptarr ne liste les séries que **par auteur** :
   * sans `authorId`, `/api/v1/series` répond une liste vide.
   */
  async rawSeriesList(authorId: number): Promise<ChaptarrSeriesResource[]> {
    return (await this.api.get('/api/v1/series', { query: { authorId } })) ?? [];
  }

  async rawSeries(id: number): Promise<ChaptarrSeriesResource> {
    const path = '/api/v1/series/{seriesId}';
    return this.required(await this.api.get(path, { params: { seriesId: id } }), path);
  }

  // ── Recherche et ajout ─────────────────────────────────────────────────────

  async rawLookup(term: string, mediaType?: BookMediaType): Promise<ChaptarrBookResource[]> {
    return (
      (await this.api.get('/api/v1/book/lookup', {
        query: { term, ...(mediaType === undefined ? {} : { mediaType }) },
        timeoutMs: CHAPTARR_LOOKUP_TIMEOUT_MS,
      })) ?? []
    );
  }

  async lookup(term: string, mediaType?: BookMediaType): Promise<BookLookupItem[]> {
    return (await this.rawLookup(term, mediaType)).flatMap((raw) => {
      const item = normalizeLookup(raw);
      return item === null ? [] : [item];
    });
  }

  /**
   * Ajoute un livre trouvé par la recherche : la ressource de la recherche
   * (relancée avec le même terme) est renvoyée avec l'auteur, le dossier, les
   * profils et les options d'ajout, pour le seul type de média demandé.
   */
  async addBook(options: BookAddOptions): Promise<BookAddResponse> {
    // Résultat distant de préférence ; à défaut, un exemplaire local du même
    // titre (l'autre format), dont l'id local n'est pas repris.
    const matches = (await this.rawLookup(options.term)).filter(
      (book) => book.foreignBookId === options.foreignBookId,
    );
    const found = matches.find((book) => (book.id ?? 0) <= 0) ??
      matches[0] ?? { foreignBookId: options.foreignBookId };
    // Nouvel auteur : Chaptarr importe tous ses livres (la série comprise) et
    // ignore `monitored` du livre (#502). `specificBook` + `booksToMonitor` ne
    // suit que le livre demandé, y compris quand l'ajout est mis en attente
    // (202) et que Chaptarr crée le livre plus tard ; les autres restent non
    // suivis.
    const author: ChaptarrAuthorResource = {
      ...(found.author ?? {}),
      rootFolderPath: options.rootFolderPath,
      qualityProfileId: options.qualityProfileId,
      metadataProfileId: options.metadataProfileId,
      addOptions: options.monitored
        ? {
            monitor: 'specificBook',
            booksToMonitor: [options.foreignBookId],
            mediaType: options.mediaType,
            searchForMissingBooks: false,
          }
        : { monitor: 'none', searchForMissingBooks: false },
    };
    // Livre suivi : la recherche part après la pose du suivi (`followAdded`),
    // pas à l'ajout, où le livre peut encore être non suivi.
    const searchAfter = options.monitored && options.searchForNewBook;
    const resource: ChaptarrBookResource = {
      ...found,
      id: 0,
      author,
      mediaType: options.mediaType,
      monitored: options.monitored,
      addOptions: {
        searchForNewBook: options.searchForNewBook && !searchAfter,
        monitorBook: options.monitored,
      },
    };
    const path = '/api/v1/book';
    const response = await this.http.request({
      method: 'POST',
      path,
      query: { mediaType: options.mediaType },
      json: resource,
      timeoutMs: CHAPTARR_LOOKUP_TIMEOUT_MS,
      acceptStatus: (status) => status === 409 || status === 422,
    });
    const body = response.data;
    if (response.status === 409) {
      return {
        status: 'ambiguous',
        candidates: normalizeCandidates(body ?? {}),
      };
    }
    if (response.status === 422) return { status: 'refused', message: messageOf(body) };
    if (response.status === 202) {
      const pending = (body ?? {}) as ChaptarrPendingBookRequestResource;
      return { status: 'pending', message: pending.message ?? null };
    }
    if (!isRecord(body)) {
      throw new UpstreamError('invalid_response', {
        service: this.http.service,
        method: 'POST',
        path,
        status: response.status,
        message: 'empty body',
      });
    }
    const book = normalizeBook(body);
    const id = options.monitored ? await this.followAdded(book, options, searchAfter) : book.id;
    return { status: 'added', id, title: book.title };
  }

  /**
   * Suit le livre ajouté, au format demandé (#502) : Chaptarr ne garde pas
   * toujours `monitored` du livre à la création de l'auteur. Si la réponse
   * désigne l'autre format du même titre, la ligne du bon format est cherchée
   * parmi les livres de l'auteur. Puis lance la recherche demandée, une fois
   * le livre suivi. Renvoie l'id du livre suivi.
   */
  private async followAdded(
    added: Book,
    options: BookAddOptions,
    search: boolean,
  ): Promise<number> {
    let id = added.id;
    if (added.mediaType !== null && added.mediaType !== options.mediaType) {
      const rows = await this.books({ authorId: added.authorId });
      const match = rows.find(
        (row) => row.foreignBookId === options.foreignBookId && row.mediaType === options.mediaType,
      );
      // Introuvable : ne jamais suivre l'autre format à sa place.
      if (!match) return id;
      id = match.id;
    }
    await this.setBooksMonitored([id], true);
    if (search) await this.searchBooks([id]);
    return id;
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  refreshAuthor(authorId: number): Promise<number | null> {
    return this.commandId('RefreshAuthor', { authorId });
  }

  searchAuthor(authorId: number): Promise<number | null> {
    return this.commandId('AuthorSearch', { authorId });
  }

  searchBooks(bookIds: readonly number[]): Promise<number | null> {
    return this.commandId('BookSearch', { bookIds: [...bookIds] });
  }

  // ── File d'attente, calendrier ─────────────────────────────────────────────

  async rawQueue(): Promise<{ records: ChaptarrQueueResource[]; total: number }> {
    const page = await this.api.get('/api/v1/queue', {
      query: { pageSize: CHAPTARR_QUEUE_PAGE_SIZE, includeAuthor: true, includeBook: true },
    });
    const records = page?.records ?? [];
    return { records, total: Math.max(page?.totalRecords ?? 0, records.length) };
  }

  /**
   * File complète, éléments d'auteurs inconnus compris (import automatique,
   * lot 36d), page par page.
   */
  async rawQueueAll(
    pageSize = CHAPTARR_QUEUE_PAGE_SIZE,
    maxPages = 20,
  ): Promise<ChaptarrQueueResource[]> {
    const records: ChaptarrQueueResource[] = [];
    for (let page = 1; page <= maxPages; page += 1) {
      const result = await this.api.get('/api/v1/queue', {
        query: { page, pageSize, includeUnknownAuthorItems: true },
      });
      const batch = result?.records ?? [];
      records.push(...batch);
      if (batch.length < pageSize || records.length >= (result?.totalRecords ?? 0)) break;
    }
    return records;
  }

  async queue(): Promise<{ items: BookQueueItem[]; total: number }> {
    const { records, total } = await this.rawQueue();
    return { items: records.map(normalizeQueueRecord), total };
  }

  /**
   * Livres sortis entre `now - daysBefore` et `now + daysAhead` (dates en UTC) ;
   * suivis seulement, sauf `unmonitored`.
   */
  async calendar(
    daysAhead: number,
    daysBefore = 0,
    now = new Date(),
    unmonitored = false,
  ): Promise<Book[]> {
    const day = 86_400_000;
    const start = new Date(now.getTime() - daysBefore * day).toISOString();
    const end = new Date(now.getTime() + daysAhead * day).toISOString();
    const found = await this.api.get('/api/v1/calendar', {
      query: { start, end, includeAuthor: true, unmonitored },
    });
    return (found ?? []).map((raw) => normalizeBook(raw));
  }

  // ── Import manuel (lot 36d) ────────────────────────────────────────────────

  /**
   * Aperçu de l'import manuel : par `downloadId` (contexte du grab), sinon par
   * dossier. Chaptarr y identifie l'auteur, le livre et l'édition.
   */
  async manualImportPreview(
    source: { downloadId: string } | { folder: string },
    filterExistingFiles = true,
  ): Promise<ChaptarrManualImportResource[]> {
    return (
      (await this.api.get('/api/v1/manualimport', {
        query: { ...source, filterExistingFiles, replaceExistingFiles: false },
        timeoutMs: CHAPTARR_LIBRARY_TIMEOUT_MS,
      })) ?? []
    );
  }

  /** Livres importés depuis `date`, avec leur auteur (résumé de la semaine, lot 39). */
  async importsSince(date: Date): Promise<ChaptarrHistoryResource[]> {
    return (
      (await this.api.get('/api/v1/history/since', {
        query: {
          date: `${date.toISOString().slice(0, 19)}Z`,
          eventType: 'bookFileImported',
          includeBook: true,
          includeAuthor: true,
        },
        timeoutMs: CHAPTARR_LIBRARY_TIMEOUT_MS,
      })) ?? []
    );
  }

  /**
   * Tous les événements depuis `date`, avec livre et auteur (notifications
   * d'import, #458 : imports et suppressions pour mise à niveau).
   */
  async eventsSince(date: Date): Promise<ChaptarrHistoryResource[]> {
    return (
      (await this.api.get('/api/v1/history/since', {
        query: {
          date: `${date.toISOString().slice(0, 19)}Z`,
          includeBook: true,
          includeAuthor: true,
        },
        timeoutMs: CHAPTARR_LIBRARY_TIMEOUT_MS,
      })) ?? []
    );
  }

  /** Événements « grabbed » d'un téléchargement : les livres visés par la release. */
  async grabHistory(downloadId: string): Promise<ChaptarrHistoryResource[]> {
    const page = await this.api.get('/api/v1/history', {
      query: { downloadId, eventType: [1], pageSize: 1_000 },
    });
    return (page?.records ?? []).filter((record) => record.eventType === 'grabbed');
  }

  /** Lance l'import des fichiers choisis ; renvoie l'id de la commande. */
  manualImport(
    files: readonly Record<string, unknown>[],
    importMode: 'auto' | 'move' | 'copy' = 'auto',
  ): Promise<number | null> {
    return this.commandId('ManualImport', {
      importMode,
      replaceExistingFiles: false,
      files: [...files],
    });
  }

  // ── Profils, dossiers racine (par type de média) ───────────────────────────

  async qualityProfilesFor(mediaType: BookMediaType): Promise<ChaptarrQualityProfileResource[]> {
    const found = (await this.api.get('/api/v1/qualityprofile', { query: { mediaType } })) ?? [];
    // Filtre redondant : une instance qui ignorerait `mediaType` ne propose
    // pas un profil de l'autre format.
    return found.filter(
      (profile) => profile.profileType == null || profile.profileType === mediaType,
    );
  }

  async metadataProfilesFor(mediaType: BookMediaType): Promise<ChaptarrMetadataProfileResource[]> {
    return (await this.api.get('/api/v1/metadataprofile', { query: { mediaType } })) ?? [];
  }

  async rootFoldersFor(mediaType: BookMediaType): Promise<ChaptarrRootFolderResource[]> {
    return (await this.api.get('/api/v1/rootfolder', { query: { mediaType } })) ?? [];
  }

  // ── Images ─────────────────────────────────────────────────────────────────

  /**
   * Image en cache de l'instance (`MediaCover`), `null` si elle n'existe pas.
   * Le nom de fichier est validé par l'appelant (`BOOK_IMAGE_FILE`).
   */
  image(kind: 'author' | 'book', id: number, file: string): Promise<ProxiedImage | null> {
    return fetchImage(
      this.http,
      `/api/v1/mediacover/${kind}/${id}/${encodeURIComponent(file)}`,
      {},
    );
  }
}
