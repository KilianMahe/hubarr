// SPDX-License-Identifier: AGPL-3.0-or-later
// Reconstruit l'index des langues des fichiers d'épisode d'une instance Sonarr
// (`series_languages.<slug>`, #324) dans la file de rafraîchissement.
//
// - Liste des séries, puis `/api/v3/episodefile?seriesId=` de chaque série qui
//   a des fichiers, `EPISODE_LANGUAGES_CONCURRENCY` à la fois.
// - Sous-titres externes : si Bazarr couvre l'instance (instance Sonarr unique),
//   ses épisodes de la série sont lus aussi et rattachés aux fichiers par nom de
//   fichier (Bazarr peut réécrire le début des chemins). Une série dont la
//   lecture Bazarr échoue garde ses pistes intégrées, et l'index entier est
//   alors marqué sans sous-titres externes.
// - Une série dont la lecture Sonarr échoue est absente de l'index ; un échec
//   de la liste ne remplace jamais un bon index. Une clé fraîche ne coûte
//   qu'une lecture ; une instance marquée injoignable n'est pas sollicitée.

import type { BazarrLang, Series } from '@hubarr/shared';
import { extractLangs } from '../../integrations/bazarr/langs';
import type { ServiceHealthCache } from '../../integrations/http';
import { fileTracks, type MediaInfoLanguages } from '../../modules/media/track-languages';
import {
  EPISODE_LANGUAGES_CONCURRENCY,
  EPISODE_LANGUAGES_HARD_TTL_MS,
  EPISODE_LANGUAGES_KEY_PREFIX,
  EPISODE_LANGUAGES_SOFT_TTL_MS,
  type EpisodeLanguagesIndex,
} from '../../modules/series/episode-languages';
import { mapLimit } from '../../modules/watch-progress/progress';
import type { CacheRefresher } from '../refresh-queue';
import type { CacheLogger, StaleWhileRevalidateCache } from '../swr-cache';

/** Fichier d'épisode Sonarr : seuls le chemin et `mediaInfo` servent ici. */
export interface EpisodeFileLike {
  path?: string | null;
  relativePath?: string | null;
  mediaInfo?: MediaInfoLanguages | null;
}

/** Épisode Bazarr (`/api/episodes`) : chemin du fichier et sous-titres. */
export type BazarrEpisodeLike = Record<string, unknown>;

export interface EpisodeLanguagesSources {
  seriesList: () => Promise<Series[]>;
  episodeFiles: (seriesId: number) => Promise<EpisodeFileLike[]>;
  /** Épisodes Bazarr d'une série ; absent : Bazarr ne couvre pas l'instance. */
  bazarrEpisodes: ((seriesId: number) => Promise<BazarrEpisodeLike[]>) | null;
}

export interface EpisodeLanguagesRefresherDeps {
  swr: StaleWhileRevalidateCache;
  health: ServiceHealthCache;
  /** Sources de l'instance active `slug` ; `null` : inconnue ou désactivée. */
  sources: (slug: string) => EpisodeLanguagesSources | null;
  logger?: CacheLogger;
}

/** Nom du fichier, quel que soit le séparateur (Windows ou Unix). */
export function fileName(path: unknown): string | null {
  if (typeof path !== 'string' || path === '') return null;
  return path.split(/[/\\]/).pop() ?? null;
}

/** Sous-titres présents de chaque épisode Bazarr, par nom de fichier. */
export function bazarrSubtitlesByFile(
  rows: readonly BazarrEpisodeLike[],
): Map<string, BazarrLang[]> {
  const out = new Map<string, BazarrLang[]>();
  for (const row of rows) {
    const name = fileName(row.path);
    if (name === null) continue;
    out.set(name, [...(out.get(name) ?? []), ...extractLangs(row).present]);
  }
  return out;
}

export class EpisodeLanguagesRefresher implements CacheRefresher {
  readonly name = 'episode-languages';
  readonly #deps: EpisodeLanguagesRefresherDeps;

  constructor(deps: EpisodeLanguagesRefresherDeps) {
    this.#deps = deps;
  }

  supports(key: string): boolean {
    return key.startsWith(EPISODE_LANGUAGES_KEY_PREFIX);
  }

  async refresh(key: string): Promise<void> {
    const slug = key.slice(EPISODE_LANGUAGES_KEY_PREFIX.length);
    const { swr, health, logger } = this.#deps;
    if (slug === '' || swr.read(key, EPISODE_LANGUAGES_SOFT_TTL_MS)?.state === 'fresh') return;
    if (health.isDown('sonarr', slug)) return;
    const sources = this.#deps.sources(slug);
    if (sources === null) return;
    const bazarr = health.isDown('bazarr') ? null : sources.bazarrEpisodes;

    const token = swr.fetchToken();
    let list: Series[];
    try {
      list = await sources.seriesList();
    } catch (error) {
      logger?.warn({ key, err: error }, 'Episode languages index: series list failed');
      return;
    }
    let externalSubtitles = bazarr !== null;
    const index: EpisodeLanguagesIndex['series'] = {};
    const withFiles = list.filter(
      (entry): entry is Series & { id: number } => entry.id !== null && entry.episodeFileCount > 0,
    );
    await mapLimit(withFiles, EPISODE_LANGUAGES_CONCURRENCY, async (entry) => {
      let files: EpisodeFileLike[];
      try {
        files = await sources.episodeFiles(entry.id);
      } catch (error) {
        logger?.warn({ key, seriesId: entry.id, err: error }, 'Episode files read failed');
        return;
      }
      let external = new Map<string, BazarrLang[]>();
      if (bazarr !== null) {
        try {
          external = bazarrSubtitlesByFile(await bazarr(entry.id));
        } catch (error) {
          externalSubtitles = false;
          logger?.warn({ key, seriesId: entry.id, err: error }, 'Bazarr episodes read failed');
        }
      }
      index[entry.id] = files.map((file) =>
        fileTracks(file.mediaInfo, external.get(fileName(file.path ?? file.relativePath) ?? '')),
      );
    });
    swr.write(
      key,
      { externalSubtitles, series: index } satisfies EpisodeLanguagesIndex,
      EPISODE_LANGUAGES_HARD_TTL_MS,
      {
        token,
      },
    );
  }
}
