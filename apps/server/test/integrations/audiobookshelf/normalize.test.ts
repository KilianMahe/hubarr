// SPDX-License-Identifier: AGPL-3.0-or-later
// Normalisation des réponses d'Audiobookshelf pour les widgets de l'accueil
// (#617) : bibliothèques (liste nue des anciennes versions), livres audio
// seuls, progression bornée, réponses illisibles refusées. Bibliothèques
// avec leur nom et leur forme de couverture, progression détaillée (#618).

import { describe, expect, it } from 'vitest';
import {
  bookLibraries,
  mergeRecent,
  normalizeInProgress,
  normalizeItem,
  normalizeItemsPage,
  progressByItem,
} from '../../../src/integrations/audiobookshelf/normalize';
import { UpstreamError } from '../../../src/integrations/http';

const book = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  mediaType: 'book',
  addedAt: 1000,
  updatedAt: 2000,
  media: { metadata: { title: id }, coverPath: '/c.jpg', numAudioFiles: 2 },
  ...extra,
});

describe('normalisation Audiobookshelf', () => {
  it('bibliothèques de livres, format actuel et liste nue', () => {
    const libraries = [
      { id: 'a', name: 'Livres audio', mediaType: 'book', settings: { coverAspectRatio: 1 } },
      { id: 'b', mediaType: 'book', settings: { coverAspectRatio: 0 } },
      { id: 'p', mediaType: 'podcast' },
    ];
    const expected = [
      { id: 'a', name: 'Livres audio', squareCovers: true },
      { id: 'b', name: 'b', squareCovers: false },
    ];
    expect(bookLibraries({ libraries }, '/api/libraries')).toEqual(expected);
    expect(bookLibraries(libraries, '/api/libraries')).toEqual(expected);
    expect(() => bookLibraries({}, '/api/libraries')).toThrow(UpstreamError);
  });

  it('livre audio seulement, identifiant contrôlé, format complet accepté', () => {
    expect(normalizeItem(book('x'))).toMatchObject({ id: 'x', author: null, coverVersion: '2000' });
    expect(normalizeItem(book('x', { mediaType: 'podcast' }))).toBeNull();
    expect(normalizeItem(book('../me'))).toBeNull();
    const full = book('y', { media: { metadata: {}, audioFiles: [{}], coverPath: null } });
    expect(normalizeItem(full)).toMatchObject({ id: 'y', title: 'y', hasCover: false });
    expect(normalizeItem(book('z', { media: { metadata: {}, audioFiles: [] } }))).toBeNull();
  });

  it('progression bornée à 0-100, livre terminé à 100 %, épisodes ignorés', () => {
    const progress = progressByItem({
      mediaProgress: [
        { libraryItemId: 'x', progress: 1.4, currentTime: 30, lastUpdate: 5000 },
        { libraryItemId: 'y', episodeId: 'e', progress: 0.5 },
        { libraryItemId: 'z', progress: 0, isFinished: true },
      ],
    });
    expect([...progress.keys()]).toEqual(['x', 'z']);
    expect(progress.get('x')).toMatchObject({ progress: 1.4, finished: false, currentTime: 30 });
    expect(normalizeItem(book('x'), progress)).toMatchObject({
      progress: 100,
      listenedAt: new Date(5000).toISOString(),
    });
    expect(normalizeItem(book('z'), progress)?.progress).toBe(100);
    expect(progressByItem(null).size).toBe(0);
  });

  it('pages, écoutes en cours et fusion des récents', () => {
    expect(normalizeItemsPage({ results: [book('x')] }, '/p')).toMatchObject({ total: 1 });
    expect(() => normalizeItemsPage({ items: [] }, '/p')).toThrow(UpstreamError);
    expect(() => normalizeInProgress({}, new Map(), '/p')).toThrow(UpstreamError);
    const a = normalizeItem(book('a', { addedAt: 1 }));
    const b = normalizeItem(book('b', { addedAt: 3 }));
    const c = normalizeItem(book('c', { addedAt: 2 }));
    if (a === null || b === null || c === null) throw new Error('livres attendus');
    expect(mergeRecent([[a, b], [c]], 2).map((entry) => entry.id)).toEqual(['b', 'c']);
  });
});
