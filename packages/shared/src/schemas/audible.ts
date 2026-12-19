// SPDX-License-Identifier: AGPL-3.0-or-later
// Service Audible (#459) : chaque compte suit des séries et des livres du
// catalogue public d'Audible (sans compte ni clé), chacun lié à son marché, et
// reçoit une notification `audible_release` quand un tome est annoncé, sort,
// ou change de date de sortie.
//
// Règles du catalogue (reprises d'audible-notify) :
// - la date fictive `2200-01-01` vaut « sortie non planifiée » : toute date à
//   partir de 2100 est inconnue ;
// - un livre est sorti quand sa date connue est passée (ou du jour).

import { z } from 'zod';

import { audiobookAutoSearchSchema, audiobookDownloadSchema } from './audiobooks';
import { notificationReachSchema } from './notification-reach';

/** Marchés d'Audible proposés, et domaine de chacun. */
export const AUDIBLE_MARKET_DOMAINS = {
  us: 'com',
  fr: 'fr',
  uk: 'co.uk',
  de: 'de',
  ca: 'ca',
  au: 'com.au',
  it: 'it',
  es: 'es',
  in: 'in',
  jp: 'co.jp',
} as const;
export type AudibleMarket = keyof typeof AUDIBLE_MARKET_DOMAINS;
export const AUDIBLE_MARKETS = Object.keys(AUDIBLE_MARKET_DOMAINS) as AudibleMarket[];
export const audibleMarketSchema = z.enum(AUDIBLE_MARKETS as [AudibleMarket, ...AudibleMarket[]]);

export function isAudibleMarket(value: unknown): value is AudibleMarket {
  return typeof value === 'string' && Object.hasOwn(AUDIBLE_MARKET_DOMAINS, value);
}

/** Page d'un produit sur le site d'Audible du marché. */
export function audibleWebUrl(market: AudibleMarket, asin: string): string {
  return `https://www.audible.${AUDIBLE_MARKET_DOMAINS[market]}/pd/${asin}`;
}

/** Intervalles du relevé proposés, en heures. */
export const AUDIBLE_CHECK_INTERVALS = [1, 3, 6, 12, 24] as const;
export type AudibleCheckInterval = (typeof AUDIBLE_CHECK_INTERVALS)[number];
export const audibleCheckIntervalSchema = z.literal(AUDIBLE_CHECK_INTERVALS);

/** Réglages du service (Paramètres › Services externes › Audible). */
export const audibleSettingsSchema = z.object({
  /** Marché proposé par défaut à la recherche. */
  market: audibleMarketSchema,
  /** Heures entre deux relevés de tous les suivis. */
  intervalHours: audibleCheckIntervalSchema,
});
export type AudibleSettings = z.infer<typeof audibleSettingsSchema>;
export const DEFAULT_AUDIBLE_SETTINGS: AudibleSettings = { market: 'us', intervalHours: 6 };

/** Suivis au plus, par compte. */
export const AUDIBLE_FOLLOW_LIMIT = 200;

/** ASIN d'Audible (`B0…` sur 10 caractères) ou ISBN-10, cherché aussi dans un lien collé. */
export const AUDIBLE_ASIN_PATTERN = /\b(B0[0-9A-Z]{8}|\d{9}[\dX])\b/;
export const audibleAsinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^(B0[0-9A-Z]{8}|\d{9}[\dX])$/);

/** ASIN contenu dans une saisie (ASIN seul ou lien Audible), sinon `null`. */
export function audibleAsinIn(text: string): string | null {
  return AUDIBLE_ASIN_PATTERN.exec(text.toUpperCase())?.[1] ?? null;
}

/** Date fictive d'Audible (2200-01-01) et au-delà : sortie non planifiée. */
export function audibleDateKnown(date: string | null | undefined): date is string {
  return typeof date === 'string' && date !== '' && date < '2100';
}

/** Sorti : date connue, passée ou du jour (`today` au format `AAAA-MM-JJ`). */
export function audibleReleased(date: string | null | undefined, today: string): boolean {
  return audibleDateKnown(date) && date.slice(0, 10) <= today;
}

/** Tri par numéro de tome (`"1"`, `"2.5"`, `"Livre 3"`) ; sans numéro : à la fin. */
export function audibleSequenceKey(sequence: string | null | undefined): number {
  const match = /\d+(\.\d+)?/.exec(sequence ?? '');
  return match ? Number(match[0]) : 1e9;
}

/** Couverture proxifiée : nom de fichier d'une image du catalogue (`51abc._SL500_.jpg`). */
export const AUDIBLE_IMAGE_FILE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,150}\.(jpg|jpeg|png|webp)$/;

export const AUDIBLE_KINDS = ['series', 'book'] as const;
export type AudibleKind = (typeof AUDIBLE_KINDS)[number];
export const audibleKindSchema = z.enum(AUDIBLE_KINDS);

export function isAudibleKind(value: unknown): value is AudibleKind {
  return value === 'series' || value === 'book';
}

/** État d'un tome : sorti, annoncé (date connue à venir) ou date inconnue. */
export const AUDIBLE_BOOK_STATES = ['released', 'announced', 'unknown'] as const;
export type AudibleBookState = (typeof AUDIBLE_BOOK_STATES)[number];

export function audibleBookState(date: string | null | undefined, today: string): AudibleBookState {
  if (!audibleDateKnown(date)) return 'unknown';
  return audibleReleased(date, today) ? 'released' : 'announced';
}

/**
 * Statut d'un tome pour la chaîne « Livres audio » (#533), comme celui d'un
 * épisode dans Sonarr : présent (importé par Hubarr ou trouvé dans BookOrbit),
 * en téléchargement, manquant (sorti, suivi, absent), à venir (pas encore
 * sorti) ou non suivi (le tome ou son suivi). Recherche automatique (#512) :
 * un tome manquant que Hubarr cherche seul est « en recherche », et « aucune
 * version acceptable » après un essai sans téléchargement.
 */
export const AUDIBLE_BOOK_STATUSES = [
  'present',
  'downloading',
  'searching',
  'not_found',
  'missing',
  'upcoming',
  'unmonitored',
] as const;
export type AudibleBookStatus = (typeof AUDIBLE_BOOK_STATUSES)[number];

/** États d'un téléchargement de la chaîne qui comptent comme « en téléchargement ». */
const DOWNLOADING_STATES: readonly string[] = ['downloading', 'completed', 'importing'];

/**
 * Statut d'un tome : la présence prime (un tome présent reste présent même
 * s'il n'est plus suivi), puis le suivi (un tome non suivi l'est, même avec un
 * téléchargement en cours ou en échec, #582), puis le téléchargement en
 * cours, puis la recherche automatique d'un tome sorti.
 */
export function audibleBookStatus(input: {
  state: AudibleBookState;
  /** Tome suivi et suivi actif. */
  monitored: boolean;
  /** Importé par Hubarr ou trouvé dans BookOrbit. */
  present: boolean;
  /** État du dernier téléchargement de la chaîne, `null` sans téléchargement. */
  download: string | null;
  /**
   * Recherche automatique (#512) : `queued` (Hubarr cherchera le tome),
   * `failed` (essai sans téléchargement), `null` ou absent : pas de recherche
   * automatique.
   */
  auto?: 'queued' | 'failed' | null | undefined;
}): AudibleBookStatus {
  if (input.present || input.download === 'imported') return 'present';
  if (!input.monitored) return 'unmonitored';
  if (input.download !== null && DOWNLOADING_STATES.includes(input.download)) return 'downloading';
  if (input.state !== 'released') return 'upcoming';
  if (input.auto === 'failed') return 'not_found';
  return input.auto === 'queued' ? 'searching' : 'missing';
}

// ── Recherche ────────────────────────────────────────────────────────────────

export const audibleSearchQuerySchema = z.object({
  /** Titre, auteur, série, ASIN ou lien Audible collé. */
  q: z.string().trim().min(1).max(300),
  market: audibleMarketSchema.optional(),
});
export type AudibleSearchQuery = z.infer<typeof audibleSearchQuerySchema>;

export const audibleSeriesRefSchema = z.object({
  asin: z.string(),
  title: z.string().nullable(),
  sequence: z.string().nullable(),
});
export type AudibleSeriesRef = z.infer<typeof audibleSeriesRefSchema>;

export const audibleProductSchema = z.object({
  asin: z.string(),
  kind: audibleKindSchema,
  title: z.string(),
  subtitle: z.string().nullable(),
  authors: z.string(),
  narrators: z.string(),
  /** Fichier de la couverture (proxy `/api/audible/images/:file`). */
  image: z.string().nullable(),
  releaseDate: z.string().nullable(),
  /** Séries dont le livre fait partie (avec son numéro). */
  series: z.array(audibleSeriesRefSchema),
  url: z.string(),
});
export type AudibleProduct = z.infer<typeof audibleProductSchema>;

export const audibleSearchResultSchema = audibleProductSchema.extend({
  /** Déjà suivi par le compte (même type, ASIN et marché). */
  following: z.boolean(),
});
export type AudibleSearchResult = z.infer<typeof audibleSearchResultSchema>;

export const audibleSearchResponseSchema = z.object({
  market: audibleMarketSchema,
  items: z.array(audibleSearchResultSchema),
});
export type AudibleSearchResponse = z.infer<typeof audibleSearchResponseSchema>;

// ── Suivis ───────────────────────────────────────────────────────────────────

/**
 * Tomes suivis à l'ajout (#544), comme les épisodes suivis à l'ajout d'une
 * série dans Sonarr : tous, ceux à venir seulement (pas encore sortis), aucun.
 */
export const AUDIBLE_ADD_MONITOR = ['all', 'upcoming', 'none'] as const;
export type AudibleAddMonitor = (typeof AUDIBLE_ADD_MONITOR)[number];

export const audibleFollowCreateSchema = z.object({
  kind: audibleKindSchema,
  asin: audibleAsinSchema,
  market: audibleMarketSchema,
  /** Tomes suivis à l'ajout (#544) ; absent : tous. */
  monitor: z.enum(AUDIBLE_ADD_MONITOR).optional(),
  /** Tomes découverts ensuite suivis d'office (#544) ; absent : oui. */
  monitorNew: z.boolean().optional(),
});
export type AudibleFollowCreate = z.infer<typeof audibleFollowCreateSchema>;

export const audibleBookSchema = z.object({
  asin: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  /** Numéro dans la série (`null` pour un livre suivi seul). */
  sequence: z.string().nullable(),
  releaseDate: z.string().nullable(),
  state: z.enum(AUDIBLE_BOOK_STATES),
  image: z.string().nullable(),
  url: z.string(),
  /**
   * Présence dans Chaptarr (par ASIN, sinon titre et auteur) : identifiant du
   * livre, ou `null` s'il n'y est pas ; absent si Chaptarr n'est pas lisible.
   */
  chaptarrId: z.number().int().nullable().optional(),
  /**
   * Dernier téléchargement du livre par la chaîne « Livres audio » (#531),
   * `null` s'il n'y en a pas ; absent si la chaîne n'est pas ouverte au compte.
   */
  download: audiobookDownloadSchema.nullable().optional(),
  /** Tome suivi (#533) ; absent : suivi (réponse antérieure). */
  monitored: z.boolean().optional(),
  /**
   * Statut du tome (#533) : présent, en téléchargement, en recherche ou sans
   * version acceptable (#512), manquant, à venir, non suivi.
   */
  status: z.enum(AUDIBLE_BOOK_STATUSES).optional(),
  /**
   * Recherche automatique restée sans téléchargement (#512), `null` s'il n'y
   * en a pas ; absent si la chaîne n'est pas ouverte au compte.
   */
  autoSearch: audiobookAutoSearchSchema.nullable().optional(),
  /**
   * Livre de BookOrbit correspondant (#533 : ASIN, sinon titre et auteur),
   * `null` s'il n'y est pas ; absent si BookOrbit n'est pas lisible.
   */
  bookorbitId: z.number().int().nullable().optional(),
});
export type AudibleBook = z.infer<typeof audibleBookSchema>;

export const audibleFollowSchema = z.object({
  id: z.number().int().positive(),
  kind: audibleKindSchema,
  asin: z.string(),
  market: audibleMarketSchema,
  title: z.string(),
  authors: z.string(),
  image: z.string().nullable(),
  url: z.string(),
  /** Tomes connus, triés par numéro (un seul pour un livre). */
  books: z.array(audibleBookSchema),
  /** Prochain tome annoncé (date connue à venir), sinon `null`. */
  nextAsin: z.string().nullable(),
  lastCheckedAt: z.iso.datetime().nullable(),
  /** Motif du dernier relevé en échec (`audible.error.<code>`), `null` s'il a réussi. */
  lastError: z.string().nullable(),
  /** Suivi actif (#533) ; inactif, aucun de ses tomes n'est suivi. */
  monitored: z.boolean().optional(),
  /** Tomes découverts par un relevé suivis d'office (#533). */
  monitorNew: z.boolean().optional(),
  createdAt: z.iso.datetime(),
});
export type AudibleFollow = z.infer<typeof audibleFollowSchema>;

/** Version intégrale ou abrégée d'un livre audio. */
export const AUDIBLE_BOOK_FORMATS = ['unabridged', 'abridged'] as const;
export type AudibleBookFormat = (typeof AUDIBLE_BOOK_FORMATS)[number];

/**
 * Fiche d'un tome dans le catalogue Audible (#532, page `/audible/:id/livres/:asin`),
 * en complément du tome de la liste des suivis : résumé en texte brut,
 * narrateurs, durée, langue (nom anglais du catalogue : `french`), éditeur,
 * version, séries.
 */
export const audibleBookDetailsSchema = z.object({
  asin: z.string(),
  summary: z.string().nullable(),
  authors: z.string(),
  narrators: z.string(),
  runtimeMinutes: z.number().int().nonnegative().nullable(),
  language: z.string().nullable(),
  publisher: z.string().nullable(),
  format: z.enum(AUDIBLE_BOOK_FORMATS).nullable(),
  series: z.array(audibleSeriesRefSchema),
});
export type AudibleBookDetails = z.infer<typeof audibleBookDetailsSchema>;

/** Variantes de la notification `audible_release`. */
export const AUDIBLE_EVENT_VARIANTS = ['announced', 'released', 'date_changed'] as const;
export type AudibleEventVariant = (typeof AUDIBLE_EVENT_VARIANTS)[number];

export const audibleFollowsResponseSchema = z.object({
  follows: z.array(audibleFollowSchema),
  /** Marché par défaut (réglage du service). */
  market: audibleMarketSchema,
  /** Chaptarr configuré et lisible par le compte (badge et bouton d'ajout). */
  chaptarr: z.boolean(),
  /** Destinataires des sorties Audible du compte (aucun : rappel vers le Profil). */
  recipients: notificationReachSchema,
  /** Relevé en cours (vérification de tous les suivis). */
  checking: z.boolean(),
  /**
   * Chaîne « Livres audio » prête (#510) et ouverte au compte (écriture sur
   * Prowlarr) : « Recherche interactive » des livres disponibles (#628).
   */
  audiobooks: z.boolean().optional(),
  /**
   * Import dans BookOrbit réglé (#511) et ouvert au compte (écriture sur
   * BookOrbit, lecture du client) : bouton « Importer dans BookOrbit ».
   */
  audiobooksImport: z.boolean().optional(),
  /** Bibliothèque BookOrbit lue pour la présence des tomes (#533). */
  bookorbit: z.boolean().optional(),
  /**
   * Envoi au client ouvert au compte (#531 : écriture sur Prowlarr et sur le
   * client) : « Chercher les manquants » (#512) et « Rechercher » un livre
   * disponible (recherche automatique, #628).
   */
  audiobooksDownload: z.boolean().optional(),
  /** Recherche automatique des livres audio en cours (#512). */
  autoSearching: z.boolean().optional(),
  /**
   * File d'attente des livres audio ouverte au compte (#539 : chaîne prête,
   * lecture de Prowlarr et du client) : onglet « File d'attente ».
   */
  audiobooksQueue: z.boolean().optional(),
});
export type AudibleFollowsResponse = z.infer<typeof audibleFollowsResponseSchema>;

/** Réponse de « Chercher les manquants » (#512) : suivis à jour et tomes mis en recherche. */
export const audibleMissingSearchResponseSchema = audibleFollowsResponseSchema.extend({
  queued: z.number().int().nonnegative(),
});
export type AudibleMissingSearchResponse = z.infer<typeof audibleMissingSearchResponseSchema>;

// ── Suivi par tome (#533) ────────────────────────────────────────────────────

/** `POST /api/audible/:id/suivi` : suivi actif et suivi des nouveaux tomes. */
export const audibleFollowMonitorSchema = z
  .object({ monitored: z.boolean().optional(), monitorNew: z.boolean().optional() })
  .refine((value) => value.monitored !== undefined || value.monitorNew !== undefined);
export type AudibleFollowMonitor = z.infer<typeof audibleFollowMonitorSchema>;

/**
 * `POST /api/audible/suivi` : modification en masse depuis la bibliothèque
 * (#544), suivi actif et suivi des nouveaux tomes de plusieurs suivis ; un
 * champ absent n'est pas modifié.
 */
export const audibleFollowsMonitorSchema = z
  .object({
    ids: z.array(z.number().int().positive()).min(1).max(AUDIBLE_FOLLOW_LIMIT),
    monitored: z.boolean().optional(),
    monitorNew: z.boolean().optional(),
  })
  .refine((value) => value.monitored !== undefined || value.monitorNew !== undefined);
export type AudibleFollowsMonitor = z.infer<typeof audibleFollowsMonitorSchema>;

/** `POST /api/audible/:id/livres/suivi` : suivi d'un tome ou d'une plage de tomes. */
export const audibleBooksMonitorSchema = z.object({
  asins: z.array(audibleAsinSchema).min(1).max(500),
  monitored: z.boolean(),
});
export type AudibleBooksMonitor = z.infer<typeof audibleBooksMonitorSchema>;

// ── Suivre depuis Chaptarr (#461) ────────────────────────────────────────────
//
// Pages livre et auteur de Chaptarr : le livre est retrouvé sur Audible par
// l'ASIN que Chaptarr connaît, sinon par titre et auteur ; l'auteur, par les
// séries de ses livres du catalogue. Le suivi passe ensuite par `POST /add`.

export const audibleMatchQuerySchema = z.object({
  /** Marché interrogé (par défaut : celui du service). */
  market: audibleMarketSchema.optional(),
});
export type AudibleMatchQuery = z.infer<typeof audibleMatchQuerySchema>;

export const audibleMatchSeriesSchema = audibleSeriesRefSchema.extend({
  /** Suivi de la série par le compte sur ce marché, sinon `null`. */
  followId: z.number().int().nullable(),
});
export type AudibleMatchSeries = z.infer<typeof audibleMatchSeriesSchema>;

export const audibleBookMatchSchema = audibleProductSchema.extend({
  /** Suivi du livre par le compte sur ce marché, sinon `null`. */
  followId: z.number().int().nullable(),
  series: z.array(audibleMatchSeriesSchema),
});
export type AudibleBookMatch = z.infer<typeof audibleBookMatchSchema>;

export const audibleBookMatchResponseSchema = z.object({
  market: audibleMarketSchema,
  /** Livre trouvé par son ASIN (correspondance sûre) ; sinon, par titre et auteur. */
  byAsin: z.boolean(),
  items: z.array(audibleBookMatchSchema),
});
export type AudibleBookMatchResponse = z.infer<typeof audibleBookMatchResponseSchema>;

export const audibleAuthorSeriesSchema = z.object({
  asin: z.string(),
  title: z.string(),
  /** Couverture d'un de ses tomes trouvés. */
  image: z.string().nullable(),
  /** Tomes de l'auteur trouvés dans la série. */
  books: z.number().int(),
  followId: z.number().int().nullable(),
});
export type AudibleAuthorSeries = z.infer<typeof audibleAuthorSeriesSchema>;

export const audibleAuthorMatchResponseSchema = z.object({
  market: audibleMarketSchema,
  items: z.array(audibleAuthorSeriesSchema),
});
export type AudibleAuthorMatchResponse = z.infer<typeof audibleAuthorMatchResponseSchema>;
