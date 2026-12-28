// SPDX-License-Identifier: AGPL-3.0-or-later
// Livres, BookOrbit (#508) : critères des listes dans l'URL, badge de l'état
// de lecture, durée d'un livre audio, routes et onglets, groupe « Livres » du
// menu (Chaptarr et BookOrbit comme les instances d'un Radarr) et dock.

import type { BootstrapServices } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter, type RouteLocationNormalizedLoaded } from 'vue-router';
import { buildDrawerSections } from '../src/app/drawer';
import { dockCandidates } from '../src/app/mobile-nav';
import {
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  setViewportWidth,
  settle,
  WIDE_DESKTOP_WIDTH,
} from './helpers';
import { routeTabActive } from '../src/app/navigation';
import { routes } from '../src/app/router';
import { resolveServiceAccess } from '../src/app/router/guards';
import { serviceIndexLocation, shownBookServices } from '../src/app/services';
import { bookorbitAuthorImage, bookorbitCoverById } from '../src/features/bookorbit/bookorbit-api';
import { BOOKORBIT_ROUTE_TABS } from '../src/features/bookorbit/bookorbit-pages';
import {
  bookorbitDuration,
  bookorbitApiParams,
  bookorbitQueryOf,
  bookorbitRouteQuery,
  readStatusChip,
} from '../src/features/bookorbit/library';
import {
  groupsApiParams,
  groupsQueryOf,
  groupsRouteQuery,
} from '../src/features/books/groups-criteria';

describe('critères du parcours BookOrbit', () => {
  it('lit l’URL de façon tolérante', () => {
    expect(
      bookorbitQueryOf({
        q: ' dune ',
        kind: 'audiobook',
        status: 'nope',
        sort: 'title',
        page: '3',
      }),
    ).toEqual({ q: 'dune', kind: 'audiobook', status: 'all', sort: 'title', page: 3 });
    expect(bookorbitQueryOf({ library: '2', page: '-1' })).toEqual({
      q: '',
      library: 2,
      kind: 'all',
      status: 'all',
      sort: 'added',
      page: 1,
    });
    expect(bookorbitQueryOf({ library: 'x', page: '999999' }).page).toBe(2000);
    expect(bookorbitQueryOf({ library: 'x' })).not.toHaveProperty('library');
  });

  it('n’écrit dans l’URL et l’API que l’écart au défaut', () => {
    expect(bookorbitRouteQuery(bookorbitQueryOf({}))).toEqual({});
    const query = bookorbitQueryOf({ q: 'dune', status: 'reading', library: '4', page: '2' });
    expect(bookorbitRouteQuery(query)).toEqual({
      q: 'dune',
      library: '4',
      status: 'reading',
      page: '2',
    });
    expect(bookorbitApiParams(query).toString()).toBe('q=dune&library=4&status=reading&page=2');
  });

  it('listes d’auteurs et de séries : recherche, tri, page', () => {
    expect(groupsQueryOf({ q: ' king ', sort: 'nope', page: '0' })).toEqual({
      q: 'king',
      sort: 'name',
      page: 1,
      kind: 'all',
    });
    expect(groupsRouteQuery(groupsQueryOf({}))).toEqual({});
    const query = groupsQueryOf({ sort: 'books', page: '3' });
    expect(groupsRouteQuery(query)).toEqual({ sort: 'books', page: '3' });
    expect(groupsApiParams(query).toString()).toBe('sort=books&page=3');
  });

  it('type de livre des séries (#626) : lu seulement si la liste le propose', () => {
    expect(groupsQueryOf({ kind: 'audiobook' }).kind).toBe('all');
    expect(groupsQueryOf({ kind: 'comic' }, true).kind).toBe('all');
    const query = groupsQueryOf({ kind: 'ebook', q: 'nord' }, true);
    expect(query.kind).toBe('ebook');
    expect(groupsApiParams(query).toString()).toBe('q=nord&kind=ebook');
    expect(groupsRouteQuery({ ...query, kind: 'all' })).toEqual({ q: 'nord' });
  });

  it('portrait d’un auteur proxifié, sinon rien ; couverture par identifiant', () => {
    expect(bookorbitAuthorImage({ id: 2, hasImage: true })).toBe(
      'api/bookorbit/authors/2/thumbnail',
    );
    expect(bookorbitAuthorImage({ id: 3, hasImage: false })).toBeNull();
    expect(bookorbitCoverById(5)).toBe('api/bookorbit/books/5/thumbnail');
    expect(bookorbitCoverById(null)).toBeNull();
  });
});

describe('état de lecture et durée', () => {
  it('badge selon l’état ; rien sans état ou « non lu »', () => {
    expect(readStatusChip('reading')).toEqual({ status: 'reading', color: 'info' });
    expect(readStatusChip('read')?.color).toBe('success');
    expect(readStatusChip('want_to_read')?.color).toBe('neutral');
    expect(readStatusChip('on_hold')?.color).toBe('warning');
    expect(readStatusChip('unread')).toBeNull();
    expect(readStatusChip(null)).toBeNull();
  });

  it('durée en heures et minutes', () => {
    expect(bookorbitDuration(null)).toBeNull();
    expect(bookorbitDuration(30)).toBeNull();
    expect(bookorbitDuration(42 * 60)).toBe('42 min');
    expect(bookorbitDuration(3 * 3600 + 5 * 60)).toBe('3 h 05');
  });
});

function servicesOf(chaptarr: boolean, bookorbit: boolean): BootstrapServices {
  return {
    states: {
      chaptarr: { configured: chaptarr, disabled: false },
      bookorbit: { configured: bookorbit, disabled: false },
    },
    instances: { radarr: [], sonarr: [], lidarr: [] },
    sidebar: {},
  };
}

describe('navigation de la famille Livres', () => {
  const router = createRouter({ history: createMemoryHistory(), routes });
  const books = (services: BootstrapServices) =>
    buildDrawerSections(services)
      .flatMap((section) => section.items)
      .find((item) => item.labelKey === 'sidebar.nav.books');

  it('routes : onglets Livres, Lecture, Auteurs, Séries et fiches', () => {
    const names = [
      '/livres/bookorbit',
      '/livres/bookorbit/lecture',
      '/livres/bookorbit/auteurs',
      '/livres/bookorbit/series',
      '/livres/bookorbit/decouvrir',
      '/livres/bookorbit/7',
      '/livres/bookorbit/series/3',
      '/livres/bookorbit/auteurs/2',
    ].map((path) => router.resolve(path).name);
    expect(names).toEqual([
      'bookorbit',
      'bookorbit-reading',
      'bookorbit-authors',
      'bookorbit-series',
      'bookorbit-discover',
      'bookorbit-book',
      'bookorbit-serie',
      'bookorbit-author',
    ]);
    expect(router.resolve('/livres/bookorbit/auteurs').meta.tabs).toBe(BOOKORBIT_ROUTE_TABS);
    expect(serviceIndexLocation(servicesOf(false, true), 'bookorbit')).toEqual({
      name: 'bookorbit',
    });
    const access = (services: BootstrapServices) =>
      resolveServiceAccess(router.resolve('/livres/bookorbit/7'), { isAdmin: true, services });
    expect(access(servicesOf(false, true))).toBe(true);
    expect(access(servicesOf(true, false))).not.toBe(true);
  });

  it('onglet actif : la fiche relève de son onglet', () => {
    const active = (path: string) =>
      BOOKORBIT_ROUTE_TABS.filter((tab) =>
        routeTabActive(tab, router.resolve(path) as RouteLocationNormalizedLoaded),
      ).map((tab) => tab.to.name);
    expect(active('/livres/bookorbit/lecture')).toEqual(['bookorbit-reading']);
    expect(active('/livres/bookorbit/decouvrir')).toEqual(['bookorbit-discover']);
    expect(active('/livres/bookorbit/7')).toEqual(['bookorbit']);
    expect(active('/livres/bookorbit/auteurs/2')).toEqual(['bookorbit-authors']);
    expect(active('/livres/bookorbit/series/3')).toEqual(['bookorbit-series']);
  });

  it('services de livres affichés, dans l’ordre du menu', () => {
    expect(shownBookServices(servicesOf(true, true))).toEqual(['chaptarr', 'bookorbit']);
    expect(shownBookServices(servicesOf(false, true))).toEqual(['bookorbit']);
    const hidden = servicesOf(true, true);
    hidden.sidebar = { chaptarr: false };
    expect(shownBookServices(hidden)).toEqual(['bookorbit']);
  });

  it('menu : groupe « Livres » d’une ligne par service, lien direct s’il n’y en a qu’un', () => {
    const both = books(servicesOf(true, true));
    expect(both).toMatchObject({ key: 'books' });
    expect(both?.children?.map((row) => [row.key, row.label, row.to])).toEqual([
      ['chaptarr', 'Chaptarr', { name: 'chaptarr' }],
      ['bookorbit', 'BookOrbit', { name: 'bookorbit' }],
    ]);
    expect(books(servicesOf(true, false))).toMatchObject({
      key: 'chaptarr',
      to: { name: 'chaptarr' },
    });
    expect(books(servicesOf(false, true))).toMatchObject({
      key: 'bookorbit',
      to: { name: 'bookorbit' },
    });
    expect(books(servicesOf(true, false))?.children).toBeUndefined();
    expect(books(servicesOf(false, false))).toBeUndefined();
  });

  it('dock : « Livres » ouvre le premier service et reste actif sur les deux', () => {
    const entry = dockCandidates(servicesOf(true, true), {}, localStorage).get('books');
    expect(entry?.to).toEqual({ name: 'chaptarr' });
    expect([...(entry?.services ?? [])]).toEqual(['chaptarr', 'bookorbit']);
    const only = dockCandidates(servicesOf(false, true), {}, localStorage).get('books');
    expect(only?.to).toEqual({ name: 'bookorbit' });
  });
});

describe('menu : entrée active de la famille Livres', () => {
  const desktopWidth = window.innerWidth;
  afterEach(() => {
    setViewportWidth(desktopWidth);
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('sur une page BookOrbit, seule la ligne BookOrbit est active (pas Chaptarr, sous /livres)', async () => {
    setViewportWidth(WIDE_DESKTOP_WIDTH);
    fakeFetch({});
    const { wrapper, router } = await mountApp(
      '/livres/bookorbit/7',
      bootstrapOf({ user: ADMIN, services: servicesOf(true, true) }),
    );
    await settle();
    const active = (key: string) =>
      wrapper.get(`[data-drawer-item="${key}"]`).classes().includes('v-list-item--active');
    expect(active('bookorbit')).toBe(true);
    expect(active('chaptarr')).toBe(false);

    await router.push('/livres/auteurs/3');
    await settle();
    expect(active('chaptarr')).toBe(true);
    expect(active('bookorbit')).toBe(false);
    wrapper.unmount();
  });
});
