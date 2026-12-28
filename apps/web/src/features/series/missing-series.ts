// SPDX-License-Identifier: AGPL-3.0-or-later
// Manquants regroupés par série (`MissingSeriesList`) : modes d'affichage et
// résumé d'un groupe.
import type { LibraryViewMode, MissingSeries } from '@hubarr/shared';

/** Modes de la page Séries, sans les étagères (rangement de la bibliothèque). */
export const MISSING_VIEW_MODES = [
  'grid',
  'wall',
  'extended',
  'table',
] as const satisfies readonly LibraryViewMode[];
export type MissingViewMode = (typeof MISSING_VIEW_MODES)[number];

export const missingSeriesKey = (group: MissingSeries) =>
  String(group.seriesId ?? group.seriesTitle);

/** Saisons concernées, la plus récente d'abord : « S03, S01 ». */
export function missingSeasons(group: MissingSeries): string {
  return [...new Set(group.episodes.map((episode) => episode.seasonNumber))]
    .map((season) => `S${String(season).padStart(2, '0')}`)
    .join(', ');
}

/** Saisons concernées, puis année de la série : « S03, S01 · 2016 ». */
export const missingSummary = (group: MissingSeries): string =>
  [missingSeasons(group), group.year].filter((part) => part !== null).join(' · ');

/** Épisodes regroupés par saison, dans leur ordre d'arrivée. */
export function episodesBySeason(
  episodes: MissingSeries['episodes'],
): { season: number; episodes: MissingSeries['episodes'] }[] {
  const seasons = new Map<number, MissingSeries['episodes']>();
  for (const episode of episodes)
    seasons.set(episode.seasonNumber, [...(seasons.get(episode.seasonNumber) ?? []), episode]);
  return [...seasons].map(([season, list]) => ({ season, episodes: list }));
}

/** Dernière diffusion parmi les épisodes manquants (« AAAA-MM-JJ »). */
export function lastMissingAirDate(group: MissingSeries): string | null {
  return group.episodes.reduce<string | null>(
    (last, { airDate }) => (airDate !== null && (last === null || airDate > last) ? airDate : last),
    null,
  );
}
