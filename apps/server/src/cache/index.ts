// SPDX-License-Identifier: AGPL-3.0-or-later
// Assemblage du cache de l'application : stockage en mémoire, cache SWR, file
// de rafraîchissement et refreshers enregistrés (PLAN §2.7).

import type { FastifyInstance } from 'fastify';
import { LIBRARY_TIMEOUT_MS } from '../integrations/radarr/client';
import { LIBRARY_TIMEOUT_MS as SERIES_LIBRARY_TIMEOUT_MS } from '../integrations/sonarr/client';
import { LIDARR_LIBRARY_TIMEOUT_MS } from '../integrations/lidarr/client';
import { CHAPTARR_LIBRARY_TIMEOUT_MS } from '../integrations/chaptarr/client';
import { BazarrClient } from '../integrations/bazarr/client';
import { BazarrSubtitleIndex } from '../integrations/bazarr/subtitle-index';
import { BookLibraryStore, BookSeriesStore } from '../modules/books/library-store';
import { collectBookSeries } from '../modules/books/series';
import { getInstanceBySlug, listEnabledInstances } from '../modules/instances/instances';
import { FolderSuggestions } from '../modules/discover/folders';
import { tmdbClient } from '../modules/discover/tmdb';
import { buildLibraryIndex, collectMovies, collectSeries } from '../modules/media/library';
import { SearchVocabulary } from '../modules/search/vocabulary';
import { EpisodeLanguageIndex } from '../modules/series/episode-languages';
import { isServiceConfigured } from '../modules/services/config';
import {
  apiKeyServiceClient,
  chaptarrClient,
  lidarrClient,
  radarrClient,
  sonarrClient,
} from '../modules/services/clients';
import { MediaLibraryCache } from './library-cache';
import { MemoryStore } from './memory-store';
import { RefreshQueue } from './refresh-queue';
import { BazarrIndexRefresher } from './refreshers/bazarr-index';
import { EpisodeLanguagesRefresher } from './refreshers/episode-languages';
import { FolderSuggestionsRefresher } from './refreshers/folder-suggestions';
import { MediaLibraryRefresher } from './refreshers/media-library';
import { SearchVocabularyRefresher } from './refreshers/search-vocabulary';
import { StaleWhileRevalidateCache } from './swr-cache';

export interface AppCache {
  store: MemoryStore;
  swr: StaleWhileRevalidateCache;
  queue: RefreshQueue;
  library: MediaLibraryCache;
  /** Index des sous-titres Bazarr (badges, pages). */
  bazarr: BazarrSubtitleIndex;
  /** Vocabulaire de correction de la recherche (P4.5). */
  vocabulary: SearchVocabulary;
  /** Suggestions par dossier racine de la découverte (lot 8). */
  folders: FolderSuggestions;
  /** Livres et auteurs de Chaptarr (page Livres, recherche globale), gardés une minute. */
  books: BookLibraryStore;
  /** Séries de Chaptarr, lues auteur par auteur (#500). */
  bookSeries: BookSeriesStore;
  /** Langues des fichiers d'épisode par instance Sonarr (filtre « Langue manquante »). */
  episodeLanguages: EpisodeLanguageIndex;
}

export function createAppCache(
  app: FastifyInstance,
  options: { now?: () => number } = {},
): AppCache {
  const store = new MemoryStore(options.now ? { now: options.now } : {});
  const queue = new RefreshQueue({ logger: app.log });
  const swr = new StaleWhileRevalidateCache({
    store,
    dispatch: (key) => {
      queue.enqueue(key);
    },
    logger: app.log,
  });
  queue.register(
    new MediaLibraryRefresher({
      swr,
      health: app.upstream.health,
      findInstance: (service, slug) => getInstanceBySlug(app.db, service, slug),
      loaders: {
        movies: (row) => radarrClient(app, row).movies(LIBRARY_TIMEOUT_MS),
        series: (row) => sonarrClient(app, row).seriesList(SERIES_LIBRARY_TIMEOUT_MS),
        artists: (row) => lidarrClient(app, row).artists(LIDARR_LIBRARY_TIMEOUT_MS),
      },
      logger: app.log,
    }),
  );
  const bazarrClient = () => new BazarrClient(apiKeyServiceClient(app, 'bazarr'));
  const bazarr = new BazarrSubtitleIndex({
    swr,
    gate: (service) => listEnabledInstances(app.db, service).length === 1,
    client: bazarrClient,
    logger: app.log,
  });
  queue.register(
    new BazarrIndexRefresher({
      index: bazarr,
      health: app.upstream.health,
      client: bazarrClient,
      logger: app.log,
    }),
  );
  queue.register(
    new EpisodeLanguagesRefresher({
      swr,
      health: app.upstream.health,
      sources: (slug) => {
        const row = getInstanceBySlug(app.db, 'sonarr', slug);
        if (!row?.enabled) return null;
        const sonarr = sonarrClient(app, row);
        // Bazarr ne connaît qu'une instance Sonarr : sinon, pistes intégrées seules.
        const withBazarr =
          isServiceConfigured(app.db, 'bazarr') &&
          listEnabledInstances(app.db, 'sonarr').length === 1;
        return {
          seriesList: () => sonarr.seriesList(SERIES_LIBRARY_TIMEOUT_MS),
          episodeFiles: (seriesId) => sonarr.episodeFiles(seriesId),
          bazarrEpisodes: withBazarr ? (seriesId) => bazarrClient().episodes(seriesId) : null,
        };
      },
      logger: app.log,
    }),
  );
  const vocabulary = new SearchVocabulary({
    swr,
    tmdb: () => {
      const client = tmdbClient(app);
      return client.configured ? client : null;
    },
    logger: app.log,
  });
  queue.register(new SearchVocabularyRefresher(vocabulary, swr));
  const folders = new FolderSuggestions({
    swr,
    tmdb: () => {
      const client = tmdbClient(app);
      return client.configured ? client : null;
    },
    library: async () => {
      const [movies, series] = await Promise.all([collectMovies(app), collectSeries(app)]);
      return { movies, series };
    },
    index: (client) => buildLibraryIndex(app, client),
    logger: app.log,
  });
  queue.register(new FolderSuggestionsRefresher(folders, swr));
  const books = new BookLibraryStore(async () => {
    const chaptarr = chaptarrClient(app);
    const authors = await chaptarr.authors(CHAPTARR_LIBRARY_TIMEOUT_MS);
    const names = new Map(authors.map((author) => [author.id, author.name]));
    const list = await chaptarr.books({ timeoutMs: CHAPTARR_LIBRARY_TIMEOUT_MS }, names);
    return { books: list, authors };
  }, options.now);
  const bookSeries = new BookSeriesStore(async () => {
    const { authors } = await books.get();
    const chaptarr = chaptarrClient(app);
    return collectBookSeries(
      authors.map((author) => author.id),
      (authorId) => chaptarr.rawSeriesList(authorId),
    );
  }, options.now);
  return {
    store,
    swr,
    queue,
    library: new MediaLibraryCache(swr, app.log),
    bazarr,
    vocabulary,
    folders,
    books,
    bookSeries,
    episodeLanguages: new EpisodeLanguageIndex(swr),
  };
}

export { MediaLibraryCache, libraryKey } from './library-cache';
export { MemoryStore } from './memory-store';
export { RefreshQueue, type CacheRefresher } from './refresh-queue';
export { StaleWhileRevalidateCache, type SwrHit, type SwrState } from './swr-cache';
