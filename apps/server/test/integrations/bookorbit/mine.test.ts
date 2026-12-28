// SPDX-License-Identifier: AGPL-3.0-or-later
// Livres du lecteur de BookOrbit 3.13 (#579) : livres en cours, page de
// l'historique et son bilan ; lecture tolérante et formes inattendues.

import { describe, expect, it } from 'vitest';
import {
  needsAudioProgress,
  normalizeHistoryPage,
  normalizeHistorySummary,
  normalizeNightstand,
  withAudioProgress,
} from '../../../src/integrations/bookorbit/mine';
import { isUpstreamError } from '../../../src/integrations/http';

function invalidResponse(read: () => unknown): boolean {
  try {
    read();
  } catch (error) {
    return isUpstreamError(error) && error.kind === 'invalid_response';
  }
  return false;
}

describe('BookOrbit : livres du lecteur (#579)', () => {
  it('livres en cours : écoute, temps restant, délaissé ; total jamais inférieur à la liste', () => {
    const nightstand = normalizeNightstand(
      {
        total: 0,
        books: [
          {
            bookId: 2,
            title: '  Happy Prince  ',
            authors: ['Oscar Wilde', '', 4],
            hasCover: false,
            coverVersion: null,
            percentage: 131,
            lastReadAt: '2026-12-13T10:02:09.814Z',
            medium: 'listening',
            timeLeftSeconds: 812.4,
            stalled: true,
            seriesName: 'Contes',
          },
          { bookId: 3 },
          null,
        ],
      },
      '/nightstand',
    );
    expect(nightstand).toEqual({
      total: 1,
      books: [
        {
          id: 2,
          title: 'Happy Prince',
          authors: ['Oscar Wilde'],
          seriesName: 'Contes',
          hasCover: false,
          coverVersion: '',
          progress: 100,
          lastReadAt: '2026-12-13T10:02:09.814Z',
          medium: 'listening',
          timeLeftSeconds: 812,
          stalled: true,
        },
      ],
    });
    expect(invalidResponse(() => normalizeNightstand({ total: 2 }, '/nightstand'))).toBe(true);
  });

  it('avancement d’écoute : remplace celui de `nightstand`, temps restant recalculé ou retiré', () => {
    const [book] = normalizeNightstand(
      {
        total: 1,
        books: [
          {
            bookId: 2,
            title: 'Audio',
            percentage: 0,
            lastReadAt: '2026-12-13T10:02:09.814Z',
            medium: 'listening',
            timeLeftSeconds: 10_000,
          },
        ],
      },
      '/nightstand',
    ).books;
    if (book === undefined) throw new Error('livre attendu');

    expect(withAudioProgress(book, { percentage: 60 })).toMatchObject({
      progress: 60,
      timeLeftSeconds: 4_000,
    });
    // Fini, ou temps restant calculé sur l'avancement de l'ebook : pas d'estimation.
    expect(withAudioProgress(book, { percentage: 100 }).timeLeftSeconds).toBeNull();
    expect(withAudioProgress({ ...book, progress: 12 }, { percentage: 60 })).toMatchObject({
      progress: 60,
      timeLeftSeconds: null,
    });
    // Déjà juste, jamais écouté ou illisible : rien ne change.
    expect(withAudioProgress({ ...book, progress: 12 }, { percentage: 12 }).timeLeftSeconds).toBe(
      10_000,
    );
    expect(withAudioProgress(book, null)).toEqual(book);
    expect(withAudioProgress(book, { percentage: 'x' })).toEqual(book);
    // Écoute sans session : donnée comme une lecture à 0 %.
    const unknown = { ...book, medium: 'reading' as const };
    expect(needsAudioProgress(unknown)).toBe(true);
    expect(withAudioProgress(unknown, { percentage: 5 }).medium).toBe('listening');
    expect(needsAudioProgress({ ...unknown, progress: 42 })).toBe(false);
  });

  it('historique : fin inconnue écartée, livre retiré sans couverture, numéro des seules lectures terminées', () => {
    const page = normalizeHistoryPage(
      {
        items: [
          {
            id: 1,
            bookId: 4,
            title: 'A',
            outcome: 'skimmed',
            readNumber: 1,
            progressPercent: 60,
            coverVersion: 'c',
          },
          {
            id: 2,
            bookId: null,
            title: null,
            outcome: 'completed',
            readNumber: 3,
            coverVersion: 'c',
            rating: 4,
          },
          { id: 3, bookId: 5, outcome: 'reading' },
        ],
        offset: 50,
        total: 52,
        months: null,
      },
      '/reading-history',
    );
    expect(page.offset).toBe(50);
    expect(page.total).toBe(52);
    expect(page.months).toBeNull();
    expect(page.items).toMatchObject([
      { id: 1, hasCover: true, readNumber: null, progress: 60, rating: null },
      { id: 2, title: '#2', hasCover: false, readNumber: 3, progress: null, rating: 4 },
    ]);
    expect(invalidResponse(() => normalizeHistoryPage([], '/reading-history'))).toBe(true);
  });

  it('bilan : années triées sans doublon, note et objectif facultatifs', () => {
    expect(
      normalizeHistorySummary(
        {
          year: null,
          years: [{ year: 2024 }, { year: 2026 }, { year: 2024 }, 'x'],
          reads: 5,
          averageRating: 0,
          outcomes: { completed: 5 },
        },
        '/summary',
      ),
    ).toEqual({
      year: null,
      years: [2026, 2024],
      reads: 5,
      rereads: 0,
      pages: 0,
      seconds: 0,
      averageRating: null,
      outcomes: { completed: 5, skimmed: 0, abandoned: 0 },
      goal: null,
    });
    expect(invalidResponse(() => normalizeHistorySummary('x', '/summary'))).toBe(true);
  });
});
