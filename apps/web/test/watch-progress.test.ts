// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture (lot 8.2) : libellés des titres en cours et à suivre.

import type { ProgressItem } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { progressSubtitle, progressTitle } from '../src/features/activity/watch-progress';

const movie: ProgressItem = {
  id: '1',
  mediaType: 'movie',
  title: 'Film',
  seriesName: null,
  seriesId: null,
  episodeCode: null,
  year: '2020',
  poster: null,
  progressPercent: 40,
  lastViewedAt: null,
};

describe('libellés', () => {
  it('film : titre et année', () => {
    expect(progressTitle(movie)).toBe('Film');
    expect(progressSubtitle(movie)).toBe('2020');
    expect(progressSubtitle({ ...movie, year: null })).toBe('');
  });

  it('épisode : série en titre, code et titre de l’épisode dessous', () => {
    const episode: ProgressItem = {
      ...movie,
      mediaType: 'episode',
      title: 'Pilote',
      seriesName: 'Série',
      episodeCode: 'S01E02',
    };
    expect(progressTitle(episode)).toBe('Série');
    expect(progressSubtitle(episode)).toBe('S01E02 · Pilote');
    // Série inconnue : le titre de l'épisode reste le titre.
    expect(progressTitle({ ...episode, seriesName: null })).toBe('Pilote');
    expect(progressSubtitle({ ...episode, seriesName: null })).toBe('S01E02');
  });
});
