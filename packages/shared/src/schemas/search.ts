// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats de la recherche globale de la barre du haut (P4.5) :
// `MediaController::globalSearch` (bibliothèques locales) et
// `globalSearchOnline` (recherche Radarr/Sonarr en ligne).
//
// Lot 37 : la recherche locale tolère fautes de frappe et accents, couvre
// aussi les artistes Lidarr et les livres Chaptarr, se filtre par type et par
// état, reconnaît une année en fin de requête et propose un « Vouliez-vous
// dire… » quand rien ne correspond.

import { z } from 'zod';
import { bazarrStatusSchema } from './bazarr';

const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();

export const LOCAL_SEARCH_TYPES = ['film', 'serie', 'artiste', 'livre'] as const;
export type LocalSearchType = (typeof LOCAL_SEARCH_TYPES)[number];
export const LOCAL_SEARCH_TYPE_FILTERS = ['all', ...LOCAL_SEARCH_TYPES] as const;
export type LocalSearchTypeFilter = (typeof LOCAL_SEARCH_TYPE_FILTERS)[number];
/** État d'un résultat local : fichiers présents (`available`) ou non (`missing`). */
export const LOCAL_SEARCH_STATES = ['all', 'available', 'missing'] as const;
export type LocalSearchState = (typeof LOCAL_SEARCH_STATES)[number];
/**
 * Qualité de la correspondance, de la meilleure à la plus lâche : titre
 * identique, titre qui commence par la requête, mots du titre qui commencent
 * par ceux de la requête, titre qui la contient, fautes de frappe tolérées.
 */
export const SEARCH_MATCHES = ['exact', 'prefix', 'words', 'contains', 'fuzzy'] as const;
export type SearchMatch = (typeof SEARCH_MATCHES)[number];

export const globalSearchQuerySchema = z.object({ q: z.string().max(200).catch('') });

export const localSearchQuerySchema = globalSearchQuerySchema.extend({
  type: z.enum(LOCAL_SEARCH_TYPE_FILTERS).catch('all'),
  state: z.enum(LOCAL_SEARCH_STATES).catch('all'),
});
export type LocalSearchQuery = z.infer<typeof localSearchQuerySchema>;

export const localSearchHitSchema = z.object({
  type: z.enum(LOCAL_SEARCH_TYPES),
  id: z.number(),
  title: z.string(),
  originalTitle: nullableString,
  /** Auteur d'un livre, précision MusicBrainz d'un artiste. */
  detail: nullableString,
  year: nullableNumber,
  hasFile: z.boolean(),
  poster: nullableString,
  inLibrary: z.literal(true),
  /** Instance d'origine ; `null` pour Chaptarr (instance unique). */
  instance: z.object({ slug: z.string(), name: z.string() }).nullable(),
  match: z.enum(SEARCH_MATCHES),
  /** Sous-titres (Bazarr), absent si non suivi ou index pas encore chargé. */
  subtitle: bazarrStatusSchema.optional(),
});
export type LocalSearchHit = z.infer<typeof localSearchHitSchema>;

export const localSearchResponseSchema = z.object({
  items: z.array(localSearchHitSchema),
  /** « Vouliez-vous dire… » : titre proche de la bibliothèque, seulement sans résultat. */
  suggestion: nullableString,
  /** Année reconnue en fin de requête (« dune 2021 »), appliquée en filtre. */
  year: nullableNumber,
});
export type LocalSearchResponse = z.infer<typeof localSearchResponseSchema>;

export const onlineSearchHitSchema = z.object({
  type: z.enum(['film', 'serie']),
  /** Id TMDB (film) ou TheTVDB (série) : celui qu'attend l'ajout. */
  id: z.number(),
  tmdbId: nullableNumber,
  tvdbId: nullableNumber,
  title: z.string(),
  year: nullableNumber,
  poster: nullableString,
  hasFile: z.boolean(),
  inLibrary: z.boolean(),
});
export type OnlineSearchHit = z.infer<typeof onlineSearchHitSchema>;
export const onlineSearchResponseSchema = z.array(onlineSearchHitSchema);
