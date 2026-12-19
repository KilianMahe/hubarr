// SPDX-License-Identifier: AGPL-3.0-or-later
// Séries BookOrbit par type de livre (#626) : corps de la lecture des livres
// du type, regroupement par série (appartenances multiples, doublons, livres
// absents, lus et en cours, couverture, auteurs, dernier ajout), puis
// recherche sans accents, tris et page.

import { BOOKORBIT_AUDIO_FORMATS } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  aggregateSeries,
  kindSeriesPage,
  seriesScanPage,
  seriesScanQueryOf,
  type BookorbitKindSeries,
} from '../../../src/integrations/bookorbit/series-kind';

const membership = (seriesId: number, seriesName: string, seriesIndex: string | null) => ({
  seriesId,
  seriesName,
  seriesIndex,
});

const card = (id: number, overrides: Record<string, unknown> = {}) => ({
  id,
  status: 'present',
  title: `Book ${String(id)}`,
  authors: ['Author'],
  files: [{ format: 'm4b', role: 'primary' }],
  hasCover: true,
  addedAt: '2026-12-01T00:00:00.000Z',
  readStatus: null,
  seriesMemberships: [],
  ...overrides,
});

describe('séries BookOrbit par type', () => {
  it('lecture : livres présents du type, rangés dans une série, pages de 200', () => {
    expect(seriesScanQueryOf('audiobook', 2)).toEqual({
      filter: {
        type: 'group',
        join: 'AND',
        rules: [
          { type: 'rule', field: 'fileAvailability', operator: 'isPresent' },
          {
            type: 'rule',
            field: 'format',
            operator: 'includesAny',
            value: [...BOOKORBIT_AUDIO_FORMATS],
          },
          { type: 'rule', field: 'series', operator: 'isNotEmpty' },
        ],
      },
      sort: [{ field: 'addedAt', dir: 'asc' }],
      pagination: { page: 2, size: 200 },
    });
    expect(seriesScanQueryOf('ebook', 0)).toMatchObject({
      filter: { rules: [{}, { operator: 'excludesAll' }, {}] },
    });
    expect(seriesScanPage({ items: [1], total: 3 }, '/p')).toEqual({ items: [1], total: 3 });
    expect(() => seriesScanPage({ total: 3 }, '/p')).toThrow();
  });

  it('regroupement : chiffres du type, couverture du premier tome qui en a une, auteurs réunis', () => {
    const rows = aggregateSeries([
      card(1, {
        authors: ['Bram Stoker'],
        hasCover: false,
        readStatus: { status: 'read' },
        addedAt: '2026-12-03T00:00:00.000Z',
        seriesMemberships: [membership(1, 'Gothic Tales', '1')],
      }),
      card(2, {
        authors: ['Mary Shelley', 'Bram Stoker'],
        readStatus: { status: 'reading' },
        seriesMemberships: [membership(1, 'Gothic Tales', '3'), membership(4, 'Omnibus', null)],
      }),
      card(3, {
        seriesMemberships: [membership(1, 'Gothic Tales', '2.5')],
        readStatus: { status: 'read' },
      }),
      // Doublon d'une page à l'autre, livre absent du disque, carte inutilisable.
      card(3, { seriesMemberships: [membership(1, 'Gothic Tales', '2.5')] }),
      card(5, { status: 'missing', seriesMemberships: [membership(1, 'Gothic Tales', '0')] }),
      { title: 'sans identifiant' },
      // Série principale seule (sans `seriesMemberships`), sans couverture.
      {
        ...card(6, { hasCover: false }),
        seriesMemberships: undefined,
        seriesId: 9,
        seriesName: 'Solo',
        seriesIndex: 1,
      },
    ]);
    expect(rows).toEqual([
      {
        id: 1,
        name: 'Gothic Tales',
        authors: ['Bram Stoker', 'Mary Shelley', 'Author'],
        books: 3,
        readCount: 2,
        readingCount: 1,
        // Le tome 1 n'a pas de couverture : le plus petit rang qui en a une.
        coverBookId: 3,
        lastAddedAt: '2026-12-03T00:00:00.000Z',
      },
      {
        id: 4,
        name: 'Omnibus',
        authors: ['Mary Shelley', 'Bram Stoker'],
        books: 1,
        readCount: 0,
        readingCount: 1,
        coverBookId: 2,
        lastAddedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 9,
        name: 'Solo',
        authors: ['Author'],
        books: 1,
        readCount: 0,
        readingCount: 0,
        // Aucun livre à couverture : icône de repli.
        coverBookId: null,
        lastAddedAt: '2026-12-01T00:00:00.000Z',
      },
    ]);
  });

  const row = (
    id: number,
    name: string,
    books: number,
    lastAddedAt: string | null,
    authors: string[] = [],
  ): BookorbitKindSeries => ({
    id,
    name,
    authors,
    books,
    readCount: 0,
    readingCount: 0,
    coverBookId: null,
    lastAddedAt,
  });
  const rows = [
    row(1, 'Zèbre', 1, '2026-12-01', ['Émile Zola']),
    row(2, 'alpha', 3, null),
    row(3, 'Éclat', 3, '2026-12-05'),
  ];

  it('page : tris (nom en départage), recherche sans accents ni casse dans le nom et les auteurs', () => {
    const ids = (query: Parameters<typeof kindSeriesPage>[1]) =>
      kindSeriesPage(rows, query).items.map((item) => item.id);
    expect(ids({ q: '', sort: 'name', page: 1 })).toEqual([2, 3, 1]);
    expect(ids({ q: '', sort: 'books', page: 1 })).toEqual([2, 3, 1]);
    expect(ids({ q: '', sort: 'added', page: 1 })).toEqual([3, 1, 2]);
    expect(ids({ q: 'ECLAT', sort: 'name', page: 1 })).toEqual([3]);
    expect(ids({ q: 'zola', sort: 'name', page: 1 })).toEqual([1]);
    const page = kindSeriesPage(rows, { q: '', sort: 'name', page: 1 });
    expect(page).toMatchObject({ total: 3, page: 1, perPage: 48 });
    expect(page.items[0]).not.toHaveProperty('lastAddedAt');
  });

  it('page : découpage par 48, page au-delà vide', () => {
    const many = Array.from({ length: 50 }, (_, index) =>
      row(index + 1, `S${String(index).padStart(2, '0')}`, 1, null),
    );
    const second = kindSeriesPage(many, { q: '', sort: 'name', page: 2 });
    expect(second.items.map((item) => item.id)).toEqual([49, 50]);
    expect(second.total).toBe(50);
    expect(kindSeriesPage(many, { q: '', sort: 'name', page: 3 }).items).toEqual([]);
  });
});
