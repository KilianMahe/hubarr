// SPDX-License-Identifier: AGPL-3.0-or-later
// Tri des colonnes de la liste des releases (`ReleaseList`) : chaque colonne
// triable donne la valeur de tri d'une release (texte sans casse, nombre) ;
// un premier clic trie en ordre croissant, sauf colonnes « plus grand
// d'abord ». Accesseurs des releases de Radarr et Sonarr (`ARR_RELEASE_SORT`).

import type { ArrRelease } from '@hubarr/shared';

/** État du grab d'une release dans la liste. */
export type GrabState = 'pending' | 'done' | 'failed';

/** Valeur de tri d'une release dans une colonne. */
export type ReleaseSortValue<R> = (release: R) => string | number;

/** Colonne de `ReleaseList` (après la colonne du nom de la release). */
export interface ReleaseColumn<R> {
  /** Identifiant, et nom du slot de la cellule (`cell-<id>`). */
  id: string;
  /** Clé i18n de l'en-tête. */
  label: string;
  /** Alignée à droite (nombres). */
  end?: boolean;
  /** Colonne triable : valeur de tri d'une release. */
  sort?: ReleaseSortValue<R>;
  /** Premier clic en ordre décroissant (le plus grand d'abord). */
  descendingFirst?: boolean;
}

export function sortReleasesBy<R>(
  releases: readonly R[],
  valueOf: ReleaseSortValue<R>,
  ascending: boolean,
): R[] {
  const direction = ascending ? 1 : -1;
  return [...releases].sort((a, b) => {
    const left = valueOf(a);
    const right = valueOf(b);
    if (left < right) return -direction;
    if (left > right) return direction;
    return 0;
  });
}

/** Valeurs de tri des releases de Radarr et Sonarr. */
export const ARR_RELEASE_SORT = {
  indexer: (release) => release.indexer.toLowerCase(),
  quality: (release) => release.quality.toLowerCase(),
  score: (release) => release.customFormatScore,
  size: (release) => release.sizeMb,
  seeders: (release) => release.seeders ?? 0,
  age: (release) => release.age,
} satisfies Record<string, ReleaseSortValue<ArrRelease>>;
