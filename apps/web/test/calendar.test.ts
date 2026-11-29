// SPDX-License-Identifier: AGPL-3.0-or-later
// Calendrier (refonte « Salle de contrôle », étape 8) : logique pure
// (filtres mémorisés, résumé d'un jour, ordre de la liste, grille du mois)
// et écran monté (grille à points, liste du jour, filtres, bannière).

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
  groupDay,
  matchEvent,
  monthGrid,
  readStoredFilters,
  sortDay,
  startOfWeek,
  summarize,
} from '../src/features/calendar/calendar-api';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

function event(overrides: Partial<CalendarEvent>): CalendarEvent {
  return {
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
    runtime: null,
    studio: null,
    network: null,
    genres: [],
    certification: null,
    instanceSlug: 'films',
    instanceName: 'Films',
    ...overrides,
  };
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
    expect(activeFilterCount(f)).toBe(1);
    expect(activeFilterCount({ ...f, statuses: ['missing'], releases: ['cinema'] })).toBe(3);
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

  it('jour : résumé, nouvelle saison, films puis épisodes par heure', () => {
    const late = episode({ airDateUtc: '2026-11-25T21:00:00Z', title: 'Late' });
    const early = episode({ airDateUtc: '2026-11-25T09:00:00Z', title: 'Early' });
    const premiere = episode({ season: 2, episode: 1 });
    const special = episode({ season: 0, episode: 1 });
    const film = event({});
    expect(summarize([late, film, special])).toEqual({ films: 1, episodes: 2, premiere: false });
    expect(summarize([premiere]).premiere).toBe(true);
    expect(sortDay([late, film, early]).map((ev) => ev.title)).toEqual(['Matrix', 'Early', 'Late']);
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
    const other = episode({ id: 9, seriesTitle: 'Other', airDateUtc: '2026-11-25T10:00:00Z' });
    const elsewhere = episode({ instanceSlug: 'tv-4k', season: 3, episode: 2 });
    const e2 = episode({ season: 3, episode: 2, airDateUtc: '2026-11-25T11:00:00Z' });
    const items = groupDay([film, e3, e1, other, elsewhere, e2]);
    expect(items.map((item) => item.kind)).toEqual(['single', 'group', 'single', 'single']);
    const group = items[1];
    if (group?.kind !== 'group') throw new Error('groupe attendu');
    expect(group.events).toEqual([e1, e2, e3]);
    expect(episodeRange(group.events)).toBe('3x01 – 3x03');
    expect(episodeRange([e1])).toBe('3x01');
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
            episode({ seriesTitle: 'Hidden', id: 4, downloadStatus: 'unmonitored' }),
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
    expect(wrapper.get('[data-test="calendar-filters-open"]').text()).toContain('1');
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
});
