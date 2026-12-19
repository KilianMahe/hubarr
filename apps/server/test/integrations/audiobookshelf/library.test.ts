// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Audiobookshelf (#618) : catalogue (livres audio seuls, état d'écoute,
// aucun chemin du serveur), recherche, filtres, tris et pages calculés par
// Hubarr, bibliothèques et leurs chiffres, rayons de l'onglet Écoute, auteurs
// comptés sur les livres audio, séries, fiches d'un livre, d'une série et
// d'un auteur.

import { audiobookshelfBooksQuerySchema, bookGroupsQuerySchema } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  authorRows,
  catalogEntries,
  filterAuthors,
  filterBooks,
  filterSeries,
  librarySummaries,
  normalizeAuthorDetail,
  normalizeBookDetail,
  normalizeSeriesDetail,
  normalizeShelves,
  seriesHeader,
  seriesRows,
  type AudiobookshelfCatalog,
} from '../../../src/integrations/audiobookshelf/library';
import { progressByItem } from '../../../src/integrations/audiobookshelf/normalize';
import { UpstreamError } from '../../../src/integrations/http';

const LIB = 'lib-a';

/** Livre au format réduit (Audiobookshelf 2.39). */
function item(
  id: string,
  title: string,
  extra: {
    author?: string;
    lf?: string;
    narrator?: string;
    series?: string;
    sequence?: string;
    addedAt?: number;
    duration?: number;
    audio?: number;
    library?: string;
    year?: string;
    prefix?: string;
  } = {},
) {
  return {
    id,
    libraryId: extra.library ?? LIB,
    path: `/audiobooks/${title}`,
    relPath: title,
    mediaType: 'book',
    addedAt: extra.addedAt ?? 1000,
    updatedAt: 2000,
    isMissing: false,
    size: 5000,
    media: {
      metadata: {
        title,
        titleIgnorePrefix: extra.prefix ?? title,
        subtitle: null,
        authorName: extra.author ?? 'Andy Weir',
        authorNameLF: extra.lf ?? 'Weir, Andy',
        narratorName: extra.narrator ?? '',
        seriesName: extra.series ?? '',
        ...(extra.sequence === undefined
          ? {}
          : { series: { id: 'ser-1', name: 'Mistborn', sequence: extra.sequence } }),
        publishedYear: extra.year ?? null,
      },
      coverPath: `/metadata/items/${id}/cover.jpg`,
      numAudioFiles: extra.audio ?? 1,
      duration: extra.duration ?? 3600,
      size: 4000,
    },
  };
}

const ME = {
  mediaProgress: [
    { libraryItemId: 'phm', progress: 0.4, currentTime: 100, lastUpdate: 9000 },
    { libraryItemId: 'martian', progress: 1, isFinished: true, lastUpdate: 8000 },
    { libraryItemId: 'empire', progress: 0.1, currentTime: 10, lastUpdate: 9500 },
  ],
};
const PROGRESS = progressByItem(ME);

const RESULTS = [
  item('phm', 'Project Hail Mary', { addedAt: 3000, duration: 58000, narrator: 'Ray Porter' }),
  item('martian', 'The Martian', { addedAt: 1000, prefix: 'Martian, The', year: '2011' }),
  item('empire', 'The Final Empire', {
    author: 'Brandon Sanderson',
    lf: 'Sanderson, Brandon',
    series: 'Mistborn #1',
    addedAt: 2000,
    duration: 90000,
    prefix: 'Final Empire, The',
  }),
  item('ebook', 'Ebook seul', { audio: 0 }),
  item('ailleurs', 'Élan', { library: 'lib-b', author: 'Émile Zola', lf: 'Zola, Émile' }),
];

function catalog(): AudiobookshelfCatalog {
  return {
    libraries: [
      { id: LIB, name: 'Livres audio', squareCovers: true },
      { id: 'lib-b', name: 'Autres', squareCovers: false },
    ],
    entries: catalogEntries({ results: RESULTS, total: RESULTS.length }, PROGRESS, '/items'),
  };
}

const books = (input: Record<string, unknown> = {}) =>
  filterBooks(catalog(), audiobookshelfBooksQuerySchema.parse(input));
const ids = (page: { items: { id: string }[] }) => page.items.map((book) => book.id);

describe('catalogue Audiobookshelf', () => {
  it('livres audio seuls, état d’écoute, aucun chemin du serveur', () => {
    const entries = catalog().entries;
    expect(entries.map((entry) => entry.book.id)).toEqual(['phm', 'martian', 'empire', 'ailleurs']);
    const [phm, martian] = entries;
    expect(phm?.book).toMatchObject({
      status: 'in_progress',
      progress: 40,
      narrator: 'Ray Porter',
      durationSeconds: 58000,
      listenedAt: new Date(9000).toISOString(),
    });
    expect(martian?.book).toMatchObject({ status: 'finished', progress: 100, publishedYear: 2011 });
    expect(JSON.stringify(entries)).not.toContain('/audiobooks');
    expect(JSON.stringify(entries)).not.toContain('/metadata');
    expect(() => catalogEntries({}, PROGRESS, '/items')).toThrow(UpstreamError);
  });

  it('bibliothèques : livres audio, durée et taille', () => {
    expect(librarySummaries(catalog())).toEqual([
      { id: LIB, name: 'Livres audio', books: 3, durationSeconds: 151600, sizeBytes: 12000 },
      { id: 'lib-b', name: 'Autres', books: 1, durationSeconds: 3600, sizeBytes: 4000 },
    ]);
  });
});

describe('onglet Livres', () => {
  it('trie par ajout par défaut, découpe en pages', () => {
    const page = books();
    expect(ids(page)).toEqual(['phm', 'empire', 'ailleurs', 'martian']);
    expect(page).toMatchObject({ total: 4, page: 1, perPage: 48 });
    expect(books({ page: '2' }).items).toEqual([]);
  });

  it('cherche dans le titre, les auteurs, les narrateurs et la série, sans accents', () => {
    expect(ids(books({ q: 'porter' }))).toEqual(['phm']);
    expect(ids(books({ q: 'mistborn' }))).toEqual(['empire']);
    expect(ids(books({ q: 'emile' }))).toEqual(['ailleurs']);
    expect(ids(books({ q: 'ELAN' }))).toEqual(['ailleurs']);
  });

  it('filtre par bibliothèque et par état d’écoute', () => {
    expect(ids(books({ library: 'lib-b' }))).toEqual(['ailleurs']);
    expect(ids(books({ status: 'in_progress' }))).toEqual(['phm', 'empire']);
    expect(ids(books({ status: 'finished' }))).toEqual(['martian']);
    expect(ids(books({ status: 'not_started' }))).toEqual(['ailleurs']);
  });

  it('tris : titre sans article, auteur, durée, dernière écoute', () => {
    expect(ids(books({ sort: 'title' }))).toEqual(['ailleurs', 'empire', 'martian', 'phm']);
    expect(ids(books({ sort: 'author' }))).toEqual(['empire', 'martian', 'phm', 'ailleurs']);
    expect(ids(books({ sort: 'duration' }))).toEqual(['empire', 'phm', 'ailleurs', 'martian']);
    expect(ids(books({ sort: 'last_listened' }))).toEqual(['empire', 'phm', 'martian', 'ailleurs']);
  });
});

describe('onglet Écoute', () => {
  it('écoutes en cours, la plus récente d’abord, et suite des séries', () => {
    const shelves = normalizeShelves(
      [
        [
          { id: 'continue-listening', entities: [RESULTS[0], RESULTS[3]] },
          { id: 'continue-series', entities: [item('well', 'The Well of Ascension')] },
          { id: 'recently-added', entities: [RESULTS[1]] },
        ],
        [{ id: 'continue-listening', entities: [RESULTS[2]] }],
      ],
      PROGRESS,
      '/personalized',
    );
    expect(shelves.listening.map((book) => book.id)).toEqual(['empire', 'phm']);
    expect(shelves.continueSeries.map((book) => book.id)).toEqual(['well']);
    expect(() => normalizeShelves([{}], PROGRESS, '/p')).toThrow(UpstreamError);
  });
});

describe('onglets Auteurs et Séries', () => {
  const groups = (input: Record<string, unknown> = {}) => bookGroupsQuerySchema.parse(input);
  const rows = () =>
    authorRows(
      [
        {
          libraryId: LIB,
          raw: {
            authors: [
              {
                id: 'a1',
                name: 'Andy Weir',
                imagePath: '/metadata/a1.jpg',
                addedAt: 1,
                updatedAt: 7,
              },
              { id: 'a2', name: 'Brandon Sanderson', imagePath: null, addedAt: 3 },
              { id: 'a3', name: 'Ebook Only', addedAt: 4 },
            ],
          },
        },
        { libraryId: 'lib-b', raw: { authors: [{ id: 'a4', name: 'Émile Zola', addedAt: 2 }] } },
      ],
      catalog(),
      '/authors',
    );

  it('auteurs comptés sur les livres audio, sans chemin du portrait', () => {
    const page = filterAuthors(rows(), groups());
    expect(page.items).toEqual([
      { id: 'a1', name: 'Andy Weir', books: 2, hasImage: true, imageVersion: '7' },
      { id: 'a2', name: 'Brandon Sanderson', books: 1, hasImage: false, imageVersion: '' },
      { id: 'a4', name: 'Émile Zola', books: 1, hasImage: false, imageVersion: '' },
    ]);
    expect(filterAuthors(rows(), groups({ q: 'zola' })).items.map((a) => a.id)).toEqual(['a4']);
    expect(filterAuthors(rows(), groups({ sort: 'added' })).items.map((a) => a.id)).toEqual([
      'a2',
      'a4',
      'a1',
    ]);
    expect(filterAuthors(rows(), groups({ sort: 'books' })).items[0]?.id).toBe('a1');
    expect(() => authorRows([{ libraryId: LIB, raw: [] }], catalog(), '/a')).toThrow(UpstreamError);
  });

  it('séries : livres audio, terminés, en cours, couverture du premier tome', () => {
    const raw = {
      total: 2,
      results: [
        {
          id: 'ser-1',
          name: 'Mistborn',
          addedAt: 5,
          books: [
            RESULTS[2],
            item('well', 'The Well of Ascension', { author: 'Brandon Sanderson' }),
          ],
        },
        { id: 'ser-2', name: 'Ebooks', addedAt: 6, books: [RESULTS[3]] },
      ],
    };
    const series = seriesRows(raw, PROGRESS, '/series');
    expect(filterSeries(series, groups()).items).toEqual([
      {
        id: 'ser-1',
        name: 'Mistborn',
        authors: ['Brandon Sanderson'],
        books: 2,
        finishedCount: 0,
        inProgressCount: 1,
        coverBookId: 'empire',
      },
    ]);
    expect(filterSeries(series, groups({ q: 'nope' })).total).toBe(0);
  });
});

describe('fiches', () => {
  it('livre : métadonnées, chapitres, formats, progression, aucun chemin', () => {
    const raw = {
      ...item('phm', 'Project Hail Mary', { narrator: 'Ray Porter' }),
      size: 22585,
      userMediaProgress: {
        progress: 0.25,
        currentTime: 900,
        isFinished: false,
        startedAt: 1000,
        lastUpdate: 9000,
        finishedAt: null,
      },
      media: {
        ...item('phm', 'Project Hail Mary').media,
        metadata: {
          title: 'Project Hail Mary',
          subtitle: 'A Novel',
          authors: [{ id: 'a1', name: 'Andy Weir' }],
          narrators: ['Ray Porter'],
          series: [{ id: 'ser-9', name: 'Hail', sequence: '1' }],
          description: '<p>Un <b>astronaute</b> &amp; la Terre.</p>',
          genres: ['Science Fiction'],
          publishedYear: '2021',
          language: 'English',
          asin: 'B08G9PRS1K',
          explicit: false,
          abridged: false,
        },
        tags: ['favori'],
        audioFiles: [
          { metadata: { ext: '.m4b', path: '/audiobooks/x/book.m4b' } },
          { metadata: { ext: '.M4B' } },
        ],
        chapters: [
          { id: 0, start: 0, end: 600, title: 'Chapitre 1' },
          { id: 1, start: 600, end: 300, title: 'invalide' },
        ],
      },
    };
    const detail = normalizeBookDetail(raw, [
      { id: LIB, name: 'Livres audio', squareCovers: true },
    ]);
    expect(detail).toMatchObject({
      id: 'phm',
      subtitle: 'A Novel',
      description: 'Un astronaute & la Terre.',
      authors: [{ id: 'a1', name: 'Andy Weir' }],
      narrators: ['Ray Porter'],
      series: [{ id: 'ser-9', name: 'Hail', sequence: '1' }],
      libraryName: 'Livres audio',
      formats: ['m4b'],
      chapters: [{ title: 'Chapitre 1', start: 0, end: 600 }],
      status: 'in_progress',
      progress: 25,
      currentTime: 900,
      startedAt: new Date(1000).toISOString(),
      tags: ['favori'],
      squareCover: true,
      sizeBytes: 22585,
    });
    expect(JSON.stringify(detail)).not.toContain('/audiobooks');
    expect(normalizeBookDetail(item('e', 'Ebook', { audio: 0 }), [])).toBeNull();
    expect(normalizeBookDetail({ ...item('p', 'Pod'), mediaType: 'podcast' }, [])).toBeNull();
  });

  it('série : livres dans l’ordre des tomes, auteurs, terminés', () => {
    const header = seriesHeader(
      { id: 'ser-1', name: 'Mistborn', description: null, libraryId: LIB },
      '/series',
    );
    const detail = normalizeSeriesDetail(
      header,
      {
        results: [
          item('hero', 'The Hero of Ages', { sequence: '3', author: 'Brandon Sanderson' }),
          item('martian', 'The Martian', { sequence: '1.5' }),
          item('extra', 'Sans numéro', { author: 'Brandon Sanderson' }),
          {
            ...RESULTS[2],
            media: {
              ...RESULTS[2]?.media,
              metadata: {
                title: 'The Final Empire',
                authorName: 'Brandon Sanderson',
                series: { id: 'ser-1', sequence: '1' },
              },
            },
          },
        ],
      },
      PROGRESS,
      '/items',
    );
    expect(detail.books.map((book) => [book.id, book.sequence])).toEqual([
      ['empire', '1'],
      ['martian', '1.5'],
      ['hero', '3'],
      ['extra', null],
    ]);
    expect(detail).toMatchObject({
      total: 4,
      finishedCount: 1,
      authors: ['Brandon Sanderson', 'Andy Weir'],
    });
    expect(() => seriesHeader({ id: 'x' }, '/series')).toThrow(UpstreamError);
  });

  it('auteur : livres audio, le plus récent d’abord, portrait', () => {
    const detail = normalizeAuthorDetail(
      {
        id: 'a1',
        name: 'Andy Weir',
        description: 'Auteur.',
        imagePath: '/metadata/authors/a1.jpg',
        updatedAt: 42,
        libraryItems: [RESULTS[1], RESULTS[0], RESULTS[3]],
      },
      PROGRESS,
      '/authors/a1',
    );
    expect(detail).toMatchObject({ total: 2, hasImage: true, imageVersion: '42' });
    expect(detail.books.map((book) => book.id)).toEqual(['phm', 'martian']);
    expect(JSON.stringify(detail)).not.toContain('/metadata');
    expect(() => normalizeAuthorDetail({ name: 'x' }, PROGRESS, '/a')).toThrow(UpstreamError);
  });
});
