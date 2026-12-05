// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi de lecture (lot 8.2) : lecture des réponses de Plex, de plex.tv et d'Emby.

import { describe, expect, it } from 'vitest';
import {
  embyProgressItem,
  embyUnfinishedShows,
  embyUsers,
  embyViewed,
} from '../../../src/integrations/activity/emby-progress';
import {
  byLastViewed,
  plexAccountNames,
  plexHistoryRows,
  plexUnfinishedShows,
  splitOnDeck,
} from '../../../src/integrations/activity/plex-progress';
import { parseSharedServers } from '../../../src/integrations/plex-tv/client';
import { mapLimit, pausedShows } from '../../../src/modules/watch-progress/progress';

const EMBY_ID = '0123456789abcdef0123456789abcdef';

describe('Plex', () => {
  it('onDeck : commencés d’un côté, prochains épisodes de l’autre', () => {
    const split = splitOnDeck({
      MediaContainer: {
        Metadata: [
          {
            ratingKey: '10',
            type: 'movie',
            title: 'Film',
            year: 2020,
            duration: 6_000_000,
            viewOffset: 1_500_000,
            lastViewedAt: 1_795_000_000,
          },
          {
            ratingKey: '21',
            type: 'episode',
            title: 'Pilote',
            grandparentTitle: 'Série',
            grandparentRatingKey: '20',
            parentIndex: 1,
            index: 2,
            duration: 3_000_000,
          },
          { ratingKey: '30', type: 'track', title: 'Musique' },
          { ratingKey: '../x', type: 'movie' },
        ],
      },
    });
    expect(split.resume).toEqual([
      {
        id: '10',
        mediaType: 'movie',
        title: 'Film',
        seriesName: null,
        seriesId: null,
        episodeCode: null,
        year: '2020',
        poster: 'api/plex/image?item=10',
        progressPercent: 25,
        lastViewedAt: new Date(1_795_000_000_000).toISOString(),
      },
    ]);
    expect(split.nextUp).toEqual([
      expect.objectContaining({
        id: '21',
        mediaType: 'episode',
        seriesName: 'Série',
        seriesId: '20',
        episodeCode: 'S01E02',
        poster: 'api/plex/image?item=20',
        progressPercent: null,
      }),
    ]);
  });

  it('séries non finies : une partie seulement des épisodes vue', () => {
    const shows = plexUnfinishedShows({
      MediaContainer: {
        Metadata: [
          { ratingKey: '1', title: 'A', leafCount: 10, viewedLeafCount: 4, lastViewedAt: 100 },
          { ratingKey: '2', title: 'Finie', leafCount: 10, viewedLeafCount: 10 },
          { ratingKey: '3', title: 'Jamais vue', leafCount: 10, viewedLeafCount: 0 },
          { ratingKey: '4', title: 'B', leafCount: 3, viewedLeafCount: 1 },
        ],
      },
    });
    expect(shows).toEqual([
      {
        id: '1',
        title: 'A',
        poster: 'api/plex/image?item=1',
        remaining: 6,
        percent: 40,
        lastViewedAt: new Date(100_000).toISOString(),
      },
      expect.objectContaining({ id: '4', remaining: 2, percent: 33.3, lastViewedAt: null }),
    ]);
  });

  it('historique : compte, élément, date et titre ; lignes sans compte écartées', () => {
    expect(
      plexHistoryRows({
        MediaContainer: {
          Metadata: [
            {
              accountID: 1,
              ratingKey: '10',
              viewedAt: 200,
              historyKey: '/status/sessions/history/7',
              type: 'episode',
              title: 'Le signal',
              grandparentTitle: 'Les Veilleurs',
              grandparentKey: '/library/metadata/5100',
              parentIndex: 2,
              index: 3,
            },
            { accountID: 101, viewedAt: 100, type: 'movie', title: 'Orbite Basse' },
            { ratingKey: '11', viewedAt: 50 },
          ],
        },
      }),
    ).toEqual([
      {
        accountId: '1',
        ratingKey: '10',
        viewedAt: 200,
        historyKey: '/status/sessions/history/7',
        mediaType: 'episode',
        title: 'Le signal',
        seriesName: 'Les Veilleurs',
        seriesKey: '5100',
        episodeCode: 'S02E03',
      },
      {
        accountId: '101',
        ratingKey: null,
        viewedAt: 100,
        historyKey: null,
        mediaType: 'movie',
        title: 'Orbite Basse',
        seriesName: null,
        seriesKey: null,
        episodeCode: null,
      },
    ]);
  });

  it('noms des comptes du serveur, sans le compte 0', () => {
    expect(
      plexAccountNames({
        MediaContainer: {
          Account: [
            { id: 0, name: '' },
            { id: 1, name: 'alex' },
            { id: 101, name: 'carol' },
            { id: 102 },
          ],
        },
      }),
    ).toEqual(
      new Map([
        ['1', 'alex'],
        ['101', 'carol'],
      ]),
    );
  });

  it('tri par dernière lecture, sans date en dernier, puis par titre', () => {
    const items = [
      { title: 'b', lastViewedAt: null },
      { title: 'a', lastViewedAt: null },
      { title: 'z', lastViewedAt: '2026-11-01T00:00:00.000Z' },
      { title: 'y', lastViewedAt: '2026-11-20T00:00:00.000Z' },
    ].sort(byLastViewed);
    expect(items.map((item) => item.title)).toEqual(['y', 'z', 'a', 'b']);
  });
});

describe('plex.tv : partages d’un serveur', () => {
  it('jeton de chaque utilisateur ; entrées incomplètes écartées', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<MediaContainer friendlyName="myPlex" machineIdentifier="m1" size="3">
  <SharedServer id="1" username="carol" email="c@x" userID="101" accessToken="tok-101" name="Salon" owned="0">
    <Section id="5" key="1" title="Films" type="movie" shared="1"/>
  </SharedServer>
  <SharedServer id="2" username="dave" userID="102"/>
  <SharedServer id="3" userID="abc" accessToken="x"/>
  <SharedServer id="4" userID="104" accessToken="tok&amp;104"/>
</MediaContainer>`;
    expect(parseSharedServers(xml)).toEqual([
      { userId: '101', username: 'carol', accessToken: 'tok-101' },
      { userId: '104', username: null, accessToken: 'tok&104' },
    ]);
    expect(parseSharedServers('')).toEqual([]);
  });
});

describe('Emby', () => {
  it('élément commencé : avancement d’après UserData', () => {
    expect(
      embyProgressItem({
        Id: '3002',
        Type: 'Episode',
        Name: 'La Relève',
        SeriesName: 'Marées',
        SeriesId: '3100',
        ParentIndexNumber: 2,
        IndexNumber: 5,
        RunTimeTicks: 30_000_000_000,
        UserData: {
          PlaybackPositionTicks: 15_000_000_000,
          PlayedPercentage: 50,
          LastPlayedDate: '2026-11-20T10:00:00.0000000Z',
        },
      }),
    ).toEqual({
      id: '3002',
      mediaType: 'episode',
      title: 'La Relève',
      seriesName: 'Marées',
      seriesId: '3100',
      episodeCode: 'S02E05',
      year: null,
      poster: 'api/emby/image?item=3100',
      progressPercent: 50,
      lastViewedAt: '2026-11-20T10:00:00.0000000Z',
    });
    expect(embyProgressItem({ Id: '1', Type: 'Audio' })).toBeNull();
    expect(embyProgressItem({ Id: '1', Type: 'Movie' })?.progressPercent).toBeNull();
  });

  it('séries non finies : part vue entre 0 et 100, épisodes restants', () => {
    const shows = embyUnfinishedShows({
      Items: [
        { Id: '1', Name: 'A', UserData: { PlayedPercentage: 25, UnplayedItemCount: 9 } },
        { Id: '2', Name: 'Vue', UserData: { Played: true, PlayedPercentage: 100 } },
        { Id: '3', Name: 'Jamais', UserData: { UnplayedItemCount: 10 } },
      ],
    });
    expect(shows).toEqual([
      {
        id: '1',
        title: 'A',
        poster: 'api/emby/image?item=1',
        remaining: 9,
        percent: 25,
        lastViewedAt: null,
      },
    ]);
  });

  it('utilisateurs actifs, identifiant en minuscules, triés par nom, dernière activité', () => {
    expect(
      embyUsers([
        {
          Id: EMBY_ID.toUpperCase(),
          Name: 'Zoé',
          LastActivityDate: '2026-12-01T20:00:00Z',
          Policy: { IsAdministrator: true },
        },
        { Id: 'f'.repeat(32), Name: 'Bob', Policy: { IsDisabled: true } },
        { Id: 'court', Name: 'X' },
        { Id: 'a'.repeat(32), Name: 'Alice' },
      ]),
    ).toEqual([
      { id: 'a'.repeat(32), name: 'Alice', lastActivityAt: null, admin: false },
      { id: EMBY_ID, name: 'Zoé', lastActivityAt: '2026-12-01T20:00:00Z', admin: true },
    ]);
  });
});

describe('Emby : titres vus datés (recommandations, lot 31)', () => {
  it('une date par film et par série (son dernier épisode vu), sans date : écarté', () => {
    const played = (date: string | null) => ({ Played: true, LastPlayedDate: date });
    const viewed = embyViewed(
      [
        { Id: '1', ProviderIds: { Tmdb: '603' }, UserData: played('2026-11-20T21:00:00.0000000Z') },
        { Id: '2', ProviderIds: { Tmdb: '604' }, UserData: played(null) },
      ],
      [
        {
          SeriesId: '10',
          ParentIndexNumber: 1,
          IndexNumber: 1,
          UserData: played('2026-11-01T10:00:00Z'),
        },
        {
          SeriesId: '10',
          ParentIndexNumber: 1,
          IndexNumber: 2,
          UserData: played('2026-11-25T10:00:00Z'),
        },
      ],
      [{ Id: '10', ProviderIds: { Tvdb: '121361', Tmdb: '1399' } }],
    );
    expect(viewed.movies).toEqual([['tmdb://603'], ['tmdb://604']]);
    expect(viewed.recent).toEqual([
      { kind: 'movie', ids: ['tmdb://603'], at: '2026-11-20T21:00:00.000Z' },
      { kind: 'show', ids: ['tvdb://121361', 'tmdb://1399'], at: '2026-11-25T10:00:00.000Z' },
    ]);
  });
});

describe('mapLimit', () => {
  it('garde l’ordre et ne dépasse pas la limite', async () => {
    let running = 0;
    let peak = 0;
    const out = await mapLimit([1, 2, 3, 4, 5], 2, async (n) => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 5 - n));
      running -= 1;
      return n * 10;
    });
    expect(out).toEqual([10, 20, 30, 40, 50]);
    expect(peak).toBe(2);
    expect(await mapLimit([], 4, async () => 1)).toEqual([]);
  });
});

describe('séries en pause', () => {
  it('écarte les séries présentes dans « Reprendre » ou « À suivre »', () => {
    const show = (id: string) => ({
      id,
      title: id,
      poster: null,
      remaining: 1,
      percent: 50,
      lastViewedAt: null,
    });
    const episode = (seriesId: string | null) => ({
      id: `e-${String(seriesId)}`,
      mediaType: 'episode' as const,
      title: null,
      seriesName: null,
      seriesId,
      episodeCode: null,
      year: null,
      poster: null,
      progressPercent: null,
      lastViewedAt: null,
    });
    expect(
      pausedShows([show('a'), show('b'), show('c')], [episode('b')], [episode('c'), episode(null)]),
    ).toEqual([show('a')]);
  });
});
