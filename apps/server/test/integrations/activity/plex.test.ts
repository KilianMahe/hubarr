// SPDX-License-Identifier: AGPL-3.0-or-later
// Client Plex (lot 6) : sessions, derniers ajouts, identifiants externes,
// index « Ouvrir dans Plex ».

import { describe, expect, it } from 'vitest';
import {
  buildPlexIndex,
  externalIds,
  isPlexRatingKey,
  locateInIndex,
  normalizePlexLatest,
  normalizePlexSessions,
  plexDynamicRange,
  plexQuality,
  plexTmdbId,
  plexWebUrl,
} from '../../../src/integrations/activity/plex';

const movieSession = {
  sessionKey: '7',
  ratingKey: '5001',
  type: 'movie',
  title: 'Film',
  year: 2019,
  duration: 6_000_000,
  viewOffset: 1_800_000,
  Media: [
    {
      videoResolution: '4k',
      videoCodec: 'hevc',
      audioCodec: 'eac3',
      selected: true,
      Part: [{ Stream: [{ streamType: 1, DOVIPresent: true }] }],
    },
  ],
  User: { title: 'carol' },
  Player: { title: 'Salon', product: 'Plex Web', platform: 'Chrome', state: 'paused' },
  Session: { id: 'abc', bandwidth: 12_000, location: 'wan' },
  TranscodeSession: {
    videoDecision: 'transcode',
    audioDecision: 'copy',
    sourceVideoCodec: 'hevc',
    videoCodec: 'h264',
  },
};

const episodeSession = {
  sessionKey: '8',
  ratingKey: '6002',
  grandparentRatingKey: '6000',
  type: 'episode',
  title: 'La Relève',
  grandparentTitle: 'Marées Hautes',
  parentIndex: 1,
  index: 2,
  duration: 3_000_000,
  viewOffset: 300_000,
  Media: [{ videoResolution: '1080', videoCodec: 'h264', audioCodec: 'aac' }],
  User: { title: 'dan' },
  Player: { title: 'TV', state: 'playing' },
  Session: { bandwidth: 4_000, location: 'lan' },
};

describe('Plex, lectures en cours', () => {
  it('décisions, codecs, progression, affiche de la série, débits LAN et WAN', () => {
    const result = normalizePlexSessions({
      MediaContainer: { size: 2, Metadata: [movieSession, episodeSession] },
    });
    expect(result).toMatchObject({
      streamCount: 2,
      directPlayCount: 1,
      directStreamCount: 0,
      transcodeCount: 1,
      bandwidth: { totalKbps: 16_000, lanKbps: 4_000, wanKbps: 12_000 },
    });
    expect(result.sessions[0]).toMatchObject({
      sessionKey: '7',
      title: 'Film',
      state: 'paused',
      quality: '4K',
      dynamicRange: 'Dolby Vision',
      videoCodec: 'hevc',
      streamVideoCodec: 'h264',
      videoDecision: 'transcode',
      audioDecision: 'copy',
      transcodeDecision: 'transcode',
      location: 'wan',
      userDisplayName: 'carol',
      player: 'Salon',
      product: 'Plex Web',
      poster: 'api/plex/image?item=5001',
      progressPercent: 30,
      durationMs: 6_000_000,
      viewOffsetMs: 1_800_000,
    });
    expect(result.sessions[1]).toMatchObject({
      title: 'Marées Hautes - La Relève',
      episodeCode: 'S01E02',
      transcodeDecision: 'direct play',
      quality: '1080p',
      streamVideoCodec: 'h264',
      poster: 'api/plex/image?item=6000',
      location: 'lan',
    });
  });

  it('flux simple (copie vidéo et audio) ; réponse illisible → aucune lecture', () => {
    const copy = {
      ...episodeSession,
      TranscodeSession: { videoDecision: 'copy', audioDecision: 'copy' },
    };
    expect(normalizePlexSessions({ MediaContainer: { Metadata: [copy] } }).directStreamCount).toBe(
      1,
    );
    expect(normalizePlexSessions(null)).toMatchObject({ streamCount: 0, sessions: [] });
  });

  it('qualité et plage dynamique', () => {
    expect(plexQuality('720')).toBe('720p');
    expect(plexQuality('sd')).toBe('SD');
    expect(plexQuality(null)).toBeNull();
    expect(plexDynamicRange({ colorTrc: 'smpte2084' })).toBe('HDR');
    expect(plexDynamicRange({ colorTrc: 'arib-std-b67' })).toBe('HLG');
    expect(plexDynamicRange({ codec: 'h264' })).toBe('SDR');
    expect(plexDynamicRange({})).toBeNull();
  });
});

describe('Plex, derniers ajouts', () => {
  it('films, épisodes et saisons ; musique et identifiants invalides écartés', () => {
    expect(
      normalizePlexLatest({
        MediaContainer: {
          Metadata: [
            { ratingKey: '1', type: 'movie', title: 'Film', year: 2018, addedAt: 1_795_000_000 },
            {
              ratingKey: '2',
              type: 'episode',
              title: 'Ep',
              grandparentTitle: 'Série',
              grandparentRatingKey: '20',
            },
            {
              ratingKey: '3',
              type: 'season',
              title: 'Saison 2',
              parentTitle: 'Série',
              parentRatingKey: '20',
              parentYear: 2021,
            },
            { ratingKey: '4', type: 'album', title: 'Disque' },
            { ratingKey: '../x', type: 'movie', title: 'Piège' },
          ],
        },
      }),
    ).toEqual([
      {
        id: '1',
        title: 'Film',
        seriesName: null,
        year: '2018',
        mediaType: 'movie',
        poster: 'api/plex/image?item=1',
        addedAt: new Date(1_795_000_000_000).toISOString(),
      },
      {
        id: '2',
        title: 'Ep',
        seriesName: 'Série',
        year: null,
        mediaType: 'episode',
        poster: 'api/plex/image?item=20',
        addedAt: null,
      },
      {
        id: '3',
        title: 'Saison 2',
        seriesName: 'Série',
        year: '2021',
        mediaType: 'season',
        poster: 'api/plex/image?item=20',
        addedAt: null,
      },
    ]);
    expect(normalizePlexLatest('garbage')).toEqual([]);
  });
});

describe('Plex, identifiants externes et « Ouvrir dans Plex »', () => {
  it('agents récents (`Guid`) et anciens (`guid`)', () => {
    expect(externalIds({ Guid: [{ id: 'tmdb://603' }, { id: 'IMDB://tt0133093' }] })).toEqual([
      'tmdb://603',
      'imdb://tt0133093',
    ]);
    expect(externalIds({ guid: 'com.plexapp.agents.thetvdb://81189?lang=fr' })).toEqual([
      'tvdb://81189',
    ]);
    expect(externalIds({ guid: 'plex://movie/5d776' })).toEqual([]);
    expect(plexTmdbId({ type: 'movie', Guid: [{ id: 'tmdb://603' }] })).toEqual({
      type: 'movie',
      id: 603,
    });
    expect(plexTmdbId({ type: 'show', guid: 'com.plexapp.agents.themoviedb://1399' })).toEqual({
      type: 'tv',
      id: 1399,
    });
    expect(plexTmdbId({ type: 'episode', Guid: [{ id: 'tmdb://1' }] })).toBeNull();
  });

  it('index par type : TMDB, puis TVDB, puis IMDb ; lien app.plex.tv', () => {
    const index = buildPlexIndex('machine1', [
      {
        type: 'movie',
        data: {
          MediaContainer: {
            Metadata: [
              { ratingKey: '10', Guid: [{ id: 'tmdb://603' }, { id: 'imdb://tt0133093' }] },
              { ratingKey: 'x', Guid: [{ id: 'tmdb://1' }] },
            ],
          },
        },
      },
      {
        type: 'show',
        data: {
          MediaContainer: { Metadata: [{ ratingKey: '20', Guid: [{ id: 'tvdb://81189' }] }] },
        },
      },
    ]);
    expect(locateInIndex(index, { type: 'movie', tmdbId: 603 })).toBe(plexWebUrl('machine1', '10'));
    expect(locateInIndex(index, { type: 'movie', tmdbId: 9, imdbId: 'tt0133093' })).toBe(
      plexWebUrl('machine1', '10'),
    );
    expect(locateInIndex(index, { type: 'show', tvdbId: 81189 })).toBe(
      plexWebUrl('machine1', '20'),
    );
    // Un film n'est pas cherché parmi les séries.
    expect(locateInIndex(index, { type: 'show', tmdbId: 603 })).toBeNull();
    expect(locateInIndex(index, { type: 'movie', tmdbId: 1 })).toBeNull();
    expect(plexWebUrl('machine1', '10')).toBe(
      'https://app.plex.tv/desktop/#!/server/machine1/details?key=%2Flibrary%2Fmetadata%2F10',
    );
  });

  it('identifiant d’élément', () => {
    expect(isPlexRatingKey('5001')).toBe(true);
    expect(isPlexRatingKey('../x')).toBe(false);
    expect(isPlexRatingKey('')).toBe(false);
  });
});
