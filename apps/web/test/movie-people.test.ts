// SPDX-License-Identifier: AGPL-3.0-or-later
// Ajout de films et suivi de personnes (P2.6).

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { settle } from './helpers';
import { cleanupMovies, clickIn, detailOf, mountMovies } from './movies-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupMovies);

describe('Ajout et suivi de personnes (P2.6)', () => {
  it('ajout : recherche différée, profil de l’instance présélectionné, corps envoyé', async () => {
    const { wrapper, fetch } = await mountMovies('/medias/radarr/films', {
      'GET /api/medias/radarr/films/lookup': () => ({
        body: [
          { ...detailOf(9), id: null, tmdbId: 603, title: 'The Matrix', year: 1999 },
          { ...detailOf(1), tmdbId: 604, title: 'Déjà là' },
        ],
      }),
      'GET /api/medias/radarr/films/config': () => ({
        body: {
          qualityProfiles: [
            { id: 1, name: 'Any' },
            { id: 4, name: 'HD-1080p' },
          ],
          rootFolders: [{ id: 1, path: '/movies', accessible: true, freeSpace: null }],
          tags: [],
          defaultQualityProfileId: 4,
        },
      }),
      'POST /api/medias/radarr/films/add': () => ({
        body: { ok: true, movie: detailOf(42, { title: 'The Matrix' }), movieId: 42 },
      }),
    });
    await wrapper.find('[data-test="movies-add"]').trigger('click');
    await settle();
    const input = document.querySelector<HTMLInputElement>('[data-test="add-movie-search"] input');
    if (input === null) throw new Error('champ de recherche introuvable');
    input.value = 'matrix';
    input.dispatchEvent(new Event('input'));
    await vi.waitFor(
      () => {
        expect(document.querySelectorAll('[data-test="add-movie-result-item"]')).toHaveLength(2);
      },
      { timeout: 3_000 },
    );
    const items = document.querySelectorAll<HTMLElement>('[data-test="add-movie-result-item"]');
    // Déjà dans Radarr : « Voir » seulement, pas d'« Ajouter ».
    expect(items[1]?.querySelector('[data-test="add-movie-pick"]')).toBeNull();
    expect(items[1]?.querySelector('[data-test="add-movie-exists"]')).not.toBeNull();
    items[0]?.querySelector<HTMLElement>('[data-test="add-movie-pick"]')?.click();
    await settle();
    // Recherche auto décochée : pas de suivi après l'ajout.
    document
      .querySelector<HTMLInputElement>('[data-test="add-movie-form"] input[type="checkbox"]')
      ?.click();
    await settle();
    clickIn('[data-test="add-movie-confirm"]');
    await settle();
    const call = fetch.calls.find((c) => c.url === '/api/medias/radarr/films/add');
    expect(call?.body).toEqual({
      tmdbId: 603,
      title: 'The Matrix',
      year: 1999,
      qualityProfileId: 4,
      rootFolderPath: '/movies',
      monitored: false,
      searchForMovie: false,
    });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');
    expect(document.querySelector('[data-test="add-movie-result"]')?.textContent).toContain(
      t('media.films.modal.added_not_monitored', { title: 'The Matrix' }),
    );
    // Compte rendu : « Voir » mène à la fiche du film ajouté.
    expect(
      document
        .querySelector<HTMLAnchorElement>('[data-test="add-movie-open"]')
        ?.getAttribute('href'),
    ).toMatch(/\/films\/42$/);
  });

  it('ajout sans recherche saisie : tendances TMDB, un clic cherche le titre et le présélectionne (V16)', async () => {
    const card = (id: number, title: string, inLibrary = false) => ({
      id,
      type: 'movie',
      title,
      year: 1999,
      release: null,
      overview: null,
      poster: null,
      posterHi: null,
      backdrop: null,
      vote: null,
      voteCount: 0,
      popularity: null,
      inLibrary,
      libStatus: null,
      libId: null,
      libSlug: null,
    });
    const { wrapper, fetch } = await mountMovies('/medias/radarr/films', {
      'GET /api/decouverte/section/trending-movies': () => ({
        body: {
          results: [card(603, 'The Matrix'), card(604, 'Déjà là', true)],
          page: 1,
          totalPages: 1,
          totalResults: 2,
        },
      }),
      'GET /api/medias/radarr/films/lookup': () => ({
        body: [{ ...detailOf(9), id: null, tmdbId: 603, title: 'The Matrix', year: 1999 }],
      }),
      'GET /api/medias/radarr/films/config': () => ({
        body: { qualityProfiles: [], rootFolders: [], tags: [], defaultQualityProfileId: null },
      }),
    });
    await wrapper.find('[data-test="movies-add"]').trigger('click');
    await settle();
    expect(document.querySelector('[data-test="add-suggestions"]')?.textContent).toContain(
      t('media.add.empty_movie_title'),
    );
    const suggestions = document.querySelectorAll<HTMLButtonElement>(
      '[data-test="add-suggestion"]',
    );
    expect(suggestions).toHaveLength(2);
    suggestions[0]?.click();
    await settle();
    expect(fetch.calls.some((c) => c.url.startsWith('/api/medias/radarr/films/lookup?'))).toBe(
      true,
    );
    expect(document.querySelector('[data-test="add-suggestions"]')).toBeNull();
    expect(document.querySelector('[data-test="add-movie-form"]')?.textContent).toContain(
      'The Matrix (1999)',
    );
  });

  it('ajout : « Voir » (fiche TMDB ou fiche Hubarr), « Retour » conserve la recherche', async () => {
    const tmdb = {
      id: 603,
      type: 'movie',
      title: 'The Matrix',
      original: 'The Matrix',
      tagline: null,
      year: 1999,
      release: '1999-03-31',
      status: 'Released',
      runtime: 136,
      genres: [],
      overview: 'Synopsis TMDB',
      vote: 8,
      voteCount: 10,
      popularity: 1,
      poster: null,
      posterPath: null,
      backdrop: null,
      homepage: null,
      imdbId: null,
      tvdbId: null,
      networks: [],
      seasons: null,
      episodes: null,
      episodeRuntime: null,
      inProduction: null,
      lastAirDate: null,
      nextEpisode: null,
      lastEpisode: null,
      creators: [],
      originalLanguage: 'en',
      spokenLanguages: [],
      countries: [],
      companies: [],
      collection: null,
      budget: 0,
      revenue: 0,
      keywords: [],
      certification: null,
      providers: null,
      cast: [],
      crew: { directors: [], writers: [], composers: [], cinematographers: [] },
      trailer: null,
      videoGallery: [],
      seasonsList: [],
      altTitles: [],
      reviews: [],
      backdrops: [],
      similar: [],
      inLibrary: false,
      libStatus: null,
      libId: null,
      libSlug: null,
    };
    const { wrapper, router } = await mountMovies('/medias/radarr/films', {
      'GET /api/medias/radarr/films/lookup': () => ({
        body: [
          { ...detailOf(9), id: null, tmdbId: 603, title: 'The Matrix', year: 1999 },
          { ...detailOf(1), tmdbId: 604, title: 'Déjà là' },
        ],
      }),
      'GET /api/medias/radarr/films/config': () => ({
        body: { qualityProfiles: [], rootFolders: [], tags: [], defaultQualityProfileId: null },
      }),
      'GET /api/decouverte/detail/movie/603': () => ({ body: tmdb }),
    });
    await wrapper.find('[data-test="movies-add"]').trigger('click');
    await settle();
    const input = document.querySelector<HTMLInputElement>('[data-test="add-movie-search"] input');
    if (input === null) throw new Error('champ de recherche introuvable');
    input.value = 'matrix';
    input.dispatchEvent(new Event('input'));
    await vi.waitFor(
      () => {
        expect(document.querySelectorAll('[data-test="add-movie-result-item"]')).toHaveLength(2);
      },
      { timeout: 3_000 },
    );
    const item = (index: number) =>
      document.querySelectorAll<HTMLElement>('[data-test="add-movie-result-item"]')[index];

    // « Voir » d'un titre absent : fiche TMDB, dont « Ajouter » ouvre le formulaire.
    item(0)?.querySelector<HTMLElement>('[data-test="add-movie-view"]')?.click();
    await settle();
    expect(document.querySelector('[data-test="tmdb-detail"]')?.textContent).toContain(
      'Synopsis TMDB',
    );
    clickIn('[data-test="detail-add"]');
    await settle();
    expect(document.querySelector('[data-test="add-movie-form"]')?.textContent).toContain(
      'The Matrix (1999)',
    );
    expect(document.querySelector('[data-test="quick-add-dialog"]')).toBeNull();

    // « Retour » : résultats et recherche conservés.
    clickIn('[data-test="add-movie-back"]');
    await settle();
    expect(document.querySelector('[data-test="add-movie-form"]')).toBeNull();
    expect(
      document.querySelector<HTMLInputElement>('[data-test="add-movie-search"] input')?.value,
    ).toBe('matrix');
    expect(document.querySelectorAll('[data-test="add-movie-result-item"]')).toHaveLength(2);

    // « Voir » d'un titre déjà dans Radarr : sa fiche Hubarr.
    item(1)?.querySelector<HTMLElement>('[data-test="add-movie-view"]')?.click();
    await settle();
    expect(router.currentRoute.value.name).toBe('radarr-movie');
    expect(router.currentRoute.value.params.id).toBe('1');
  });

  it('suivre un artiste depuis la fiche, puis ne plus le suivre', async () => {
    const { fetch } = await mountMovies('/medias/radarr/films?open=1', {
      'GET /api/medias/radarr/films/1/detail': () => ({ body: detailOf(1) }),
      'GET /api/medias/radarr/films/1/credits': () => ({
        body: [
          {
            personName: 'Keanu Reeves',
            personTmdbId: 6384,
            character: 'Neo',
            job: null,
            department: null,
            type: 'cast',
            image: null,
          },
        ],
      }),
      'GET /api/medias/radarr/films/person/following': () => ({ body: {} }),
      'POST /api/medias/radarr/films/person/follow': () => ({
        body: { ok: true, listId: 11, already: false },
      }),
      'POST /api/medias/radarr/films/person/unfollow': () => ({ body: { ok: true } }),
    });
    const button = () => document.querySelector<HTMLElement>('[data-test="person-follow"]');
    expect(button()?.getAttribute('aria-pressed')).toBe('false');
    button()?.click();
    await settle();
    expect(fetch.calls.find((c) => c.url.endsWith('/person/follow'))?.body).toEqual({
      personTmdbId: 6384,
      personName: 'Keanu Reeves',
      type: 'cast',
      job: '',
    });
    expect(button()?.getAttribute('aria-pressed')).toBe('true');
    button()?.click();
    await settle();
    expect(fetch.calls.find((c) => c.url.endsWith('/person/unfollow'))?.body).toEqual({
      listId: 11,
    });
    expect(button()?.getAttribute('aria-pressed')).toBe('false');
  });
});
