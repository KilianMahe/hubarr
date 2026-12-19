// SPDX-License-Identifier: AGPL-3.0-or-later
// Modes d'affichage des bibliothèques de livres (#558) : options et mode
// d'ouverture ; pages Livres de Chaptarr et de BookOrbit montées (préférence
// du compte, `auto` en grille sur mobile aussi, passage en mur, étendu et
// tableau) ; onglets Auteurs et Séries des deux services, sur la même
// préférence ; filtre par type des séries BookOrbit (#626).

import {
  DEFAULT_USER_PREFERENCES,
  type Book,
  type BookAuthor,
  type BookSeries,
  type BookorbitAuthorsPage,
  type BookorbitSeriesPage,
  type BookLibraryResponse,
  type BookorbitBooksPage,
  type BookorbitLibraryBook,
  type UserPreferences,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { bookViewOptions, initialBookViewMode } from '../src/features/books/view-modes';
import {
  ADMIN,
  WIDE_DESKTOP_WIDTH,
  bootstrapOf,
  fakeFetch,
  mountApp,
  setViewportWidth,
  settle,
} from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const t = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values);
const mounted: VueWrapper[] = [];
afterEach(() => {
  setViewportWidth(WIDE_DESKTOP_WIDTH);
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('fonctions pures', () => {
  it('quatre modes nommés, sans étagère', () => {
    const options = bookViewOptions((key) => key);
    expect(options.map((option) => option.value)).toEqual(['grid', 'wall', 'extended', 'table']);
    expect(options[1]?.label).toBe('books.view.wall');
  });

  it('préférence du compte, sinon le mode `auto` de la page', () => {
    expect(initialBookViewMode('table', 'grid')).toBe('table');
    expect(initialBookViewMode('auto', 'extended')).toBe('extended');
  });
});

const BOOK: Book = {
  id: 1,
  authorId: 3,
  authorName: 'Maëlle Kerbrat',
  title: 'La Lanterne',
  seriesTitle: null,
  disambiguation: null,
  overview: null,
  mediaType: 'audiobook',
  monitored: true,
  releaseDate: '2024-03-01T00:00:00Z',
  added: '2024-03-02T00:00:00Z',
  genres: [],
  pageCount: 0,
  durationMinutes: 545,
  narrator: null,
  cover: null,
  foreignBookId: null,
  bookFileCount: 1,
  sizeOnDisk: 350_000_000,
  grabbed: false,
};
const CHAPTARR: BookLibraryResponse = {
  items: [BOOK, { ...BOOK, id: 2, title: 'Le Phare', mediaType: 'ebook', bookFileCount: 0 }],
  total: 2,
  libraryTotal: 2,
  page: 1,
  perPage: 50,
  stats: { books: 2, ebooks: 1, audiobooks: 1, monitored: 2, downloaded: 1, sizeOnDisk: 1 },
};

const ORBIT_BOOK: BookorbitLibraryBook = {
  id: 10,
  title: 'Les Glaciers',
  authors: ['Aurélien Bois'],
  format: 'epub',
  kind: 'ebook',
  progress: 42,
  hasCover: false,
  coverVersion: '1',
  addedAt: null,
  readAt: null,
  libraryId: 1,
  seriesId: 4,
  seriesName: 'Le Nord',
  seriesIndex: '2',
  readStatus: 'reading',
  publishedYear: 2021,
};
const BOOKORBIT: BookorbitBooksPage = {
  items: [ORBIT_BOOK, { ...ORBIT_BOOK, id: 11, title: 'La Banquise', readStatus: null }],
  total: 2,
  page: 1,
  perPage: 50,
};

const services = {
  states: {
    chaptarr: { configured: true, disabled: false },
    bookorbit: { configured: true, disabled: false },
  },
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};

const AUTHOR: BookAuthor = {
  id: 3,
  name: 'Adèle Marronnier',
  sortName: 'Marronnier, Adèle',
  disambiguation: null,
  status: 'continuing',
  ebookMonitored: true,
  audiobookMonitored: null,
  overview: null,
  genres: [],
  path: null,
  poster: null,
  foreignAuthorId: null,
  added: null,
  bookCount: 4,
  bookFileCount: 3,
  sizeOnDisk: 1,
  links: [],
};
const SERIES: BookSeries = {
  id: 5,
  title: 'Les Marées',
  description: null,
  mediaType: 'audiobook',
  foreignSeriesId: null,
  bookCount: 2,
  bookFileCount: 2,
  workCount: 3,
  cover: null,
};
const ORBIT_AUTHORS: BookorbitAuthorsPage = {
  items: [{ id: 7, name: 'Aurélien Bois', books: 6, hasImage: false, coverBookId: null }],
  total: 1,
  page: 1,
  perPage: 48,
};
const ORBIT_SERIES: BookorbitSeriesPage = {
  items: [
    {
      id: 4,
      name: 'Le Nord',
      authors: ['Aurélien Bois'],
      books: 4,
      readCount: 1,
      readingCount: 1,
      coverBookId: null,
    },
  ],
  total: 1,
  page: 1,
  perPage: 48,
};

async function mount(path: string, prefs: Partial<UserPreferences> = {}) {
  const { calls } = fakeFetch({
    'GET /api/livres/auteurs': () => ({ body: { items: [AUTHOR] } }),
    'GET /api/livres/series': () => ({ body: { items: [SERIES] } }),
    'GET /api/livres/bookorbit/auteurs': () => ({ body: ORBIT_AUTHORS }),
    'GET /api/livres/bookorbit/series': () => ({ body: ORBIT_SERIES }),
    'GET /api/livres': () => ({ body: CHAPTARR }),
    'GET /api/livres/bookorbit': () => ({ body: BOOKORBIT }),
    'GET /api/livres/bookorbit/bibliotheques': () => ({ body: { libraries: [] } }),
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

const view = (wrapper: VueWrapper, prefix: string) =>
  wrapper.get(`[data-test="${prefix}-content"]`).attributes('data-view');

describe('page Livres de Chaptarr', () => {
  it('auto : grille, mobile compris ; puis mur, étendu et tableau', async () => {
    setViewportWidth(390);
    const { wrapper } = await mount('/livres');
    expect(view(wrapper, 'books')).toBe('grid');
    setViewportWidth(WIDE_DESKTOP_WIDTH);
    await settle();
    await wrapper.get('[data-test="view-wall"]').trigger('click');
    await settle();
    expect(wrapper.find('.hb-library-grid--wall').exists()).toBe(true);
    await wrapper.get('[data-test="view-extended"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="book-row"]')).toHaveLength(2);
    expect(wrapper.get('[data-test="book-row"]').text()).toContain('Maëlle Kerbrat');
    await wrapper.get('[data-test="view-table"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="book-table-row"]')).toHaveLength(2);
  });

  it('préférence du compte appliquée à l’ouverture ; une ligne ouvre la fiche', async () => {
    const { wrapper, router } = await mount('/livres', { chaptarrView: 'table' });
    expect(view(wrapper, 'books')).toBe('table');
    await wrapper.findAll('[data-test="book-table-row"]')[1]?.trigger('click');
    await settle();
    expect(router.currentRoute.value.params.id).toBe('2');
  });
});

describe('onglet Livres de BookOrbit', () => {
  it('auto : grille ; préférence « étendu » : lignes avec série et avancement', async () => {
    const grid = await mount('/livres/bookorbit');
    expect(view(grid.wrapper, 'bookorbit')).toBe('grid');
    grid.wrapper.unmount();
    const { wrapper } = await mount('/livres/bookorbit', { bookorbitView: 'extended' });
    const rows = wrapper.findAll('[data-test="bookorbit-book-row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.text()).toContain('Le Nord #2');
    expect(rows[0]?.text()).toContain('42 %');
  });

  it('tableau : un clic ouvre la fiche du livre', async () => {
    const { wrapper, router } = await mount('/livres/bookorbit', { bookorbitView: 'table' });
    const rows = wrapper.findAll('[data-test="bookorbit-table-row"]');
    expect(rows).toHaveLength(2);
    await rows[0]?.trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('bookorbit-book');
    expect(router.currentRoute.value.params.id).toBe('10');
  });
});

describe('onglets Auteurs et Séries (préférence du service)', () => {
  it('Chaptarr : auteurs en tableau, état et livres présents ; une ligne ouvre la fiche', async () => {
    const { wrapper, router } = await mount('/livres/auteurs', { chaptarrView: 'table' });
    expect(view(wrapper, 'authors')).toBe('table');
    const row = wrapper.get('[data-test="author-table-row"]');
    expect(row.text()).toContain('Adèle Marronnier');
    expect(row.text()).toContain('3/4');
    expect(row.text()).toContain(t('books.author.incomplete'));
    await row.trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('chaptarr-author');
  });

  it('Chaptarr : séries en lignes avec type de média, puis en mur', async () => {
    const { wrapper } = await mount('/livres/series', { chaptarrView: 'extended' });
    const row = wrapper.get('[data-test="series-row"]');
    expect(row.text()).toContain('Les Marées');
    expect(row.find('[data-test="book-media-audiobook"]').exists()).toBe(true);
    await wrapper.get('[data-test="view-wall"]').trigger('click');
    await settle();
    expect(wrapper.find('.hb-library-grid--wall [data-test="series-card"]').exists()).toBe(true);
  });

  it('BookOrbit : auteurs en grille par défaut ; séries en tableau avec auteurs et lus', async () => {
    const authors = await mount('/livres/bookorbit/auteurs');
    expect(view(authors.wrapper, 'bookorbit-groups')).toBe('grid');
    expect(authors.wrapper.findAll('[data-test="bookorbit-author-card"]')).toHaveLength(1);
    authors.wrapper.unmount();
    const { wrapper } = await mount('/livres/bookorbit/series', { bookorbitView: 'table' });
    const row = wrapper.get('[data-test="bookorbit-series-table-row"]');
    expect(row.text()).toContain('Aurélien Bois');
    expect(row.text()).toContain(t('books.bookorbit.series.read_count', { read: 1, total: 4 }));
  });

  it('BookOrbit : séries filtrées par type en puces, dans l’URL et l’API (#626) ; pas sur les auteurs', async () => {
    // Même vue pour les deux onglets : le type suit l'onglet affiché.
    const { wrapper, router, calls } = await mount('/livres/bookorbit/auteurs');
    expect(wrapper.find('[data-test="bookorbit-series-kind-all"]').exists()).toBe(false);
    await router.push('/livres/bookorbit/series?sort=books&page=2');
    await settle();
    const all = wrapper.get('[data-test="bookorbit-series-kind-all"]');
    expect(all.attributes('aria-pressed')).toBe('true');
    expect(all.text()).toBe(t('books.media_filter.all'));
    await wrapper.get('[data-test="bookorbit-series-kind-audiobook"]').trigger('click');
    await settle();
    // Le type garde le tri et revient à la première page.
    expect(router.currentRoute.value.query).toEqual({ kind: 'audiobook', sort: 'books' });
    expect(calls.at(-1)?.url).toBe('/api/livres/bookorbit/series?kind=audiobook&sort=books');
    expect(
      wrapper.get('[data-test="bookorbit-series-kind-audiobook"]').attributes('aria-pressed'),
    ).toBe('true');
  });
});
