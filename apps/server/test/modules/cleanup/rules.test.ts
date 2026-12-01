// SPDX-License-Identifier: AGPL-3.0-or-later
// Règles des suggestions de nettoyage (lot 15) : « jamais regardé » (ajout et
// diffusion récents épargnés), « vu par tous » (film, saisons, série hors
// spéciaux, compte sans source), exclusions (étiquette, liste, demande Seerr),
// séries par série puis par saison, tri par taille.

import {
  DEFAULT_CLEANUP_SETTINGS,
  type CleanupSettings,
  type Movie,
  type Series,
} from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import type { RadarrMovieResource } from '../../../src/integrations/radarr/types';
import { normalizeMovie } from '../../../src/integrations/radarr/normalize';
import { normalizeSeries } from '../../../src/integrations/sonarr/normalize';
import type { SonarrSeriesResource } from '../../../src/integrations/sonarr/types';
import type { Owned } from '../../../src/modules/media/library';
import { computeSuggestions, monthsAgo, type RuleInput } from '../../../src/modules/cleanup/rules';
import { WatchIndex } from '../../../src/modules/cleanup/watch';
import { movie as rawMovie, series as rawSeries } from '../media-env';

/** 1er décembre 2026, midi UTC. */
const NOW = Date.UTC(2026, 11, 1, 12);
const GB = 1024 ** 3;
const OLD = '2024-01-01T00:00:00Z';
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000);

const owned = <T>(item: T, slug = 'films', instanceName = 'Films'): Owned<T> => ({
  item,
  slug,
  instanceName,
});

function film(id: number, overrides: Record<string, unknown> = {}): Owned<Movie> {
  return owned(
    normalizeMovie(
      rawMovie(id, {
        hasFile: true,
        sizeOnDisk: id * GB,
        added: OLD,
        ...overrides,
      }) as RadarrMovieResource,
    ),
  );
}

interface SeasonSpec {
  number: number;
  files: number;
  size: number;
  monitored?: boolean;
}

function show(
  id: number,
  seasons: SeasonSpec[],
  overrides: Record<string, unknown> = {},
): Owned<Series> {
  const size = seasons.reduce((total, season) => total + season.size, 0);
  return owned(
    normalizeSeries(
      rawSeries(id, {
        added: OLD,
        previousAiring: '2024-06-01T00:00:00Z',
        seasons: seasons.map((season) => ({
          seasonNumber: season.number,
          monitored: season.monitored ?? true,
          statistics: {
            episodeCount: season.files,
            episodeFileCount: season.files,
            totalEpisodeCount: season.files,
            sizeOnDisk: season.size,
          },
        })),
        statistics: {
          episodeCount: 10,
          episodeFileCount: 10,
          totalEpisodeCount: 10,
          sizeOnDisk: size,
        },
        ...overrides,
      }) as SonarrSeriesResource,
    ),
    'series',
    'Séries',
  );
}

function input(overrides: Partial<RuleInput> & { rules?: Partial<CleanupSettings> } = {}) {
  const { rules, ...rest } = overrides;
  return {
    now: NOW,
    settings: { ...DEFAULT_CLEANUP_SETTINGS, ...rules },
    movies: [],
    series: [],
    tagLabels: new Map(),
    watch: new WatchIndex(),
    watchers: [],
    names: new Map(),
    seerr: null,
    ...rest,
  } satisfies RuleInput;
}

const tracearrMovie = (user: string, tmdbId: number, at: Date, watched = true) => ({
  tracearrUserId: user,
  mediaType: 'movie' as const,
  tmdbId,
  tvdbId: null,
  season: null,
  episode: null,
  watchedAt: at,
  watched,
});

const tracearrEpisode = (
  user: string,
  tvdbId: number,
  season: number,
  episode: number,
  at: Date,
) => ({
  tracearrUserId: user,
  mediaType: 'episode' as const,
  tmdbId: null,
  tvdbId,
  season,
  episode,
  watchedAt: at,
  watched: true,
});

describe('monthsAgo', () => {
  it('recule du nombre de mois du calendrier', () => {
    expect(new Date(monthsAgo(NOW, 12)).toISOString()).toBe('2025-12-01T12:00:00.000Z');
  });
});

describe('« jamais regardé »', () => {
  it('propose un film ni vu ni ajouté depuis N mois, avec sa taille', () => {
    const watch = new WatchIndex();
    // Film 2 vu il y a 2 mois, film 3 vu il y a 2 ans.
    watch.addTracearr([
      tracearrMovie('u1', 502, daysAgo(60)),
      tracearrMovie('u1', 503, daysAgo(730), false),
    ]);
    const items = computeSuggestions(
      input({
        movies: [film(1), film(2), film(3), film(4, { added: daysAgo(30).toISOString() })],
        watch,
        names: new Map([['tracearr:u1', 'Alice']]),
      }),
    );
    expect(items.map((item) => [item.key, item.reasons])).toEqual([
      ['movie:films:3', ['unwatched']],
      ['movie:films:1', ['unwatched']],
    ]);
    expect(items[0]).toMatchObject({
      title: 'Movie 3',
      sizeBytes: 3 * GB,
      lastWatchedAt: daysAgo(730).toISOString(),
      viewers: ['Alice'],
      service: 'radarr',
      season: null,
    });
    expect(items[1]?.lastWatchedAt).toBeNull();
  });

  it('ignore les films sans fichier et la règle désactivée', () => {
    expect(computeSuggestions(input({ movies: [film(1, { hasFile: false })] }))).toEqual([]);
    expect(
      computeSuggestions(input({ movies: [film(1)], rules: { unwatchedEnabled: false } })),
    ).toEqual([]);
  });

  it('épargne une série dont un épisode a été diffusé récemment', () => {
    const seasons = [{ number: 1, files: 10, size: 5 * GB }];
    const items = computeSuggestions(
      input({
        series: [
          show(1, seasons),
          show(2, seasons, { previousAiring: daysAgo(10).toISOString() }),
          show(3, seasons, { added: undefined }),
        ],
      }),
    );
    expect(items.map((item) => item.key)).toEqual(['series:series:1']);
  });

  it('une lecture Plex récente, même partielle, retient le titre', () => {
    const watch = new WatchIndex();
    watch.addPlex('plex:9', {
      titles: [
        {
          kind: 'movie',
          ratingKey: '10',
          ids: ['imdb://tt0001'],
          lastViewedAt: Math.floor(daysAgo(5).getTime() / 1000),
          viewed: false,
          viewedLeafCount: 0,
        },
      ],
      seasons: [],
    });
    expect(computeSuggestions(input({ movies: [film(1, { imdbId: 'tt0001' })], watch }))).toEqual(
      [],
    );
  });
});

describe('« vu par tous »', () => {
  const rules = { unwatchedEnabled: false, watchedByAllEnabled: true };

  it('un film vu en entier par chaque compte, par l’une de ses sources', () => {
    const watch = new WatchIndex();
    watch.addTracearr([tracearrMovie('u1', 501, daysAgo(3))]);
    watch.addPlex('plex:bob', {
      titles: [
        {
          kind: 'movie',
          ratingKey: '10',
          ids: ['tmdb://501'],
          lastViewedAt: Math.floor(daysAgo(1).getTime() / 1000),
          viewed: true,
          viewedLeafCount: 0,
        },
        {
          kind: 'movie',
          ratingKey: '11',
          ids: ['tmdb://502'],
          lastViewedAt: Math.floor(daysAgo(1).getTime() / 1000),
          viewed: true,
          viewedLeafCount: 0,
        },
      ],
      seasons: [],
    });
    const items = computeSuggestions(
      input({
        rules,
        movies: [film(1), film(2)],
        watch,
        watchers: [['tracearr:u1'], ['plex:bob', 'tracearr:u2']],
        names: new Map([
          ['tracearr:u1', 'Alice'],
          ['plex:bob', 'Bob'],
        ]),
      }),
    );
    expect(items.map((item) => item.key)).toEqual(['movie:films:1']);
    expect(items[0]).toMatchObject({
      reasons: ['watched_by_all'],
      viewers: ['Alice', 'Bob'],
      lastWatchedAt: daysAgo(1).toISOString(),
    });
  });

  it('un compte choisi sans source bloque la règle ; sans compte choisi, rien', () => {
    const watch = new WatchIndex();
    watch.addTracearr([tracearrMovie('u1', 501, daysAgo(3))]);
    const base = { rules, movies: [film(1)], watch };
    expect(computeSuggestions(input({ ...base, watchers: [['tracearr:u1'], []] }))).toEqual([]);
    expect(computeSuggestions(input({ ...base, watchers: [] }))).toEqual([]);
  });

  it('séries : la série entière si toutes ses saisons (hors spéciaux) sont vues', () => {
    const watch = new WatchIndex();
    // Série 1 : saisons 1 (2 fichiers) et 2 (1 fichier) vues ; spéciaux non vus.
    watch.addTracearr([
      tracearrEpisode('u1', 1001, 1, 1, daysAgo(20)),
      tracearrEpisode('u1', 1001, 1, 2, daysAgo(19)),
      tracearrEpisode('u1', 1001, 2, 1, daysAgo(2)),
    ]);
    const items = computeSuggestions(
      input({
        rules,
        series: [
          show(1, [
            { number: 0, files: 3, size: GB },
            { number: 1, files: 2, size: 4 * GB },
            { number: 2, files: 1, size: 2 * GB },
          ]),
        ],
        watch,
        watchers: [['tracearr:u1']],
      }),
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      key: 'series:series:1',
      kind: 'series',
      sizeBytes: 7 * GB,
      lastWatchedAt: daysAgo(2).toISOString(),
    });
  });

  it('séries : sinon chaque saison vue par tous (Tracearr ou Plex)', () => {
    const watch = new WatchIndex();
    watch.addTracearr([
      tracearrEpisode('u1', 1001, 1, 1, daysAgo(20)),
      tracearrEpisode('u1', 1001, 1, 2, daysAgo(19)),
      tracearrEpisode('u1', 1001, 2, 1, daysAgo(2)),
    ]);
    const at = Math.floor(daysAgo(4).getTime() / 1000);
    watch.addPlex('plex:bob', {
      titles: [
        {
          kind: 'show',
          ratingKey: '50',
          ids: ['tvdb://1001'],
          lastViewedAt: at,
          viewed: false,
          viewedLeafCount: 3,
        },
      ],
      seasons: [
        { showKey: '50', season: 1, lastViewedAt: at, viewedLeafCount: 2, leafCount: 2 },
        { showKey: '50', season: 2, lastViewedAt: at, viewedLeafCount: 1, leafCount: 3 },
      ],
    });
    const items = computeSuggestions(
      input({
        rules,
        series: [
          show(1, [
            { number: 1, files: 2, size: 4 * GB },
            { number: 2, files: 3, size: 6 * GB, monitored: false },
          ]),
        ],
        watch,
        watchers: [['tracearr:u1'], ['plex:bob']],
        names: new Map([
          ['tracearr:u1', 'Alice'],
          ['plex:bob', 'Bob'],
        ]),
      }),
    );
    expect(items.map((item) => item.key)).toEqual(['season:series:1:1']);
    expect(items[0]).toMatchObject({
      kind: 'season',
      season: 1,
      sizeBytes: 4 * GB,
      viewers: ['Alice', 'Bob'],
      monitored: true,
      reasons: ['watched_by_all'],
    });
  });
});

describe('exclusions', () => {
  it('étiquette, liste d’exclusion (série avec ses saisons), demande Seerr récente', () => {
    const tagged = film(1, { tags: [7] });
    const listed = film(2);
    const requested = film(3);
    const kept = film(4);
    const items = computeSuggestions(
      input({
        movies: [tagged, listed, requested, kept],
        series: [show(5, [{ number: 1, files: 2, size: GB }])],
        tagLabels: new Map([['films', new Map([[7, 'garder']])]]),
        rules: {
          excludeTags: [' Garder '],
          exclusions: [
            { key: 'movie:films:2', title: 'Movie 2' },
            { key: 'series:series:5', title: 'Series 5' },
          ],
        },
        seerr: {
          recent: new Set(['movie_503']),
          ids: new Map([
            ['movie_503', [12]],
            ['movie_504', [3, 4]],
          ]),
        },
      }),
    );
    expect(items.map((item) => item.key)).toEqual(['movie:films:4']);
    expect(items[0]?.seerrRequestIds).toEqual([3, 4]);
  });
});
