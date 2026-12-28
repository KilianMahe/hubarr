// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats des pages Sonarr (P3a.3) : manquants, cutoff, historique, liste de
// blocage, file d'attente (import des téléchargements bloqués), import par lot.
// Les listes paginées par Sonarr gardent sa forme (`records`, `totalRecords`,
// `page`, `pageSize`), comme les pages Radarr ; le système reprend
// `arrSystemResponseSchema`.

import { z } from 'zod';
import { seriesHistoryItemSchema } from './series-detail';

const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();

/** Taille de page des listes de l'instance (comme l'original). */
export const SONARR_PAGE_SIZE = 50;

function paged<T extends z.ZodType>(item: T) {
  return z.object({
    records: z.array(item),
    totalRecords: z.number(),
    page: z.number(),
    pageSize: z.number(),
  });
}

/** Épisode manquant (suivi, diffusé, sans fichier). */
export const wantedEpisodeSchema = z.object({
  id: z.number(),
  seriesId: nullableNumber,
  seriesTitle: z.string(),
  /** Affiche de la série (URL distante, comme la bibliothèque). */
  poster: nullableString.optional(),
  seasonNumber: z.number(),
  episodeNumber: z.number(),
  title: nullableString,
  /** Date locale de diffusion (« AAAA-MM-JJ »). */
  airDate: nullableString,
  airDateUtc: nullableString,
  /** Qualité du fichier actuel (cutoff seulement). */
  quality: nullableString,
});
export type WantedEpisode = z.infer<typeof wantedEpisodeSchema>;
export const wantedEpisodePageSchema = paged(wantedEpisodeSchema);
export type WantedEpisodePage = z.infer<typeof wantedEpisodePageSchema>;

/** Épisodes manquants d'une série (page « manquants », affichage par série). */
export const missingSeriesSchema = z.object({
  seriesId: nullableNumber,
  seriesTitle: z.string(),
  /** Année de sortie de la série. */
  year: nullableNumber,
  poster: nullableString,
  /** Du plus récent au plus ancien, épisodes spéciaux en dernier. */
  episodes: z.array(
    wantedEpisodeSchema.pick({
      id: true,
      seasonNumber: true,
      episodeNumber: true,
      title: true,
      airDate: true,
    }),
  ),
});
export type MissingSeries = z.infer<typeof missingSeriesSchema>;
/**
 * Page de séries : `totalRecords` compte les séries trouvées, `totalEpisodes` leurs
 * épisodes manquants, `allRecords` les séries sans recherche ni filtre.
 */
export const missingSeriesPageSchema = paged(missingSeriesSchema).extend({
  totalEpisodes: z.number(),
  allRecords: z.number(),
});
export type MissingSeriesPage = z.infer<typeof missingSeriesPageSchema>;

export const seriesHistoryPageSchema = paged(seriesHistoryItemSchema);
export type SeriesHistoryPage = z.infer<typeof seriesHistoryPageSchema>;

export const seriesBlocklistItemSchema = z.object({
  id: z.number(),
  seriesId: nullableNumber,
  seriesTitle: nullableString,
  sourceTitle: nullableString,
  quality: nullableString,
  date: nullableString,
  protocol: nullableString,
  indexer: nullableString,
  message: nullableString,
  languages: z.array(z.string()),
});
export type SeriesBlocklistItem = z.infer<typeof seriesBlocklistItemSchema>;
export const seriesBlocklistPageSchema = paged(seriesBlocklistItemSchema);
export type SeriesBlocklistPage = z.infer<typeof seriesBlocklistPageSchema>;

// ── File d'attente ──────────────────────────────────────────────────────────
