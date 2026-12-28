// SPDX-License-Identifier: AGPL-3.0-or-later
// Découvrir de BookOrbit 3.14 (Vikunja #298) : livres absents de la
// bibliothèque, suggérés par BookOrbit d'après les lectures du compte
// (Audible, et Goodreads si l'administrateur de BookOrbit l'active). Lus avec
// la clé personnelle du compte :
//   GET /api/livres/bookorbit/decouvrir/etat     Discover utilisable ou non, et pourquoi
//   GET /api/livres/bookorbit/decouvrir          une page de suggestions ou de sorties
//   GET /api/livres/bookorbit/:id/decouvrir      suggestions à partir d'un livre
//   GET /api/livres/bookorbit/decouvrir/couvertures/:source/:image   couverture relayée
// Actions (Vikunja #302), avec une clé personnelle en écriture :
//   POST /api/livres/bookorbit/decouvrir/enregistrer    garder ou retirer un livre
//   GET  /api/livres/bookorbit/decouvrir/masques        livres, auteurs et séries masqués
//   POST /api/livres/bookorbit/decouvrir/masquer        masquer ou rétablir un livre
//   POST /api/livres/bookorbit/decouvrir/ignorer        masquer ou rétablir un auteur ou une série
//   POST /api/livres/bookorbit/decouvrir/demandes/etat  demandes déjà faites
//   POST /api/livres/bookorbit/decouvrir/demander       demander un livre

import { z } from 'zod';
import { bookMediaTypeSchema } from './books';
import { bookorbitRequestStatusSchema } from './bookorbit-requests';

/** Sites interrogés par BookOrbit. */
export const BOOKORBIT_DISCOVER_SOURCES = ['audible', 'goodreads'] as const;
export const bookorbitDiscoverSourceSchema = z.enum(BOOKORBIT_DISCOVER_SOURCES);
export type BookorbitDiscoverSource = z.infer<typeof bookorbitDiscoverSourceSchema>;

/**
 * Ce qui manque pour lire Discover : clé personnelle absente ou refusée,
 * BookOrbit antérieur à la 3.14, permission de la clé, Discover désactivé (ou
 * compte avec des filtres de contenu), avertissement pas encore accepté.
 */
export const BOOKORBIT_DISCOVER_STATES = [
  'ready',
  'no_key',
  'key_refused',
  'outdated',
  'no_permission',
  'disabled',
  'not_acknowledged',
] as const;
export type BookorbitDiscoverState = (typeof BOOKORBIT_DISCOVER_STATES)[number];

export const bookorbitDiscoverStatusSchema = z.object({
  state: z.enum(BOOKORBIT_DISCOVER_STATES),
  sources: z.array(bookorbitDiscoverSourceSchema),
  /** Suggestions tirées des lectures du compte (réglage « dashboard » de BookOrbit). */
  forYou: z.boolean(),
  /** Suggestions à partir d'un livre (réglage « book » de BookOrbit). */
  book: z.boolean(),
  /** Clé en écriture : enregistrer et masquer des livres. */
  canMark: z.boolean(),
  /** Clé qui peut aussi demander des livres (`book_request_access`). */
  canRequest: z.boolean(),
});
export type BookorbitDiscoverStatus = z.infer<typeof bookorbitDiscoverStatusSchema>;

/** Listes de la page : suggestions pour le compte, sorties des auteurs appréciés, livres enregistrés. */
export const BOOKORBIT_DISCOVER_LISTS = ['for-you', 'releases', 'saved'] as const;
export type BookorbitDiscoverList = (typeof BOOKORBIT_DISCOVER_LISTS)[number];

export const bookorbitDiscoverQuerySchema = z
  .object({
    list: z.enum(BOOKORBIT_DISCOVER_LISTS).default('for-you'),
    /**
     * Suite de la liste : BookOrbit interroge alors les sites. Sans curseur, il
     * ne donne que les réponses qu'il a déjà gardées. Livres enregistrés :
     * nombre de livres déjà lus.
     */
    cursor: z.string().optional(),
  })
  .refine(
    ({ list, cursor }) =>
      cursor === undefined ||
      (list === 'saved' ? /^\d{1,6}$/ : /^[a-f0-9]{16}\.[a-f0-9]{1,6}$/).test(cursor),
    { path: ['cursor'] },
  );
export type BookorbitDiscoverQuery = z.infer<typeof bookorbitDiscoverQuerySchema>;

/** Nom d'image de BookOrbit : un segment d'URL, sans point ni barre. */
export const bookorbitDiscoverImageSchema = z.string().regex(/^[a-zA-Z0-9+_-]{1,100}$/);
export const bookorbitDiscoverCoverParamsSchema = z.object({
  source: bookorbitDiscoverSourceSchema,
  image: bookorbitDiscoverImageSchema,
});
export type BookorbitDiscoverCover = z.infer<typeof bookorbitDiscoverCoverParamsSchema>;

/** Livre de la bibliothèque à l'origine d'une suggestion : noté, terminé, présent, ou celui de la fiche. */
export const BOOKORBIT_DISCOVER_REASONS = ['book', 'favorite', 'finished', 'library'] as const;
export const bookorbitDiscoverReasonSchema = z.object({
  bookId: z.number().int(),
  title: z.string(),
  kind: z.enum(BOOKORBIT_DISCOVER_REASONS),
});
export type BookorbitDiscoverReason = z.infer<typeof bookorbitDiscoverReasonSchema>;

/** Identifiant du livre sur le site (ASIN d'Audible, numéro de Goodreads). */
const siteIdSchema = z.string().regex(/^[A-Za-z0-9]{1,64}$/);

export const bookorbitSuggestionSchema = z.object({
  /** Clé de l'œuvre, la même d'une page ou d'un site à l'autre. */
  key: z.string(),
  title: z.string(),
  authors: z.array(z.string()),
  narrators: z.array(z.string()),
  cover: bookorbitDiscoverCoverParamsSchema.nullable(),
  /** Couverture carrée (Audible) au lieu d'un portrait (Goodreads). */
  square: z.boolean(),
  /** Page publique du livre sur chaque site. */
  links: z.array(
    z.object({ source: bookorbitDiscoverSourceSchema, id: siteIdSchema, url: z.url() }),
  ),
  seriesName: z.string().nullable(),
  seriesIndex: z.string().nullable(),
  description: z.string().nullable(),
  durationSeconds: z.number().int().positive().nullable(),
  /** Note sur 5 de chaque site qui en donne une. */
  ratings: z.array(
    z.object({
      source: bookorbitDiscoverSourceSchema,
      rating: z.number().min(0).max(5),
      count: z.number().int().nonnegative().nullable(),
    }),
  ),
  /** `AAAA-MM-JJ`. */
  releaseDate: z.string().nullable(),
  reasons: z.array(bookorbitDiscoverReasonSchema),
  /** Gardé pour plus tard par le compte. */
  saved: z.boolean(),
});
export type BookorbitSuggestion = z.infer<typeof bookorbitSuggestionSchema>;

/** Résultat d'une recherche (`empty` : les sites ne proposent rien). */
export const BOOKORBIT_DISCOVER_OUTCOMES = [
  'ok',
  'noMatch',
  'allOwned',
  'allHidden',
  'empty',
  'unavailable',
] as const;
export type BookorbitDiscoverOutcome = (typeof BOOKORBIT_DISCOVER_OUTCOMES)[number];

export const bookorbitDiscoverPageSchema = z.object({
  suggestions: z.array(bookorbitSuggestionSchema),
  outcome: z.enum(BOOKORBIT_DISCOVER_OUTCOMES),
  /** Un site n'a pas répondu : liste incomplète. */
  partial: z.boolean(),
  nextCursor: z.string().nullable(),
  /** Attente demandée par un site avant de le réinterroger. */
  retryAfterSeconds: z.number().int().positive().nullable(),
  /** Lectures changées depuis le curseur : la liste repart de cette page. */
  restarted: z.boolean(),
});
export type BookorbitDiscoverPage = z.infer<typeof bookorbitDiscoverPageSchema>;

/** Livre visé par une action, renvoyé tel que reçu : BookOrbit le garde avec ses listes. */
export const bookorbitDiscoverWorkSchema = z.object({
  key: z.string().min(1).max(4096),
  title: z.string().min(1).max(1000),
  authors: z.array(z.string().max(500)).max(50),
  cover: bookorbitDiscoverCoverParamsSchema.nullable(),
  square: z.boolean(),
  links: z
    .array(z.object({ source: bookorbitDiscoverSourceSchema, id: siteIdSchema }))
    .min(1)
    .max(BOOKORBIT_DISCOVER_SOURCES.length),
  seriesName: z.string().max(300).nullable(),
  seriesIndex: z.string().max(16).nullable(),
});
export type BookorbitDiscoverWork = z.infer<typeof bookorbitDiscoverWorkSchema>;

export const bookorbitDiscoverSaveSchema = z.object({
  saved: z.boolean(),
  work: bookorbitDiscoverWorkSchema,
});
export type BookorbitDiscoverSave = z.infer<typeof bookorbitDiscoverSaveSchema>;

/** Pourquoi un livre est masqué : pas intéressé, ou déjà lu ailleurs. */
export const BOOKORBIT_HIDE_REASONS = ['hidden', 'read'] as const;
export const bookorbitHideReasonSchema = z.enum(BOOKORBIT_HIDE_REASONS);
export type BookorbitHideReason = z.infer<typeof bookorbitHideReasonSchema>;

export const bookorbitDiscoverHideSchema = z.object({
  hidden: z.boolean(),
  reason: bookorbitHideReasonSchema.default('hidden'),
  work: bookorbitDiscoverWorkSchema,
});
export type BookorbitDiscoverHide = z.input<typeof bookorbitDiscoverHideSchema>;

export const bookorbitDiscoverMuteSchema = z.object({
  kind: z.enum(['author', 'series']),
  name: z.string().trim().min(1).max(500),
});
export type BookorbitDiscoverMute = z.infer<typeof bookorbitDiscoverMuteSchema>;
export const bookorbitDiscoverMuteChangeSchema = bookorbitDiscoverMuteSchema.extend({
  muted: z.boolean(),
});
export type BookorbitDiscoverMuteChange = z.infer<typeof bookorbitDiscoverMuteChangeSchema>;

export const bookorbitDiscoverHiddenQuerySchema = z.object({
  offset: z.coerce.number().int().min(0).max(999_999).default(0),
});
export const bookorbitDiscoverHiddenSchema = z.object({
  books: z.array(
    z.object({ reason: bookorbitHideReasonSchema, suggestion: bookorbitSuggestionSchema }),
  ),
  /** Auteurs et séries masqués, avec la première page seulement. */
  mutes: z.array(bookorbitDiscoverMuteSchema),
  nextOffset: z.number().int().positive().nullable(),
});
export type BookorbitDiscoverHidden = z.infer<typeof bookorbitDiscoverHiddenSchema>;

/** Livres dont l'état des demandes se lit en un appel. */
export const BOOKORBIT_REQUEST_LOOKUP_MAX = 100;
export const bookorbitDiscoverRequestLookupSchema = z.object({
  works: z.array(bookorbitDiscoverWorkSchema).min(1).max(BOOKORBIT_REQUEST_LOOKUP_MAX),
});

/** Un type d'un livre : déjà dans la bibliothèque, ou demande en cours (`mine` : suivie par le compte). */
const bookorbitRequestStandingSchema = z.object({
  owned: z.boolean(),
  status: bookorbitRequestStatusSchema.nullable(),
  mine: z.boolean(),
});
export type BookorbitRequestStanding = z.infer<typeof bookorbitRequestStandingSchema>;
export const bookorbitDiscoverRequestStateSchema = z.object({
  key: z.string(),
  ebook: bookorbitRequestStandingSchema,
  audiobook: bookorbitRequestStandingSchema,
});
export type BookorbitDiscoverRequestState = z.infer<typeof bookorbitDiscoverRequestStateSchema>;
export const bookorbitDiscoverRequestStatesSchema = z.object({
  states: z.array(bookorbitDiscoverRequestStateSchema),
});

export const bookorbitDiscoverRequestSchema = z.object({
  work: bookorbitDiscoverWorkSchema,
  kind: bookMediaTypeSchema,
});
export type BookorbitDiscoverRequest = z.infer<typeof bookorbitDiscoverRequestSchema>;
export const bookorbitDiscoverRequestedSchema = z.object({
  status: bookorbitRequestStatusSchema,
  /** Demande déjà faite par un autre lecteur : le compte la suit désormais. */
  joined: z.boolean(),
});
export type BookorbitDiscoverRequested = z.infer<typeof bookorbitDiscoverRequestedSchema>;
