// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Radarr (P2.7).

import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { ADMIN, settle } from './helpers';
import { cleanupMovies, clickIn, mountMovies } from './movies-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupMovies);

describe('Pages Radarr (P2.7)', () => {
  const page = <T>(records: T[], totalRecords = records.length) => ({
    records,
    totalRecords,
    page: 1,
    pageSize: 50,
  });

  it('file d’attente : éléments, suppression avec options et jeton CSRF', async () => {
    const { wrapper, fetch } = await mountMovies('/medias/radarr/films', {
      'GET /api/medias/radarr/films/queue': () => ({
        body: [
          {
            id: 9,
            movieId: 1,
            title: 'The Matrix',
            year: 1999,
            size: 100,
            sizeleft: 40,
            status: 'downloading',
            trackedStatus: 'ok',
            trackedState: 'downloading',
            quality: 'Bluray-1080p',
            protocol: 'torrent',
            eta: null,
            indexer: null,
            downloadId: null,
            outputPath: null,
            downloadClient: null,
            statusMessages: [],
            infoUrl: null,
          },
        ],
      }),
      'POST /api/medias/radarr/films/queue/9/delete': () => ({ body: { ok: true } }),
    });
    expect(wrapper.find('[data-test="queue-count"]').text()).toBe('1');
    await wrapper.find('[data-test="queue-toggle"]').trigger('click');
    await settle();
    expect(wrapper.find('[data-test="queue-item"]').text()).toContain('60%');
    await wrapper.find('[data-test="queue-delete"]').trigger('click');
    await settle();
    await wrapper.find('[data-test="queue-delete-options"] input[type="checkbox"]').setValue(true);
    await wrapper.find('[data-test="queue-delete-confirm"]').trigger('click');
    await settle();
    const call = fetch.calls.find((c) => c.url === '/api/medias/radarr/films/queue/9/delete');
    expect(call?.body).toEqual({ removeFromClient: true, blocklist: false, skipRedownload: false });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('manquants : lignes, navigation de l’instance, recherche de tous après confirmation', async () => {
    const { wrapper, fetch } = await mountMovies('/medias/radarr/films/manquants', {
      'GET /api/medias/radarr/films/manquants': () => ({
        body: {
          ...page(
            [
              {
                id: 1,
                title: 'The Matrix',
                year: 1999,
                status: 'released',
                qualityProfile: 'HD',
                releaseDate: null,
                poster: null,
              },
              {
                id: 2,
                title: 'Dune 3',
                year: 2027,
                status: 'announced',
                qualityProfile: null,
                releaseDate: null,
                poster: null,
              },
            ],
            2,
          ),
          allRecords: 2,
        },
      }),
      'POST /api/medias/radarr/films/recherche-manquants': () => ({
        body: { ok: true, cmdId: null },
      }),
    });
    expect(wrapper.find('[data-test="radarr-nav"]').exists()).toBe(true);
    const rows = wrapper.findAll('[data-test="missing-row"]');
    expect(rows).toHaveLength(2);
    // Film annoncé : pas de recherche possible.
    expect(rows[1]?.find('[data-test="missing-search"]').exists()).toBe(false);
    await wrapper.find('[data-test="missing-search-all"]').trigger('click');
    await settle();
    expect(document.body.textContent).toContain(
      t('media.films_missing.confirm_search_all', { count: 2 }),
    );
    clickIn('[data-test="confirm"]');
    await settle();
    expect(
      fetch.calls.some((c) => c.method === 'POST' && c.url.endsWith('/recherche-manquants')),
    ).toBe(true);
    expect(wrapper.find('[data-test="page-banner"]').text()).toBe(
      t('media.films_missing.launch_error'),
    );
  });

  it('manquants : état, tri et recherche dans l’URL et à l’API ; « tous » reste global', async () => {
    const { wrapper, router, fetch } = await mountMovies('/medias/radarr/films/manquants', {
      'GET /api/medias/radarr/films/manquants': () => ({
        body: { ...page([]), allRecords: 7 },
      }),
      'GET /api/medias/radarr/films/config': () => ({
        body: {
          qualityProfiles: [{ id: 4, name: 'HD-1080p' }],
          rootFolders: [],
          tags: [],
          defaultQualityProfileId: null,
        },
      }),
    });
    expect(wrapper.text()).toContain(t('media.films_missing.empty'));
    await router.push({ query: { status: 'announced', sort: 'title-asc' } });
    await settle();
    expect(fetch.calls.map((call) => call.url)).toContain(
      '/api/medias/radarr/films/manquants?status=announced&sort=title-asc',
    );
    expect(wrapper.text()).toContain(t('media.arr_lists.no_match_filters'));
    await wrapper.get('[data-test="missing-search-field"] input').setValue('dune');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(router.currentRoute.value.query).toEqual({
      status: 'announced',
      sort: 'title-asc',
      q: 'dune',
    });
    expect(fetch.calls.at(-1)?.url).toBe(
      '/api/medias/radarr/films/manquants?q=dune&status=announced&sort=title-asc',
    );
    // Rechercher tous les manquants : le total de l'instance, pas celui du filtre.
    await wrapper.find('[data-test="missing-search-all"]').trigger('click');
    await settle();
    expect(document.body.textContent).toContain(
      t('media.films_missing.confirm_search_all', { count: 7 }),
    );
  });

  it('historique : le filtre passe dans l’URL et à l’API', async () => {
    const { wrapper, router, fetch } = await mountMovies('/medias/radarr/films/historique', {
      'GET /api/medias/radarr/films/historique': () => ({ body: page([]) }),
    });
    expect(wrapper.text()).toContain(t('media.films_history.empty'));
    await wrapper.find('[data-test="history-filter-1"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ eventType: '1' });
    expect(fetch.calls.map((call) => call.url)).toContain(
      '/api/medias/radarr/films/historique?eventType=1',
    );
  });

  it('historique : tri par colonne et recherche par titre dans l’URL et à l’API (V5)', async () => {
    const grabbed = {
      id: 1,
      movieId: 1,
      eventType: 'grabbed',
      date: null,
      quality: null,
      sourceTitle: null,
      indexer: null,
      releaseTitle: null,
      importedPath: null,
      downloadId: null,
      infoUrl: null,
      downloadClient: null,
      protocol: null,
      reason: null,
      movie: { title: 'Matrix', year: 1999 },
    };
    const { wrapper, router, fetch } = await mountMovies(
      '/medias/radarr/films/historique?eventType=1',
      {
        'GET /api/medias/radarr/films/historique': (call) => ({
          body: page(call.url.includes('q=') ? [] : [grabbed]),
        }),
      },
    );
    const urls = () => fetch.calls.map((call) => call.url);
    // Date décroissante par défaut : colonne marquée, rien dans l'URL.
    expect(wrapper.get('th[aria-sort="descending"]').text()).toContain(
      t('media.films_history.col_date'),
    );
    await wrapper.get('[data-test="sort-title"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ eventType: '1', sort: 'title' });
    await wrapper.get('[data-test="sort-title"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ eventType: '1', sort: 'title', dir: 'desc' });
    expect(urls()).toContain('/api/medias/radarr/films/historique?eventType=1&sort=title&dir=desc');

    const input = wrapper.get('[data-test="history-search"] input');
    await input.setValue('dune');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(router.currentRoute.value.query).toMatchObject({ q: 'dune', sort: 'title' });
    expect(urls().at(-1)).toBe(
      '/api/medias/radarr/films/historique?eventType=1&sort=title&dir=desc&q=dune',
    );
    expect(wrapper.text()).toContain(t('media.arr_lists.no_match', { q: 'dune' }));
  });

  it('collections : recherche et filtres côté client (V6)', async () => {
    const movie = (title: string, hasFile: boolean) => ({
      tmdbId: title.length,
      title,
      year: 2000,
      poster: null,
      inLibrary: true,
      hasFile,
    });
    const collection = (id: number, title: string, monitored: boolean, files: boolean[]) => ({
      id,
      tmdbId: id,
      title,
      overview: null,
      poster: null,
      monitored,
      qualityProfileId: null,
      rootFolderPath: null,
      movies: files.map((hasFile, index) => movie(`${title} ${index + 1}`, hasFile)),
    });
    const { wrapper, router } = await mountMovies('/medias/radarr/films/collections', {
      'GET /api/medias/radarr/films/collections': () => ({
        body: [
          collection(1, 'Dune', true, [true, false]),
          collection(2, 'Matrix', false, [true]),
          collection(3, 'Alien', true, [true]),
        ],
      }),
    });
    expect(wrapper.findAll('[data-test="collection-card"]')).toHaveLength(3);
    await wrapper.get('[data-test="collections-filter-missing"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ show: 'missing' });
    expect(wrapper.findAll('[data-test="collection-card"]').map((card) => card.text())).toEqual([
      expect.stringContaining('Dune'),
    ]);
    await wrapper.get('[data-test="collections-filter-unmonitored"]').trigger('click');
    await settle();
    await wrapper.get('[data-test="collections-search"] input').setValue('mat');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(router.currentRoute.value.query).toEqual({ show: 'unmonitored', q: 'mat' });
    expect(wrapper.findAll('[data-test="collection-card"]')).toHaveLength(1);
    // Statistiques : toujours sur toutes les collections.
    expect(wrapper.get('[data-test="collections-stats"]').text()).toContain('3');
  });

  describe('lecture seule (#414)', () => {
    const READER = {
      ...ADMIN,
      id: 2,
      role: 'user' as const,
      permissions: { 'radarr:radarr': 'read' as const },
    };

    it('bibliothèque : ni alertes de santé, ni appel des avertissements', async () => {
      const { wrapper, fetch } = await mountMovies(undefined, {}, {}, READER);
      expect(wrapper.find('[data-test="movies-content"]').text()).toContain('The Matrix');
      expect(wrapper.find('[data-test="movies-warning"]').exists()).toBe(false);
      expect(fetch.calls.some((call) => call.url.endsWith('/warnings'))).toBe(false);
    });

    it('collection : ni profil, ni dossier, ni ajout des films absents', async () => {
      const { wrapper, fetch } = await mountMovies(
        '/medias/radarr/films/collections',
        {
          'GET /api/medias/radarr/films/collections': () => ({
            body: [
              {
                id: 1,
                tmdbId: 1,
                title: 'Dune',
                overview: null,
                poster: null,
                monitored: true,
                qualityProfileId: null,
                rootFolderPath: null,
                movies: [
                  {
                    tmdbId: 9,
                    title: 'Dune 3',
                    year: 2028,
                    poster: null,
                    inLibrary: false,
                    hasFile: false,
                  },
                ],
              },
            ],
          }),
        },
        {},
        READER,
      );
      await wrapper.get('[data-test="collection-card"] button').trigger('click');
      await settle();
      expect(document.querySelector('[data-test="collection-movie"]')?.textContent).toContain(
        'Dune 3',
      );
      expect(document.querySelector('.collection-config')).toBeNull();
      const add = document.querySelector<HTMLElement>('[data-test="collection-add"]');
      expect(add === null || add.style.display === 'none').toBe(true);
      expect(fetch.calls.some((call) => call.url.includes('/config'))).toBe(false);
    });
  });

  it('liste de blocage : tout cocher puis supprimer la sélection', async () => {
    const entry = (id: number) => ({
      id,
      movieId: 1,
      sourceTitle: `Bad ${id}`,
      quality: null,
      date: null,
      protocol: null,
      indexer: null,
      message: null,
      languages: [],
      movie: null,
    });
    const { wrapper, fetch } = await mountMovies('/medias/radarr/films/blocklist', {
      'GET /api/medias/radarr/films/blocklist': () => ({ body: page([entry(1), entry(2)]) }),
      'POST /api/medias/radarr/films/blocklist/bulk-delete': () => ({ body: { ok: true } }),
    });
    await wrapper.find('[data-test="blocklist-check-all"] input').setValue(true);
    await settle();
    await wrapper.find('[data-test="blocklist-bulk-delete"]').trigger('click');
    await settle();
    clickIn('[data-test="confirm"]');
    await settle();
    expect(fetch.calls.find((c) => c.url.endsWith('/blocklist/bulk-delete'))?.body).toEqual({
      ids: [1, 2],
    });
  });

  it('collections : statistiques et suivi', async () => {
    const { wrapper, fetch } = await mountMovies('/medias/radarr/films/collections', {
      'GET /api/medias/radarr/films/collections': () => ({
        body: [
          {
            id: 3,
            tmdbId: 1,
            title: 'Matrix',
            overview: null,
            poster: null,
            monitored: false,
            qualityProfileId: null,
            rootFolderPath: null,
            movies: [
              { tmdbId: 1, title: 'A', year: 1999, poster: null, hasFile: true, inLibrary: true },
              { tmdbId: 2, title: 'B', year: 2003, poster: null, hasFile: false, inLibrary: false },
            ],
          },
        ],
      }),
      'POST /api/medias/radarr/films/collections/3/monitor': () => ({
        body: { ok: true, monitored: true },
      }),
    });
    expect(wrapper.find('[data-test="collections-stats"]').text()).toContain('1');
    await wrapper.find('[data-test="collection-monitor"]').trigger('click');
    await settle();
    expect(fetch.calls.find((c) => c.url.endsWith('/collections/3/monitor'))?.body).toEqual({
      monitored: true,
    });
    expect(wrapper.find('[data-test="collection-monitor"]').text()).toBe(
      t('media.films_collections.unfollow'),
    );
  });

  it('système : statut, santé et section indisponible', async () => {
    const { wrapper } = await mountMovies('/medias/radarr/radarr/systeme', {
      'GET /api/medias/radarr/radarr/systeme': () => ({
        body: {
          status: {
            version: '5.0.1',
            osName: 'ubuntu',
            osVersion: '24.04',
            runtimeVersion: '8.0',
            databaseVersion: '3.45',
            startTime: null,
            urlBase: null,
            isDocker: true,
          },
          health: [{ type: 'warning', source: 'IndexerCheck', message: 'No indexers' }],
          diskSpace: [],
          downloadClients: [],
          indexers: null,
          logs: [],
        },
      }),
    });
    expect(wrapper.find('[data-test="system-status"]').text()).toContain('5.0.1');
    expect(wrapper.find('[data-test="system-health"]').text()).toContain('No indexers');
    expect(wrapper.find('[data-test="system-disks"]').text()).toContain(
      t('media.arr_system.disk.empty'),
    );
  });
});
