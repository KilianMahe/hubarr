// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi des demandes (#380) : étape et blocage d'une demande Seerr d'après la
// fiche Radarr ou Sonarr et sa file d'attente.

import type { Movie, MovieQueueItem, Series, SeriesQueueItem } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import type { Owned } from '../../../src/modules/media/library';
import {
  RECENTLY_AVAILABLE_MS,
  indexLibraries,
  libraryTitle,
  queueStage,
  trackRank,
  trackRequest,
  type TrackingSources,
} from '../../../src/modules/dashboard/request-tracking';

const NOW = Date.UTC(2026, 11, 9, 12);

const movie = (id: number, tmdbId: number, over: Partial<Movie> = {}): Owned<Movie> => ({
  item: { id, tmdbId, hasFile: false, monitored: true, status: 'released', ...over } as Movie,
  slug: 'films',
  instanceName: 'Films',
});
const series = (
  id: number,
  tvdbId: number,
  tmdbId: number,
  over: Partial<Series> = {},
): Owned<Series> => ({
  item: {
    id,
    tvdbId,
    tmdbId,
    monitored: true,
    episodeCount: 10,
    episodeFileCount: 4,
    ...over,
  } as Series,
  slug: 'series',
  instanceName: 'Séries',
});
const queueItem = (over: Partial<MovieQueueItem> = {}): MovieQueueItem =>
  ({
    size: 100,
    sizeleft: 40,
    status: 'downloading',
    trackedState: 'downloading',
    trackedStatus: 'ok',
    eta: '2026-12-09T13:00:00Z',
    movieId: 1,
    ...over,
  }) as MovieQueueItem;

function sources(
  movies: Owned<Movie>[] = [],
  shows: Owned<Series>[] = [],
  movieQueue: MovieQueueItem[] = [],
  seriesQueue: SeriesQueueItem[] = [],
): TrackingSources {
  return {
    ...indexLibraries(movies, shows),
    movieQueues: new Map([['films', movieQueue]]),
    seriesQueues: new Map([['series', seriesQueue]]),
  };
}

const request = (status: number, media: Record<string, unknown>) => ({
  id: 1,
  status,
  type: media.mediaType ?? 'movie',
  media: { mediaType: 'movie', status: 2, ...media },
});

describe('trackRequest', () => {
  it('demande refusée ou sans id TMDB : ignorée', () => {
    expect(trackRequest(request(3, { tmdbId: 1 }), sources(), NOW)).toBeNull();
    expect(trackRequest(request(2, {}), sources(), NOW)).toBeNull();
  });

  it('en attente, envoi en échec, approuvée sans fiche', () => {
    expect(trackRequest(request(1, { tmdbId: 1 }), sources(), NOW)).toMatchObject({
      stage: 'requested',
      issue: null,
    });
    expect(trackRequest(request(4, { tmdbId: 1 }), sources(), NOW)).toMatchObject({
      stage: 'approved',
      issue: 'seerr_failed',
    });
    expect(trackRequest(request(2, { tmdbId: 1 }), sources(), NOW)).toMatchObject({
      stage: 'approved',
      issue: null,
      target: null,
    });
  });

  it('disponible : montrée 48 h, puis ignorée', () => {
    const at = (ms: number) => new Date(NOW - ms).toISOString();
    expect(
      trackRequest(request(2, { tmdbId: 1, status: 5, updatedAt: at(3_600_000) }), sources(), NOW),
    ).toMatchObject({ stage: 'available', issue: null });
    expect(
      trackRequest(
        request(2, { tmdbId: 1, status: 5, updatedAt: at(RECENTLY_AVAILABLE_MS + 1) }),
        sources(),
        NOW,
      ),
    ).toBeNull();
  });

  it('film : téléchargement, progression, fin estimée et fiche', () => {
    const track = trackRequest(
      request(2, { tmdbId: 501 }),
      sources([movie(1, 501)], [], [queueItem()]),
      NOW,
    );
    expect(track).toEqual({
      stage: 'downloading',
      issue: null,
      progress: 60,
      eta: '2026-12-09T13:00:00Z',
      episodes: null,
      target: { service: 'radarr', slug: 'films', id: 1 },
    });
  });

  it('film : import bloqué, erreur, importé, non surveillé, aucune release, pas sorti', () => {
    const stage = (m: Owned<Movie>, queue: MovieQueueItem[] = []) => {
      const t = trackRequest(request(2, { tmdbId: 501 }), sources([m], [], queue), NOW);
      return [t?.stage, t?.issue];
    };
    expect(stage(movie(1, 501), [queueItem({ trackedState: 'importBlocked' })])).toEqual([
      'importing',
      'import_blocked',
    ]);
    expect(stage(movie(1, 501), [queueItem({ trackedStatus: 'error' })])).toEqual([
      'downloading',
      'download_error',
    ]);
    expect(stage(movie(1, 501), [queueItem({ trackedState: 'importPending' })])).toEqual([
      'importing',
      null,
    ]);
    expect(stage(movie(1, 501, { hasFile: true }))).toEqual(['importing', null]);
    expect(stage(movie(1, 501, { monitored: false }))).toEqual(['searching', 'not_monitored']);
    expect(stage(movie(1, 501))).toEqual(['searching', 'no_release']);
    expect(stage(movie(1, 501, { status: 'announced' }))).toEqual(['searching', null]);
    // Élément de la file d'un autre film : sans effet.
    expect(stage(movie(1, 501), [queueItem({ movieId: 2 })])).toEqual(['searching', 'no_release']);
  });

  it('série : par id TheTVDB puis TMDB, épisodes et file de la série', () => {
    const show = series(3, 1003, 9003);
    const tv = (media: Record<string, unknown>, queue: SeriesQueueItem[] = [], s = show) =>
      trackRequest(
        request(2, { mediaType: 'tv', tmdbId: 9003, ...media }),
        sources([], [s], [], queue),
        NOW,
      );
    expect(tv({ tvdbId: 1003 })).toMatchObject({
      stage: 'searching',
      issue: 'no_release',
      episodes: { have: 4, total: 10 },
      target: { service: 'sonarr', slug: 'series', id: 3 },
    });
    expect(tv({ tvdbId: null })?.target).toEqual({ service: 'sonarr', slug: 'series', id: 3 });
    const episode = { ...queueItem(), seriesId: 3 } as unknown as SeriesQueueItem;
    expect(tv({}, [episode, { ...episode, size: 100, sizeleft: 0 }])).toMatchObject({
      stage: 'downloading',
      progress: 80,
    });
    expect(tv({}, [], series(3, 1003, 9003, { episodeFileCount: 10 }))).toMatchObject({
      stage: 'importing',
      issue: null,
    });
  });
});

describe('queueStage et trackRank', () => {
  it('file vide : aucune étape', () => {
    expect(queueStage([])).toBeNull();
  });

  it('avertissement de téléchargement : blocage', () => {
    expect(queueStage([queueItem({ trackedStatus: 'warning' })])).toMatchObject({
      stage: 'downloading',
      issue: 'download_error',
    });
  });

  it('bloquées d’abord, disponibles en dernier', () => {
    expect(trackRank({ stage: 'searching', issue: 'no_release' })).toBe(0);
    expect(trackRank({ stage: 'downloading', issue: null })).toBe(1);
    expect(trackRank({ stage: 'available', issue: null })).toBe(2);
  });
});

describe('libraryTitle', () => {
  it('titre de la fiche du film ou de la série, sinon null', () => {
    const src = sources(
      [movie(1, 501, { title: 'Film' })],
      [series(3, 1003, 9003, { title: 'Série' })],
    );
    expect(libraryTitle(request(2, { tmdbId: 501 }), src)).toBe('Film');
    expect(libraryTitle(request(2, { mediaType: 'tv', tmdbId: 9003 }), src)).toBe('Série');
    expect(libraryTitle(request(2, { tmdbId: 999 }), src)).toBeNull();
  });
});
