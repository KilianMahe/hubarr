// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats de BookOrbit (#507), bibliothèque de lecture (ebooks, livres
// audio) : livres normalisés des widgets « Livres récents » et « Lecture en
// cours », chiffres de la tuile des Indicateurs, et pages BookOrbit de la
// famille Livres (#508), livre de Chaptarr reconnu dans BookOrbit (#528).
// Les données sont celles du propriétaire de la clé BookOrbit ; aucune URL BookOrbit n'en sort : les
// couvertures passent par `/api/bookorbit/books/:id/thumbnail`.

import { z } from 'zod';
import { bookGroupsQuerySchema } from './book-groups';

/** Formats des livres audio (fichier principal), les autres sont des ebooks. */
export const BOOKORBIT_AUDIO_FORMATS = ['m4b', 'mp3', 'm4a', 'opus', 'ogg', 'flac'] as const;

export function isBookorbitAudioFormat(format: string | null): boolean {
  return format !== null && (BOOKORBIT_AUDIO_FORMATS as readonly string[]).includes(format);
}

export const bookorbitBookKindSchema = z.enum(['ebook', 'audiobook']);
export type BookorbitBookKind = z.infer<typeof bookorbitBookKindSchema>;

export const bookorbitBookSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  authors: z.array(z.string()),
  /** Format du fichier principal (`epub`, `m4b`…), `null` s'il n'est pas connu. */
  format: z.string().nullable(),
  kind: bookorbitBookKindSchema,
  /** Avancement de lecture ou d'écoute (0-100), `null` sans progression. */
  progress: z.number().min(0).max(100).nullable(),
  /** Couverture disponible (sinon icône du type de livre). */
  hasCover: z.boolean(),
  /** Version de la couverture : invalide le cache du navigateur quand elle change. */
  coverVersion: z.string(),
  addedAt: z.string().nullable(),
  /** Dernière activité de lecture (ordre de « Lecture en cours »). */
  readAt: z.string().nullable(),
});
export type BookorbitBook = z.infer<typeof bookorbitBookSchema>;

/** `GET /api/bookorbit/recent` : derniers livres ajoutés. */
export const bookorbitRecentSchema = z.object({
  books: z.array(bookorbitBookSchema),
});
export type BookorbitRecent = z.infer<typeof bookorbitRecentSchema>;

/** `GET /api/bookorbit/reading` : lectures et écoutes en cours, la plus récente d'abord. */
export const bookorbitReadingSchema = z.object({
  books: z.array(bookorbitBookSchema),
});
export type BookorbitReading = z.infer<typeof bookorbitReadingSchema>;

/** `GET /api/bookorbit/stats` : chiffres des bibliothèques visibles par la clé. */
export const bookorbitStatsSchema = z.object({
  libraries: z.number().int().nonnegative(),
  books: z.number().int().nonnegative(),
  ebooks: z.number().int().nonnegative(),
  audiobooks: z.number().int().nonnegative(),
  sizeBytes: z.number().nonnegative(),
});
export type BookorbitStats = z.infer<typeof bookorbitStatsSchema>;

/** Paramètres de la miniature : version de la couverture (cache immuable). */
export const bookorbitThumbnailQuerySchema = z.object({
  t: z.string().max(200).optional(),
});
export const bookorbitBookParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

// ── Onglet Lecture de la page Livres (#508) ─────────────────────────────────
// Bibliothèques, rayons, parcours paginé et fiches d'un livre, d'une série et
// d'un auteur, lus avec la clé BookOrbit. Aucun chemin du serveur BookOrbit
// (`folderPath`, `absolutePath`) n'en sort.

/** Statut de lecture posé dans BookOrbit (par le compte de la clé). */
export const BOOKORBIT_READ_STATUSES = [
  'unread',
  'want_to_read',
  'reading',
  'on_hold',
  'rereading',
  'read',
  'skimmed',
  'abandoned',
] as const;
export const bookorbitReadStatusSchema = z.enum(BOOKORBIT_READ_STATUSES);
export type BookorbitReadStatus = z.infer<typeof bookorbitReadStatusSchema>;

/** Livre d'une liste de l'onglet Lecture : carte des widgets, série et statut en plus. */
export const bookorbitLibraryBookSchema = bookorbitBookSchema.extend({
  libraryId: z.number().int(),
  seriesId: z.number().int().nullable(),
  seriesName: z.string().nullable(),
  /** Numéro dans la série (« 2 », « 2.5 »), `null` hors série. */
  seriesIndex: z.string().nullable(),
  readStatus: bookorbitReadStatusSchema.nullable(),
  publishedYear: z.number().int().nullable(),
});
export type BookorbitLibraryBook = z.infer<typeof bookorbitLibraryBookSchema>;

/** Bibliothèque visible par la clé, avec ses chiffres. */
export const bookorbitLibrarySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  books: z.number().int().nonnegative(),
  ebooks: z.number().int().nonnegative(),
  audiobooks: z.number().int().nonnegative(),
  sizeBytes: z.number().nonnegative(),
});
export type BookorbitLibrary = z.infer<typeof bookorbitLibrarySchema>;

/** `GET /api/livres/bookorbit/bibliotheques`. */
export const bookorbitLibrariesSchema = z.object({
  libraries: z.array(bookorbitLibrarySchema),
});
export type BookorbitLibraries = z.infer<typeof bookorbitLibrariesSchema>;

/** `GET /api/livres/bookorbit/lecture` : en cours (lecture et écoute), à lire, suite d'une série. */
export const bookorbitShelvesSchema = z.object({
  reading: z.array(bookorbitLibraryBookSchema),
  wantToRead: z.array(bookorbitLibraryBookSchema),
  upNext: z.array(bookorbitLibraryBookSchema),
});
export type BookorbitShelves = z.infer<typeof bookorbitShelvesSchema>;

/** Filtres du parcours : type de livre, état de lecture, tri. */
export const BOOKORBIT_KIND_FILTERS = ['all', 'ebook', 'audiobook'] as const;
export type BookorbitKindFilter = (typeof BOOKORBIT_KIND_FILTERS)[number];
export const BOOKORBIT_STATUS_FILTERS = [
  'all',
  'unread',
  'reading',
  'want_to_read',
  'finished',
] as const;
export type BookorbitStatusFilter = (typeof BOOKORBIT_STATUS_FILTERS)[number];
export const BOOKORBIT_SORTS = ['added', 'title', 'author', 'last_read'] as const;
export type BookorbitSort = (typeof BOOKORBIT_SORTS)[number];
/** Livres par page du parcours. */
export const BOOKORBIT_PAGE_SIZE = 48;
/** Dernière page demandable (BookOrbit refuse un décalage trop profond). */
export const BOOKORBIT_MAX_PAGE = 2000;

/** `GET /api/livres/bookorbit` : recherche et filtres (valeurs par défaut omises de l'URL). */
export const bookorbitBooksQuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
  library: z.coerce.number().int().positive().optional(),
  kind: z.enum(BOOKORBIT_KIND_FILTERS).default('all'),
  status: z.enum(BOOKORBIT_STATUS_FILTERS).default('all'),
  sort: z.enum(BOOKORBIT_SORTS).default('added'),
  page: z.coerce.number().int().min(1).max(BOOKORBIT_MAX_PAGE).default(1),
});
export type BookorbitBooksQuery = z.infer<typeof bookorbitBooksQuerySchema>;

export const bookorbitBooksPageSchema = z.object({
  items: z.array(bookorbitLibraryBookSchema),
  /** Livres correspondant aux critères. */
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
});
export type BookorbitBooksPage = z.infer<typeof bookorbitBooksPageSchema>;

/** `GET /api/livres/bookorbit/:id` : fiche d'un livre. */
export const bookorbitBookDetailSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  subtitle: z.string().nullable(),
  /** Résumé en texte brut (balises HTML retirées). */
  description: z.string().nullable(),
  authors: z.array(z.object({ id: z.number().int(), name: z.string() })),
  narrators: z.array(z.string()),
  series: z
    .object({ id: z.number().int(), name: z.string(), index: z.string().nullable() })
    .nullable(),
  libraryId: z.number().int(),
  libraryName: z.string().nullable(),
  kind: bookorbitBookKindSchema,
  /** Format du fichier principal. */
  format: z.string().nullable(),
  /** Formats de tous les fichiers, sans doublon. */
  formats: z.array(z.string()),
  fileCount: z.number().int().nonnegative(),
  sizeBytes: z.number().nonnegative(),
  /** Durée d'un livre audio, en secondes. */
  durationSeconds: z.number().nonnegative().nullable(),
  pageCount: z.number().int().nullable(),
  publishedYear: z.number().int().nullable(),
  publisher: z.string().nullable(),
  language: z.string().nullable(),
  isbn: z.string().nullable(),
  genres: z.array(z.string()),
  tags: z.array(z.string()),
  hasCover: z.boolean(),
  coverVersion: z.string(),
  /** Couverture carrée (livre audio) ou en portrait. */
  squareCover: z.boolean(),
  addedAt: z.string().nullable(),
  readStatus: bookorbitReadStatusSchema.nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  /** Avancement de lecture ou d'écoute (0-100), `null` sans progression. */
  progress: z.number().min(0).max(100).nullable(),
});
export type BookorbitBookDetail = z.infer<typeof bookorbitBookDetailSchema>;

/**
 * Méthode de correspondance d'un livre Chaptarr dans BookOrbit (#528) : ASIN
 * Audible, ISBN, ou titre et auteur normalisés (la moins sûre).
 */
export const BOOKORBIT_MATCH_METHODS = ['asin', 'isbn', 'title'] as const;
export type BookorbitMatchMethod = (typeof BOOKORBIT_MATCH_METHODS)[number];

/** Livre de BookOrbit reconnu pour un livre de Chaptarr. */
export const bookorbitMatchSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  kind: bookorbitBookKindSchema,
  progress: z.number().min(0).max(100).nullable(),
  readStatus: bookorbitReadStatusSchema.nullable(),
  method: z.enum(BOOKORBIT_MATCH_METHODS),
});
export type BookorbitMatch = z.infer<typeof bookorbitMatchSchema>;

/** `GET /api/livres/:id/bookorbit` : le livre Chaptarr dans BookOrbit, `null` s'il n'y est pas. */
export const bookorbitMatchResponseSchema = z.object({
  match: bookorbitMatchSchema.nullable(),
});
export type BookorbitMatchResponse = z.infer<typeof bookorbitMatchResponseSchema>;

/** Livres d'une série ou d'un auteur (au plus `BOOKORBIT_GROUP_LIMIT`, `total` complet). */
export const BOOKORBIT_GROUP_LIMIT = 100;

/** `GET /api/livres/bookorbit/series/:id`. */
export const bookorbitSeriesSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  authors: z.array(z.string()),
  /** Livres lus par le compte de la clé. */
  readCount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  books: z.array(bookorbitLibraryBookSchema),
});
export type BookorbitSeries = z.infer<typeof bookorbitSeriesSchema>;

/** `GET /api/livres/bookorbit/auteurs/:id`. */
export const bookorbitAuthorSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  description: z.string().nullable(),
  /** Portrait servi par Hubarr (`/api/bookorbit/authors/:id/thumbnail`). */
  hasImage: z.boolean(),
  total: z.number().int().nonnegative(),
  books: z.array(bookorbitLibraryBookSchema),
});
export type BookorbitAuthor = z.infer<typeof bookorbitAuthorSchema>;

// ── Onglets Auteurs et Séries (#508) ────────────────────────────────────────
// Critères communs aux bibliothèques de lecture : `bookGroupsQuerySchema`
// (`book-groups.ts`), en pages de `BOOKORBIT_PAGE_SIZE`.

/**
 * `GET /api/livres/bookorbit/series` : critères communs et type de livre
 * (#626). Une série figure sous « Livres » ou « Livres audio » si elle contient
 * au moins un livre de ce type ; ses chiffres ne comptent alors que ceux-là.
 */
export const bookorbitSeriesQuerySchema = bookGroupsQuerySchema.extend({
  kind: z.enum(BOOKORBIT_KIND_FILTERS).default('all'),
});
export type BookorbitSeriesQuery = z.infer<typeof bookorbitSeriesQuerySchema>;

/** Auteur d'une liste : nombre de livres, portrait, couverture d'un de ses livres. */
export const bookorbitAuthorSummarySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  books: z.number().int().nonnegative(),
  hasImage: z.boolean(),
  /** Livre dont la couverture remplace un portrait absent. */
  coverBookId: z.number().int().nullable(),
});
export type BookorbitAuthorSummary = z.infer<typeof bookorbitAuthorSummarySchema>;

export const bookorbitAuthorsPageSchema = z.object({
  items: z.array(bookorbitAuthorSummarySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
});
export type BookorbitAuthorsPage = z.infer<typeof bookorbitAuthorsPageSchema>;

/** Série d'une liste : auteurs, livres présents, lus et en cours, couverture du premier tome. */
export const bookorbitSeriesSummarySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  authors: z.array(z.string()),
  books: z.number().int().nonnegative(),
  readCount: z.number().int().nonnegative(),
  readingCount: z.number().int().nonnegative(),
  coverBookId: z.number().int().nullable(),
});
export type BookorbitSeriesSummary = z.infer<typeof bookorbitSeriesSummarySchema>;

export const bookorbitSeriesPageSchema = z.object({
  items: z.array(bookorbitSeriesSummarySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
});
export type BookorbitSeriesPage = z.infer<typeof bookorbitSeriesPageSchema>;
