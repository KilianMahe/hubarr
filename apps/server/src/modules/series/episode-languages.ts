// SPDX-License-Identifier: AGPL-3.0-or-later
// Index des langues des fichiers d'épisode d'une instance Sonarr (#324),
// pour le filtre « Langue manquante » de la liste des séries.
//
// Sonarr ne donne les fichiers d'épisode que série par série : l'index est
// construit hors de toute requête par la file de rafraîchissement
// (`cache/refreshers/episode-languages.ts`), une clé par instance
// (`series_languages.<slug>`), gardée une heure puis reconstruite en arrière-
// plan (servie périmée jusqu'à 24 h). Une lecture ne bloque jamais : sans
// index, elle répond `pending` et demande la construction.

import type { FileTracks } from '@hubarr/shared';
import type { StaleWhileRevalidateCache } from '../../cache/swr-cache';

export const EPISODE_LANGUAGES_KEY_PREFIX = 'series_languages.';
export const EPISODE_LANGUAGES_SOFT_TTL_MS = 60 * 60_000;
export const EPISODE_LANGUAGES_HARD_TTL_MS = 24 * 60 * 60_000;
/** Séries lues en parallèle auprès de Sonarr (et de Bazarr). */
export const EPISODE_LANGUAGES_CONCURRENCY = 4;

export function episodeLanguagesKey(slug: string): string {
  return EPISODE_LANGUAGES_KEY_PREFIX + slug;
}

/** Contenu de l'index d'une instance. */
export interface EpisodeLanguagesIndex {
  /** Sous-titres externes de Bazarr inclus pour toutes les séries. */
  externalSubtitles: boolean;
  /** Pistes de chaque fichier analysé, par id de série ; `null` : fichier sans `mediaInfo`. */
  series: Record<string, (FileTracks | null)[]>;
}

export type EpisodeLanguagesRead =
  { state: 'ready'; index: EpisodeLanguagesIndex } | { state: 'pending' };

export class EpisodeLanguageIndex {
  readonly #swr: StaleWhileRevalidateCache;

  constructor(swr: StaleWhileRevalidateCache) {
    this.#swr = swr;
  }

  get swr(): StaleWhileRevalidateCache {
    return this.#swr;
  }

  /** Index de l'instance : périmé, il est servi et reconstruit ; absent, `pending`. */
  read(slug: string): EpisodeLanguagesRead {
    const key = episodeLanguagesKey(slug);
    // Valeur lue telle quelle du cache : vérifiée avant usage.
    const hit = this.#swr.read<EpisodeLanguagesIndex | null>(key, EPISODE_LANGUAGES_SOFT_TTL_MS);
    if (hit?.value === null || hit === null || typeof hit.value !== 'object') {
      this.#swr.requestRefresh(key);
      return { state: 'pending' };
    }
    if (hit.state === 'stale') this.#swr.requestRefresh(key);
    return { state: 'ready', index: hit.value };
  }
}
