// SPDX-License-Identifier: AGPL-3.0-or-later
// Bibliothèque de films (P2.3) : logique pure (URL, pagination de
// `_library_pagination.html.twig`, statut, sélection, messages de commande) et
// vue montée contre une API simulée (filtres dans l'URL, vues, actions en masse).

import { DEFAULT_MOVIE_LIBRARY_QUERY } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import {
  apiParamsOf,
  commandOutcome,
  displayStatusOf,
  downloadedCount,
  pageRange,
  paginationLinks,
  initialViewMode,
  posterSubtitle,
  routeQueryOf,
  searchedTitle,
  shelvesOf,
  toggleSelection,
} from '../src/features/movies/library';
import { posterUrl } from '../src/features/movies/movie-display';
import { settle } from './helpers';
import {
  cleanupMovies,
  clickIn,
  item,
  libraryCalls,
  mountMovies,
  mounted,
} from './movies-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupMovies);

describe('logique de la bibliothèque', () => {
  it('liens de pagination avec ellipses (fenêtre de 2)', () => {
    expect(paginationLinks(1, 1)).toEqual([]);
    // last = 2 : pas de doublon (bug évité par le gabarit d'origine).
    expect(paginationLinks(1, 2)).toEqual([1, 2]);
    expect(paginationLinks(6, 12)).toEqual([1, 'gap', 4, 5, 6, 7, 8, 'gap', 12]);
    expect(paginationLinks(1, 12)).toEqual([1, 2, 3, 'gap', 12]);
    expect(paginationLinks(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('sous-titre d’affiche : année sur grand écran ; qualité ou état en plus sur mobile', () => {
    const downloaded = { year: 2019, hasFile: true, quality: 'Bluray-1080p' };
    expect(posterSubtitle(downloaded, false, 'Downloaded')).toBe('2019');
    expect(posterSubtitle(downloaded, true, 'Downloaded')).toBe('2019 · Bluray-1080p');
    expect(posterSubtitle({ year: 2021, hasFile: false, quality: null }, true, 'Missing')).toBe(
      '2021 · Missing',
    );
    expect(posterSubtitle({ year: null, hasFile: true, quality: null }, true, 'Downloaded')).toBe(
      null,
    );
  });

  it('plage affichée', () => {
    expect(pageRange(2, 50, 120)).toEqual({ first: 51, last: 100 });
    expect(pageRange(3, 50, 120)).toEqual({ first: 101, last: 120 });
    expect(pageRange(1, 50, 0)).toBeNull();
  });

  it('URL propre et paramètres de l’API', () => {
    const query = { ...DEFAULT_MOVIE_LIBRARY_QUERY, status: 'missing' as const, perPage: 100 };
    expect(routeQueryOf(query, 100)).toEqual({ status: 'missing' });
    expect(routeQueryOf(query, 200, 3)).toEqual({ status: 'missing', per_page: '100', page: '3' });
    expect(apiParamsOf({ ...query, page: 2 }, 42).toString()).toBe(
      'status=missing&per_page=100&page=2&open=42',
    );
  });

  it('statut affiché d’un film', () => {
    expect(displayStatusOf(item(1, { hasFile: true }))).toBe('downloaded');
    expect(displayStatusOf(item(1, { status: 'inCinemas' }))).toBe('unavailable');
    expect(displayStatusOf(item(1, { status: 'announced', monitored: false }))).toBe('unmonitored');
    expect(displayStatusOf(item(1))).toBe('missing');
  });

  it('étagères : téléchargés, manquants, non suivis ; vides retirées', () => {
    const shelves = shelvesOf([
      item(1, { hasFile: true }),
      item(2, { monitored: false }),
      item(3, { hasFile: true }),
    ]);
    expect(shelves.map((shelf) => [shelf.key, shelf.items.map((m) => m.id)])).toEqual([
      ['downloaded', [1, 3]],
      ['unmonitored', [2]],
    ]);
  });

  it('sélection : bascule, et plage avec Maj', () => {
    const ids = [10, 20, 30, 40];
    let selected = toggleSelection(new Set(), ids, 20, null, false);
    expect([...selected]).toEqual([20]);
    selected = toggleSelection(selected, ids, 40, 20, true);
    expect([...selected].sort()).toEqual([20, 30, 40]);
    selected = toggleSelection(selected, ids, 30, 40, false);
    expect([...selected].sort()).toEqual([20, 40]);
  });

  it('messages des commandes Radarr', () => {
    expect(searchedTitle('Searching indexers for [Dune: Part Two]')).toBe('Dune: Part Two');
    expect(searchedTitle('Completed')).toBeNull();
    expect(downloadedCount('Completed. 3 reports downloaded.')).toBe(3);
    expect(downloadedCount('1 report grabbed')).toBe(1);
    expect(downloadedCount('nothing')).toBe(0);
    expect(commandOutcome('Completed')).toBe('completed');
    expect(commandOutcome('failed')).toBe('failed');
    expect(commandOutcome('started')).toBe('running');
    expect(commandOutcome('unknown')).toBe('running');
  });

  it('vue d’ouverture : préférence du compte, ou grille / étendu selon la largeur', () => {
    expect(initialViewMode('table', true)).toBe('table');
    expect(initialViewMode('shelf', false)).toBe('shelf');
    expect(initialViewMode('auto', true)).toBe('grid');
    expect(initialViewMode('auto', false)).toBe('extended');
  });

  it('affiche TMDB réduite', () => {
    expect(posterUrl('https://image.tmdb.org/t/p/original/abc.jpg', 'w342')).toBe(
      'https://image.tmdb.org/t/p/w342/abc.jpg',
    );
    expect(posterUrl('https://example.org/p.jpg', 'w92')).toBe('https://example.org/p.jpg');
    expect(posterUrl(null, 'w92')).toBeNull();
  });
});

describe('MoviesView', () => {
  it('« Seuil qualité » et « Collections » en onglets ; filtres actifs en puces supprimables', async () => {
    const { router } = await mountMovies('/medias/radarr/films?quality=Bluray-1080p&genre=Action', {
      'GET /api/medias/radarr/films/cutoff': () => ({
        body: { records: [], totalRecords: 0, page: 1, pageSize: 50 },
      }),
    });
    const chips = document.querySelector('[data-test="active-filters"]');
    expect(chips?.textContent).toContain('Bluray-1080p');
    expect(chips?.textContent).toContain('Action');
    document
      .querySelector<HTMLElement>('[data-test="active-filter-quality"] .v-chip__close')
      ?.click();
    await settle();
    expect(router.currentRoute.value.query.quality).toBeUndefined();
    expect(router.currentRoute.value.query.genre).toBe('Action');
    clickIn('[data-test="active-filters-clear"]');
    await settle();
    expect(router.currentRoute.value.query.genre).toBeUndefined();
    expect(document.querySelector('[data-test="active-filters"]')).toBeNull();
    expect(document.querySelector('[data-test="status-collections"]')).not.toBeNull();
    clickIn('[data-test="status-cutoff"]');
    await settle();
    expect(router.currentRoute.value.name).toBe('radarr-cutoff');
  });

  it('alerte de santé fermée : masquée sur l’appareil tant que son texte ne change pas (V30)', async () => {
    const { wrapper } = await mountMovies();
    await wrapper.get('[data-test="movies-warning"] .v-alert__close button').trigger('click');
    await settle();
    expect(wrapper.find('[data-test="movies-warning"]').exists()).toBe(false);
    expect(
      JSON.parse(localStorage.getItem('hubarr.dismissed-alerts.radarr.radarr') ?? '[]'),
    ).toEqual([t('media.api.no_indexer')]);
    wrapper.unmount();
    mounted.length = 0;
    const again = await mountMovies();
    expect(again.wrapper.find('[data-test="movies-warning"]').exists()).toBe(false);
    localStorage.removeItem('hubarr.dismissed-alerts.radarr.radarr');
  });

  it('affiche les statistiques, l’avertissement et les films (vue du compte)', async () => {
    const { wrapper } = await mountMovies(
      undefined,
      {
        'GET /api/medias/radarr/films/info': () => ({
          body: {
            version: '5.14.0',
            rootFolders: [
              { id: 1, path: '/films', accessible: true, freeSpace: 2_000_000_000_000 },
              { id: 2, path: '/films-2', accessible: true, freeSpace: 1 },
            ],
          },
        }),
      },
      { moviesView: 'extended' },
    );
    // Taille dans le sous-titre de l'en-tête ; compteurs sur les onglets de statut.
    expect(wrapper.get('[data-test="page-header"] .page-header__meta').text()).toContain('12.5');
    // Version et dossier racine (plan des écarts A3).
    expect(wrapper.get('[data-test="arr-library-info"]').text()).toMatch(
      /^v5\.14\.0 · \/films \+1 · 1\.8 TB free$/,
    );
    expect(wrapper.get('[data-test="status-missing"]').text()).toContain('1');
    expect(wrapper.find('[data-test="movies-warning"]').text()).toBe(t('media.api.no_indexer'));
    const text = wrapper.find('[data-test="movies-content"]').text();
    expect(text).toContain('The Matrix');
    expect(text).toContain('Bluray-1080p');
    expect(text).toContain(t('media.films.status.unmonitored'));
    expect(wrapper.find('[data-test="pagination-range"]').text()).toBe(
      t('media.films.pagination.range', { first: 1, last: 3, total: 3 }),
    );
  });

  it('les critères de l’URL partent à l’API ; un statut change l’URL et revient page 1', async () => {
    const { wrapper, router, fetch } = await mountMovies(
      '/medias/radarr/films?genre=Action&page=2',
    );
    expect(libraryCalls(fetch.calls)[0]?.url).toBe(
      '/api/medias/radarr/films?genre=Action&per_page=200&page=2',
    );
    await wrapper.find('[data-test="status-missing"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ genre: 'Action', status: 'missing' });
    expect(libraryCalls(fetch.calls).at(-1)?.url).toBe(
      '/api/medias/radarr/films?status=missing&genre=Action&per_page=200',
    );
    // Filtre actif : les actions « filtrées » apparaissent.
    expect(wrapper.find('[data-test="search-filtered"]').exists()).toBe(true);
  });

  it('change de vue par le menu (V14), le temps de la visite seulement', async () => {
    const { wrapper } = await mountMovies();
    await wrapper.get('[data-test="movies-view-menu"]').trigger('click');
    await settle();
    document.querySelector<HTMLElement>('[data-test="view-table"]')?.click();
    await settle();
    expect(wrapper.find('.movie-table').exists()).toBe(true);
    wrapper.unmount();
    mounted.length = 0;
    // Nouvelle visite : la préférence du compte (grille par défaut sur grand écran).
    const again = await mountMovies();
    expect(again.wrapper.find('.movie-table').exists()).toBe(false);
  });

  it('s’ouvre sur le mode choisi dans les préférences du compte', async () => {
    const { wrapper } = await mountMovies(undefined, undefined, { moviesView: 'table' });
    expect(wrapper.find('.movie-table').exists()).toBe(true);
  });

  it('sélection puis suppression en masse : corps envoyé et bibliothèque rechargée', async () => {
    const { wrapper, fetch } = await mountMovies(
      '/medias/radarr/films',
      {
        'POST /api/medias/radarr/films/bulk/delete': () => ({ body: { ok: true } }),
      },
      { moviesView: 'extended' },
    );
    await wrapper.find('[data-test="movies-select-mode"]').trigger('click');
    await settle();
    const rows = wrapper.findAll('.movie-row .media-item__hit');
    expect(rows).toHaveLength(3);
    await rows[0]?.trigger('click');
    await rows[2]?.trigger('click', { shiftKey: true });
    await settle();
    expect(wrapper.find('[data-test="bulk-count"]').text()).toContain('3');

    await wrapper.find('[data-test="bulk-delete"]').trigger('click');
    await settle();
    expect(document.body.textContent).toContain('Amélie (2020)');
    const before = libraryCalls(fetch.calls).length;
    clickIn('[data-test="bulk-delete-files"] input');
    clickIn('[data-test="bulk-delete-confirm"]');
    await settle();

    const call = fetch.calls.find((c) => c.url === '/api/medias/radarr/films/bulk/delete');
    expect(call?.body).toEqual({
      movieIds: [1, 2, 3],
      deleteFiles: true,
      addImportExclusion: false,
    });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');
    expect(libraryCalls(fetch.calls).length).toBeGreaterThan(before);
    expect(wrapper.find('[data-test="movies-banner"]').text()).toBe(
      t('media.films.warnings_bulk_delete_ok', { count: 3 }),
    );
  });

  it('Radarr injoignable : pas de liste, pas d’erreur générique (la bannière s’en charge)', async () => {
    const { wrapper } = await mountMovies('/medias/radarr/films', {
      'GET /api/medias/radarr/films': () => ({
        status: 503,
        body: { code: 'SERVICE_UNREACHABLE', service: 'radarr' },
      }),
    });
    expect(wrapper.find('[data-test="movies-content"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain(t('error.generic.message'));
  });
});
