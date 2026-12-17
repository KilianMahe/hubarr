// SPDX-License-Identifier: AGPL-3.0-or-later
// Livres de « Mon BookOrbit » (#579), onglet de la page Activité, lus avec la
// clé personnelle du compte (livres de l'utilisateur BookOrbit qui la
// possède, dans ses bibliothèques) :
//   GET /api/activite/mon-bookorbit/en-cours             lectures en cours (`nightstand`)
//   GET /api/activite/mon-bookorbit/series               tome suivant des séries commencées
//   GET /api/activite/mon-bookorbit/historique           lectures finies, paginées
//   GET /api/activite/mon-bookorbit/historique/bilan     bilan d'une année (ou de tout)
//   GET /api/activite/mon-bookorbit/livres/:id/couverture  couverture, avec la clé personnelle
// BookOrbit 3.13 au moins : `user-statistics/nightstand`, `reading-history`
// (et `/summary`) et le rayon `dashboard/scrollers/up-next-in-series`
// acceptent une clé en lecture.

import { z } from 'zod';
import { bookorbitLibraryBookSchema } from './bookorbit';

/** Lecture (ebook) ou écoute (livre audio). */
export const bookorbitMediumSchema = z.enum(['reading', 'listening']);
export type BookorbitMedium = z.infer<typeof bookorbitMediumSchema>;

/** Livre en cours de lecture ou d'écoute. */
export const bookorbitNightstandBookSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  authors: z.array(z.string()),
  /** Série (ou revue) du livre, `null` hors série. */
  seriesName: z.string().nullable(),
  hasCover: z.boolean(),
  coverVersion: z.string(),
  /** Avancement (0-100). */
  progress: z.number().min(0).max(100),
  lastReadAt: z.string(),
  medium: bookorbitMediumSchema,
  /** Temps restant estimé d'après le rythme du lecteur, `null` s'il n'est pas connu. */
  timeLeftSeconds: z.number().int().nonnegative().nullable(),
  /** Pas ouvert depuis plus de 14 jours. */
  stalled: z.boolean(),
});
export type BookorbitNightstandBook = z.infer<typeof bookorbitNightstandBookSchema>;

/** `GET /api/activite/mon-bookorbit/en-cours` : au plus 25 livres, le plus récemment lu d'abord. */
export const bookorbitNightstandSchema = z.object({
  /** Tous les livres en cours (la liste peut en montrer moins). */
  total: z.number().int().nonnegative(),
  books: z.array(bookorbitNightstandBookSchema),
});
export type BookorbitNightstand = z.infer<typeof bookorbitNightstandSchema>;

/** `GET /api/activite/mon-bookorbit/series` : tome suivant de chaque série commencée. */
export const bookorbitUpNextSchema = z.object({
  books: z.array(bookorbitLibraryBookSchema),
});
export type BookorbitUpNext = z.infer<typeof bookorbitUpNextSchema>;

/** Fin d'une lecture : terminée, survolée ou abandonnée. */
export const BOOKORBIT_OUTCOMES = ['completed', 'skimmed', 'abandoned'] as const;
export const bookorbitOutcomeSchema = z.enum(BOOKORBIT_OUTCOMES);
export type BookorbitOutcome = z.infer<typeof bookorbitOutcomeSchema>;

/** Filtre de l'historique : toutes les lectures finies ou une seule fin. */
export const BOOKORBIT_OUTCOME_FILTERS = ['all', ...BOOKORBIT_OUTCOMES] as const;
export type BookorbitOutcomeFilter = (typeof BOOKORBIT_OUTCOME_FILTERS)[number];

/** Livres par page de l'historique (BookOrbit en accepte 200 au plus). */
export const BOOKORBIT_HISTORY_PAGE_SIZE = 50;

/** Année de l'historique : absente pour toutes les années. */
const historyYear = z.coerce.number().int().min(1000).max(9999).optional();

export const bookorbitHistoryQuerySchema = z.object({
  year: historyYear,
  outcome: z.enum(BOOKORBIT_OUTCOME_FILTERS).default('all'),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});
export type BookorbitHistoryQuery = z.infer<typeof bookorbitHistoryQuerySchema>;

export const bookorbitHistorySummaryQuerySchema = z.object({ year: historyYear });
export type BookorbitHistorySummaryQuery = z.infer<typeof bookorbitHistorySummaryQuerySchema>;

/** Une lecture finie. */
export const bookorbitHistoryItemSchema = z.object({
  id: z.number().int(),
  /** `null` si le livre a été retiré de la bibliothèque depuis. */
  bookId: z.number().int().nullable(),
  title: z.string(),
  authors: z.array(z.string()),
  seriesName: z.string().nullable(),
  seriesIndex: z.string().nullable(),
  /** Couverture servie par Hubarr : livre encore présent et couverture connue. */
  hasCover: z.boolean(),
  coverVersion: z.string(),
  startedOn: z.string().nullable(),
  endedOn: z.string().nullable(),
  outcome: bookorbitOutcomeSchema,
  /** Numéro de la lecture terminée de ce livre (1 = première), `null` sinon. */
  readNumber: z.number().int().positive().nullable(),
  /** Avancement atteint par une lecture survolée ou abandonnée (0-100). */
  progress: z.number().min(0).max(100).nullable(),
  sessions: z.number().int().nonnegative(),
  seconds: z.number().int().nonnegative(),
  /** Note de 0,5 à 5. */
  rating: z.number().min(0).max(5).nullable(),
});
export type BookorbitHistoryItem = z.infer<typeof bookorbitHistoryItemSchema>;

/** Mois de l'historique (`AAAA-MM`, ou `undated` pour les lectures sans date de fin). */
export const bookorbitHistoryMonthSchema = z.object({
  month: z.string(),
  reads: z.number().int().nonnegative(),
});
export type BookorbitHistoryMonth = z.infer<typeof bookorbitHistoryMonthSchema>;

/** `GET /api/activite/mon-bookorbit/historique` : une page, la plus récente d'abord. */
export const bookorbitHistoryPageSchema = z.object({
  items: z.array(bookorbitHistoryItemSchema),
  offset: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  /** Mois de la liste, avec la première page seulement. */
  months: z.array(bookorbitHistoryMonthSchema).nullable(),
});
export type BookorbitHistoryPage = z.infer<typeof bookorbitHistoryPageSchema>;

/** `GET /api/activite/mon-bookorbit/historique/bilan` : bilan d'une année, ou de toutes. */
export const bookorbitHistorySummarySchema = z.object({
  year: z.number().int().nullable(),
  /** Années avec une lecture terminée, la plus récente d'abord. */
  years: z.array(z.number().int()),
  /** Lectures terminées (relectures comprises). */
  reads: z.number().int().nonnegative(),
  rereads: z.number().int().nonnegative(),
  pages: z.number().int().nonnegative(),
  /** Temps de lecture de la période, sessions de livres non finis comprises. */
  seconds: z.number().int().nonnegative(),
  averageRating: z.number().min(0).max(5).nullable(),
  /** Lectures finies de la période selon leur fin (filtre de la liste). */
  outcomes: z.object({
    completed: z.number().int().nonnegative(),
    skimmed: z.number().int().nonnegative(),
    abandoned: z.number().int().nonnegative(),
  }),
  /** Objectif de lecture de l'année, s'il y en a un. */
  goal: z
    .object({
      target: z.number().int().nonnegative(),
      reached: z.number().int().nonnegative(),
      metOn: z.string().nullable(),
    })
    .nullable(),
});
export type BookorbitHistorySummary = z.infer<typeof bookorbitHistorySummarySchema>;
