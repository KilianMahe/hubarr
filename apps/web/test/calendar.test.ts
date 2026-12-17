// SPDX-License-Identifier: AGPL-3.0-or-later
// Calendrier (refonte Cinéma, lot 10) : logique pure (filtres mémorisés,
// résumé d'un jour, ordre de la liste, grille du mois) et écran monté (grille
// à points, liste du jour, filtres, bannière, sorties déjà vues, repère
// « Nouv. saison » et bouton Filtres sur mobile).

import type { BootstrapServices, CalendarEvent } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import {
  FILTERS_STORAGE_KEY,
  activeFilterCount,
  dayHeading,
  defaultFilters,
  episodeCode,
  episodeRange,
  filterEvents,
  forInstances,
  groupDay,
  matchEvent,
  monthGrid,
  readStoredFilters,
  sortDay,
  startOfWeek,
  summarize,
} from '../src/features/calendar/calendar-api';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, setViewportWidth, settle } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
const desktopWidth = window.innerWidth;
afterEach(() => {
  setViewportWidth(desktopWidth);
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

function event(overrides: Partial<CalendarEvent>): CalendarEvent {
  const base: Omit<CalendarEvent, 'instances'> = {
    type: 'film',
    releaseType: 'digital',
    date: '2026-11-25',
    airDateUtc: null,
    title: 'Matrix',
    seriesTitle: null,
    season: null,
    episode: null,
    year: 1999,
    poster: null,
    fanart: null,
    overview: null,
    status: null,
    hasFile: false,
    monitored: true,
    downloadStatus: 'missing',
    id: 7,
    tmdbId: 603,
    tvdbId: null,
    runtime: null,
    studio: null,
    network: null,
    genres: [],
    certification: null,
    instanceSlug: 'films',
    instanceName: 'Films',
    ...overrides,
  };
  // Par défaut, une seule instance : celle de l'événement.
  const instances = overrides.instances ?? [
    {
      slug: base.instanceSlug,
      name: base.instanceName,
      id: base.id,
      downloadStatus: base.downloadStatus,
    },
  ];
  return { ...base, instances };
}
const episode = (overrides: Partial<CalendarEvent>) =>
  event({
    type: 'episode',
    releaseType: 'episode',
    title: 'Pilot',
    seriesTitle: 'Show',
    season: 1,
    episode: 2,
    year: null,
    id: 3,
    tmdbId: null,
    tvdbId: 70001,
    instanceSlug: 'tv',
    instanceName: 'TV',
    ...overrides,
  });

describe('logique', () => {
  it('filtres : type, non suivis masqués par défaut, statuts, instances, sous-types', () => {
    const f = defaultFilters();
    const film = event({});
    const cinema = event({ releaseType: 'cinema' });
    const ep = episode({ downloadStatus: 'downloaded' });
    const unmonitored = episode({ downloadStatus: 'unmonitored' });
    expect(matchEvent(film, f)).toBe(true);
    expect(matchEvent(unmonitored, f)).toBe(false);
    expect(matchEvent(unmonitored, { ...f, hideUnmonitored: false })).toBe(true);
    // « Non suivi » coché explicitement l'emporte sur « Masquer les non suivis ».
    expect(matchEvent(unmonitored, { ...f, statuses: ['unmonitored'] })).toBe(true);
    expect(matchEvent(ep, { ...f, kind: 'film' })).toBe(false);
    expect(matchEvent(ep, { ...f, statuses: ['missing'] })).toBe(false);
    expect(matchEvent(film, { ...f, instances: ['tv'] })).toBe(false);
    // Les sous-types ne filtrent que les films.
    expect(matchEvent(cinema, { ...f, releases: ['digital'] })).toBe(false);
    expect(matchEvent(ep, { ...f, releases: ['digital'] })).toBe(true);
    // Type « Albums » (lot 35c) ; les sous-types de film ne filtrent pas les albums.
    const album = event({ type: 'album', releaseType: 'album' });
    expect(matchEvent(album, { ...f, kind: 'album' })).toBe(true);
    expect(matchEvent(film, { ...f, kind: 'album' })).toBe(false);
    expect(matchEvent(album, { ...f, releases: ['cinema'] })).toBe(true);
    // Type « Livres » (lot 36c).
    const book = event({ type: 'book', releaseType: 'book' });
    expect(matchEvent(book, { ...f, kind: 'book' })).toBe(true);
    expect(matchEvent(album, { ...f, kind: 'book' })).toBe(false);
    expect(activeFilterCount(f)).toBe(1);
    expect(activeFilterCount({ ...f, statuses: ['missing'], releases: ['cinema'] })).toBe(3);
  });

  it('sortie suivie par plusieurs instances : filtre et état de l’instance choisie', () => {
    const film = event({
      instanceSlug: 'films-4k',
      instanceName: 'Films 4K',
      id: 9,
      hasFile: true,
      downloadStatus: 'downloaded',
      instances: [
        { slug: 'films', name: 'Films', id: 7, downloadStatus: 'missing' },
        { slug: 'films-hd', name: 'Films HD', id: 8, downloadStatus: 'downloading' },
        { slug: 'films-4k', name: 'Films 4K', id: 9, downloadStatus: 'downloaded' },
      ],
    });
    expect(forInstances(film, [])).toBe(film);
    expect(forInstances(film, ['tv'])).toBeNull();
    // L'instance retenue fait partie du filtre : seule la liste se réduit.
    expect(forInstances(film, ['films', 'films-4k'])).toMatchObject({
      instanceSlug: 'films-4k',
      instances: [{ slug: 'films' }, { slug: 'films-4k' }],
    });
    // Sinon, la plus avancée des instances choisies.
    expect(forInstances(film, ['films', 'films-hd'])).toMatchObject({
      instanceSlug: 'films-hd',
      instanceName: 'Films HD',
      id: 8,
      hasFile: false,
      monitored: true,
      downloadStatus: 'downloading',
    });
    const f = { ...defaultFilters(), instances: ['films'] };
    expect(filterEvents([film], f).map((ev) => ev.downloadStatus)).toEqual(['missing']);
    expect(filterEvents([film], { ...f, statuses: ['downloaded'] })).toEqual([]);
    expect(filterEvents([film], { ...f, instances: [] })).toEqual([film]);
  });

  it('filtres mémorisés : valeurs inconnues ignorées, défauts sinon', () => {
    expect(readStoredFilters(localStorage)).toEqual(defaultFilters());
    localStorage.setItem(FILTERS_STORAGE_KEY, '{oops');
    expect(readStoredFilters(localStorage)).toEqual(defaultFilters());
    localStorage.setItem(
      FILTERS_STORAGE_KEY,
      JSON.stringify({
        kind: 'episode',
        statuses: ['missing', 'nope'],
        instances: ['tv', 4],
        releases: ['physical', 'x'],
        hideUnmonitored: false,
      }),
    );
    expect(readStoredFilters(localStorage)).toEqual({
      kind: 'episode',
      statuses: ['missing'],
      instances: ['tv'],
      releases: ['physical'],
      hideUnmonitored: false,
    });
  });

  it('jour : résumé, nouvelle saison, films, albums, livres puis épisodes par heure', () => {
    const late = episode({ airDateUtc: '2026-11-25T21:00:00Z', title: 'Late' });
    const early = episode({ airDateUtc: '2026-11-25T09:00:00Z', title: 'Early' });
    const premiere = episode({ season: 2, episode: 1 });
    const special = episode({ season: 0, episode: 1 });
    const film = event({});
    const album = event({ type: 'album', releaseType: 'album', title: 'Brise-Lames', id: 12 });
    const book = event({ type: 'book', releaseType: 'book', title: 'Terremer', id: 13 });
    expect(summarize([late, film, special, album, book])).toEqual({
      films: 1,
      episodes: 2,
      albums: 1,
      books: 1,
      audible: 0,
      premiere: false,
    });
    expect(summarize([premiere]).premiere).toBe(true);
    // Films, puis albums (lot 35c), livres (lot 36c), puis épisodes par heure.
    expect(sortDay([late, book, album, film, early]).map((ev) => ev.title)).toEqual([
      'Matrix',
      'Brise-Lames',
      'Terremer',
      'Early',
      'Late',
    ]);
    // Ordre des heures affichées, pas des instants UTC (jour = date locale de Sonarr).
    const afternoon = episode({ airDateUtc: '2026-11-25T23:00:00Z', title: 'Afternoon' });
    const night = episode({ airDateUtc: '2026-11-26T09:00:00Z', title: 'Night' });
    expect(sortDay([afternoon, night], 'America/Los_Angeles').map((ev) => ev.title)).toEqual([
      'Night',
      'Afternoon',
    ]);
    expect(episodeCode(episode({ season: 1, episode: 8 }))).toBe('1x08');
    expect(dayHeading('2026-11-27', 'fr')).toBe('Vendredi 27 novembre');
    expect(dayHeading('2026-11-27', 'en')).toBe('Friday, November 27');
  });

  it("jour : épisodes d'une même série regroupés à la place du premier", () => {
    const film = event({});
    const e3 = episode({ season: 3, episode: 3, airDateUtc: '2026-11-25T09:00:00Z' });
    const e1 = episode({ season: 3, episode: 1, airDateUtc: '2026-11-25T09:00:00Z' });
    const other = episode({
      id: 9,
      tvdbId: 70009,
      seriesTitle: 'Other',
      airDateUtc: '2026-11-25T10:00:00Z',
    });
    // Autre instance, série sans id TheTVDB : pas de rapprochement possible.
    const elsewhere = episode({ instanceSlug: 'tv-4k', tvdbId: null, season: 3, episode: 2 });
    const e2 = episode({ season: 3, episode: 2, airDateUtc: '2026-11-25T11:00:00Z' });
    const items = groupDay([film, e3, e1, other, elsewhere, e2]);
    expect(items.map((item) => item.kind)).toEqual(['single', 'group', 'single', 'single']);
    const group = items[1];
    if (group?.kind !== 'group') throw new Error('groupe attendu');
    expect(group.events).toEqual([e1, e2, e3]);
    expect(episodeRange(group.events)).toBe('3x01 – 3x03');
    expect(episodeRange([e1])).toBe('3x01');
    // Même série (id TheTVDB) retenue sur deux instances : un seul groupe.
    const fourK = episode({ instanceSlug: 'tv-4k', id: 12, season: 3, episode: 4 });
    const merged = groupDay([e1, fourK]);
    expect(merged.map((item) => item.kind)).toEqual(['group']);
    // Sans id de série : jamais regroupé.
    const orphans = [episode({ id: null }), episode({ id: null, episode: 3 })];
    expect(groupDay(orphans).map((item) => item.kind)).toEqual(['single', 'single']);
  });

  it('grille du mois commençant le lundi', () => {
    expect(startOfWeek('2026-11-22')).toBe('2026-11-16');
    const grid = monthGrid(2026, 10);
    expect(grid[0]?.day).toBe('2026-10-26');
    expect(grid.length % 7).toBe(0);
    expect(grid.filter((c) => c.inMonth)).toHaveLength(30);
  });
});

const services: BootstrapServices = {
  states: {
    radarr: { configured: true, disabled: false },
    sonarr: { configured: true, disabled: false },
  },
  instances: {
    radarr: [{ slug: 'films', name: 'Films', enabled: true, isDefault: true }],
    sonarr: [{ slug: 'tv', name: 'TV', enabled: true, isDefault: true }],
  },
  sidebar: {},
};

describe('écran', () => {
  it('grille à points, liste du jour, filtres mémorisés, bannière Sonarr', async () => {
    const busy = Array.from({ length: 8 }, (_, i) =>
      episode({
        date: '2026-11-26',
        episode: i + 2,
        title: `Ep ${i + 2}`,
        airDateUtc: `2026-11-26T${String(10 + i)}:00:00Z`,
        downloadStatus: 'upcoming',
      }),
    );
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/calendrier': () => ({
        body: {
          events: [
            episode({ season: 3, episode: 1, title: 'Start', airDateUtc: '2026-11-25T20:00:00Z' }),
            event({}),
            episode({ seriesTitle: 'Hidden', id: 4, tvdbId: 70004, downloadStatus: 'unmonitored' }),
            ...busy,
          ],
          totalFilms: 1,
          totalEpisodes: 10,
          radarrFailed: false,
          sonarrFailed: true,
          radarrConfigured: true,
          sonarrConfigured: true,
        },
      }),
    });
    const { wrapper } = await mountApp(
      '/calendrier?date=2026-11-25',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.get('[data-test="calendar-banner"]').text()).toContain('Sonarr');
    expect(wrapper.get('[data-test="calendar-heading"]').text()).toBe('November 2026');

    // Grille : aucun titre, un point par type, détail dans l'aria-label.
    const cell = wrapper.get('[data-day="2026-11-25"]');
    expect(cell.attributes('aria-pressed')).toBe('true');
    expect(cell.findAll('.cal-dot').map((d) => d.attributes('data-kind'))).toEqual([
      'film',
      'episode',
    ]);
    expect(cell.attributes('aria-label')).toBe(
      'Wednesday, November 25, 1 movie, 1 episode, first episode of a season',
    );
    // « Nouv. saison » au-dessus du numéro, seulement sur la case concernée.
    expect(cell.get('[data-test="calendar-cell-premiere"]').text()).toBe('New season');
    expect(
      wrapper.find('[data-day="2026-11-24"] [data-test="calendar-cell-premiere"]').exists(),
    ).toBe(false);
    expect(wrapper.get('[data-test="calendar-month"]').text()).not.toContain('Matrix');

    // Liste du jour : films d'abord, non suivis masqués par défaut.
    const day = wrapper.get('[data-test="calendar-day"]');
    expect(day.get('[data-test="calendar-day-title"]').text()).toBe('Wednesday, November 25');
    let items = day.findAll('[data-test="calendar-event"]');
    expect(items.map((i) => i.text())).toEqual([
      expect.stringContaining('Matrix'),
      expect.stringContaining('3x01 · Start'),
    ]);
    expect(items[0]?.get('[data-test="calendar-event-status"]').text()).toBe('Missing');
    // Badge d'état avec son fond, au ton de l'état.
    expect(items[0]?.get('[data-test="calendar-event-status"]').attributes('data-tone')).toBe(
      'warning',
    );

    // Première d'une saison : mention sur sa carte, pas sur les autres.
    expect(items[1]?.find('[data-test="calendar-event-premiere"]').text()).toBe('Season premiere');
    expect(items[0]?.find('[data-test="calendar-event-premiere"]').exists()).toBe(false);

    // Épisodes d'une même série : une carte qui déplie leur détail, sans limite.
    await wrapper.get('[data-day="2026-11-26"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="calendar-event"]')).toHaveLength(0);
    const group = wrapper.get('[data-test="calendar-event-group"]');
    expect(group.text()).toContain('1x02 – 1x09');
    expect(group.get('[data-test="calendar-event-count"]').text()).toBe('8');
    expect(group.attributes('aria-expanded')).toBe('false');
    await group.trigger('click');
    expect(group.attributes('aria-expanded')).toBe('true');
    expect(wrapper.findAll('[data-test="calendar-event"]')).toHaveLength(8);
    expect(wrapper.find('[data-test="calendar-day-more"]').exists()).toBe(false);
    await group.trigger('click');
    expect(wrapper.findAll('[data-test="calendar-event"]')).toHaveLength(0);

    // Type : Films seulement.
    await wrapper.get('[data-test="calendar-kind-film"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="calendar-event"]')).toHaveLength(0);
    expect(wrapper.get('[data-day="2026-11-25"]').findAll('.cal-dot')).toHaveLength(1);
    await wrapper.get('[data-test="calendar-kind-all"]').trigger('click');

    // Filtres : décocher « Masquer les non suivis » fait apparaître la série suivie.
    await wrapper.get('[data-day="2026-11-25"]').trigger('click');
    // « Filtres · N » : le filtre « Masquer les non suivis », actif par défaut.
    expect(wrapper.get('[data-test="calendar-filters-open"]').text()).toBe('Filters · 1');
    expect(wrapper.get('[data-test="calendar-filters-open"]').attributes('aria-label')).toBe(
      'Filters, 1 active',
    );
    await wrapper.get('[data-test="calendar-filters-open"]').trigger('click');
    await settle();
    const hide = document.querySelector<HTMLInputElement>(
      '[data-test="calendar-filter-hide-unmonitored"] input',
    );
    expect(hide?.checked).toBe(true);
    hide?.click();
    await settle();
    items = wrapper.findAll('[data-test="calendar-event"]');
    expect(items).toHaveLength(3);
    // Sans heure de diffusion : avant les épisodes horodatés.
    expect(items[1]?.text()).toContain('Hidden');
    expect(items[1]?.get('[data-test="calendar-event-status"]').text()).toBe('Not monitored');
    expect(JSON.parse(localStorage.getItem(FILTERS_STORAGE_KEY) ?? '{}')).toMatchObject({
      hideUnmonitored: false,
    });
  });

  it('mobile : « Nouv. saison » dans la case et la légende, bouton Filtres rond à pastille', async () => {
    setViewportWidth(390);
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/calendrier': () => ({
        body: {
          events: [episode({ season: 2, episode: 1, airDateUtc: '2026-11-25T20:00:00Z' })],
          totalFilms: 0,
          totalEpisodes: 1,
          radarrFailed: false,
          sonarrFailed: false,
          radarrConfigured: true,
          sonarrConfigured: true,
        },
      }),
    });
    const { wrapper } = await mountApp(
      '/calendrier?date=2026-11-25',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    const cell = wrapper.get('[data-day="2026-11-25"]');
    expect(cell.classes()).toContain('cal-cell--premiere');
    expect(cell.get('[data-test="calendar-cell-premiere"]').text()).toBe('New season');
    expect(cell.attributes('aria-label')).toContain('first episode of a season');
    expect(wrapper.get('[data-test="calendar-legend-premiere"]').text()).toContain('New season');
    // Mobile : type dans la feuille des filtres, pas dans l'en-tête.
    expect(wrapper.find('[data-test="page-header"] [data-test="calendar-kind-all"]').exists()).toBe(
      false,
    );
    const open = wrapper.get('[data-test="calendar-filters-open"]');
    expect(open.attributes('aria-label')).toBe('Filters, 1 active');
    expect(wrapper.get('.calendar-page__badge').text()).toBe('1');
    await open.trigger('click');
    await settle();
    expect(
      document.querySelector('[data-test="calendar-filters"] [data-test="calendar-kind-all"]'),
    ).not.toBeNull();
  });

  it('livres Chaptarr (lot 36c) : point, type, auteur et format, fiche du livre, bannière', async () => {
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/calendrier': () => ({
        body: {
          events: [
            event({}),
            event({
              type: 'book',
              releaseType: 'book',
              title: 'Terremer',
              authorName: 'Ursula Le Guin',
              mediaType: 'audiobook',
              id: 13,
              instanceSlug: 'chaptarr',
              instanceName: 'Chaptarr',
              instances: [
                { slug: 'chaptarr', name: 'Chaptarr', id: 13, downloadStatus: 'missing' },
              ],
            }),
          ],
          totalFilms: 1,
          totalEpisodes: 0,
          totalBooks: 1,
          radarrFailed: false,
          sonarrFailed: false,
          chaptarrFailed: true,
          radarrConfigured: true,
          sonarrConfigured: false,
          chaptarrConfigured: true,
        },
      }),
      'GET /api/livres/13': () => ({ status: 404, body: { code: 'NOT_FOUND' } }),
    });
    const withChaptarr: BootstrapServices = {
      ...services,
      states: { ...services.states, chaptarr: { configured: true, disabled: false } },
    };
    const { wrapper, router } = await mountApp(
      '/calendrier?date=2026-11-25',
      bootstrapOf({ user: ADMIN, services: withChaptarr }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.get('[data-test="calendar-banner"]').text()).toContain('Chaptarr');
    const cell = wrapper.get('[data-day="2026-11-25"]');
    expect(cell.findAll('.cal-dot').map((d) => d.attributes('data-kind'))).toEqual([
      'film',
      'book',
    ]);
    expect(cell.attributes('aria-label')).toBe('Wednesday, November 25, 1 movie, 1 book');
    // Sonarr non lisible : ni type Épisodes, ni entrée de légende.
    expect(wrapper.find('[data-test="calendar-kind-episode"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="calendar-legend"]').text()).not.toContain('Episodes');
    const items = wrapper.findAll('[data-test="calendar-event"]');
    expect(items[1]?.text()).toContain('Terremer');
    expect(items[1]?.text()).toContain('Ursula Le Guin · Audiobook');

    await wrapper.get('[data-test="calendar-kind-book"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="calendar-event"]')).toHaveLength(1);

    await wrapper.get('[data-test="calendar-event"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('chaptarr-book');
    expect(router.currentRoute.value.params.id).toBe('13');
  });

  it('tomes Audible (#460) : point, type, série et marché, état, fiche du tome au clic (#532)', async () => {
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/calendrier': () => ({
        body: {
          events: [
            event({}),
            event({
              type: 'audible',
              releaseType: 'audible',
              title: 'Le Dernier Gardien',
              seriesTitle: 'Les Chroniques du Phare',
              authorName: 'Maëlle Kerbrat',
              asin: 'B0PHARE103',
              sequence: '3',
              market: 'fr',
              audibleState: 'announced',
              downloadStatus: 'upcoming',
              id: 7,
              instanceSlug: 'audible',
              instanceName: 'Audible',
              instances: [{ slug: 'audible', name: 'Audible', id: 7, downloadStatus: 'upcoming' }],
            }),
          ],
          totalFilms: 1,
          totalEpisodes: 0,
          totalAudible: 1,
          radarrFailed: false,
          sonarrFailed: false,
          radarrConfigured: true,
          sonarrConfigured: false,
          audibleConfigured: true,
        },
      }),
      'GET /api/audible': () => ({
        body: { follows: [], market: 'fr', chaptarr: false, devices: 1, checking: false },
      }),
    });
    const withAudible: BootstrapServices = {
      ...services,
      states: { ...services.states, audible: { configured: true, disabled: false } },
    };
    const { wrapper, router } = await mountApp(
      '/calendrier?date=2026-11-25',
      bootstrapOf({ user: ADMIN, services: withAudible }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-test="calendar-banner"]').exists()).toBe(false);
    const cell = wrapper.get('[data-day="2026-11-25"]');
    expect(cell.findAll('.cal-dot').map((d) => d.attributes('data-kind'))).toEqual([
      'film',
      'audible',
    ]);
    expect(cell.attributes('aria-label')).toBe('Wednesday, November 25, 1 movie, 1 Audible book');
    expect(wrapper.get('[data-test="calendar-legend"]').text()).toContain('Audible');
    const items = wrapper.findAll('[data-test="calendar-event"]');
    expect(items[1]?.text()).toContain('Le Dernier Gardien');
    expect(items[1]?.text()).toContain('Les Chroniques du Phare · Book 3 · audible.fr');
    expect(items[1]?.get('[data-test="calendar-event-status"]').text()).toBe('Announced');

    await wrapper.get('[data-test="calendar-kind-audible"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="calendar-event"]')).toHaveLength(1);

    await wrapper.get('[data-test="calendar-event"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('audible-book');
    expect(router.currentRoute.value.params).toMatchObject({ id: '7', asin: 'B0PHARE103' });
  });

  it('sorties déjà vues par le compte : atténuées, avec une coche', async () => {
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] } },
      }),
      'GET /api/watched': () => ({
        body: {
          linked: true,
          movies: [603],
          shows: [{ tmdbId: null, tvdbId: 70001, episodes: [[1, 2]] }],
        },
      }),
      'GET /api/calendrier': () => ({
        body: {
          events: [
            event({}),
            episode({ airDateUtc: '2026-11-25T20:00:00Z' }),
            episode({
              seriesTitle: 'Other',
              id: 5,
              tvdbId: 80001,
              airDateUtc: '2026-11-25T21:00:00Z',
            }),
          ],
          totalFilms: 1,
          totalEpisodes: 2,
          radarrFailed: false,
          sonarrFailed: false,
          radarrConfigured: true,
          sonarrConfigured: true,
        },
      }),
    });
    const withEmby: BootstrapServices = {
      ...services,
      states: { ...services.states, emby: { configured: true, disabled: false } },
    };
    const { wrapper } = await mountApp(
      '/calendrier?date=2026-11-25',
      bootstrapOf({ user: ADMIN, services: withEmby }),
    );
    mounted.push(wrapper);
    await settle();
    const items = wrapper.findAll('[data-test="calendar-event"]');
    expect(items.map((i) => i.find('[data-test="calendar-event-watched"]').exists())).toEqual([
      true,
      true,
      false,
    ]);
    expect(items[0]?.classes()).toContain('agenda-item--watched');
    expect(items[2]?.classes()).not.toContain('agenda-item--watched');
    expect(items[0]?.get('[data-test="calendar-event-watched"]').attributes('aria-label')).toBe(
      'Watched on your account',
    );
  });
});
