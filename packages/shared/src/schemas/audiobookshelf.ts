// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats de l'API Audiobookshelf de Hubarr (#616). Socle : couverture d'un
// livre proxifiée par Hubarr (aucune URL Audiobookshelf dans le navigateur).
// Widgets de l'accueil (#617) : livres audio récents, écoute en cours et
// tuile des Indicateurs. Pages de la famille Livres (#618) : bibliothèques,
// parcours, onglet Écoute, auteurs, séries et fiches, en lecture seule ; aucun
// chemin de fichier du serveur Audiobookshelf n'en sort.

import { z } from 'zod';

/**
 * Identifiant d'un livre d'Audiobookshelf : UUID (2.3 et après) ou ancien
 * identifiant `li_…`. Format restreint : il est placé dans le chemin de la
 * requête envoyée à Audiobookshelf.
 */
export const audiobookshelfItemIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

export const audiobookshelfItemParamsSchema = z.object({
  id: audiobookshelfItemIdSchema,
});

/** `t` : version d'une image (date de mise à jour), pour les caches. */
const imageVersionSchema = z.string().max(40).regex(/^\d+$/).optional();

/** `t` : version de la couverture (date de mise à jour du livre), pour les caches. */
export const audiobookshelfCoverQuerySchema = z.object({
  t: imageVersionSchema,
});

/** Livre audio d'Audiobookshelf, tel que les widgets de l'accueil le montrent (#617). */
export const audiobookshelfBookSchema = z.object({
  id: audiobookshelfItemIdSchema,
  title: z.string(),
  /** Auteurs tels qu'Audiobookshelf les joint (« Andy Weir, … »), `null` sans auteur. */
  author: z.string().nullable(),
  /** Avancement de l'écoute du compte de la clé (0-100), `null` sans progression. */
  progress: z.number().min(0).max(100).nullable(),
  /** Couverture disponible (sinon icône de casque). */
  hasCover: z.boolean(),
  /** Version de la couverture (date de mise à jour du livre, en ms) : invalide les caches. */
  coverVersion: z.string(),
  addedAt: z.string().nullable(),
  /** Dernière écoute (ordre de « Écoute en cours »). */
  listenedAt: z.string().nullable(),
});
export type AudiobookshelfBook = z.infer<typeof audiobookshelfBookSchema>;

/** `GET /api/audiobookshelf/recent` : derniers livres audio ajoutés, le plus récent d'abord. */
export const audiobookshelfRecentSchema = z.object({
  books: z.array(audiobookshelfBookSchema),
});
export type AudiobookshelfRecent = z.infer<typeof audiobookshelfRecentSchema>;

/** `GET /api/audiobookshelf/listening` : écoutes en cours, la plus récente d'abord. */
export const audiobookshelfListeningSchema = z.object({
  books: z.array(audiobookshelfBookSchema),
});
export type AudiobookshelfListening = z.infer<typeof audiobookshelfListeningSchema>;

/** `GET /api/audiobookshelf/stats` : chiffres des bibliothèques de livres audio visibles par la clé. */
export const audiobookshelfStatsSchema = z.object({
  libraries: z.number().int().nonnegative(),
  audiobooks: z.number().int().nonnegative(),
});
export type AudiobookshelfStats = z.infer<typeof audiobookshelfStatsSchema>;

// ── Pages de la famille Livres (#618) ───────────────────────────────────────
// Chemins sous `/api/livres/audiobookshelf` (chemin des pages). Données de
// l'utilisateur de la clé de l'administration, comme les widgets.

/** État d'écoute d'un livre pour l'utilisateur de la clé. */
export const AUDIOBOOKSHELF_LISTEN_STATUSES = ['not_started', 'in_progress', 'finished'] as const;
export const audiobookshelfListenStatusSchema = z.enum(AUDIOBOOKSHELF_LISTEN_STATUSES);
export type AudiobookshelfListenStatus = z.infer<typeof audiobookshelfListenStatusSchema>;

/** Livre d'une liste des pages : carte des widgets, série, narrateurs, durée, état. */
export const audiobookshelfLibraryBookSchema = audiobookshelfBookSchema.extend({
  libraryId: audiobookshelfItemIdSchema,
  /** Narrateurs joints (« Ray Porter, … »), `null` sans narrateur. */
  narrator: z.string().nullable(),
  /** Série et numéro tels qu'Audiobookshelf les joint (« Mistborn #1 »), `null` hors série. */
  series: z.string().nullable(),
  /** Numéro dans la série montrée (fiche d'une série), `null` ailleurs. */
  sequence: z.string().nullable(),
  durationSeconds: z.number().nonnegative(),
  publishedYear: z.number().int().nullable(),
  status: audiobookshelfListenStatusSchema,
});
export type AudiobookshelfLibraryBook = z.infer<typeof audiobookshelfLibraryBookSchema>;

/** Bibliothèque de livres audio visible par la clé, avec ses chiffres. */
export const audiobookshelfLibrarySchema = z.object({
  id: audiobookshelfItemIdSchema,
  name: z.string(),
  books: z.number().int().nonnegative(),
  durationSeconds: z.number().nonnegative(),
  sizeBytes: z.number().nonnegative(),
});
export type AudiobookshelfLibrary = z.infer<typeof audiobookshelfLibrarySchema>;

/** `GET /api/livres/audiobookshelf/bibliotheques`. */
export const audiobookshelfLibrariesSchema = z.object({
  libraries: z.array(audiobookshelfLibrarySchema),
});
export type AudiobookshelfLibraries = z.infer<typeof audiobookshelfLibrariesSchema>;

/** Filtres et tris de l'onglet Livres. */
export const AUDIOBOOKSHELF_STATUS_FILTERS = ['all', ...AUDIOBOOKSHELF_LISTEN_STATUSES] as const;
export type AudiobookshelfStatusFilter = (typeof AUDIOBOOKSHELF_STATUS_FILTERS)[number];
export const AUDIOBOOKSHELF_SORTS = [
  'added',
  'title',
  'author',
  'duration',
  'last_listened',
] as const;
export type AudiobookshelfSort = (typeof AUDIOBOOKSHELF_SORTS)[number];
/** Livres, auteurs ou séries par page. */
export const AUDIOBOOKSHELF_PAGE_SIZE = 48;
export const AUDIOBOOKSHELF_MAX_PAGE = 2000;

/** `GET /api/livres/audiobookshelf` : recherche et filtres (valeurs par défaut omises de l'URL). */
export const audiobookshelfBooksQuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
  library: audiobookshelfItemIdSchema.optional(),
  status: z.enum(AUDIOBOOKSHELF_STATUS_FILTERS).default('all'),
  sort: z.enum(AUDIOBOOKSHELF_SORTS).default('added'),
  page: z.coerce.number().int().min(1).max(AUDIOBOOKSHELF_MAX_PAGE).default(1),
});
export type AudiobookshelfBooksQuery = z.infer<typeof audiobookshelfBooksQuerySchema>;

export const audiobookshelfBooksPageSchema = z.object({
  items: z.array(audiobookshelfLibraryBookSchema),
  /** Livres correspondant aux critères. */
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
});
export type AudiobookshelfBooksPage = z.infer<typeof audiobookshelfBooksPageSchema>;

/** `GET /api/livres/audiobookshelf/ecoute` : écoutes en cours et suite dans une série. */
export const audiobookshelfShelvesSchema = z.object({
  listening: z.array(audiobookshelfLibraryBookSchema),
  continueSeries: z.array(audiobookshelfLibraryBookSchema),
});
export type AudiobookshelfShelves = z.infer<typeof audiobookshelfShelvesSchema>;

const namedRefSchema = z.object({ id: audiobookshelfItemIdSchema, name: z.string() });

/** Chapitre d'un livre (début et fin en secondes). */
export const audiobookshelfChapterSchema = z.object({
  title: z.string(),
  start: z.number().nonnegative(),
  end: z.number().nonnegative(),
});
export type AudiobookshelfChapter = z.infer<typeof audiobookshelfChapterSchema>;

/** `GET /api/livres/audiobookshelf/:id` : fiche d'un livre. */
export const audiobookshelfBookDetailSchema = z.object({
  id: audiobookshelfItemIdSchema,
  title: z.string(),
  subtitle: z.string().nullable(),
  /** Résumé en texte brut. */
  description: z.string().nullable(),
  authors: z.array(namedRefSchema),
  narrators: z.array(z.string()),
  series: z.array(namedRefSchema.extend({ sequence: z.string().nullable() })),
  libraryId: audiobookshelfItemIdSchema,
  libraryName: z.string().nullable(),
  durationSeconds: z.number().nonnegative(),
  sizeBytes: z.number().nonnegative(),
  /** Fichiers audio du livre. */
  audioFiles: z.number().int().nonnegative(),
  /** Formats des fichiers audio (`m4b`, `mp3`…), sans doublon. */
  formats: z.array(z.string()),
  chapters: z.array(audiobookshelfChapterSchema),
  publishedYear: z.number().int().nullable(),
  publisher: z.string().nullable(),
  language: z.string().nullable(),
  isbn: z.string().nullable(),
  asin: z.string().nullable(),
  genres: z.array(z.string()),
  tags: z.array(z.string()),
  explicit: z.boolean(),
  abridged: z.boolean(),
  hasCover: z.boolean(),
  coverVersion: z.string(),
  /** Couvertures carrées (réglage de la bibliothèque) ou en portrait. */
  squareCover: z.boolean(),
  addedAt: z.string().nullable(),
  status: audiobookshelfListenStatusSchema,
  /** Avancement de l'écoute (0-100), `null` sans progression. */
  progress: z.number().min(0).max(100).nullable(),
  /** Position d'écoute, en secondes. */
  currentTime: z.number().nonnegative().nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  listenedAt: z.string().nullable(),
});
export type AudiobookshelfBookDetail = z.infer<typeof audiobookshelfBookDetailSchema>;

/** `GET /api/livres/audiobookshelf/series/:id` : série et ses livres dans l'ordre. */
export const audiobookshelfSeriesSchema = z.object({
  id: audiobookshelfItemIdSchema,
  name: z.string(),
  description: z.string().nullable(),
  authors: z.array(z.string()),
  /** Livres terminés par l'utilisateur de la clé. */
  finishedCount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  books: z.array(audiobookshelfLibraryBookSchema),
});
export type AudiobookshelfSeries = z.infer<typeof audiobookshelfSeriesSchema>;

/** `GET /api/livres/audiobookshelf/auteurs/:id` : auteur et ses livres. */
export const audiobookshelfAuthorSchema = z.object({
  id: audiobookshelfItemIdSchema,
  name: z.string(),
  description: z.string().nullable(),
  /** Portrait servi par Hubarr (`/api/audiobookshelf/authors/:id/image`). */
  hasImage: z.boolean(),
  imageVersion: z.string(),
  total: z.number().int().nonnegative(),
  books: z.array(audiobookshelfLibraryBookSchema),
});
export type AudiobookshelfAuthor = z.infer<typeof audiobookshelfAuthorSchema>;

/** Auteur d'une liste : nombre de livres et portrait. */
export const audiobookshelfAuthorSummarySchema = z.object({
  id: audiobookshelfItemIdSchema,
  name: z.string(),
  books: z.number().int().nonnegative(),
  hasImage: z.boolean(),
  imageVersion: z.string(),
});
export type AudiobookshelfAuthorSummary = z.infer<typeof audiobookshelfAuthorSummarySchema>;

export const audiobookshelfAuthorsPageSchema = z.object({
  items: z.array(audiobookshelfAuthorSummarySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
});
export type AudiobookshelfAuthorsPage = z.infer<typeof audiobookshelfAuthorsPageSchema>;

/** Série d'une liste : auteurs, livres, terminés et en cours, couverture du premier tome. */
export const audiobookshelfSeriesSummarySchema = z.object({
  id: audiobookshelfItemIdSchema,
  name: z.string(),
  authors: z.array(z.string()),
  books: z.number().int().nonnegative(),
  finishedCount: z.number().int().nonnegative(),
  inProgressCount: z.number().int().nonnegative(),
  /** Premier livre de la série qui a une couverture. */
  coverBookId: audiobookshelfItemIdSchema.nullable(),
});
export type AudiobookshelfSeriesSummary = z.infer<typeof audiobookshelfSeriesSummarySchema>;

export const audiobookshelfSeriesPageSchema = z.object({
  items: z.array(audiobookshelfSeriesSummarySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
});
export type AudiobookshelfSeriesPage = z.infer<typeof audiobookshelfSeriesPageSchema>;

/** `GET /api/audiobookshelf/authors/:id/image` : version du portrait. */
export const audiobookshelfAuthorImageQuerySchema = z.object({
  t: imageVersionSchema,
});
