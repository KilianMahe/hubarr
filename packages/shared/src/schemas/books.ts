// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats de la page Livres de Chaptarr (lot 36, instance unique) :
// bibliothèque de livres et de livres audio (une liste, filtre par type de
// média, tri et pagination côté serveur), auteurs, fiche auteur et fiche
// livre, séries et fiche série (#500), recherche et ajout d'un livre (avec les
// réponses propres à Chaptarr : ajout en attente des métadonnées, choix entre
// plusieurs exemplaires, refus du serveur de métadonnées), file d'attente et
// sorties. Chemins : `/api/livres…`.
//
// Identité : les `id` sont des identifiants locaux de Chaptarr, valables pour
// une navigation mais jamais conservés par Hubarr (ils peuvent changer après
// une réparation des métadonnées) ; l'identité durable est celle du
// fournisseur (`foreignBookId`, `foreignAuthorId`).
//
// Les images ne sont jamais des URL de l'instance : `cover` et `poster` sont
// des noms de fichier servis par le proxy de Hubarr
// (`api/livres/images/<author|book>/<id>/<fichier>`).

import { z } from 'zod';
import { firstQueryValue, oneOf, phpInt } from './query-params';
import { qualityProfileSummarySchema, rootFolderSummarySchema } from './movie-library';

/** Types de média d'une ligne de Chaptarr. */
export const BOOK_MEDIA_TYPES = ['ebook', 'audiobook'] as const;
export type BookMediaType = (typeof BOOK_MEDIA_TYPES)[number];
export const bookMediaTypeSchema = z.enum(BOOK_MEDIA_TYPES);

export function isBookMediaType(value: unknown): value is BookMediaType {
  return typeof value === 'string' && (BOOK_MEDIA_TYPES as readonly string[]).includes(value);
}

/** Nom de fichier d'image accepté par le proxy (`cover.jpg`, `poster-250.jpg`…). */
export const BOOK_IMAGE_FILE =
  /^(poster|cover|headshot|fanart|banner|logo)(-250|-500)?\.(jpg|jpeg|png|webp)$/;

const nullableString = z.string().nullable();

/** Livre (ou livre audio) de la bibliothèque. */
export const bookSchema = z.object({
  id: z.number().int(),
  authorId: z.number().int(),
  authorName: nullableString,
  title: z.string(),
  /** Séries et positions (« Discworld #1 ; … »). */
  seriesTitle: nullableString,
  disambiguation: nullableString,
  overview: nullableString,
  mediaType: bookMediaTypeSchema.nullable(),
  monitored: z.boolean(),
  releaseDate: nullableString,
  added: nullableString,
  genres: z.array(z.string()),
  pageCount: z.number().int(),
  /** Durée d'un livre audio (minutes), 0 si inconnue. */
  durationMinutes: z.number().int(),
  narrator: nullableString,
  cover: nullableString,
  /** Identifiant du fournisseur (durable). */
  foreignBookId: nullableString,
  /** ASIN Audible du livre audio, si Chaptarr le connaît (#459 : badge « Dans Chaptarr »). */
  asin: nullableString.optional(),
  bookFileCount: z.number().int(),
  sizeOnDisk: z.number(),
  /** Téléchargement en cours (Chaptarr l'a envoyé à un client). */
  grabbed: z.boolean(),
});
export type Book = z.infer<typeof bookSchema>;

export const bookLinkSchema = z.object({ name: z.string(), url: z.string() });

/** Auteur de la bibliothèque. */
export const bookAuthorSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  sortName: z.string(),
  disambiguation: nullableString,
  /** `continuing` ou `ended`. */
  status: nullableString,
  /** Suivi de chaque format (`null` : format non configuré pour cet auteur). */
  ebookMonitored: z.boolean().nullable(),
  audiobookMonitored: z.boolean().nullable(),
  overview: nullableString,
  genres: z.array(z.string()),
  path: nullableString,
  poster: nullableString,
  foreignAuthorId: nullableString,
  added: nullableString,
  bookCount: z.number().int(),
  bookFileCount: z.number().int(),
  sizeOnDisk: z.number(),
  links: z.array(bookLinkSchema),
});
export type BookAuthor = z.infer<typeof bookAuthorSchema>;

/** Auteur suivi pour au moins un format. */
export function isAuthorMonitored(author: BookAuthor): boolean {
  return author.ebookMonitored === true || author.audiobookMonitored === true;
}

/** Fichier d'un livre. */
export const bookFileSchema = z.object({
  id: z.number().int(),
  path: nullableString,
  size: z.number(),
  quality: nullableString,
  mediaType: bookMediaTypeSchema.nullable(),
  narrator: nullableString,
  dateAdded: nullableString,
});
export type BookFile = z.infer<typeof bookFileSchema>;

/**
 * Chemin relatif d'une image en cache de Chaptarr, servie par le proxy de
 * Hubarr (`api/livres/images/<kind>/<id>/<fichier>`, sans `/` initial : le
 * front suit la balise `<base>`). `size` : variante réduite (`cover-250.jpg`).
 */
export function bookImagePath(
  kind: 'author' | 'book',
  id: number,
  file: string | null,
  size?: 250 | 500,
): string | null {
  if (file === null) return null;
  // Taille déjà présente dans le nom (`poster-250.jpg`, renvoyé tel quel par
  // Chaptarr pour les auteurs) : remplacée, jamais doublée (`poster-250-250.jpg`).
  const sized =
    size === undefined
      ? file
      : file.replace(/(?:-250|-500)?\.(jpg|jpeg|png|webp)$/, `-${String(size)}.$1`);
  return `api/livres/images/${kind}/${String(id)}/${encodeURIComponent(sized)}`;
}

// ── Bibliothèque ────────────────────────────────────────────────────────────

export const BOOK_FILTERS = ['all', 'monitored', 'unmonitored', 'missing', 'downloaded'] as const;
export type BookFilter = (typeof BOOK_FILTERS)[number];
/** Filtre par type de média : tous, livres, livres audio. */
export const BOOK_MEDIA_FILTERS = ['all', ...BOOK_MEDIA_TYPES] as const;
export type BookMediaFilter = (typeof BOOK_MEDIA_FILTERS)[number];
export const BOOK_SORTS = ['title', 'author', 'added', 'release', 'size'] as const;
export type BookSort = (typeof BOOK_SORTS)[number];
export const BOOK_PER_PAGE_MAX = 200;

export interface BookLibraryQuery {
  search: string;
  filter: BookFilter;
  media: BookMediaFilter;
  sort: BookSort;
  order: 'asc' | 'desc';
  page: number;
  perPage: number;
}

/** Ordre par défaut d'un tri : alphabétique croissant, le reste décroissant. */
export function defaultBookOrder(sort: BookSort): 'asc' | 'desc' {
  return sort === 'title' || sort === 'author' ? 'asc' : 'desc';
}

/** Critères de la bibliothèque lus de façon tolérante (valeur inconnue → défaut). */
export function parseBookLibraryQuery(
  raw: Record<string, unknown>,
  defaultPerPage: number,
): BookLibraryQuery {
  const sort = oneOf(BOOK_SORTS, firstQueryValue(raw.sort)) ?? 'title';
  const perPage = phpInt(firstQueryValue(raw.perPage));
  return {
    search: (firstQueryValue(raw.search) ?? '').trim().slice(0, 200),
    filter: oneOf(BOOK_FILTERS, firstQueryValue(raw.filter)) ?? 'all',
    media: oneOf(BOOK_MEDIA_FILTERS, firstQueryValue(raw.media)) ?? 'all',
    sort,
    order: oneOf(['asc', 'desc'] as const, firstQueryValue(raw.order)) ?? defaultBookOrder(sort),
    page: Math.max(1, phpInt(firstQueryValue(raw.page))),
    perPage: perPage > 0 ? Math.min(perPage, BOOK_PER_PAGE_MAX) : defaultPerPage,
  };
}

export const bookLibraryStatsSchema = z.object({
  books: z.number().int(),
  ebooks: z.number().int(),
  audiobooks: z.number().int(),
  monitored: z.number().int(),
  downloaded: z.number().int(),
  sizeOnDisk: z.number(),
});
export type BookLibraryStats = z.infer<typeof bookLibraryStatsSchema>;

export const bookLibraryResponseSchema = z.object({
  items: z.array(bookSchema),
  total: z.number().int(),
  libraryTotal: z.number().int(),
  page: z.number().int(),
  perPage: z.number().int(),
  stats: bookLibraryStatsSchema,
});
export type BookLibraryResponse = z.infer<typeof bookLibraryResponseSchema>;

export const bookAuthorsResponseSchema = z.object({ items: z.array(bookAuthorSchema) });
export type BookAuthorsResponse = z.infer<typeof bookAuthorsResponseSchema>;

// ── Fiches ──────────────────────────────────────────────────────────────────

export const bookAuthorDetailSchema = z.object({
  author: bookAuthorSchema,
  books: z.array(bookSchema),
});
export type BookAuthorDetail = z.infer<typeof bookAuthorDetailSchema>;

export const bookDetailSchema = z.object({
  book: bookSchema,
  author: z.object({ id: z.number().int(), name: z.string() }),
  files: z.array(bookFileSchema),
});
export type BookDetail = z.infer<typeof bookDetailSchema>;

/** Suivi d'un auteur pour un format. */
export const bookAuthorMonitorRequestSchema = z.object({
  mediaType: bookMediaTypeSchema,
  monitored: z.boolean(),
});
export type BookAuthorMonitorRequest = z.infer<typeof bookAuthorMonitorRequestSchema>;

// ── Séries (#500) ───────────────────────────────────────────────────────────

/**
 * Couverture d'une série : celle du premier livre de la série présent dans la
 * bibliothèque qui en a une (servie par le proxy des livres, `bookImagePath`).
 */
export const bookSeriesCoverSchema = z.object({
  bookId: z.number().int(),
  file: z.string(),
});

/** Série de Chaptarr (une par type de média : Chaptarr sépare livres et livres audio). */
export const bookSeriesSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  description: nullableString,
  mediaType: bookMediaTypeSchema.nullable(),
  /** Identifiant du fournisseur (durable). */
  foreignSeriesId: nullableString,
  /** Livres de la série présents dans la bibliothèque. */
  bookCount: z.number().int(),
  /** Parmi eux, livres qui ont au moins un fichier. */
  bookFileCount: z.number().int(),
  /** Titres principaux connus de la série (fournisseur), 0 si inconnu. */
  workCount: z.number().int(),
  cover: bookSeriesCoverSchema.nullable(),
});
export type BookSeries = z.infer<typeof bookSeriesSchema>;

export const bookSeriesListResponseSchema = z.object({ items: z.array(bookSeriesSchema) });
export type BookSeriesListResponse = z.infer<typeof bookSeriesListResponseSchema>;

/** Livre d'une série, avec sa position (« 1 », « 2.5 », « 1-3 »… ; `null` si inconnue). */
export const bookSeriesEntrySchema = z.object({
  position: nullableString,
  book: bookSchema,
});
export type BookSeriesEntry = z.infer<typeof bookSeriesEntrySchema>;

/** Fiche d'une série : ses livres de la bibliothèque, dans l'ordre de la série. */
export const bookSeriesDetailSchema = z.object({
  series: bookSeriesSchema,
  books: z.array(bookSeriesEntrySchema),
});
export type BookSeriesDetail = z.infer<typeof bookSeriesDetailSchema>;

// ── Recherche et ajout ──────────────────────────────────────────────────────

export const bookLookupItemSchema = z.object({
  foreignBookId: z.string(),
  title: z.string(),
  authorName: nullableString,
  foreignAuthorId: nullableString,
  seriesTitle: nullableString,
  releaseDate: nullableString,
  overview: nullableString,
  pageCount: z.number().int(),
  /** Type de média d'un exemplaire déjà dans la bibliothèque. */
  mediaType: bookMediaTypeSchema.nullable(),
  narrator: nullableString,
  /** Id dans la bibliothèque si cet exemplaire y est déjà. */
  libraryId: z.number().int().nullable(),
});
export type BookLookupItem = z.infer<typeof bookLookupItemSchema>;
export const bookLookupResponseSchema = z.array(bookLookupItemSchema);
export const bookLookupQuerySchema = z.object({
  term: z.string().trim().min(1).max(200),
  mediaType: bookMediaTypeSchema.optional(),
});

export const bookAddRequestSchema = z.object({
  /** Recherche d'origine : le serveur la relance pour retrouver la ressource complète. */
  term: z.string().trim().min(1).max(200),
  foreignBookId: z.string().trim().min(1).max(100),
  mediaType: bookMediaTypeSchema,
  rootFolderPath: z.string().trim().min(1).max(4096),
  qualityProfileId: z.number().int().positive(),
  metadataProfileId: z.number().int().positive(),
  monitored: z.boolean(),
  searchForNewBook: z.boolean(),
});
export type BookAddRequest = z.infer<typeof bookAddRequestSchema>;

/** Exemplaire proposé quand l'identifiant désigne plusieurs lignes (409 de Chaptarr). */
export const bookCandidateSchema = z.object({
  id: z.number().int(),
  entityType: nullableString,
  title: z.string(),
  authorName: nullableString,
  mediaType: bookMediaTypeSchema.nullable(),
  narrator: nullableString,
  disambiguation: nullableString,
  monitored: z.boolean().nullable(),
  hasFiles: z.boolean().nullable(),
});
export type BookCandidate = z.infer<typeof bookCandidateSchema>;

/**
 * Issue d'un ajout : `added` (livre créé), `pending` (métadonnées en cours de
 * préparation : Chaptarr termine l'ajout plus tard, ce n'est pas un échec),
 * `ambiguous` (plusieurs exemplaires possibles : l'utilisateur choisit),
 * `refused` (le serveur de métadonnées refuse ce titre : ne pas réessayer).
 */
export const bookAddResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('added'), id: z.number().int(), title: z.string() }),
  z.object({ status: z.literal('pending'), message: nullableString }),
  z.object({ status: z.literal('ambiguous'), candidates: z.array(bookCandidateSchema) }),
  z.object({ status: z.literal('refused'), message: nullableString }),
]);
export type BookAddResponse = z.infer<typeof bookAddResponseSchema>;

/** Profils et dossiers proposés à l'ajout, pour un type de média. */
export const bookOptionsSchema = z.object({
  qualityProfiles: z.array(qualityProfileSummarySchema),
  metadataProfiles: z.array(qualityProfileSummarySchema),
  rootFolders: z.array(rootFolderSummarySchema),
});
export type BookOptions = z.infer<typeof bookOptionsSchema>;
export const bookOptionsQuerySchema = z.object({ mediaType: bookMediaTypeSchema });

// ── File d'attente, sorties ─────────────────────────────────────────────────

export const bookQueueItemSchema = z.object({
  id: z.number().int(),
  authorId: z.number().int().nullable(),
  bookId: z.number().int().nullable(),
  authorName: nullableString,
  bookTitle: nullableString,
  mediaType: bookMediaTypeSchema.nullable(),
  title: z.string(),
  status: z.string(),
  trackedDownloadState: nullableString,
  trackedDownloadStatus: nullableString,
  /** Import en attente de confirmation dans Chaptarr. */
  awaitingImportConfirmation: z.boolean(),
  size: z.number(),
  sizeleft: z.number(),
  /** Avancement (0 à 100). */
  progress: z.number(),
  timeleft: nullableString,
  estimatedCompletionTime: nullableString,
  protocol: nullableString,
  downloadClient: nullableString,
  quality: nullableString,
  errorMessage: nullableString,
  statusMessages: z.array(z.string()),
  downloadId: nullableString,
});
export type BookQueueItem = z.infer<typeof bookQueueItemSchema>;
export const bookQueueResponseSchema = z.object({
  items: z.array(bookQueueItemSchema),
  total: z.number().int(),
});
export type BookQueueResponse = z.infer<typeof bookQueueResponseSchema>;

/** Fenêtre des sorties : 14 jours passés, 90 jours à venir. */
export const BOOK_RELEASES_PAST_DAYS = 14;
export const BOOK_RELEASES_FUTURE_DAYS = 90;
export const bookReleasesResponseSchema = z.object({ items: z.array(bookSchema) });
export type BookReleasesResponse = z.infer<typeof bookReleasesResponseSchema>;
