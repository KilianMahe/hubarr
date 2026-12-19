// SPDX-License-Identifier: AGPL-3.0-or-later
// Fiche d'une série BookOrbit (#625) : une série mixte sépare ses livres et
// ses livres audio en deux cartes (lus de chaque type) ; une série d'un seul
// type garde la carte unique « Livres de la série ».

import type { BookorbitLibraryBook, BookorbitSeries } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

function book(overrides: Partial<BookorbitLibraryBook> = {}): BookorbitLibraryBook {
  return {
    id: 1,
    title: 'Book',
    authors: ['Mary Shelley'],
    format: 'epub',
    kind: 'ebook',
    progress: null,
    hasCover: false,
    coverVersion: '1',
    addedAt: null,
    readAt: null,
    libraryId: 1,
    seriesId: 1,
    seriesName: 'Gothic Tales',
    seriesIndex: '1',
    readStatus: null,
    publishedYear: null,
    ...overrides,
  };
}

const EBOOK_1 = book({ id: 7, title: 'Frankenstein', readStatus: 'read' });
const EBOOK_2 = book({ id: 11, title: 'Dracula', seriesIndex: '2' });
const AUDIOBOOK = book({
  id: 2,
  title: 'Happy Prince',
  format: 'm4b',
  kind: 'audiobook',
  libraryId: 2,
  seriesIndex: '3',
});

function seriesOf(books: BookorbitLibraryBook[], total = books.length): BookorbitSeries {
  return {
    id: 1,
    name: 'Gothic Tales',
    authors: ['Mary Shelley'],
    readCount: books.filter((entry) => entry.readStatus === 'read').length,
    total,
    books,
  };
}

async function mountSeries(series: BookorbitSeries) {
  fakeFetch({ 'GET /api/livres/bookorbit/series/1': () => ({ body: series }) });
  const { wrapper } = await mountApp(
    '/livres/bookorbit/series/1',
    bootstrapOf({
      user: ADMIN,
      services: {
        states: { bookorbit: { configured: true, disabled: false } },
        instances: { radarr: [], sonarr: [] },
        sidebar: {},
      },
    }),
  );
  await settle();
  return wrapper;
}

const titles = (wrapper: Awaited<ReturnType<typeof mountSeries>>, test: string) =>
  wrapper
    .get(`[data-test="${test}"]`)
    .findAll('[data-test="bookorbit-book-row"]')
    .map((row) => row.text());

describe('fiche d’une série BookOrbit', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('série mixte : livres puis livres audio, chacun dans l’ordre et avec ses lus', async () => {
    const wrapper = await mountSeries(seriesOf([EBOOK_1, EBOOK_2, AUDIOBOOK]));
    expect(wrapper.find('[data-test="bookorbit-series-books"]').exists()).toBe(false);

    const ebooks = wrapper.get('[data-test="bookorbit-series-ebooks"]');
    expect(ebooks.text()).toContain('Books');
    expect(titles(wrapper, 'bookorbit-series-ebooks')).toEqual([
      expect.stringContaining('Frankenstein'),
      expect.stringContaining('Dracula'),
    ]);
    expect(ebooks.get('[data-test="bookorbit-series-section-read"]').text()).toBe('1 of 2 read');

    const audiobooks = wrapper.get('[data-test="bookorbit-series-audiobooks"]');
    expect(audiobooks.text()).toContain('Audiobooks');
    expect(titles(wrapper, 'bookorbit-series-audiobooks')).toEqual([
      expect.stringContaining('Happy Prince'),
    ]);
    expect(audiobooks.get('[data-test="bookorbit-series-section-read"]').text()).toBe(
      '0 of 1 read',
    );

    // Le bandeau garde le compte de toute la série.
    expect(wrapper.get('[data-test="bookorbit-series-detail"]').text()).toContain('1 of 3 read');
    wrapper.unmount();
  });

  it('série d’un seul type : carte unique, sans compte par type', async () => {
    const wrapper = await mountSeries(seriesOf([EBOOK_1, EBOOK_2]));
    expect(titles(wrapper, 'bookorbit-series-books')).toHaveLength(2);
    expect(wrapper.find('[data-test="bookorbit-series-ebooks"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="bookorbit-series-audiobooks"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="bookorbit-series-section-read"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('série mixte incomplète : pas de compte par type, mention sous la dernière carte', async () => {
    const wrapper = await mountSeries(seriesOf([EBOOK_1, EBOOK_2, AUDIOBOOK], 150));
    expect(wrapper.find('[data-test="bookorbit-series-section-read"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="bookorbit-series-audiobooks"]').text()).toContain('150');
    expect(wrapper.get('[data-test="bookorbit-series-ebooks"]').text()).not.toContain('150');
    wrapper.unmount();
  });
});
