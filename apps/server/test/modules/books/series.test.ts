// SPDX-License-Identifier: AGPL-3.0-or-later
// Séries de Chaptarr reliées à la bibliothèque (#500) : ordre de la série
// (position décimale, livres sans position en dernier), doublons, repli par
// identifiant fournisseur, comptes et couverture ; lecture auteur par auteur.

import type { Book } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  collectBookSeries,
  normalizeSeries,
  seriesEntries,
} from '../../../src/modules/books/series';

function book(id: number, overrides: Partial<Book> = {}): Book {
  return {
    id,
    authorId: 1,
    authorName: 'Auteur',
    title: `Livre ${String(id)}`,
    seriesTitle: null,
    disambiguation: null,
    overview: null,
    mediaType: 'ebook',
    monitored: true,
    releaseDate: null,
    added: null,
    genres: [],
    pageCount: 0,
    durationMinutes: 0,
    narrator: null,
    cover: 'cover.jpg',
    foreignBookId: `hc:${String(id)}`,
    bookFileCount: 0,
    sizeOnDisk: 0,
    grabbed: false,
    ...overrides,
  };
}

describe('seriesEntries', () => {
  it('ordre de la série : position décimale, sans position en dernier, doublons ignorés', () => {
    const books = [book(1), book(2), book(3), book(4, { title: 'A' }), book(5, { title: 'B' })];
    const entries = seriesEntries(
      {
        links: [
          { bookId: 5 },
          { bookId: 3, position: '2.5' },
          { bookId: 1, seriesPosition: 3 },
          { bookId: 2, position: '1-2' },
          { bookId: 4 },
          { bookId: 3, position: '9' },
          { bookId: 42, position: '0' },
        ],
      },
      books,
    );
    expect(entries.map((entry) => [entry.book.id, entry.position])).toEqual([
      [2, '1-2'],
      [3, '2.5'],
      [1, '3'],
      [4, null],
      [5, null],
    ]);
  });

  it('`positionOrder` de Chaptarr prime sur la position textuelle', () => {
    const entries = seriesEntries(
      {
        links: [
          { bookId: 1, position: 'I', positionOrder: 2 },
          { bookId: 2, position: 'II', positionOrder: 1 },
        ],
      },
      [book(1), book(2)],
    );
    expect(entries.map((entry) => entry.book.id)).toEqual([2, 1]);
  });

  it('sans liens : identifiant fournisseur, format de la série seulement', () => {
    const books = [
      book(1, { foreignBookId: 'hc:9' }),
      book(2, { foreignBookId: 'hc:9', mediaType: 'audiobook' }),
    ];
    const raw = { books: [{ foreignBookId: 'hc:9', position: '1' }, { foreignBookId: '' }] };
    expect(seriesEntries({ ...raw, mediaType: 'Audiobook' }, books).map((e) => e.book.id)).toEqual([
      2,
    ]);
    // Série sans type de média : les deux formats.
    expect(seriesEntries(raw, books).map((e) => e.book.id)).toEqual([1, 2]);
  });
});

describe('normalizeSeries', () => {
  it('comptes, titres connus, couverture du premier livre qui en a une', () => {
    const entries = seriesEntries({ links: [{ bookId: 1 }, { bookId: 2 }] }, [
      book(1, { cover: null, bookFileCount: 1 }),
      book(2, { cover: 'poster.jpg' }),
    ]);
    expect(
      normalizeSeries(
        { id: 4, title: ' Saga ', description: ' ', primaryWorkCount: 0, workCount: 6 },
        entries,
      ),
    ).toEqual({
      id: 4,
      title: 'Saga',
      description: null,
      mediaType: null,
      foreignSeriesId: null,
      bookCount: 2,
      bookFileCount: 1,
      workCount: 6,
      cover: { bookId: 2, file: 'poster.jpg' },
    });
    expect(normalizeSeries({ id: 5 }, []).cover).toBeNull();
  });
});

describe('collectBookSeries', () => {
  it('un appel par auteur, appels limités, séries dédoublonnées', async () => {
    let running = 0;
    let peak = 0;
    const calls: number[] = [];
    const series = await collectBookSeries(
      [1, 2, 3, 3, 0, 4, 5],
      async (authorId) => {
        calls.push(authorId);
        running += 1;
        peak = Math.max(peak, running);
        await new Promise((resolve) => setTimeout(resolve, 5));
        running -= 1;
        // La série 10 est partagée par les auteurs 1 et 2.
        return [{ id: 10 }, { id: authorId * 100 }, { id: 0 }];
      },
      2,
    );
    expect(calls.sort()).toEqual([1, 2, 3, 4, 5]);
    expect(peak).toBe(2);
    expect(series.map((item) => item.id).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([
      10, 100, 200, 300, 400, 500,
    ]);
  });

  it('un auteur en échec fait échouer la lecture', async () => {
    await expect(
      collectBookSeries([1, 2], async (authorId) => {
        if (authorId === 2) throw new Error('injoignable');
        return [];
      }),
    ).rejects.toThrow('injoignable');
  });
});
