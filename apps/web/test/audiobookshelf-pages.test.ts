// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Audiobookshelf montées (#618) : onglet Livres (préférence du compte,
// critères dans l'URL, ouverture de la fiche), onglet Écoute, onglets
// Auteurs et Séries, fiche d'un livre (chapitres, liens vers l'auteur et la
// série, aucun chemin de fichier).

import {
  DEFAULT_USER_PREFERENCES,
  type AudiobookshelfAuthorsPage,
  type AudiobookshelfBookDetail,
  type AudiobookshelfBooksPage,
  type AudiobookshelfLibraryBook,
  type AudiobookshelfSeriesPage,
  type UserPreferences,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const t = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values);
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const BOOK: AudiobookshelfLibraryBook = {
  id: 'li-1',
  title: 'Project Hail Mary',
  author: 'Andy Weir',
  progress: 42,
  hasCover: false,
  coverVersion: '1',
  addedAt: null,
  listenedAt: null,
  libraryId: 'lib-1',
  narrator: 'Ray Porter',
  series: null,
  sequence: null,
  durationSeconds: 16 * 3600 + 10 * 60,
  publishedYear: 2021,
  status: 'in_progress',
};
const BOOKS: AudiobookshelfBooksPage = {
  items: [
    BOOK,
    {
      ...BOOK,
      id: 'li-2',
      title: 'The Final Empire',
      author: 'Brandon Sanderson',
      series: 'Mistborn #1',
      status: 'finished',
      progress: 100,
    },
  ],
  total: 2,
  page: 1,
  perPage: 48,
};
const AUTHORS: AudiobookshelfAuthorsPage = {
  items: [{ id: 'au-1', name: 'Andy Weir', books: 2, hasImage: true, imageVersion: '5' }],
  total: 1,
  page: 1,
  perPage: 48,
};
const SERIES: AudiobookshelfSeriesPage = {
  items: [
    {
      id: 'se-1',
      name: 'Mistborn',
      authors: ['Brandon Sanderson'],
      books: 2,
      finishedCount: 1,
      inProgressCount: 0,
      coverBookId: 'li-2',
    },
  ],
  total: 1,
  page: 1,
  perPage: 48,
};
const DETAIL: AudiobookshelfBookDetail = {
  id: 'li-2',
  title: 'The Final Empire',
  subtitle: null,
  description: 'Ash falls from the sky.',
  authors: [{ id: 'au-2', name: 'Brandon Sanderson' }],
  narrators: ['Michael Kramer'],
  series: [{ id: 'se-1', name: 'Mistborn', sequence: '1' }],
  libraryId: 'lib-1',
  libraryName: 'Audiobooks',
  durationSeconds: 24 * 3600,
  sizeBytes: 1_000_000_000,
  audioFiles: 1,
  formats: ['m4b'],
  chapters: [
    { start: 0, end: 600, title: 'Prologue' },
    { start: 600, end: 4000, title: '' },
  ],
  publishedYear: 2006,
  publisher: 'Macmillan Audio',
  language: 'English',
  isbn: null,
  asin: 'B002UZMLXM',
  genres: ['Fantasy'],
  tags: [],
  explicit: false,
  abridged: false,
  hasCover: false,
  coverVersion: '1',
  squareCover: true,
  addedAt: null,
  status: 'in_progress',
  progress: 30,
  currentTime: 3723,
  startedAt: '2026-11-01T10:00:00.000Z',
  finishedAt: null,
  listenedAt: '2026-11-02T10:00:00.000Z',
};

const services = {
  states: { audiobookshelf: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};

async function mount(path: string, prefs: Partial<UserPreferences> = {}) {
  const { calls } = fakeFetch({
    'GET /api/livres/audiobookshelf': () => ({ body: BOOKS }),
    'GET /api/livres/audiobookshelf/bibliotheques': () => ({
      body: {
        libraries: [
          { id: 'lib-1', name: 'Audiobooks', books: 2, durationSeconds: 7200, sizeBytes: 1 },
        ],
      },
    }),
    'GET /api/livres/audiobookshelf/ecoute': () => ({
      body: { listening: [BOOK], continueSeries: [] },
    }),
    'GET /api/livres/audiobookshelf/auteurs': () => ({ body: AUTHORS }),
    'GET /api/livres/audiobookshelf/series': () => ({ body: SERIES }),
    'GET /api/livres/audiobookshelf/li-2': () => ({ body: DETAIL }),
  });
  const app = await mountApp(
    path,
    bootstrapOf({
      user: ADMIN,
      services,
      userPreferences: { ...DEFAULT_USER_PREFERENCES, ...prefs },
    }),
  );
  mounted.push(app.wrapper);
  await settle();
  return { ...app, calls };
}

describe('onglet Livres', () => {
  it('grille par défaut, résumé des bibliothèques ; un livre ouvre sa fiche', async () => {
    const { wrapper, router } = await mount('/livres/audiobookshelf');
    const content = wrapper.get('[data-test="audiobookshelf-content"]');
    expect(content.attributes('data-view')).toBe('grid');
    expect(wrapper.findAll('[data-test="audiobookshelf-book-card"]')).toHaveLength(2);
    expect(wrapper.get('[data-test="audiobookshelf-summary"]').text()).toContain(
      t('books.audiobookshelf.books_count', { count: 2 }),
    );
    await wrapper
      .findAll('[data-test="audiobookshelf-book-card"]')[1]
      ?.get('.poster-card__hit')
      .trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('audiobookshelf-book');
    expect(router.currentRoute.value.params.id).toBe('li-2');
  });

  it('préférence « étendu » : narrateur, série et état d’écoute', async () => {
    const { wrapper } = await mount('/livres/audiobookshelf', { audiobookshelfView: 'extended' });
    const rows = wrapper.findAll('[data-test="audiobookshelf-book-row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.text()).toContain(t('books.book.narrator', { name: 'Ray Porter' }));
    expect(rows[0]?.text()).toContain('42 %');
    expect(rows[1]?.text()).toContain('Mistborn #1');
    expect(rows[1]?.text()).toContain(t('books.audiobookshelf.status.finished'));
  });

  it('les critères de l’URL partent vers l’API', async () => {
    const { calls } = await mount('/livres/audiobookshelf?status=finished&sort=title&q=empire', {
      audiobookshelfView: 'table',
    });
    const books = calls.find((call) => call.url.startsWith('/api/livres/audiobookshelf?'));
    expect(books?.url).toBe('/api/livres/audiobookshelf?q=empire&status=finished&sort=title');
  });
});

describe('autres onglets', () => {
  it('Écoute : rayon des écoutes en cours, rayon vide masqué', async () => {
    const { wrapper } = await mount('/livres/audiobookshelf/ecoute');
    expect(wrapper.find('[data-test="listening-shelf-listening"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="listening-shelf-continue-series"]').exists()).toBe(false);
  });

  it('Auteurs : portrait proxifié ; Séries : livres terminés', async () => {
    const authors = await mount('/livres/audiobookshelf/auteurs');
    const card = authors.wrapper.get('[data-test="audiobookshelf-author-card"]');
    expect(card.text()).toContain('Andy Weir');
    expect(card.html()).toContain('api/audiobookshelf/authors/au-1/image?t=5');
    authors.wrapper.unmount();
    const { wrapper } = await mount('/livres/audiobookshelf/series', {
      audiobookshelfView: 'table',
    });
    expect(wrapper.get('[data-test="audiobookshelf-series-table-row"]').text()).toContain(
      t('books.audiobookshelf.series.finished_count', { finished: 1, total: 2 }),
    );
  });
});

describe('fiche d’un livre', () => {
  it('chapitres, position, liens vers l’auteur et la série', async () => {
    const { wrapper } = await mount('/livres/audiobookshelf/li-2');
    expect(wrapper.get('[data-test="audiobookshelf-book-title"]').text()).toBe('The Final Empire');
    expect(wrapper.get('[data-test="audiobookshelf-book-author"]').attributes('href')).toContain(
      'livres/audiobookshelf/auteurs/au-2',
    );
    expect(wrapper.get('[data-test="audiobookshelf-book-series"]').text()).toContain('Mistborn');
    const chapters = wrapper.findAll('[data-test="audiobookshelf-chapter"]');
    expect(chapters).toHaveLength(2);
    expect(chapters[1]?.text()).toContain(t('books.audiobookshelf.book.chapter', { number: 2 }));
    expect(chapters[1]?.text()).toContain('10:00');
    expect(wrapper.get('[data-test="audiobookshelf-book-listening"]').text()).toContain(
      '1:02:03 / 24:00:00',
    );
    expect(wrapper.get('[data-test="audiobookshelf-book-info"]').text()).toContain('B002UZMLXM');
  });
});
