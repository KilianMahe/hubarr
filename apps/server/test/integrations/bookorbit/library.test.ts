// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages BookOrbit de Livres (#508) : traduction des filtres en `BookQuery`,
// cartes avec série et statut, fiche d'un livre (chemins du serveur écartés,
// résumé en texte brut, avancement), séries et auteurs, listes des onglets
// Auteurs et Séries.

import { bookorbitBooksQuerySchema, bookorbitGroupsQuerySchema } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  bookQueryOf,
  htmlToText,
  libraryNames,
  groupsParamsOf,
  normalizeAuthor,
  normalizeAuthorsPage,
  normalizeBookDetail,
  normalizeBooksPage,
  normalizeLibraryBook,
  normalizeSeries,
  normalizeSeriesPage,
  progressFrom,
} from '../../../src/integrations/bookorbit/library';

const query = (input: Record<string, unknown> = {}) => bookorbitBooksQuerySchema.parse(input);

describe('bookQueryOf', () => {
  it('par défaut : derniers ajouts, première page, livres présents seulement', () => {
    expect(bookQueryOf(query())).toEqual({
      filter: {
        type: 'group',
        join: 'AND',
        rules: [{ type: 'rule', field: 'fileAvailability', operator: 'isPresent' }],
      },
      sort: [{ field: 'addedAt', dir: 'desc' }],
      pagination: { page: 0, size: 48 },
    });
  });

  it('recherche, type, page (BookOrbit compte à partir de 0)', () => {
    const body = bookQueryOf(query({ q: ' austen ', kind: 'audiobook', page: '3' }));
    expect(body).toMatchObject({ q: 'austen', pagination: { page: 2, size: 48 } });
    expect(body.filter).toEqual({
      type: 'group',
      join: 'AND',
      rules: [
        { type: 'rule', field: 'fileAvailability', operator: 'isPresent' },
        {
          type: 'rule',
          field: 'format',
          operator: 'includesAny',
          value: ['m4b', 'mp3', 'm4a', 'opus', 'ogg', 'flac'],
        },
      ],
    });
    expect(bookQueryOf(query({ kind: 'ebook' })).filter).toMatchObject({
      rules: [{ field: 'fileAvailability' }, { field: 'format', operator: 'excludesAll' }],
    });
  });

  it('états de lecture : statut posé et progression', () => {
    const rules = (status: string) =>
      (bookQueryOf(query({ status })).filter as { rules: unknown[] }).rules.slice(1);
    expect(rules('all')).toEqual([]);
    expect(rules('finished')).toEqual([
      { type: 'rule', field: 'readStatus', operator: 'includesAny', value: ['read', 'skimmed'] },
    ]);
    expect(rules('want_to_read')).toEqual([
      { type: 'rule', field: 'readStatus', operator: 'includesAny', value: ['want_to_read'] },
    ]);
    expect(rules('reading')).toEqual([
      {
        type: 'group',
        join: 'OR',
        rules: [
          { type: 'rule', field: 'readProgress', operator: 'isInProgress' },
          {
            type: 'rule',
            field: 'readStatus',
            operator: 'includesAny',
            value: ['reading', 'rereading'],
          },
        ],
      },
    ]);
    // « Non lu » exclut un livre marqué lu à la main, sans progression.
    expect(rules('unread')).toMatchObject([
      { field: 'readProgress', operator: 'isUnread' },
      { field: 'readStatus', operator: 'excludesAll' },
    ]);
  });

  it('tris', () => {
    expect(bookQueryOf(query({ sort: 'title' })).sort).toEqual([{ field: 'title', dir: 'asc' }]);
    expect(bookQueryOf(query({ sort: 'last_read' })).sort).toEqual([
      { field: 'lastReadAt', dir: 'desc' },
      { field: 'title', dir: 'asc' },
    ]);
  });

  it('critères invalides refusés par le schéma', () => {
    expect(bookorbitBooksQuerySchema.safeParse({ kind: 'comic' }).success).toBe(false);
    expect(bookorbitBooksQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(bookorbitBooksQuerySchema.safeParse({ q: 'x'.repeat(201) }).success).toBe(false);
  });
});

const card = (overrides: Record<string, unknown> = {}) => ({
  id: 11,
  libraryId: 1,
  status: 'present',
  title: 'Dracula',
  authors: ['Bram Stoker'],
  files: [{ id: 3, format: 'epub', role: 'primary', sizeBytes: 1000 }],
  seriesId: 1,
  seriesName: 'Gothic Tales',
  seriesIndex: '2',
  publishedYear: 1897,
  readingProgress: null,
  readStatus: { status: 'want_to_read', source: 'manual', updatedAt: '2026-12-09T10:00:00Z' },
  addedAt: '2026-12-11T09:41:55.904Z',
  coverVersion: 'ebook:x',
  hasCover: true,
  ...overrides,
});

describe('cartes et pages', () => {
  it('carte : série, statut, année, bibliothèque', () => {
    expect(normalizeLibraryBook(card())).toMatchObject({
      id: 11,
      kind: 'ebook',
      libraryId: 1,
      seriesId: 1,
      seriesName: 'Gothic Tales',
      seriesIndex: '2',
      readStatus: 'want_to_read',
      publishedYear: 1897,
    });
    expect(
      normalizeLibraryBook(card({ seriesIndex: 2.5, readStatus: { status: 'odd' } })),
    ).toMatchObject({
      seriesIndex: '2.5',
      readStatus: null,
    });
    expect(normalizeLibraryBook(card({ status: 'missing' }))).toBeNull();
  });

  it('page : livres disparus écartés, page de Hubarr', () => {
    const page = normalizeBooksPage(
      { items: [card(), card({ id: 3, status: 'missing' })], total: 2, page: 0, size: 48 },
      '/books/query',
      1,
    );
    expect(page).toMatchObject({ total: 2, page: 1, perPage: 48 });
    expect(page.items.map((book) => book.id)).toEqual([11]);
    expect(() => normalizeBooksPage({ books: [] }, '/books/query', 1)).toThrow();
  });

  it('bibliothèques : identifiant et nom', () => {
    expect(libraryNames([{ id: 2, name: 'Audiobooks' }, { id: 1 }, 'x'], '/libraries')).toEqual([
      { id: 2, name: 'Audiobooks' },
      { id: 1, name: '#1' },
    ]);
  });
});

describe('fiche d’un livre', () => {
  const detail = {
    id: 2,
    libraryId: 2,
    libraryName: 'Audiobooks',
    status: 'present',
    folderPath: '/books/audio/2',
    title: 'Happy Prince',
    description: '<p>Five <i>fairy</i> tales &amp; more.</p><p>Second</p>',
    authors: [{ id: 7, name: 'Oscar Wilde', sortName: null }],
    seriesId: null,
    seriesName: null,
    files: [
      {
        id: 6,
        format: 'MP3',
        role: 'primary',
        sizeBytes: 1000,
        absolutePath: '/books/audio/2/01.mp3',
        durationSeconds: 60,
      },
      {
        id: 7,
        format: 'mp3',
        role: 'content',
        sizeBytes: 500,
        absolutePath: '/books/audio/2/02.mp3',
        durationSeconds: 30,
      },
    ],
    covers: { ebook: null, audio: null },
    coverSource: null,
    coverAspectRatio: '1/1',
    coverVersion: 'legacy:x',
    isbn10: '0140000000',
    genres: ['Audiobook', ''],
    readStatus: { status: 'reading', startedAt: '2026-12-08T00:00:00Z', finishedAt: null },
    audioMetadata: { narrators: [{ id: 1, name: 'Mil Nicholson' }], durationSeconds: null },
  };

  it('livre audio : narrateurs, durée des fichiers, formats ; aucun chemin du serveur', () => {
    const book = normalizeBookDetail(detail, 31.2, '/books/2');
    expect(book).toMatchObject({
      id: 2,
      kind: 'audiobook',
      format: 'mp3',
      formats: ['mp3'],
      fileCount: 2,
      sizeBytes: 1500,
      durationSeconds: 90,
      narrators: ['Mil Nicholson'],
      authors: [{ id: 7, name: 'Oscar Wilde' }],
      series: null,
      libraryName: 'Audiobooks',
      isbn: '0140000000',
      genres: ['Audiobook'],
      hasCover: false,
      squareCover: true,
      readStatus: 'reading',
      progress: 31.2,
      description: 'Five fairy tales & more.\n\nSecond',
    });
    expect(JSON.stringify(book)).not.toContain('/books/audio');
  });

  it('couverture extraite et série', () => {
    const book = normalizeBookDetail(
      {
        ...detail,
        seriesId: 1,
        seriesName: 'Gothic Tales',
        seriesIndex: '2',
        covers: { ebook: { source: 'extracted' }, audio: null },
      },
      null,
      '/books/2',
    );
    expect(book).toMatchObject({
      hasCover: true,
      series: { id: 1, name: 'Gothic Tales', index: '2' },
    });
    expect(() => normalizeBookDetail({ title: 'x' }, null, '/books/2')).toThrow();
  });

  it('avancement : écoute, sinon le fichier le plus avancé', () => {
    expect(progressFrom({ percentage: 60 }, [])).toBe(60);
    expect(progressFrom(null, [{ percentage: 12 }, { percentage: 35 }])).toBe(35);
    expect(progressFrom(null, [])).toBeNull();
    expect(progressFrom(null, { nope: true })).toBeNull();
  });

  it('résumé HTML en texte brut', () => {
    expect(htmlToText('Line<br/>next &lt;3 &quot;ok&quot; &#39;s')).toBe('Line\nnext <3 "ok" \'s');
    expect(htmlToText('<p> </p>')).toBeNull();
    expect(htmlToText(null)).toBeNull();
  });
});

describe('séries et auteurs', () => {
  it('série : nom et lecteurs de `seriesInfo`, total complet', () => {
    expect(
      normalizeSeries(
        {
          items: [card({ id: 7 }), card()],
          total: 120,
          seriesInfo: {
            name: 'Gothic Tales',
            readCount: 1,
            authors: ['Mary Shelley', 'Bram Stoker'],
          },
        },
        1,
        '/series/1/books',
      ),
    ).toMatchObject({
      id: 1,
      name: 'Gothic Tales',
      readCount: 1,
      total: 120,
      authors: ['Mary Shelley', 'Bram Stoker'],
    });
    expect(normalizeSeries({ items: [card()] }, 1, '/series/1/books')).toMatchObject({
      name: 'Gothic Tales',
      total: 1,
    });
  });

  it('auteur : description en texte brut, livres', () => {
    expect(
      normalizeAuthor(
        { id: 2, name: 'Bram Stoker', description: '<b>Irish</b> author' },
        { items: [card()], total: 1 },
        2,
        '/authors/2',
      ),
    ).toMatchObject({
      name: 'Bram Stoker',
      description: 'Irish author',
      hasImage: false,
      total: 1,
      books: [{ id: 11 }],
    });
    expect(() => normalizeAuthor({ name: 'x' }, { nope: [] }, 2, '/authors/2')).toThrow();
  });
});

describe('listes d’auteurs et de séries', () => {
  const groups = (input: Record<string, unknown> = {}) => bookorbitGroupsQuerySchema.parse(input);

  it('paramètres : tri et sens, page à partir de 0, recherche seulement si posée', () => {
    expect(groupsParamsOf(groups())).toEqual({ sort: 'name', order: 'asc', page: '0', size: '48' });
    expect(groupsParamsOf(groups({ q: ' poe ', sort: 'added', page: '3' }))).toEqual({
      q: 'poe',
      sort: 'lastAddedAt',
      order: 'desc',
      page: '2',
      size: '48',
    });
  });

  it('auteurs : portrait d’après `imageUrl`, entrées sans identifiant écartées', () => {
    expect(
      normalizeAuthorsPage(
        {
          items: [
            { id: 1, name: 'Poe', bookCount: 3, imageUrl: '/x', coverBookId: 4 },
            { id: 2, name: 'Woolf' },
            { name: 'sans identifiant' },
          ],
          total: 2,
        },
        '/authors',
        1,
      ),
    ).toEqual({
      items: [
        { id: 1, name: 'Poe', books: 3, hasImage: true, coverBookId: 4 },
        { id: 2, name: 'Woolf', books: 0, hasImage: false, coverBookId: null },
      ],
      total: 2,
      page: 1,
      perPage: 48,
    });
    expect(() => normalizeAuthorsPage({ nope: [] }, '/authors', 1)).toThrow();
  });

  it('séries : première couverture, compteurs par défaut', () => {
    expect(
      normalizeSeriesPage(
        { items: [{ id: 1, name: 'Tales', coverBookIds: [7, 11], readCount: 1 }], total: 1 },
        '/series',
        1,
      ).items,
    ).toEqual([
      {
        id: 1,
        name: 'Tales',
        authors: [],
        books: 0,
        readCount: 1,
        readingCount: 0,
        coverBookId: 7,
      },
    ]);
  });
});
