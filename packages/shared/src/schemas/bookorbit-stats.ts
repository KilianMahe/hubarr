// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture BookOrbit (#527), onglet « Mon BookOrbit » de la
// page Activité et widget de l'accueil :
//   GET  /api/activite/mon-bookorbit    statistiques du compte connecté
//   GET  /api/profil/bookorbit          état de la clé personnelle du compte
//   POST /api/profil/bookorbit          enregistre la clé (vérifiée par `auth/me`)
//   POST /api/profil/bookorbit/delete   retire la clé
// Chaque compte Hubarr (niveau `personal` sur BookOrbit au moins) saisit dans
// son Profil sa propre clé d'API BookOrbit : les statistiques sont celles de
// l'utilisateur BookOrbit qui la possède, limitées à ses bibliothèques. La clé
// ne revient jamais au navigateur. La clé de l'administration reste celle des
// widgets, des demandes et de l'ajout de livres.
//
// Relevé sur BookOrbit 3.12 : une clé lit `user-statistics/summary` et
// `user-statistics/reading-heatmap`, mais `activity-overview`,
// `activity-calendar` et les widgets du tableau de bord (série de jours,
// objectif) la refusent (`API_KEY_ROUTE_FORBIDDEN`) : Hubarr calcule donc
// lui-même la semaine et la série de jours à partir des jours de la carte de
// chaleur.

import { z } from 'zod';

/** Jours de la carte de chaleur demandés à BookOrbit (une année glissante). */
export const BOOKORBIT_STATS_DAYS = 365;

/** Un jour de lecture (ou d'écoute) : jour `AAAA-MM-JJ` de BookOrbit, durée et nombre de sessions. */
export const bookorbitReadingDaySchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  seconds: z.number().int().nonnegative(),
  sessions: z.number().int().nonnegative(),
});
export type BookorbitReadingDay = z.infer<typeof bookorbitReadingDaySchema>;

/** `GET /api/activite/lecture` : statistiques de lecture du propriétaire de la clé BookOrbit. */
export const bookorbitReadingStatsSchema = z.object({
  /** Livres d'après leur statut de lecture BookOrbit (statut posé à la main compris). */
  books: z.object({
    /** Livres qui ont un statut. */
    tracked: z.number().int().nonnegative(),
    /** Commencés : en cours, en pause, relus, lus, survolés ou abandonnés. */
    started: z.number().int().nonnegative(),
    /** En cours : en cours, en pause ou relus. */
    inProgress: z.number().int().nonnegative(),
    completed: z.number().int().nonnegative(),
  }),
  /** Avancement moyen des livres ouverts (0-100). */
  meanProgress: z.number().min(0).max(100),
  /** Durée de lecture du jour, des 7 derniers jours et des 7 jours d'avant (secondes). */
  todaySeconds: z.number().int().nonnegative(),
  weekSeconds: z.number().int().nonnegative(),
  previousWeekSeconds: z.number().int().nonnegative(),
  /** Jours de lecture d'affilée jusqu'à aujourd'hui (ou hier si rien aujourd'hui). */
  currentStreak: z.number().int().nonnegative(),
  /** Plus longue série de jours de lecture sur l'année. */
  longestStreak: z.number().int().nonnegative(),
  /** Jours avec de la lecture sur l'année. */
  activeDays: z.number().int().nonnegative(),
  /** Tous les jours de l'année, du plus ancien à aujourd'hui (le dernier est aujourd'hui). */
  days: z.array(bookorbitReadingDaySchema),
});
export type BookorbitReadingStats = z.infer<typeof bookorbitReadingStatsSchema>;

/** Clé d'API BookOrbit personnelle saisie dans le Profil. */
export const bookorbitKeyRequestSchema = z.object({
  apiKey: z.string().trim().min(1).max(512),
});
export type BookorbitKeyRequest = z.infer<typeof bookorbitKeyRequestSchema>;

/** État de la clé personnelle du compte connecté (jamais la clé elle-même). */
export const bookorbitKeyStatusSchema = z.object({
  /** Une clé est enregistrée. */
  hasKey: z.boolean(),
  /** Utilisateur BookOrbit de la clé (`auth/me`), `null` sans clé ou s'il n'a pas pu être lu. */
  account: z.string().nullable(),
  /** Clé refusée par BookOrbit, ou BookOrbit injoignable ; `null` si tout va bien. */
  problem: z.enum(['invalid_key', 'unreachable']).nullable(),
});
export type BookorbitKeyStatus = z.infer<typeof bookorbitKeyStatusSchema>;
