// SPDX-License-Identifier: AGPL-3.0-or-later
// Versions d'un livre audio dans la recherche interactive (#628) : colonnes
// de `ReleaseList` (version, indexeur, format, langue, intégrale et auteur
// reconnu, score, taille, sources, âge) et filtres (acceptées seulement,
// indexeur, format, langue), en fonctions pures testées hors composant.

import type { AudiobookRelease } from '@hubarr/shared';
import type { ReleaseColumn } from '../../components/release-sort';

export const AUDIOBOOK_RELEASE_COLUMNS: ReleaseColumn<AudiobookRelease>[] = [
  {
    id: 'indexer',
    label: 'media.films.detail.indexer_col',
    sort: (release) => release.indexer.toLowerCase(),
  },
  {
    id: 'format',
    label: 'audiobooks.release.format_col',
    sort: (release) => release.format ?? '',
  },
  {
    id: 'language',
    label: 'audiobooks.release.language_col',
    sort: (release) => release.language ?? '',
  },
  { id: 'details', label: 'audiobooks.release.details_col' },
  {
    id: 'score',
    label: 'media.films.detail.score_col',
    end: true,
    sort: (release) => release.score,
    descendingFirst: true,
  },
  {
    id: 'size',
    label: 'media.films.detail.size_col',
    end: true,
    sort: (release) => release.size,
    descendingFirst: true,
  },
  {
    id: 'sources',
    label: 'audiobooks.release.sources_col',
    end: true,
    sort: (release) => release.seeders ?? 0,
    descendingFirst: true,
  },
  {
    id: 'age',
    label: 'media.films.detail.age_col',
    end: true,
    sort: (release) => release.ageHours,
  },
];

/** Filtres de la recherche interactive ; `''` : tous. */
export interface ReleaseFilters {
  /** `accepted` : versions sans motif de rejet seulement. */
  scope: 'all' | 'accepted';
  indexer: string;
  format: string;
  language: string;
}

export const EMPTY_RELEASE_FILTERS: Readonly<ReleaseFilters> = {
  scope: 'all',
  indexer: '',
  format: '',
  language: '',
};

export function filterReleases(
  releases: readonly AudiobookRelease[],
  filters: ReleaseFilters,
): AudiobookRelease[] {
  return releases.filter(
    (release) =>
      (filters.scope === 'all' || release.rejections.length === 0) &&
      (filters.indexer === '' || release.indexer === filters.indexer) &&
      (filters.format === '' || release.format === filters.format) &&
      (filters.language === '' || release.language === filters.language),
  );
}

/** Valeurs proposées par chaque filtre : celles des versions trouvées, triées. */
export function releaseFilterOptions(releases: readonly AudiobookRelease[]): {
  indexers: string[];
  formats: string[];
  languages: string[];
} {
  const distinct = (values: (string | null)[]) =>
    [...new Set(values.filter((value): value is string => value !== null && value !== ''))].sort(
      (a, b) => a.localeCompare(b),
    );
  return {
    indexers: distinct(releases.map((release) => release.indexer)),
    formats: distinct(releases.map((release) => release.format)),
    languages: distinct(releases.map((release) => release.language)),
  };
}
