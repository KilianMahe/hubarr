// SPDX-License-Identifier: AGPL-3.0-or-later
// Historique de Plex (lot 26.2) : résumé et statistiques tirés de la lecture
// partagée, période et troncature, routes `/api/plex/{summary,stats,history}`.

import type { PlexHistory, PlexStats, WatchSummary } from '@hubarr/shared';
import { afterEach, describe, expect, it } from 'vitest';
import type { PlexHistoryRow } from '../../../src/integrations/activity/plex-progress';
import {
  localDay,
  plexStats,
  plexWatchSummary,
  rowsSince,
  type PlexHistoryScan,
} from '../../../src/modules/activity/plex-history';
import { applyServicePatch } from '../../../src/modules/services/config';
import { torrentEnv, type TorrentEnv } from '../torrents/torrent-env';

const PLEX = 'http://plex.test:32400';
const DAY = 86_400;
/** Mercredi 25 novembre 2026, 21 h, heure locale du serveur. */
const NOW = Math.floor(new Date(2026, 10, 25, 21, 0, 0).getTime() / 1000);

function row(partial: Partial<PlexHistoryRow> & { viewedAt: number }): PlexHistoryRow {
  return {
    accountId: '1',
    ratingKey: null,
    historyKey: null,
    mediaType: 'movie',
    title: null,
    seriesName: null,
    seriesKey: null,
    episodeCode: null,
    ...partial,
  };
}

const scan: PlexHistoryScan = {
  rows: [
    row({ viewedAt: NOW - 3_600, ratingKey: '10', title: 'Orbite Basse' }),
    row({
      viewedAt: NOW - 2 * 3_600,
      accountId: '101',
      ratingKey: '21',
      mediaType: 'episode',
      title: 'Le signal',
      seriesName: 'Les Veilleurs',
      seriesKey: '20',
    }),
    row({
      viewedAt: NOW - 2 * DAY,
      accountId: '101',
      ratingKey: '22',
      mediaType: 'episode',
      title: 'La relève',
      seriesName: 'Les Veilleurs',
      seriesKey: '20',
    }),
    row({ viewedAt: NOW - 3 * DAY, accountId: '101', ratingKey: '10', title: 'Orbite Basse' }),
    // Musique : hors statistiques.
    row({ viewedAt: NOW - 3 * DAY, mediaType: 'track', title: 'Fréquences' }),
    // Hors de la période de 7 jours.
    row({ viewedAt: NOW - 20 * DAY, ratingKey: '30', title: 'Ancien' }),
  ],
  truncated: false,
  durations: new Map([
    ['10', 6_000_000],
    ['21', 2_700_000],
    ['22', 2_700_000],
  ]),
  names: new Map([
    ['1', 'alex'],
    ['101', 'carol'],
  ]),
};

describe('calculs', () => {
  it('période : lignes depuis la date ; tronquée seulement si la lecture s’arrête dedans', () => {
    expect(rowsSince(scan, NOW - 7 * DAY).rows).toHaveLength(5);
    const cut = { ...scan, truncated: true };
    // Lecture arrêtée à 20 jours : la période de 7 jours est complète, celle de 30 non.
    expect(rowsSince(cut, NOW - 7 * DAY).truncated).toBe(false);
    expect(rowsSince(cut, NOW - 30 * DAY).truncated).toBe(true);
  });

  it('résumé : films et épisodes, totaux estimés, ni clients ni part transcodée', () => {
    const summary = plexWatchSummary(scan, 7, NOW);
    expect(summary.totals).toEqual({
      plays: 4,
      watchTimeMs: 2 * 6_000_000 + 2 * 2_700_000,
      viewers: 2,
      transcodePercent: null,
    });
    expect(summary.topUsers.map((item) => [item.label, item.plays])).toEqual([
      ['carol', 3],
      ['alex', 1],
    ]);
    expect(summary.topMovies).toEqual([
      {
        id: 'movie:10',
        label: 'Orbite Basse',
        poster: 'api/plex/image?item=10',
        userKey: null,
        plays: 2,
        watchTimeMs: 12_000_000,
      },
    ]);
    expect(summary.topShows[0]).toMatchObject({
      id: 'show:20',
      label: 'Les Veilleurs',
      poster: 'api/plex/image?item=20',
      plays: 2,
    });
    expect(summary.topClients).toEqual([]);
  });

  it('statistiques : tuiles, jours, jours de la semaine, heures, utilisateurs', () => {
    const stats = plexStats(scan, 7, undefined, NOW);
    expect(stats.users).toEqual([
      { id: '1', name: 'alex' },
      { id: '101', name: 'carol' },
    ]);
    expect(stats.totals.plays).toBe(4);
    expect(stats.topMovie?.label).toBe('Orbite Basse');
    expect(stats.topShow?.label).toBe('Les Veilleurs');
    expect(stats.topUser?.label).toBe('carol');
    expect(stats.busiestDay).toEqual({ date: localDay(NOW), plays: 2 });
    expect(stats.daily.categories).toHaveLength(7);
    expect(stats.daily.categories.at(-1)).toBe(localDay(NOW));
    expect(stats.daily.series.map((serie) => serie.name)).toEqual(['movies', 'episodes']);
    expect(stats.daily.series[0]?.data.at(-1)).toBe(1);
    expect(stats.daily.series[1]?.data.at(-1)).toBe(1);
    // `1` = lundi : films mercredi et dimanche, épisodes mercredi et lundi.
    expect(stats.weekdays.categories).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(stats.weekdays.series[0]?.data).toEqual([0, 0, 1, 0, 0, 0, 1]);
    expect(stats.weekdays.series[1]?.data).toEqual([1, 0, 1, 0, 0, 0, 0]);
    expect(stats.hours.categories).toHaveLength(24);
    expect(stats.byUser).toEqual({
      categories: ['carol', 'alex'],
      series: [{ name: 'plays', data: [3, 1] }],
    });
  });

  it('statistiques d’un utilisateur : ses lectures seulement, liste complète des comptes', () => {
    const stats = plexStats(scan, 7, '1', NOW);
    expect(stats.totals.plays).toBe(1);
    expect(stats.users).toHaveLength(2);
    expect(stats.topShow).toBeNull();
  });
});

let env: TorrentEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

describe('routes', () => {
  const json = { headers: { 'content-type': 'application/json' } };
  const container = (body: Record<string, unknown>) => ({ MediaContainer: body });

  async function open(): Promise<TorrentEnv> {
    env = await torrentEnv({ role: 'user', configure: {}, permissions: { plex: 'read' } });
    applyServicePatch(env.database.db, 'plex', { url: PLEX, apiKey: 'p-token' });
    return env;
  }

  it('résumé et statistiques : une seule lecture de l’historique, partagée', async () => {
    const current = await open();
    const pool = current.agent.get(PLEX);
    const now = Math.floor(Date.now() / 1000);
    pool
      .intercept({
        path: (p) => p.startsWith('/status/sessions/history/all?'),
        method: 'GET',
        headers: { 'x-plex-token': 'p-token' },
      })
      .reply(
        200,
        container({
          Metadata: [
            {
              accountID: 1,
              ratingKey: '10',
              type: 'movie',
              title: 'Orbite Basse',
              viewedAt: now - 60,
            },
            {
              accountID: 101,
              ratingKey: '10',
              type: 'movie',
              title: 'Orbite Basse',
              viewedAt: now - DAY,
            },
          ],
        }),
        json,
      );
    pool.intercept({ path: '/accounts', method: 'GET' }).reply(
      200,
      container({
        Account: [
          { id: 1, name: 'alex' },
          { id: 101, name: 'carol' },
        ],
      }),
      json,
    );
    pool
      .intercept({ path: (p) => p.startsWith('/library/metadata/10'), method: 'GET' })
      .reply(200, container({ Metadata: [{ ratingKey: '10', duration: 6_000_000 }] }), json);

    const summary = (await current.browser.get('/api/plex/summary?range=7')).json<WatchSummary>();
    expect(summary).toMatchObject({
      available: true,
      totals: { plays: 2, watchTimeMs: 12_000_000, viewers: 2, transcodePercent: null },
    });
    // Intercepteurs consommés : les statistiques viennent de la même lecture.
    const stats = (
      await current.browser.get('/api/plex/stats?range=30&user=101')
    ).json<PlexStats>();
    expect(stats).toMatchObject({ available: true, range: 30, totals: { plays: 1 } });
    expect(stats.users.map((user) => user.name)).toEqual(['alex', 'carol']);
    // Utilisateur invalide : ignoré (toutes les lectures).
    const all = (await current.browser.get('/api/plex/stats?range=7&user=x')).json<PlexStats>();
    expect(all.totals.plays).toBe(2);
  });

  it('Plex injoignable : résumé et statistiques vides, sans garder l’échec', async () => {
    const current = await open();
    const pool = current.agent.get(PLEX);
    pool
      .intercept({ path: (p) => p.startsWith('/status/sessions/history/all?'), method: 'GET' })
      .reply(500, 'boom');
    pool.intercept({ path: '/accounts', method: 'GET' }).reply(500, 'boom');
    expect((await current.browser.get('/api/plex/summary')).json<WatchSummary>()).toMatchObject({
      available: false,
      range: 30,
    });
    pool
      .intercept({ path: (p) => p.startsWith('/status/sessions/history/all?'), method: 'GET' })
      .reply(200, container({ Metadata: [] }), json);
    pool.intercept({ path: '/accounts', method: 'GET' }).reply(200, container({}), json);
    expect((await current.browser.get('/api/plex/stats')).json<PlexStats>().available).toBe(true);
  });

  it('historique : page avec durée et nom, musique écartée, page suivante, compte filtré', async () => {
    const current = await open();
    const pool = current.agent.get(PLEX);
    const page = Array.from({ length: 26 }, (_, i) => ({
      accountID: 101,
      ratingKey: String(100 + i),
      historyKey: `/status/sessions/history/${String(i)}`,
      type: i === 1 ? 'track' : 'episode',
      title: `Épisode ${String(i)}`,
      grandparentTitle: 'Les Veilleurs',
      grandparentKey: '/library/metadata/20',
      parentIndex: 1,
      index: i,
      viewedAt: 1_000_000 - i,
    }));
    pool
      .intercept({
        path: (p) =>
          p.startsWith('/status/sessions/history/all?') &&
          p.includes('X-Plex-Container-Start=25') &&
          p.includes('X-Plex-Container-Size=26') &&
          p.includes('accountID=101'),
        method: 'GET',
      })
      .reply(200, container({ Metadata: page }), json);
    pool
      .intercept({ path: '/accounts', method: 'GET' })
      .reply(200, container({ Account: [{ id: 101, name: 'carol' }] }), json);
    pool
      .intercept({ path: (p) => p.startsWith('/library/metadata/100,'), method: 'GET' })
      .reply(200, container({ Metadata: [{ ratingKey: '100', duration: 2_700_000 }] }), json);
    const history = (
      await current.browser.get('/api/plex/history?start=25&user=101')
    ).json<PlexHistory>();
    expect(history.available).toBe(true);
    expect(history.nextStart).toBe(50);
    expect(history.rows).toHaveLength(24);
    expect(history.rows[0]).toEqual({
      id: '/status/sessions/history/0',
      ratingKey: '100',
      mediaType: 'episode',
      title: 'Épisode 0',
      seriesName: 'Les Veilleurs',
      episodeCode: 'S01E00',
      poster: 'api/plex/image?item=20',
      userName: 'carol',
      viewedAt: 1_000_000,
      durationMs: 2_700_000,
    });
    expect(history.rows[1]?.durationMs).toBeNull();
  });

  it('historique : Plex injoignable → indisponible, fin de liste', async () => {
    const current = await open();
    current.agent
      .get(PLEX)
      .intercept({ path: (p) => p.startsWith('/status/sessions/history/all?'), method: 'GET' })
      .reply(500, 'boom');
    expect((await current.browser.get('/api/plex/history')).json<PlexHistory>()).toEqual({
      available: false,
      rows: [],
      nextStart: null,
    });
  });
});
