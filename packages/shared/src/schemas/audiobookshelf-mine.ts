// SPDX-License-Identifier: AGPL-3.0-or-later
// « Mon Audiobookshelf » (#619), onglet de la page Activité, lu avec la clé
// d'API Audiobookshelf personnelle du compte (écoutes de l'utilisateur
// Audiobookshelf qui la possède) :
//   GET  /api/activite/mon-audiobookshelf                  aujourd'hui, semaine, séries de jours
//   GET  /api/activite/mon-audiobookshelf/periode          bilan, calendrier, rythme, genres et
//                                                          sessions d'une période
//   GET  /api/activite/mon-audiobookshelf/en-cours         écoutes en cours
//   GET  /api/activite/mon-audiobookshelf/historique       livres terminés
//   GET  /api/activite/mon-audiobookshelf/livres/:id/couverture  couverture, avec la clé personnelle
//   GET  /api/profil/audiobookshelf                        état de la clé personnelle
//   POST /api/profil/audiobookshelf                        enregistre la clé (vérifiée par `/api/me`)
//   POST /api/profil/audiobookshelf/delete                 retire la clé
//
// Audiobookshelf ne donne que ses sessions d'écoute (`/api/me/listening-sessions`)
// et l'avancement de chaque livre (`mediaProgress`) : Hubarr calcule lui-même
// les indicateurs, sur les livres audio seulement, dans son fuseau. Les
// contrats reprennent ceux de « Mon BookOrbit » (#527, #578) pour partager
// leurs graphiques, sans ce qu'Audiobookshelf ne permet pas de calculer
// (objectif de lecture, entonnoir des abandons, notes, pages).

import { z } from 'zod';
import { audiobookshelfBookSchema } from './audiobookshelf';
import { bookorbitPeriodStatsSchema, bookorbitReadingStatsSchema } from './bookorbit-stats';

const count = z.number().int().nonnegative();

/**
 * `GET /api/activite/mon-audiobookshelf` : écoute du compte sur les 12
 * derniers mois ; `meanProgress` est l'avancement moyen des livres en cours.
 */
export const audiobookshelfListeningStatsSchema = bookorbitReadingStatsSchema.extend({
  /** Livres d'après leur avancement (`mediaProgress`). */
  books: z.object({
    /** Commencés et pas terminés. */
    inProgress: count,
    completed: count,
  }),
});
export type AudiobookshelfListeningStats = z.infer<typeof audiobookshelfListeningStatsSchema>;

/**
 * `GET /api/activite/mon-audiobookshelf/periode` : statistiques d'une période
 * (12 derniers mois ou une année), comme celles de BookOrbit, sans objectif
 * ni entonnoir des abandons. Le rythme ne compte que de l'écoute
 * (`readingSeconds` toujours nul) ; la plus longue série de jours est celle
 * de la période.
 */
export const audiobookshelfPeriodStatsSchema = bookorbitPeriodStatsSchema
  .omit({ stops: true })
  .extend({
    summary: bookorbitPeriodStatsSchema.shape.summary.omit({
      goalBooks: true,
      goalReachedOn: true,
    }),
  });
export type AudiobookshelfPeriodStats = z.infer<typeof audiobookshelfPeriodStatsSchema>;

/** `GET /api/activite/mon-audiobookshelf/en-cours` : écoutes en cours, la plus récente d'abord. */
export const audiobookshelfInProgressSchema = z.object({
  books: z.array(audiobookshelfBookSchema),
});
export type AudiobookshelfInProgress = z.infer<typeof audiobookshelfInProgressSchema>;

/** Livre terminé par le compte. */
export const audiobookshelfFinishedBookSchema = audiobookshelfBookSchema.extend({
  /** Jour où le livre a été marqué terminé (ISO). */
  finishedAt: z.string(),
  /** Durée du livre (secondes). */
  durationSeconds: z.number().nonnegative(),
  /** Temps d'écoute du compte sur ce livre, d'après ses sessions (secondes). */
  listenedSeconds: count,
});
export type AudiobookshelfFinishedBook = z.infer<typeof audiobookshelfFinishedBookSchema>;

/** `GET /api/activite/mon-audiobookshelf/historique` : livres terminés, le plus récent d'abord. */
export const audiobookshelfHistorySchema = z.object({
  books: z.array(audiobookshelfFinishedBookSchema),
});
export type AudiobookshelfHistory = z.infer<typeof audiobookshelfHistorySchema>;

/** Clé d'API Audiobookshelf personnelle saisie dans le Profil. */
export const audiobookshelfKeyRequestSchema = z.object({
  apiKey: z.string().trim().min(1).max(2048),
});
export type AudiobookshelfKeyRequest = z.infer<typeof audiobookshelfKeyRequestSchema>;

/** État de la clé personnelle du compte connecté (jamais la clé elle-même). */
export const audiobookshelfKeyStatusSchema = z.object({
  hasKey: z.boolean(),
  /** Utilisateur Audiobookshelf de la clé (`/api/me`), `null` sans clé ou s'il n'a pas pu être lu. */
  account: z.string().nullable(),
  /** Clé refusée par Audiobookshelf, ou Audiobookshelf injoignable ; `null` si tout va bien. */
  problem: z.enum(['invalid_key', 'unreachable']).nullable(),
});
export type AudiobookshelfKeyStatus = z.infer<typeof audiobookshelfKeyStatusSchema>;
