// SPDX-License-Identifier: AGPL-3.0-or-later
// Normalisation des réponses de BookOrbit (#507) : cartes de livre des rayons
// (format du fichier principal, livre audio, progression bornée, livres
// disparus écartés), fusion des lectures et écoutes, statistiques réunies,
// forme inattendue refusée.

import { describe, expect, it } from 'vitest';
import {
  libraryIds,
  mergeReading,
  normalizeBookCard,
  normalizeLibraryStats,
  normalizeScroller,
  sumStats,
  versionOf,
} from '../../../src/integrations/bookorbit/normalize';
import { isUpstreamError } from '../../../src/integrations/http';

/** Carte relevée sur BookOrbit 3.12 (champs inutilisés compris). */
const card = (overrides: Record<string, unknown> = {}) => ({
  id: 5,
  libraryId: 1,
  status: 'present',
  coverAspectRatio: '2/3',
  title: 'Pride and Prejudice',
  seriesId: null,
  seriesName: null,
  authors: ['Jane Austen'],
  files: [
    {
      id: 2,
      format: 'epub',
      role: 'primary',
      sizeBytes: 24864480,
      mediaOverlay: { available: false, durationSeconds: null },
    },
  ],
  readingProgress: 42.5,
  readStatus: {
    status: 'reading',
    source: 'auto',
    startedAt: '2026-12-13T00:00:00.000Z',
    finishedAt: null,
    updatedAt: '2026-12-13T13:02:09.675Z',
  },
  addedAt: '2026-12-13T13:01:59.560Z',
  updatedAt: '2026-12-13T13:01:59.560Z',
  coverVersion: 'ebook:2026-12-13T13:01:59.560Z:-',
  hasCover: true,
  narrators: [],
  ...overrides,
});

describe('normalizeBookCard', () => {
  it('ebook avec progression', () => {
    expect(normalizeBookCard(card())).toEqual({
      id: 5,
      title: 'Pride and Prejudice',
      authors: ['Jane Austen'],
      format: 'epub',
      kind: 'ebook',
      progress: 42.5,
      hasCover: true,
      coverVersion: 'ebook:2026-12-13T13:01:59.560Z:-',
      addedAt: '2026-12-13T13:01:59.560Z',
      readAt: '2026-12-13T13:02:09.675Z',
    });
  });

  it('livre audio en plusieurs mp3 : format du fichier principal', () => {
    const book = normalizeBookCard(
      card({
        files: [
          { id: 6, format: 'mp3', role: 'content', sizeBytes: 4800320 },
          { id: 5, format: 'MP3', role: 'primary', sizeBytes: 6890816 },
        ],
        readingProgress: null,
        readStatus: null,
        hasCover: false,
      }),
    );
    expect(book).toMatchObject({ format: 'mp3', kind: 'audiobook', progress: null, readAt: null });
  });

  it('livre disparu, sans identifiant ou illisible : écarté', () => {
    expect(normalizeBookCard(card({ status: 'missing' }))).toBeNull();
    expect(normalizeBookCard(card({ id: 'x' }))).toBeNull();
    expect(normalizeBookCard(null)).toBeNull();
  });

  it('champs absents : valeurs par défaut, progression bornée', () => {
    expect(
      normalizeBookCard({ id: 9, readingProgress: 140, authors: ['', 'Ann'], files: [] }),
    ).toEqual({
      id: 9,
      title: '#9',
      authors: ['Ann'],
      format: null,
      kind: 'ebook',
      progress: 100,
      hasCover: false,
      coverVersion: '',
      addedAt: null,
      readAt: null,
    });
  });
});

describe('rayons et lectures', () => {
  it('rayon `{ books, total }` ; forme inattendue refusée', () => {
    expect(
      normalizeScroller({ books: [card(), card({ id: 3, status: 'missing' })], total: 2 }, '/x'),
    ).toHaveLength(1);
    try {
      normalizeScroller([card()], '/api/v1/dashboard/scrollers/recently-added');
      expect.unreachable();
    } catch (error) {
      expect(isUpstreamError(error) && error.kind).toBe('invalid_response');
    }
  });

  it('lectures et écoutes réunies, la plus récente d’abord, sans doublon', () => {
    const book = (id: number, readAt: string | null) => {
      const normalized = normalizeBookCard(card({ id }));
      if (normalized === null) throw new Error('carte illisible');
      return { ...normalized, readAt };
    };
    const merged = mergeReading(
      [book(5, '2026-12-13T09:00:00Z'), book(7, '2026-12-13T08:00:00Z')],
      [book(2, '2026-12-13T10:00:00Z'), book(5, '2026-12-13T09:00:00Z'), book(8, null)],
      3,
    );
    expect(merged.map((item) => item.id)).toEqual([2, 5, 7]);
  });
});

describe('bibliothèques et statistiques', () => {
  it('identifiants des bibliothèques visibles', () => {
    expect(libraryIds([{ id: 2, name: 'Audiobooks' }, { id: 1 }, { name: 'x' }], '/l')).toEqual([
      2, 1,
    ]);
    expect(() => libraryIds({ data: [] }, '/l')).toThrow();
  });

  it('livres audio comptés par format principal, ebooks pour le reste', () => {
    const stats = sumStats([
      normalizeLibraryStats(
        {
          totalBooks: 3,
          totalSizeBytes: 25493947,
          formatCounts: { epub: 3 },
          heldFormatCounts: { epub: 3 },
        },
        '/s',
      ),
      normalizeLibraryStats(
        { totalBooks: 2, totalSizeBytes: 60707291, formatCounts: { M4B: 1, mp3: 1 } },
        '/s',
      ),
    ]);
    expect(stats).toEqual({
      libraries: 2,
      books: 5,
      ebooks: 3,
      audiobooks: 2,
      sizeBytes: 86201238,
    });
    expect(sumStats([])).toEqual({
      libraries: 0,
      books: 0,
      ebooks: 0,
      audiobooks: 0,
      sizeBytes: 0,
    });
  });

  it('version de `app-info`', () => {
    expect(versionOf({ version: 'v3.12.0', updateAvailable: false })).toBe('v3.12.0');
    expect(versionOf({})).toBeNull();
  });
});
