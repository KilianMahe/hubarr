// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Livres (Chaptarr, lot 36) : critères de la bibliothèque dans l'URL (type
// de média compris), état d'un livre et d'une série (#500), durée d'un livre
// audio, URL des images (relatives), routes, onglets, entrée du tiroir,
// garde du service et puce « Dans BookOrbit » (#528).

import type { Book, BootstrapServices } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter, type RouteLocationNormalizedLoaded } from 'vue-router';
import { buildDrawerSections } from '../src/app/drawer';
import { routeTabActive } from '../src/app/navigation';
import { routes } from '../src/app/router';
import { resolveServiceAccess } from '../src/app/router/guards';
import { serviceIndexLocation } from '../src/app/services';
import { bookImageUrl } from '../src/features/books/books-api';
import {
  bookState,
  booksApiParams,
  booksQueryOf,
  booksRouteQuery,
  bookorbitChip,
  formatBookDuration,
  seriesStatus,
  yearOf,
} from '../src/features/books/books';
import { CHAPTARR_ROUTE_TABS, CHAPTARR_PAGES } from '../src/features/books/chaptarr-pages';

function book(overrides: Partial<Book> = {}): Book {
  return {
    id: 11,
    authorId: 1,
    authorName: 'Adèle Marronnier',
    title: 'Les Marées de septembre',
    seriesTitle: null,
    disambiguation: null,
    overview: null,
    mediaType: 'ebook',
    monitored: true,
    releaseDate: '2024-03-01T00:00:00Z',
    added: null,
    genres: [],
    pageCount: 320,
    durationMinutes: 0,
    narrator: null,
    cover: 'cover.jpg',
    foreignBookId: 'hc:8011',
    bookFileCount: 0,
    sizeOnDisk: 0,
    grabbed: false,
    ...overrides,
  };
}

describe('critères de la bibliothèque', () => {
  it('lit l’URL de façon tolérante et n’y écrit que l’écart au défaut', () => {
    const query = booksQueryOf({ search: ' marées ', media: 'audiobook', sort: 'nope', page: '2' });
    expect(query).toEqual({
      search: 'marées',
      filter: 'all',
      media: 'audiobook',
      sort: 'title',
      page: 2,
    });
    expect(booksQueryOf({ media: 'comic', filter: 'bogus' })).toMatchObject({
      media: 'all',
      filter: 'all',
    });
    expect(booksRouteQuery(query)).toEqual({ search: 'marées', media: 'audiobook', page: '2' });
    expect(
      booksRouteQuery({ search: '', filter: 'all', media: 'all', sort: 'title', page: 1 }),
    ).toEqual({});
  });

  it('paramètres de l’API : type de média et ordre par défaut du tri', () => {
    const params = booksApiParams({
      search: '',
      filter: 'missing',
      media: 'ebook',
      sort: 'size',
      page: 1,
    });
    expect(params.get('media')).toBe('ebook');
    expect(params.get('filter')).toBe('missing');
    expect(params.get('order')).toBe('desc');
  });
});

describe('état d’un livre', () => {
  const now = Date.parse('2026-12-01T00:00:00Z');
  it('présent, en téléchargement, à paraître, manquant, non suivi', () => {
    expect(bookState(book({ bookFileCount: 1 }), now)).toBe('downloaded');
    expect(bookState(book({ grabbed: true }), now)).toBe('downloading');
    expect(bookState(book({ releaseDate: '2027-02-01T00:00:00Z' }), now)).toBe('upcoming');
    expect(bookState(book(), now)).toBe('missing');
    expect(bookState(book({ monitored: false, releaseDate: null }), now)).toBe('unmonitored');
  });
});

describe('affichage', () => {
  it('série complète si tous ses livres ont un fichier ; vide : incomplète (#500)', () => {
    expect(seriesStatus({ bookCount: 2, bookFileCount: 2 })).toEqual({
      complete: true,
      color: 'success',
      labelKey: 'books.author.complete',
    });
    expect(seriesStatus({ bookCount: 2, bookFileCount: 1 }).color).toBe('error');
    expect(seriesStatus({ bookCount: 0, bookFileCount: 0 }).complete).toBe(false);
  });

  it('durées, années, images relatives', () => {
    expect(formatBookDuration(545)).toBe('9 h 05');
    expect(formatBookDuration(45)).toBe('45 min');
    expect(formatBookDuration(0)).toBeNull();
    expect(yearOf('2024-03-01T00:00:00Z')).toBe('2024');
    expect(yearOf(null)).toBeNull();
    expect(bookImageUrl('book', 11, 'cover.jpg', 250)).toBe(
      'api/livres/images/book/11/cover-250.jpg',
    );
    expect(bookImageUrl('author', 1, 'poster.png')).toBe('api/livres/images/author/1/poster.png');
    expect(bookImageUrl('book', 11, null)).toBeNull();
  });
});

function servicesWithChaptarr(configured = true): BootstrapServices {
  return {
    states: { chaptarr: { configured, disabled: false } },
    instances: { radarr: [], sonarr: [], lidarr: [] },
    sidebar: {},
  };
}

describe('navigation', () => {
  const router = createRouter({ history: createMemoryHistory(), routes });

  it('routes : bibliothèque, auteurs, fiches, sorties, file d’attente', () => {
    expect(router.resolve('/livres').name).toBe('chaptarr');
    expect(router.resolve('/livres/12').name).toBe('chaptarr-book');
    expect(router.resolve('/livres/auteurs').name).toBe('chaptarr-authors');
    expect(router.resolve('/livres/auteurs/3').name).toBe('chaptarr-author');
    expect(router.resolve('/livres/sorties').name).toBe('chaptarr-releases');
    expect(router.resolve('/livres/file-attente').name).toBe('chaptarr-queue');
    expect(router.resolve('/livres/series').name).toBe('chaptarr-series');
    expect(router.resolve('/livres/series/4').name).toBe('chaptarr-serie');
  });

  it('onglet Séries après Auteurs ; la fiche série relève de l’onglet (#500)', () => {
    expect(CHAPTARR_PAGES.map((page) => page.name)).toEqual([
      'chaptarr',
      'chaptarr-authors',
      'chaptarr-series',
      'chaptarr-releases',
      'chaptarr-queue',
    ]);
    const active = (path: string) =>
      CHAPTARR_ROUTE_TABS.filter((item) =>
        // Route résolue utilisée comme route chargée (seuls `name` et `hash` comptent).
        routeTabActive(item, router.resolve(path) as unknown as RouteLocationNormalizedLoaded),
      ).map((item) => item.labelKey);
    expect(active('/livres/series')).toEqual(['books.nav.series']);
    expect(active('/livres/series/4')).toEqual(['books.nav.series']);
  });

  it('tiroir : entrée « Livres » ; garde du service', () => {
    const services = servicesWithChaptarr();
    const books = buildDrawerSections(services)
      .flatMap((section) => section.items)
      .find((item) => item.key === 'chaptarr');
    expect(books).toMatchObject({ labelKey: 'sidebar.nav.books', to: { name: 'chaptarr' } });
    expect(serviceIndexLocation(services, 'chaptarr')).toEqual({ name: 'chaptarr' });
    expect(resolveServiceAccess(router.resolve('/livres'), { isAdmin: true, services })).toBe(true);
    const none = buildDrawerSections(servicesWithChaptarr(false))
      .flatMap((section) => section.items)
      .find((item) => item.key === 'chaptarr');
    expect(none).toBeUndefined();
  });
});

describe('puce « Dans BookOrbit » (#528)', () => {
  it('lu, avancement entamé, ou simple présence', () => {
    expect(bookorbitChip({ progress: 64.4, readStatus: 'reading' })).toEqual({
      key: 'books.book.bookorbit.progress',
      progress: 64,
    });
    expect(bookorbitChip({ progress: null, readStatus: 'read' })).toEqual({
      key: 'books.book.bookorbit.read',
    });
    expect(bookorbitChip({ progress: 99.6, readStatus: 'reading' })).toEqual({
      key: 'books.book.bookorbit.progress',
      progress: 99,
    });
    expect(bookorbitChip({ progress: 100, readStatus: 'reading' }).key).toBe(
      'books.book.bookorbit.read',
    );
    expect(bookorbitChip({ progress: 0.2, readStatus: null }).key).toBe(
      'books.book.bookorbit.label',
    );
    expect(bookorbitChip({ progress: null, readStatus: 'want_to_read' }).key).toBe(
      'books.book.bookorbit.label',
    );
  });
});
