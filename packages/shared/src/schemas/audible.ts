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

export const audibleFollowCreateSchema = z.object({
  kind: audibleKindSchema,
  asin: audibleAsinSchema,
  market: audibleMarketSchema,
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
  createdAt: z.iso.datetime(),
});
export type AudibleFollow = z.infer<typeof audibleFollowSchema>;

/** Variantes de la notification `audible_release`. */
export const AUDIBLE_EVENT_VARIANTS = ['announced', 'released', 'date_changed'] as const;
export type AudibleEventVariant = (typeof AUDIBLE_EVENT_VARIANTS)[number];

export const audibleFollowsResponseSchema = z.object({
  follows: z.array(audibleFollowSchema),
  /** Marché par défaut (réglage du service). */
  market: audibleMarketSchema,
  /** Chaptarr configuré et lisible par le compte (badge et bouton d'ajout). */
  chaptarr: z.boolean(),
  /** Appareils du compte abonnés au web push (aucun : rappel vers le Profil). */
  devices: z.number().int(),
  /** Relevé en cours (vérification de tous les suivis). */
  checking: z.boolean(),
});
export type AudibleFollowsResponse = z.infer<typeof audibleFollowsResponseSchema>;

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
