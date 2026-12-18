// SPDX-License-Identifier: AGPL-3.0-or-later
// Table d'ids des animés (#608, #610) : `anime-list-full.json` de Fribb
// (anime-lists), régénérée chaque jour à partir des listes d'AniDB (ScudLee),
// de Kitsu, de MAL, d'AniList et de TMDB. Une fiche par animé AniDB, avec
// notamment `anilist_id`, `tvdb_id`, `season.tvdb` (saison TVDB de la fiche :
// 0 pour les spéciaux), `imdb_id` (liste) et `themoviedb_id.tv`.
//
// Ces ids ne sont que des indices : le rapprochement les vérifie (bibliothèque
// de Sonarr, fiche TVDB) avant de les retenir, comme Shoko Server.
//
// Le fichier (environ 8 Mo) est téléchargé à la demande, jamais copié dans le
// dépôt ni l'image, et gardé 24 h en mémoire, réduit aux fiches qui ont un id
// AniList ; un échec garde la table précédente (ou aucune : l'import se
// rabat alors sur la recherche par titre, et réessaie au bout de 10 minutes).

import type { HttpClient } from '../http';

export const ANIME_IDS_TTL_MS = 24 * 3_600_000;
export const ANIME_IDS_RETRY_MS = 10 * 60_000;
export const ANIME_IDS_TIMEOUT_MS = 60_000;

/** Ids d'un animé AniList sur les autres bases. */
export interface AnimeIds {
  tvdbId: number | null;
  /** Saison TVDB (0 : spéciaux), `null` si la table ne la donne pas. */
  tvdbSeason: number | null;
  imdbIds: string[];
  tmdbTvId: number | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const whole = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
const positive = (value: unknown): number | null => {
  const number = whole(value);
  return number === null || number === 0 ? null : number;
};
const IMDB_ID = /^tt\d{5,10}$/;

/** Rang d'une saison : les saisons normales d'abord, puis les spéciaux (0), puis l'inconnue. */
const seasonRank = (season: number | null): number =>
  season === null ? Number.MAX_SAFE_INTEGER : season === 0 ? Number.MAX_SAFE_INTEGER - 1 : season;

/** Id TMDB d'une série : `{ "tv": 1 }` ou `{ "tv": [1, 2] }`. */
function tmdbTv(value: unknown): number | null {
  if (!isRecord(value)) return null;
  const tv = value.tv;
  return Array.isArray(tv) ? (tv.map(positive).find((id) => id !== null) ?? null) : positive(tv);
}

/**
 * Fichier brut → index par id AniList. Une fiche sans id AniList, ou sans
 * aucun id TVDB, IMDb ou TMDB (série), est ignorée ; si plusieurs fiches
 * portent le même id AniList, celle de la saison TVDB la plus ancienne
 * l'emporte.
 */
export function parseAnimeIds(raw: unknown): Map<number, AnimeIds> {
  const index = new Map<number, AnimeIds>();
  if (!Array.isArray(raw)) return index;
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const anilistId = positive(entry.anilist_id);
    if (anilistId === null) continue;
    const ids: AnimeIds = {
      tvdbId: positive(entry.tvdb_id),
      tvdbSeason: isRecord(entry.season) ? whole(entry.season.tvdb) : null,
      imdbIds: Array.isArray(entry.imdb_id)
        ? entry.imdb_id.filter((id): id is string => typeof id === 'string' && IMDB_ID.test(id))
        : [],
      tmdbTvId: tmdbTv(entry.themoviedb_id),
    };
    if (ids.tvdbId === null && ids.imdbIds.length === 0 && ids.tmdbTvId === null) continue;
    const known = index.get(anilistId);
    if (known === undefined || seasonRank(ids.tvdbSeason) < seasonRank(known.tvdbSeason)) {
      index.set(anilistId, ids);
    }
  }
  return index;
}

export interface AnimeIdsTableOptions {
  /** Client HTTP de l'hôte du fichier, et chemin du fichier. */
  source: () => { client: HttpClient; path: string };
  now?: () => number;
  onError?: (error: unknown) => void;
}

/** Table chargée à la demande, gardée 24 h ; un seul téléchargement à la fois. */
export class AnimeIdsTable {
  readonly #source: AnimeIdsTableOptions['source'];
  readonly #now: () => number;
  readonly #onError: (error: unknown) => void;
  #index: Map<number, AnimeIds> | null = null;
  #expiresAt = 0;
  #loading: Promise<Map<number, AnimeIds> | null> | null = null;

  constructor(options: AnimeIdsTableOptions) {
    this.#source = options.source;
    this.#now = options.now ?? Date.now;
    this.#onError = options.onError ?? (() => undefined);
  }

  /** Index par id AniList, ou `null` si la table n'a jamais pu être chargée. */
  async get(): Promise<Map<number, AnimeIds> | null> {
    if (this.#now() < this.#expiresAt) return this.#index;
    this.#loading ??= this.#load().finally(() => {
      this.#loading = null;
    });
    return this.#loading;
  }

  async #load(): Promise<Map<number, AnimeIds> | null> {
    try {
      const { client, path } = this.#source();
      const raw = await client.get(path, undefined, { timeoutMs: ANIME_IDS_TIMEOUT_MS });
      const index = parseAnimeIds(raw);
      if (index.size === 0) throw new Error('anime-list-full.json: empty mapping');
      this.#index = index;
      this.#expiresAt = this.#now() + ANIME_IDS_TTL_MS;
    } catch (error) {
      this.#onError(error);
      this.#expiresAt = this.#now() + ANIME_IDS_RETRY_MS;
    }
    return this.#index;
  }
}
