// SPDX-License-Identifier: AGPL-3.0-or-later
// Films (Radarr) : élément de bibliothèque, fiche, montage de la page et
// nettoyage, partagés par les fichiers de test des films.

import {
  DEFAULT_MOVIE_LIBRARY_QUERY,
  DEFAULT_USER_PREFERENCES,
  type MovieDetail,
  type MovieLibraryItem,
  type MovieLibraryResponse,
  type UserPreferences,
} from '@hubarr/shared';
import { vi } from 'vitest';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle, type FakeCall } from './helpers';

/** Vues montées, démontées après chaque test (minuteries de suivi, sondage de la file). */
export const mounted: { unmount: () => void }[] = [];

/** Démonte les vues et remet le navigateur simulé à zéro (`afterEach` des fichiers de films). */
export function cleanupMovies(): void {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
}

export function item(id: number, overrides: Partial<MovieLibraryItem> = {}): MovieLibraryItem {
  return {
    id,
    tmdbId: id,
    imdbId: null,
    title: `Movie ${id}`,
    sortTitle: `movie ${id}`,
    year: 2020,
    overview: null,
    poster: null,
    status: 'released',
    hasFile: false,
    monitored: true,
    quality: null,
    qualityProfileId: 1,
    minimumAvailability: 'released',
    tags: [],
    added: null,
    sizeOnDisk: 0,
    sizeGb: null,
    genres: [],
    runtime: null,
    ...overrides,
  };
}

export const RADARR_SERVICES = {
  states: { radarr: { configured: true, disabled: false } },
  instances: {
    radarr: [{ slug: 'radarr', name: 'Radarr', enabled: true, isDefault: true }],
    sonarr: [],
  },
  sidebar: {},
};

export function libraryOf(
  items: MovieLibraryItem[],
  overrides: Partial<MovieLibraryResponse> = {},
) {
  return {
    items,
    total: items.length,
    libraryTotal: 3,
    page: 1,
    perPage: 200,
    totalPages: 1,
    unlimited: false,
    facets: { genres: ['Action'], qualities: ['Bluray-1080p'], languages: ['French'] },
    stats: { total: 3, downloaded: 1, waiting: 1, totalGb: 12.5 },
    query: { ...DEFAULT_MOVIE_LIBRARY_QUERY },
    ...overrides,
  } satisfies MovieLibraryResponse;
}

export const MOVIES = [
  item(1, { title: 'The Matrix', hasFile: true, quality: 'Bluray-1080p', sizeGb: 12.5 }),
  item(2, { title: 'Inception' }),
  item(3, { title: 'Amélie', monitored: false }),
];

export async function mountMovies(
  path = '/medias/radarr/films',
  routes: Parameters<typeof fakeFetch>[0] = {},
  prefs: Partial<UserPreferences> = {},
  user: typeof ADMIN = ADMIN,
) {
  const fetch = fakeFetch({
    'GET /api/health/services': () => ({
      body: {
        services: { radarr: true },
        instances: { radarr: [{ slug: 'radarr', name: 'Radarr', state: true }], sonarr: [] },
        ok: 1,
        total: 1,
        timestamp: '2026-11-18T12:00:00Z',
      },
    }),
    'GET /api/medias/radarr/films': () => ({ body: libraryOf(MOVIES) }),
    'GET /api/medias/radarr/films/warnings': () => ({
      body: { warnings: [{ code: 'no_indexer' }], indexerCount: 0 },
    }),
    ...routes,
  });
  const app = await mountApp(
    path,
    bootstrapOf({
      user,
      services: RADARR_SERVICES,
      userPreferences: { ...DEFAULT_USER_PREFERENCES, ...prefs },
    }),
  );
  mounted.push(app.wrapper);
  await settle();
  return { ...app, fetch };
}

/** Clic dans un dialogue (téléporté hors du composant monté). */
export function clickIn(selector: string): void {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`introuvable : ${selector}`);
  element.click();
}

export const libraryCalls = (calls: FakeCall[]) =>
  calls.filter((call) => call.method === 'GET' && call.url.startsWith('/api/medias/radarr/films?'));

export function detailOf(id: number, overrides: Partial<MovieDetail> = {}): MovieDetail {
  return {
    ...item(id),
    originalTitle: null,
    fanart: null,
    certification: 'PG-13',
    studio: 'Warner',
    path: `/movies/Movie ${id}`,
    alternateTitles: [],
    rootFolderPath: '/movies',
    language: null,
    languages: [],
    collection: null,
    addedAt: null,
    inCinemasAt: '1999-03-31T00:00:00Z',
    digitalAt: null,
    physicalAt: null,
    ratings: null,
    ratingsImdb: 8.7,
    ratingsImdbVotes: 2_100_000,
    ratingsTmdb: 8.2,
    ratingsTmdbVotes: null,
    movieFile: null,
    title: 'The Matrix',
    year: 1999,
    runtime: 136,
    ...overrides,
  };
}
