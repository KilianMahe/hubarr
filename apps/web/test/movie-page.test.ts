// SPDX-License-Identifier: AGPL-3.0-or-later
// Fiche film montée (P2.4) : grand écran et mobile.

import type { TmdbCard } from '@hubarr/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';
import {
  RADARR_SERVICES,
  cleanupMovies,
  clickIn,
  detailOf,
  libraryCalls,
  mountMovies,
  mounted,
} from './movies-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupMovies);

describe('Fiche film', () => {
  const detailRoutes = (overrides: Parameters<typeof fakeFetch>[0] = {}) => ({
    'GET /api/medias/radarr/films/1/detail': () => ({ body: detailOf(1) }),
    'GET /api/medias/radarr/films/1/credits': () => ({
      body: [
        {
          personName: 'Keanu Reeves',
          personTmdbId: 1,
          character: 'Neo',
          job: null,
          department: null,
          type: 'cast',
          image: null,
        },
        {
          personName: 'Lana',
          personTmdbId: 2,
          character: null,
          job: 'Writer',
          department: 'Writing',
          type: 'crew',
          image: null,
        },
        {
          personName: 'Lana',
          personTmdbId: 2,
          character: null,
          job: 'Director',
          department: 'Directing',
          type: 'crew',
          image: null,
        },
      ],
    }),
    ...overrides,
  });

  it('un clic sur une carte ouvre la page du film (D130)', async () => {
    const { wrapper, router } = await mountMovies('/medias/radarr/films', detailRoutes());
    await wrapper.find('.poster-card__hit').trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('radarr-movie');
    expect(router.currentRoute.value.params.id).toBe('1');
    const dialog = document.querySelector('[data-test="movie-detail"]');
    expect(dialog?.querySelector('[data-test="movie-title"]')?.textContent).toContain(
      'The Matrix (1999)',
    );
    expect(dialog?.textContent).toContain('8.7 (2.1M)');
    // Date de sortie dans les chiffres clés.
    const release = document.querySelector('[data-test="detail-facts"]')?.textContent ?? '';
    expect(release).toContain(t('media.detail.release'));
    expect(release).toContain('1999');
    expect(dialog?.textContent).toContain('82%');
    expect(dialog?.textContent).toContain('2h 16min');
    // Onglets (plan des écarts C1) : l'équipe, dédoublonnée et postes triés,
    // dans « Distribution », gardé dans l'URL.
    expect(dialog?.textContent).not.toContain('Director, Writer');
    clickIn('[data-test="detail-tab-distribution"]');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ onglet: 'distribution' });
    expect(document.querySelector('[data-test="movie-crew"]')?.textContent).toContain(
      'Director, Writer',
    );
    clickIn('[data-test="movie-detail-close"]');
    await settle();
    expect(router.currentRoute.value.name).toBe('radarr');
    expect(router.currentRoute.value.query).toEqual({});
  });

  it('onglets dans l’URL : historique en frise et liste de blocage ; distribution « Tout voir »', async () => {
    const person = (index: number) => ({
      personName: `Actor ${index}`,
      personTmdbId: 100 + index,
      character: `Role ${index}`,
      job: null,
      department: null,
      type: 'cast',
      image: null,
    });
    const { fetch, router } = await mountMovies(
      '/medias/radarr/films/1?onglet=historique',
      detailRoutes({
        'GET /api/medias/radarr/films/1/credits': () => ({
          body: Array.from({ length: 14 }, (_, index) => person(index + 1)),
        }),
        'GET /api/medias/radarr/films/1/history': () => ({
          body: [
            {
              id: 5,
              movieId: 1,
              eventType: 'grabbed',
              date: '2026-11-20T10:00:00Z',
              quality: 'Bluray-1080p',
              sourceTitle: 'The.Matrix.1999.1080p',
              indexer: 'Idx',
              releaseTitle: null,
              importedPath: null,
              downloadId: null,
              infoUrl: null,
              downloadClient: 'qBittorrent',
              protocol: 'torrent',
              reason: null,
              movie: null,
            },
          ],
        }),
        'GET /api/medias/radarr/films/1/blocklist': () => ({ body: [] }),
      }),
    );
    const item = document.querySelector('[data-test="movie-history-item"]');
    expect(item?.textContent).toContain('Bluray-1080p');
    expect(item?.textContent).toContain('qBittorrent');
    expect(item?.querySelector('time')).not.toBeNull();
    expect(fetch.calls.some((c) => c.url === '/api/medias/radarr/films/1/blocklist')).toBe(true);
    // Aperçu : 12 puces au plus, « Tout voir » mène à l'onglet Distribution.
    clickIn('[data-test="detail-tab-apercu"]');
    await settle();
    expect(router.currentRoute.value.query).toEqual({});
    const summary = document.querySelector('[data-test="movie-cast-summary"]');
    expect(summary?.querySelectorAll('[data-test="credit-chip"]')).toHaveLength(12);
    expect(document.querySelector('[data-test="movie-file-empty"]')).not.toBeNull();
    clickIn('[data-test="credits-more"]');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ onglet: 'distribution' });
    expect(
      document
        .querySelector('[data-test="movie-cast"]')
        ?.querySelectorAll('[data-test="credit-chip"]'),
    ).toHaveLength(14);
  });

  it('lien profond : suivre / ne plus suivre, avec le jeton CSRF', async () => {
    const { fetch, router } = await mountMovies(
      '/medias/radarr/films?open=1',
      detailRoutes({
        'POST /api/medias/radarr/films/1/monitor': () => ({ body: { ok: true, monitored: false } }),
      }),
    );
    // L'ancien lien profond mène à la page du film.
    expect(router.currentRoute.value.name).toBe('radarr-movie');
    expect(router.currentRoute.value.params.id).toBe('1');
    clickIn('[data-test="movie-monitor"]');
    await settle();
    const call = fetch.calls.find((c) => c.url === '/api/medias/radarr/films/1/monitor');
    expect(call?.body).toEqual({ monitored: false });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');
    expect(document.querySelector('[data-test="movie-monitor"]')?.textContent).toContain(
      t('media.films.detail.follow'),
    );
  });

  it('lecture seule : pas d’onglet Réglages, adresse directe vers l’Aperçu ; Fichiers lisible (#415)', async () => {
    const reader = {
      ...ADMIN,
      id: 2,
      role: 'user' as const,
      permissions: { 'radarr:radarr': 'read' as const },
    };
    const { fetch } = await mountMovies(
      '/medias/radarr/films/1?onglet=reglages',
      detailRoutes(),
      {},
      reader,
    );
    expect(document.querySelector('[data-test="detail-tab-reglages"]')).toBeNull();
    expect(document.querySelector('[data-test="panel-edit"]')).toBeNull();
    expect(
      document.querySelector('[data-test="detail-tab-apercu"]')?.getAttribute('aria-selected'),
    ).toBe('true');
    expect(fetch.calls.some((c) => c.url.endsWith('/config'))).toBe(false);
    clickIn('[data-test="detail-tab-fichiers"]');
    await settle();
    expect(document.querySelector('[data-test="movie-files-tab"]')).not.toBeNull();
  });

  it('retirer de Radarr : confirmation, fiche fermée, bannière et bibliothèque rechargée', async () => {
    const { wrapper, router, fetch } = await mountMovies(
      '/medias/radarr/films/1?onglet=reglages',
      detailRoutes({ 'POST /api/medias/radarr/films/1/delete': () => ({ body: { ok: true } }) }),
    );
    const before = libraryCalls(fetch.calls).length;
    clickIn('[data-test="movie-delete-radarr"]');
    await settle();
    clickIn('[data-test="confirm"]');
    await settle();
    expect(fetch.calls.find((c) => c.url === '/api/medias/radarr/films/1/delete')?.body).toEqual({
      deleteFiles: false,
      addImportExclusion: false,
    });
    expect(router.currentRoute.value.name).toBe('radarr');
    expect(router.currentRoute.value.query).toEqual({});
    expect(libraryCalls(fetch.calls).length).toBeGreaterThan(before);
    expect(wrapper.find('[data-test="movies-banner"]').text()).toBe(
      t('media.films.warnings_bulk_delete_ok', { count: 1 }),
    );
  });

  it('marque-page d’une carte : bascule le suivi sans ouvrir la fiche', async () => {
    const { wrapper, router, fetch } = await mountMovies('/medias/radarr/films', {
      'POST /api/medias/radarr/films/1/monitor': () => ({ body: { ok: true, monitored: false } }),
    });
    await wrapper.find('[data-test="movie-card-monitor"]').trigger('click');
    await settle();
    expect(fetch.calls.find((c) => c.url === '/api/medias/radarr/films/1/monitor')?.body).toEqual({
      monitored: false,
    });
    expect(router.currentRoute.value.query).toEqual({});
  });

  it('film inconnu : message « Film introuvable »', async () => {
    await mountMovies('/medias/radarr/films?open=1', {
      'GET /api/medias/radarr/films/1/detail': () => ({ status: 404, body: { code: 'NOT_FOUND' } }),
    });
    expect(document.querySelector('[data-test="movie-detail"]')?.textContent).toContain(
      t('media.api.movie_not_found'),
    );
  });

  it('suggestions TMDB : un titre possédé ouvre sa fiche, un autre la fiche TMDB', async () => {
    const card = (id: number, overrides: Partial<TmdbCard> = {}): TmdbCard => ({
      id,
      type: 'movie',
      title: `Suggestion ${id}`,
      year: 2001,
      release: '2001-01-01',
      overview: null,
      poster: null,
      posterHi: null,
      backdrop: null,
      vote: 7,
      voteCount: 10,
      popularity: 1,
      inLibrary: false,
      libStatus: null,
      libId: null,
      libSlug: null,
      ...overrides,
    });
    const fetch = fakeFetch({
      ...detailRoutes(),
      'GET /api/decouverte/suggestions/movie/1': () => ({
        body: {
          recommendations: [
            card(604, { inLibrary: true, libStatus: 'downloaded', libId: 2, libSlug: 'radarr' }),
          ],
          similar: [card(605)],
        },
      }),
    });
    const services = {
      ...RADARR_SERVICES,
      states: { ...RADARR_SERVICES.states, tmdb: { configured: true, disabled: false } },
    };
    const { wrapper, router } = await mountApp(
      '/medias/radarr/films/1',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-test="suggestions-recommendations"]').text()).toContain(
      'Suggestion 604',
    );
    expect(wrapper.find('[data-test="suggestions-similar"]').text()).toContain('Suggestion 605');
    await wrapper
      .find('[data-test="media-card-movie-605"] [data-test="media-card-open"]')
      .trigger('click');
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/decouverte/detail/movie/605')).toBe(true);
    await wrapper
      .find('[data-test="media-card-movie-604"] [data-test="media-card-open"]')
      .trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('radarr-movie');
    expect(router.currentRoute.value.params.id).toBe('2');
  });

  it('sans TMDB : aucune suggestion demandée', async () => {
    const { wrapper, fetch } = await mountMovies('/medias/radarr/films/1', detailRoutes());
    expect(wrapper.find('[data-test="detail-suggestions"]').exists()).toBe(false);
    expect(fetch.calls.some((c) => c.url.startsWith('/api/decouverte/'))).toBe(false);
  });
});

describe('Fiche sur mobile', () => {
  const width = window.innerWidth;
  const setWidth = (value: number) => {
    const happy = (window as unknown as { happyDOM: { setViewport(size: object): void } }).happyDOM;
    happy.setViewport({ width: value, height: 900 });
  };
  beforeEach(() => {
    setWidth(412);
  });
  afterEach(() => {
    setWidth(width);
  });

  it('bibliothèque : compteur du titre, onglets en segmenté, recherche repliée, « Filtrer · Trier »', async () => {
    await mountMovies();
    expect(document.querySelector('[data-test="page-count"]')?.textContent).toBe('3');
    // Onglets du service : libellé court et nom accessible complet.
    const tabs = document.querySelector('[data-test="route-tabs"]');
    const queue = [...(tabs?.querySelectorAll('a') ?? [])].find(
      (link) => link.textContent.trim() === t('media.queue_page.short'),
    );
    expect(queue?.getAttribute('aria-label')).toBe(t('media.queue_page.title'));
    // Recherche derrière son bouton rond.
    expect(document.querySelector('[data-test="page-search"]')).toBeNull();
    clickIn('[data-test="page-search-toggle"]');
    await settle();
    expect(document.querySelector('[data-test="page-search"]')).not.toBeNull();
    // Filtres et tri : bouton flottant étendu qui ouvre la feuille des filtres.
    clickIn('[data-test="movies-filters-open"]');
    await settle();
    expect(document.querySelector('[data-test="movies-filters-apply"]')).not.toBeNull();
  });

  it('barre d’actions fixe : recherche, interactive, suivi ; actualisation et édition dans « Plus »', async () => {
    await mountMovies('/medias/radarr/films/1', {
      'GET /api/medias/radarr/films/1/detail': () => ({ body: detailOf(1) }),
      'GET /api/medias/radarr/films/1/credits': () => ({ body: [] }),
    });
    const bar = document.querySelector('[data-test="action-bar"]');
    for (const id of ['movie-search', 'movie-interactive', 'movie-monitor'])
      expect(bar?.querySelector(`[data-test="${id}"]`), id).not.toBeNull();
    expect(bar?.querySelector('[data-test="movie-monitor"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    // Barre du bas et rangée d'actions du bandeau remplacées par la barre fixe.
    expect(document.querySelector('[data-test="mobile-nav"]')).toBeNull();
    expect(document.querySelectorAll('[data-test="movie-search"]')).toHaveLength(1);
    clickIn('[data-test="action-bar-more"]');
    await settle();
    expect(document.querySelector('[data-test="movie-refresh"]')).not.toBeNull();
    clickIn('[data-test="movie-edit-fab"]');
    await settle();
    // « Modifier » ouvre l'onglet Réglages (plan des écarts C1), édition en ligne.
    expect(document.querySelector('[data-test="detail-tab-reglages"]')?.classList).toContain(
      'v-tab--selected',
    );
    expect(
      document.querySelector('[data-test="panel-edit"] [data-test="movie-edit"]'),
    ).not.toBeNull();
  });
});
