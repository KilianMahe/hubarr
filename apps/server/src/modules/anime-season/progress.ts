// SPDX-License-Identifier: AGPL-3.0-or-later
// Avancement du chargement d'une saison d'animés, en mémoire : étapes de
// préparation terminées (AniList, table d'ids, bibliothèque Sonarr), puis
// nombre d'animés rapprochés. Écrit par `AnimeSeasonService`, lu par le sujet
// `animes.<slug>.<saison>-<année>` du flux temps réel (`events/topics.ts`).

import type { AnimeSeason, AnimeSeasonProgress } from '@hubarr/shared';

const keyOf = (slug: string, season: AnimeSeason, year: number) =>
  `${slug}:${season}-${String(year)}`;

export class AnimeSeasonProgressStore {
  readonly #running = new Map<string, AnimeSeasonProgress>();

  /** Chargement en cours, ou `null`. */
  get(slug: string, season: AnimeSeason, year: number): AnimeSeasonProgress | null {
    return this.#running.get(keyOf(slug, season, year)) ?? null;
  }

  /**
   * Suit un chargement : `run` met à jour l'état reçu, retiré à la fin, même
   * en échec. Un chargement plus récent de la même saison garde le sien.
   */
  async track<T>(
    slug: string,
    season: AnimeSeason,
    year: number,
    run: (progress: AnimeSeasonProgress) => Promise<T>,
  ): Promise<T> {
    const key = keyOf(slug, season, year);
    const progress: AnimeSeasonProgress = {
      anilist: false,
      mapping: false,
      library: false,
      matched: 0,
      total: null,
      title: null,
    };
    this.#running.set(key, progress);
    try {
      return await run(progress);
    } finally {
      if (this.#running.get(key) === progress) this.#running.delete(key);
    }
  }
}
