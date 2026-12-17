// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture BookOrbit (#527), onglet « Mon BookOrbit » de la
// page Activité et widget de l'accueil :
//   GET  /api/activite/mon-bookorbit          statistiques du compte connecté
//                                             (aujourd'hui, semaine, séries de jours)
//   GET  /api/activite/mon-bookorbit/periode  bilan, calendrier, rythme, genres,
//                                             abandons et sessions d'une période (#578)
//   GET  /api/profil/bookorbit                état de la clé personnelle du compte
//   POST /api/profil/bookorbit                enregistre la clé (vérifiée par `auth/me`)
//   POST /api/profil/bookorbit/delete         retire la clé
// Chaque compte Hubarr (niveau `personal` sur BookOrbit au moins) saisit dans
// son Profil sa propre clé d'API BookOrbit : les statistiques sont celles de
// l'utilisateur BookOrbit qui la possède, limitées à ses bibliothèques. La clé
// ne revient jamais au navigateur. La clé de l'administration reste celle des
// widgets, des demandes et de l'ajout de livres.
//
// BookOrbit 3.13 au moins : une clé lit `user-statistics/summary` et les
// routes de son onglet « My Reading » (`reading-year`, `reading-calendar`,
// `reading-rhythm`, `genre-hours`, `where-you-stop`, `session-length`), toutes
// sur une période (une année ou les 12 derniers mois, dans le fuseau du
// lecteur). `activity-overview` et les autres `activity-*` restent refusées
// aux clés (`API_KEY_ROUTE_FORBIDDEN`).

import { z } from 'zod';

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

/** Période des statistiques : les 12 derniers mois, ou une année. */
export const BOOKORBIT_ROLLING_PERIOD = 'last-12-months';
export const bookorbitPeriodKeySchema = z.union([
  z.literal(BOOKORBIT_ROLLING_PERIOD),
  z.string().regex(/^\d{4}$/),
]);
export type BookorbitPeriodKey = z.infer<typeof bookorbitPeriodKeySchema>;

export const bookorbitPeriodQuerySchema = z.object({
  period: bookorbitPeriodKeySchema.default(BOOKORBIT_ROLLING_PERIOD),
});
export type BookorbitPeriodQuery = z.input<typeof bookorbitPeriodQuerySchema>;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const seconds = z.number().int().nonnegative();
const count = z.number().int().nonnegative();

/** Avancée des livres lus sur la période : commencés, passés à 25, 50 et 75 %, terminés. */
export const bookorbitStopFunnelSchema = z.object({
  started: count,
  reached25: count,
  reached50: count,
  reached75: count,
  finished: count,
});
export type BookorbitStopFunnel = z.infer<typeof bookorbitStopFunnelSchema>;

const stopFunnels = z.object({
  all: bookorbitStopFunnelSchema,
  reading: bookorbitStopFunnelSchema,
  listening: bookorbitStopFunnelSchema,
});

/** Tranches de durée des sessions de BookOrbit : < 15 min, < 30 min, < 1 h, 1 h et plus. */
export const BOOKORBIT_SESSION_BUCKETS = ['short', 'medium', 'long', 'extended'] as const;
export const bookorbitSessionBucketSchema = z.enum(BOOKORBIT_SESSION_BUCKETS);
export type BookorbitSessionBucket = z.infer<typeof bookorbitSessionBucketSchema>;

/** `GET /api/activite/mon-bookorbit/periode` : statistiques d'une période (#578). */
export const bookorbitPeriodStatsSchema = z.object({
  period: z.object({
    key: bookorbitPeriodKeySchema,
    /** Premier et dernier jour de la période (31 décembre pour une année). */
    startDay: day,
    endDay: day,
    /** Aujourd'hui dans le fuseau du lecteur : les jours suivants sont à venir. */
    today: day,
  }),
  /** Années avec de la lecture, la plus récente d'abord (l'année en cours toujours comprise). */
  years: z.array(z.number().int()),
  summary: z.object({
    /** Temps de lecture et d'écoute de la période, et de la période d'avant (même durée). */
    totalSeconds: seconds,
    previousTotalSeconds: seconds,
    /** Livres terminés sur la période. */
    finished: count,
    /** Objectif annuel de BookOrbit (livres), `null` sans objectif. */
    goalBooks: count.nullable(),
    /** Jour où l'objectif a été atteint sur la période, `null` sinon. */
    goalReachedOn: day.nullable(),
    /** Jours lus, et jours de la période jusqu'à aujourd'hui. */
    daysRead: count,
    daysElapsed: count,
    /** Séries de jours jusqu'à aujourd'hui, quelle que soit la période. */
    currentStreak: count,
    longestStreak: count,
    longestStreakEnd: day.nullable(),
  }),
  /** Jours de la période jusqu'à aujourd'hui, jours vides compris, du plus ancien au plus récent. */
  days: z.array(bookorbitReadingDaySchema),
  /** Lecture par jour de la semaine (0 = lundi) et par heure, cases lues seulement. */
  rhythm: z.array(
    z.object({
      weekday: z.number().int().min(0).max(6),
      hour: z.number().int().min(0).max(23),
      readingSeconds: seconds,
      listeningSeconds: seconds,
      sessions: count,
    }),
  ),
  /** Temps par genre (six premiers), avec leurs principaux auteurs ; `name` nul : sans genre (ou sans auteur). */
  genres: z.object({
    totalSeconds: seconds,
    items: z.array(
      z.object({
        name: z.string().nullable(),
        seconds,
        authors: z.array(z.object({ name: z.string().nullable(), seconds })),
        moreAuthors: count,
      }),
    ),
    moreGenres: count,
    moreGenresSeconds: seconds,
  }),
  /** Où s'arrêtent les livres lus sur la période, et sur la période d'avant. */
  stops: z.object({ current: stopFunnels, previous: stopFunnels }),
  sessions: z.object({
    /** Durée « typique » : la moitié du temps de lecture s'est passée en sessions de cette durée ou moins. */
    typicalSeconds: seconds.nullable(),
    buckets: z.array(z.object({ bucket: bookorbitSessionBucketSchema, sessions: count, seconds })),
    /** Semaines de la période jusqu'à aujourd'hui (lundi), de la plus ancienne à la plus récente. */
    weeks: z.array(
      z.object({ weekStart: day, sessions: count, seconds, typicalSeconds: seconds.nullable() }),
    ),
  }),
});
export type BookorbitPeriodStats = z.infer<typeof bookorbitPeriodStatsSchema>;
