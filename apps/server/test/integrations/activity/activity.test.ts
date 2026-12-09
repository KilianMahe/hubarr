// SPDX-License-Identifier: AGPL-3.0-or-later
// Activité des serveurs média (P3e) : `TautulliClientTest`,
// `TautulliQuickLookResolveTest`, `TracearrClientTest`, `EmbyClientTest`,
// `ProxiedImageTest` et `ActivitySourceTest` portés (normalisations pures).

import { resolveActivitySource } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  dailyPlays,
  episodeCode,
  lastDays,
  localDay,
  rasterContentType,
} from '../../../src/integrations/activity/common';
import {
  embyLocation,
  isEmbyItemId,
  normalizeEmbyLatest,
  normalizeEmbySessions,
  tmdbIdFromItem,
} from '../../../src/integrations/activity/emby';
import {
  isProxyableTautulliImage,
  normalizeTautulliActivity,
  normalizeTautulliChart,
  normalizeTautulliHistory,
  normalizeTautulliMetadata,
  normalizeTautulliStats,
  tautulliSummary,
  tmdbIdFromMetadata,
} from '../../../src/integrations/activity/tautulli';
import {
  isCursor,
  isProxyableTracearrImage,
  isUuid,
  lastSeenByUser,
  normalizeTracearrCharts,
  normalizeTracearrHistory,
  normalizeTracearrStats,
  normalizeTracearrStreams,
  normalizeTracearrUsers,
  tracearrComparison,
  tracearrSummary,
} from '../../../src/integrations/activity/tracearr';

describe('source de l’activité', () => {
  const usable =
    (...ok: string[]) =>
    (service: string) =>
      ok.includes(service);
  it('auto : Tautulli d’abord ; préférence et repli ; rien d’utilisable', () => {
    expect(resolveActivitySource('auto', usable('tautulli', 'tracearr'))).toBe('tautulli');
    expect(resolveActivitySource('tracearr', usable('tautulli', 'tracearr'))).toBe('tracearr');
    expect(resolveActivitySource('tracearr', usable('tautulli'))).toBe('tautulli');
    expect(resolveActivitySource(null, usable())).toBeNull();
  });
});

describe('outils communs', () => {
  it('images matricielles seulement ; codes d’épisode', () => {
    expect(rasterContentType('image/jpg; charset=binary')).toBe('image/jpeg');
    expect(rasterContentType('image/webp')).toBe('image/webp');
    expect(rasterContentType('image/svg+xml')).toBeNull();
    expect(rasterContentType('text/html')).toBeNull();
    expect(episodeCode('episode', 1, 2)).toBe('S01E02');
    expect(episodeCode('episode', null, 2)).toBe('E02');
    expect(episodeCode('movie', 1, 2)).toBeNull();
  });
});

describe('Tautulli', () => {
  const session = {
    session_key: '7',
    rating_key: '42',
    state: 'playing',
    full_title: 'Série - Épisode',
    title: 'Épisode',
    grandparent_title: 'Série',
    media_type: 'episode',
    parent_media_index: '1',
    media_index: '3',
    grandparent_thumb: '/library/metadata/40/thumb/1',
    thumb: '/library/metadata/42/thumb/1',
    friendly_name: 'alice',
    user: 'alice@plex',
    ip_address: '10.0.0.1',
    progress_percent: '140',
    duration: '6720000',
    view_offset: '2520000',
    bandwidth: '8000',
    transcode_decision: 'transcode',
    stream_video_dynamic_range: 'HDR10',
  };

  it('activité : compteurs, bande passante, session normalisée sans champ privé', () => {
    const activity = normalizeTautulliActivity({
      stream_count: '2',
      stream_count_transcode: 1,
      total_bandwidth: 12000,
      lan_bandwidth: 2000,
      wan_bandwidth: 10000,
      sessions: [session, 'garbage'],
    });
    expect(activity).toMatchObject({
      streamCount: 2,
      transcodeCount: 1,
      bandwidth: { totalKbps: 12000, lanKbps: 2000, wanKbps: 10000 },
    });
    const [s] = activity.sessions;
    expect(s).toMatchObject({
      sessionKey: '7',
      title: 'Série - Épisode',
      episodeCode: 'S01E03',
      poster: 'api/tautulli/image?img=%2Flibrary%2Fmetadata%2F40%2Fthumb%2F1',
      userDisplayName: 'alice',
      progressPercent: 100,
      durationMs: 6_720_000,
      viewOffsetMs: 2_520_000,
      dynamicRange: 'HDR10',
      bandwidthKbps: 8000,
    });
    expect(JSON.stringify(s)).not.toContain('10.0.0.1');
    expect(JSON.stringify(s)).not.toContain('alice@plex');
  });

  it('film : affiche du film, titre nu en repli', () => {
    const [s] = normalizeTautulliActivity({
      sessions: [{ media_type: 'movie', title: 'Film', thumb: '/library/metadata/9/thumb/2' }],
    }).sessions;
    expect(s).toMatchObject({
      title: 'Film',
      episodeCode: null,
      poster: 'api/tautulli/image?img=%2Flibrary%2Fmetadata%2F9%2Fthumb%2F2',
    });
  });

  it('chemins d’images proxifiables', () => {
    expect(isProxyableTautulliImage('/library/metadata/1/thumb/2')).toBe(true);
    expect(isProxyableTautulliImage('/library/../etc/passwd')).toBe(false);
    expect(isProxyableTautulliImage('http://evil/x')).toBe(false);
    expect(isProxyableTautulliImage('/photo/x')).toBe(false);
  });

  it('métadonnées : champs, distribution limitée à 8, notes absentes ou nulles', () => {
    const meta = normalizeTautulliMetadata({
      media_type: 'movie',
      title: 'Film',
      year: 2020,
      duration: 5_400_000,
      rating: '0',
      actors: Array.from({ length: 12 }, (_, i) => `Acteur ${i}`),
      media_info: [{ video_full_resolution: '1080p', bitrate: '8000' }],
      user_id: 99,
    });
    expect(meta).toMatchObject({
      title: 'Film',
      year: '2020',
      durationMs: 5_400_000,
      ratings: { critic: 0, audience: null },
      media: { resolution: '1080p', bitrateKbps: 8000 },
    });
    expect(meta.cast).toHaveLength(8);
    expect(normalizeTautulliMetadata({}).media.resolution).toBeNull();
  });

  it('historique : affiche de la série pour un épisode, aucun identifiant Plex', () => {
    const [row] = normalizeTautulliHistory({
      data: [
        {
          media_type: 'episode',
          grandparent_thumb: '/library/a',
          thumb: '/library/b',
          parent_media_index: 2,
          media_index: 5,
          friendly_name: 'bob',
          user: 'bob@plex',
          date: 1700,
          percent_complete: 80,
        },
      ],
    });
    expect(row).toMatchObject({
      episodeCode: 'S02E05',
      poster: 'api/tautulli/image?img=%2Flibrary%2Fa',
      userDisplayName: 'bob',
      watchedAt: 1700,
      percentComplete: 80,
    });
    expect(JSON.stringify(row)).not.toContain('bob@plex');
  });

  it('statistiques : groupes, durées, populaires, simultanés ; vide', () => {
    const stats = normalizeTautulliStats([
      {
        stat_id: 'top_movies',
        rows: [
          { title: 'A', total_plays: 3, total_duration: 7200, thumb: '/library/m', user_id: 5 },
        ],
      },
      {
        stat_id: 'top_users',
        rows: [{ friendly_name: 'alice', total_plays: 9, total_duration: 60 }],
      },
      {
        stat_id: 'popular_tv',
        rows: [{ title: 'S', users_watched: 4, grandparent_thumb: '/library/s' }],
      },
      {
        stat_id: 'most_concurrent',
        rows: [{ title: 'Simultanés', count: 3, started: '1795811400' }],
      },
      'garbage',
    ]);
    expect(stats.topMovies[0]).toMatchObject({
      title: 'A',
      plays: 3,
      duration: 7200,
      poster: 'api/tautulli/image?img=%2Flibrary%2Fm',
    });
    expect(stats.topUsers[0]).toEqual({ userDisplayName: 'alice', plays: 9, duration: 60 });
    expect(stats.popularShows[0]).toMatchObject({ usersWatched: 4 });
    expect(stats.mostConcurrent).toEqual([
      { title: 'Simultanés', count: 3, started: 1_795_811_400 },
    ]);
    expect(normalizeTautulliStats([]).topMovies).toEqual([]);
  });

  it('graphiques : série « Total » retirée, valeurs converties', () => {
    expect(
      normalizeTautulliChart({
        categories: ['a', 'b'],
        series: [{ name: 'Movies', data: ['1', 2] }, { name: 'Total', data: [3, 3] }, 'x'],
      }),
    ).toEqual({ categories: ['a', 'b'], series: [{ name: 'Movies', data: [1, 2] }] });
    expect(normalizeTautulliChart({})).toEqual({ categories: [], series: [] });
  });

  it('fiche TMDB d’après les guids (film, série, saison, épisode)', () => {
    expect(
      tmdbIdFromMetadata({ media_type: 'movie', guids: ['imdb://tt1', 'tmdb://603'] }),
    ).toEqual({ type: 'movie', id: 603 });
    expect(
      tmdbIdFromMetadata({ media_type: 'episode', grandparent_guids: ['tmdb://1399'] }),
    ).toEqual({ type: 'tv', id: 1399 });
    expect(tmdbIdFromMetadata({ media_type: 'season', parent_guids: ['tvdb://1'] })).toBeNull();
    expect(tmdbIdFromMetadata({ media_type: 'track', guids: ['tmdb://1'] })).toBeNull();
  });
});

describe('Tautulli, résumé', () => {
  it('totaux des graphiques, spectateurs comptés, classements en millisecondes', () => {
    const stats = normalizeTautulliStats([
      {
        stat_id: 'top_movies',
        rows: [
          {
            rating_key: '42',
            title: 'Orbite',
            thumb: '/library/metadata/42/thumb/1',
            total_plays: 3,
            total_duration: 60,
          },
          { rating_key: '43', title: null, total_plays: 9 },
        ],
      },
      {
        stat_id: 'top_tv',
        rows: [{ rating_key: '90', title: 'Les Veilleurs', total_plays: 5, total_duration: 10 }],
      },
      {
        stat_id: 'top_platforms',
        rows: [{ platform: 'Android', total_plays: 4, total_duration: 2 }],
      },
    ]);
    const users = normalizeTautulliStats([
      {
        stat_id: 'top_users',
        rows: [
          { friendly_name: 'alice', total_plays: 6, total_duration: 30 },
          { friendly_name: 'bob', total_plays: 2, total_duration: 5 },
        ],
      },
    ]).topUsers;
    const chart = (series: [string, number[]][]) => ({
      categories: ['a', 'b'],
      series: series.map(([name, data]) => ({ name, data })),
    });
    const summary = tautulliSummary(
      30,
      stats,
      users,
      chart([
        ['Movies', [1, 2]],
        ['TV', [3, 2]],
      ]),
      chart([['Movies', [60, 40]]]),
      chart([
        ['Direct Play', [2, 3]],
        ['Direct Stream', [1, 0]],
        ['Transcode', [1, 1]],
      ]),
    );
    expect(summary.totals).toEqual({
      plays: 8,
      watchTimeMs: 100_000,
      viewers: 2,
      transcodePercent: 25,
    });
    expect(summary.topMovies).toEqual([
      {
        id: 'movie:42',
        label: 'Orbite',
        poster: 'api/tautulli/image?img=%2Flibrary%2Fmetadata%2F42%2Fthumb%2F1',
        userKey: null,
        plays: 3,
        watchTimeMs: 60_000,
      },
    ]);
    expect(summary.topShows.map((m) => m.label)).toEqual(['Les Veilleurs']);
    expect(summary.topUsers.map((u) => [u.label, u.watchTimeMs])).toEqual([
      ['alice', 30_000],
      ['bob', 5_000],
    ]);
    expect(summary.topClients.map((c) => c.label)).toEqual(['Android']);
    expect(summary).toMatchObject({ available: true, truncated: false });
    const empty = { categories: [], series: [] };
    expect(tautulliSummary(7, stats, [], empty, empty, empty).totals.transcodePercent).toBeNull();
  });

  it('résumé : lectures par jour des 7 derniers jours, tirées du graphique des lectures', () => {
    const now = Date.parse('2026-12-06T12:00:00');
    const days = lastDays(now);
    const empty = { categories: [], series: [] };
    const plays = {
      // Le 1er jour du graphique sort de la fenêtre ; un jour sans catégorie vaut 0.
      categories: ['2026-11-29', days[0] ?? '', days[6] ?? ''],
      series: [
        { name: 'Movies', data: [9, 1, 2] },
        { name: 'TV', data: [9, 1, 3] },
      ],
    };
    const summary = tautulliSummary(30, normalizeTautulliStats([]), [], plays, empty, empty, now);
    expect(summary.daily).toHaveLength(7);
    expect(summary.daily[0]).toEqual({ date: '2026-11-30', plays: 2 });
    expect(summary.daily[3]).toEqual({ date: '2026-12-03', plays: 0 });
    expect(summary.daily[6]).toEqual({ date: '2026-12-06', plays: 5 });
  });
});

describe('lectures par jour', () => {
  it('7 jours du plus ancien à aujourd’hui, lectures hors fenêtre ignorées', () => {
    const now = Date.parse('2026-12-06T12:00:00');
    const unix = (iso: string) => Math.floor(Date.parse(iso) / 1000);
    const daily = dailyPlays(
      [
        unix('2026-12-06T08:00:00'),
        unix('2026-12-06T23:30:00'),
        unix('2026-11-30T00:10:00'),
        unix('2026-11-29T23:50:00'),
        0,
      ],
      now,
    );
    expect(daily.map((d) => d.date)).toEqual(lastDays(now));
    expect(daily.map((d) => d.plays)).toEqual([1, 0, 0, 0, 0, 0, 2]);
    expect(localDay(unix('2026-12-06T23:30:00'))).toBe('2026-12-06');
  });
});

describe('Tracearr', () => {
  const SERVER = '11111111-2222-3333-4444-555555555555';
  it('flux : résumé, cartes communes, décisions, appareil égal au produit retiré, sans champ privé', () => {
    const activity = normalizeTracearrStreams(
      {
        summary: {
          total: 3,
          direct_plays: 1,
          direct_streams: 1,
          transcodes: 1,
          total_bitrate: '24 Mbps',
        },
        data: [
          {
            media_type: 'movie',
            media_title: 'Film',
            tmdb_id: 603,
            server_id: SERVER,
            thumb_path: '/library/1/thumb',
            username: 'alice',
            ip_address: '1.2.3.4',
            is_transcode: true,
            bitrate: 20000,
            duration_ms: 1000,
            progress_ms: 250,
            product: 'Plex Web',
            device: 'Plex Web',
          },
          {
            mediaType: 'episode',
            showTitle: 'Série',
            seasonNumber: 1,
            episodeNumber: 2,
            mediaTitle: 'Ep',
            videoDecision: 'copy',
          },
          { mediaType: 'track', artistName: 'Artiste', mediaTitle: 'Piste' },
        ],
      },
      null,
    );
    expect(activity).toMatchObject({
      streamCount: 3,
      directPlayCount: 1,
      transcodeCount: 1,
      totalBitrate: '24 Mbps',
      bandwidth: null,
    });
    const [movie, episode, track] = activity.sessions;
    expect(movie).toMatchObject({
      title: 'Film',
      quickLook: { type: 'movie', id: 603 },
      transcodeDecision: 'transcode',
      device: null,
      progressPercent: 25,
      durationMs: 1000,
      viewOffsetMs: 250,
    });
    expect(movie?.poster).toBe(`api/tracearr/image?server=${SERVER}&img=%2Flibrary%2F1%2Fthumb`);
    expect(JSON.stringify(movie)).not.toContain('1.2.3.4');
    expect(episode).toMatchObject({ title: 'Série — S01E02 · Ep', transcodeDecision: 'copy' });
    expect(track).toMatchObject({ title: 'Artiste — Piste', transcodeDecision: 'direct play' });
    expect(normalizeTracearrStreams({ data: 'x' }, null).sessions).toEqual([]);
  });

  it('série en v2 : fiche TMDB de la série', () => {
    const show = '99999999-2222-3333-4444-555555555555';
    const [s] = normalizeTracearrStreams(
      { data: [{ mediaType: 'episode', showMediaId: show }] },
      (id) => (id === show ? 1399 : null),
    ).sessions;
    expect(s?.quickLook).toEqual({ type: 'tv', id: 1399 });
  });

  it('statistiques', () => {
    expect(
      normalizeTracearrStats(
        { activeStreams: 2, totalUsers: 5, totalSessions: 40, recentViolations: 1 },
        { todayPlays: 3, watchTimeHours: 1.26 },
      ),
    ).toEqual({
      activeStreams: 2,
      totalUsers: 5,
      plays30d: 40,
      violations7d: 1,
      todayPlays: 3,
      watchTimeHours: 1.3,
      activeUsersToday: 0,
      alertsLast24h: 0,
    });
  });

  it('graphiques : lectures triées et additionnées, simultanés, heures, forme vide', () => {
    const charts = normalizeTracearrCharts({
      plays: [
        { date: '2026-11-20T00:00:00', count: 2 },
        { date: '2026-11-19T00:00:00', count: 1 },
        { date: '2026-11-20T00:00:00', count: 3 },
      ],
      concurrent: [{ date: '2026-11-19T14:00:00', direct: 1, directStream: 0, transcode: 2 }],
      byHourOfDay: [{ hour: 3, count: 4 }],
      byDayOfWeek: [{ day: 1, name: 'Lun', count: 0 }],
      quality: { directPlay: 5, total: 10, directPlayPercent: 50 },
    });
    expect(charts.plays).toEqual({
      categories: ['2026-11-19', '2026-11-20'],
      series: [{ name: 'Plays', data: [1, 5] }],
    });
    expect(charts.concurrent.categories).toEqual(['11-19 14h']);
    expect(charts.concurrent.series.map((s) => s.name)).toEqual([
      'Direct Play',
      'Direct Stream',
      'Transcode',
    ]);
    expect(charts.hour).toEqual({ categories: ['03'], series: [{ name: 'Plays', data: [4] }] });
    expect(charts.dow).toEqual({ categories: [], series: [] });
    expect(charts.quality).toMatchObject({ directPlay: 5, total: 10, directPlayPercent: 50 });
    expect(normalizeTracearrCharts({}).plays).toEqual({ categories: [], series: [] });
  });

  it('historique sans identifiant d’utilisateur ; dernière lecture tirée de l’historique', () => {
    const [row] = normalizeTracearrHistory(
      {
        data: [
          {
            media_type: 'movie',
            media_title: 'F',
            tmdb_id: 7,
            user: { id: 'u1', username: 'alice' },
            started_at: '2026-11-20T10:00:00Z',
            total_duration_ms: 100,
            progress_ms: 50,
            watched: true,
          },
        ],
      },
      null,
    );
    expect(row).toMatchObject({
      title: 'F',
      userDisplayName: 'alice',
      percentComplete: 50,
      watched: true,
      quickLook: { type: 'movie', id: 7 },
    });
    // Valeur JSON entière : la clé HMAC (base64url, secret aléatoire) peut contenir « u1 » par hasard.
    expect(JSON.stringify(row)).not.toContain('"u1"');
    // Sans détail technique : champs nuls, mode de lecture inconnu.
    expect(row).toMatchObject({ transcodeDecision: null, bitrateKbps: null, stoppedAt: null });
    const [detailed] = normalizeTracearrHistory(
      {
        data: [
          {
            media_type: 'movie',
            media_title: 'F',
            started_at: '2026-11-20T10:00:00Z',
            stopped_at: '2026-11-20T11:30:00Z',
            total_duration_ms: 6_000_000,
            product: 'Plex Web',
            device: 'Plex Web',
            player: 'Firefox',
            resolution: '1080p',
            is_transcode: true,
            bitrate: 8000,
            ip_address: '1.2.3.4',
          },
        ],
      },
      null,
    );
    expect(detailed).toMatchObject({
      stoppedAt: Math.floor(Date.parse('2026-11-20T11:30:00Z') / 1000),
      totalDurationMs: 6_000_000,
      product: 'Plex Web',
      device: null,
      player: 'Firefox',
      quality: '1080p',
      transcodeDecision: 'transcode',
      bitrateKbps: 8000,
    });
    expect(JSON.stringify(detailed)).not.toContain('1.2.3.4');
    const seen = lastSeenByUser({
      data: [
        { user: { id: 'u1' }, startedAt: '2026-11-20T10:00:00Z' },
        { user: { id: 'u1' }, startedAt: '2026-11-19T10:00:00Z' },
      ],
    });
    const users = normalizeTracearrUsers(
      { data: [{ id: 'u1', username: 'alice', sessionCount: 4, trustScore: '90' }] },
      seen,
    );
    expect(users[0]).toMatchObject({
      displayName: 'alice',
      plays: 4,
      trustScore: 90,
      lastSeen: Date.parse('2026-11-20T10:00:00Z') / 1000,
    });
  });

  it('comparaison : regroupée par jeton (sinon par nom), nom de la liste des utilisateurs, plus actifs d’abord', () => {
    const base = {
      quickLook: null,
      title: null,
      year: null,
      poster: null,
      serverName: null,
      showTitle: null,
      watched: true,
      percentComplete: 100,
    };
    const rows = [
      {
        ...base,
        userKey: 'k1',
        userDisplayName: 'alice',
        mediaType: 'movie',
        platform: 'Web',
        watchedAt: 10,
        durationMs: 100,
      },
      {
        ...base,
        userKey: 'k1',
        userDisplayName: 'alice',
        mediaType: 'episode',
        platform: null,
        watchedAt: 30,
        durationMs: 50,
      },
      {
        ...base,
        userKey: null,
        userDisplayName: 'carol',
        mediaType: 'episode',
        platform: 'TV',
        watchedAt: 20,
        durationMs: 400,
      },
      {
        ...base,
        userKey: null,
        userDisplayName: 'carol',
        mediaType: 'movie',
        platform: 'TV',
        watchedAt: 25,
        durationMs: 400,
      },
      {
        ...base,
        userKey: 'k2',
        userDisplayName: 'dan',
        mediaType: 'movie',
        platform: 'Web',
        watchedAt: 5,
        durationMs: 10,
      },
      {
        ...base,
        userKey: null,
        userDisplayName: null,
        mediaType: 'movie',
        platform: 'Web',
        watchedAt: 5,
        durationMs: 10,
      },
    ];
    const result = tracearrComparison(rows, '30d', new Map([['k1', 'Alice']]), {
      scannedRows: 9,
      truncated: true,
    });
    // Égalité de lectures : la durée départage (carol avant Alice).
    expect(result.users.map((u) => [u.key, u.displayName, u.plays, u.watchTimeMs])).toEqual([
      [null, 'carol', 2, 800],
      ['k1', 'Alice', 2, 150],
      ['k2', 'dan', 1, 10],
    ]);
    expect(result.users[1]).toMatchObject({ movies: 1, episodes: 1, lastSeen: 30 });
    // Égalité : ordre alphabétique.
    expect(result.users[1]?.platforms.map((p) => p.name)).toEqual(['—', 'Web']);
    expect(result.platforms).toEqual([
      { name: 'TV', plays: 2, watchTimeMs: 800 },
      { name: 'Web', plays: 2, watchTimeMs: 110 },
      { name: '—', plays: 1, watchTimeMs: 50 },
    ]);
    expect(result).toMatchObject({
      period: '30d',
      // La lecture sans utilisateur est ignorée.
      totals: { plays: 5, watchTimeMs: 960 },
      scannedRows: 9,
      truncated: true,
    });
  });

  it('résumé : indicateurs, classements et part transcodée des lectures au mode connu', () => {
    const base = {
      quickLook: null,
      year: null,
      poster: null,
      serverName: null,
      showTitle: null,
      watched: true,
      percentComplete: 100,
      watchedAt: 1,
      platform: 'Web',
    };
    const movie = (user: string | null, name: string | null, title: string, extra = {}) => ({
      ...base,
      userKey: user,
      userDisplayName: name,
      mediaType: 'movie',
      title,
      durationMs: 1000,
      ...extra,
    });
    const rows = [
      movie('k1', 'alice', 'Orbite', {
        quickLook: { type: 'movie' as const, id: 42 },
        poster: 'api/tracearr/image?a',
        transcodeDecision: 'transcode',
      }),
      movie('k1', 'alice', 'Orbite (copie)', {
        quickLook: { type: 'movie' as const, id: 42 },
        transcodeDecision: 'direct play',
      }),
      movie(null, 'carol', 'Seul', { year: '2020', platform: null, product: 'Plex HTPC' }),
      {
        ...base,
        userKey: 'k2',
        userDisplayName: 'bob',
        mediaType: 'episode',
        title: 'Les Veilleurs - S01E01',
        showTitle: 'Les Veilleurs',
        platform: 'TV',
        durationMs: 500,
        transcodeDecision: 'copy',
      },
      movie(null, null, 'Anonyme', { platform: null }),
    ];
    const summary = tracearrSummary(rows, 30, new Map([['k1', 'Alice']]), true);
    expect(summary).toMatchObject({
      range: 30,
      available: true,
      totals: { plays: 5, watchTimeMs: 4500, viewers: 3, transcodePercent: 33 },
      truncated: true,
    });
    expect(summary.topUsers.map((u) => [u.label, u.plays, u.userKey])).toEqual([
      ['Alice', 2, 'k1'],
      ['carol', 1, null],
      ['bob', 1, 'k2'],
    ]);
    // Même fiche TMDB : un seul film, avec la première affiche.
    expect(summary.topMovies.map((m) => [m.label, m.plays, m.poster])).toEqual([
      ['Orbite', 2, 'api/tracearr/image?a'],
      ['Anonyme', 1, null],
      ['Seul', 1, null],
    ]);
    expect(summary.topShows.map((m) => [m.label, m.watchTimeMs])).toEqual([['Les Veilleurs', 500]]);
    expect(summary.topClients.map((c) => [c.label, c.plays])).toEqual([
      ['Web', 2],
      ['Plex HTPC', 1],
      ['TV', 1],
    ]);
    // Lectures par jour : 7 jours jusqu'à `nowMs`, au jour de chaque lecture.
    const at = Math.floor(Date.parse('2026-12-05T20:00:00') / 1000);
    const week = tracearrSummary(
      [movie('k1', 'a', 'X', { watchedAt: at })],
      7,
      new Map(),
      false,
      Date.parse('2026-12-06T12:00:00'),
    ).daily;
    expect(week.map((d) => d.plays)).toEqual([0, 0, 0, 0, 0, 1, 0]);
    // Aucun mode de lecture connu : part transcodée inconnue.
    expect(tracearrSummary([movie('k1', 'a', 'X')], 7, new Map(), false).totals).toMatchObject({
      transcodePercent: null,
    });
  });

  it('validations : curseur, image, UUID', () => {
    expect(isCursor('p2')).toBe(true);
    expect(isCursor('abc_DEF-1')).toBe(true);
    expect(isCursor('a b')).toBe(false);
    expect(isProxyableTracearrImage('/library/1/thumb?tag=abc')).toBe(true);
    expect(isProxyableTracearrImage('//evil.com/x')).toBe(false);
    expect(isProxyableTracearrImage('/a/../b')).toBe(false);
    expect(isUuid(SERVER)).toBe(true);
    expect(isUuid('nope')).toBe(false);
  });
});

describe('Emby', () => {
  const movie = {
    Id: 's1',
    UserName: 'alice',
    Client: 'Emby Web',
    DeviceName: 'Chrome',
    RemoteEndPoint: '192.168.1.10',
    PlayState: { PlayMethod: 'DirectPlay', PositionTicks: 18_000_000_000, IsPaused: false },
    NowPlayingItem: {
      Id: 'abcdef0123456789abcdef0123456789',
      Type: 'Movie',
      Name: 'Film',
      ProductionYear: 2020,
      RunTimeTicks: 72_000_000_000,
      Bitrate: 8_000_000,
      MediaStreams: [
        { Type: 'Video', Codec: 'hevc', Width: 3840, Height: 2160, VideoRange: 'HDR' },
        { Type: 'Audio', Codec: 'eac3' },
      ],
    },
  };
  it('sessions : inactives ignorées, compteurs dérivés, bande passante par réseau', () => {
    const activity = normalizeEmbySessions([
      { Id: 'idle', UserName: 'bob' },
      movie,
      {
        Id: 's2',
        RemoteEndPoint: '8.8.8.8',
        PlayState: { PlayMethod: 'Transcode' },
        TranscodingInfo: { Bitrate: 4_000_000, VideoCodec: 'h264', IsAudioDirect: true },
        NowPlayingItem: {
          Id: '12',
          SeriesId: '10',
          Type: 'Episode',
          SeriesName: 'Série',
          ParentIndexNumber: 1,
          IndexNumber: 2,
          Name: 'Ep',
          MediaStreams: [
            { Type: 'Video', Codec: 'hevc' },
            { Type: 'Audio', Codec: 'aac' },
          ],
        },
      },
    ]);
    expect(activity).toMatchObject({
      streamCount: 2,
      directPlayCount: 1,
      transcodeCount: 1,
      bandwidth: { lanKbps: 8000, wanKbps: 4000, totalKbps: 12000 },
    });
    const [film, episode] = activity.sessions;
    expect(film).toMatchObject({
      title: 'Film',
      quality: '4K',
      dynamicRange: 'HDR',
      progressPercent: 25,
      durationMs: 7_200_000,
      viewOffsetMs: 1_800_000,
      location: 'lan',
      poster: 'api/emby/image?item=abcdef0123456789abcdef0123456789',
    });
    expect(episode).toMatchObject({
      title: 'Série - S01E02 - Ep',
      poster: 'api/emby/image?item=10',
      streamVideoCodec: 'h264',
      streamAudioCodec: 'aac',
      videoDecision: 'transcode',
      audioDecision: 'copy',
      location: 'wan',
    });
    expect(JSON.stringify(activity)).not.toContain('192.168.1.10');
    expect(normalizeEmbySessions('garbage')).toMatchObject({ streamCount: 0, sessions: [] });
    // Sans durée connue : pas de minutes, le pourcentage reste.
    expect(episode?.durationMs).toBeNull();
  });

  it('identifiants, adresse, fiche TMDB', () => {
    expect(isEmbyItemId('123')).toBe(true);
    expect(isEmbyItemId('abcdef0123456789abcdef0123456789')).toBe(true);
    expect(isEmbyItemId('../x')).toBe(false);
    expect(embyLocation('::ffff:10.0.0.2')).toBe('lan');
    expect(embyLocation('8.8.8.8:1234')).toBe('wan');
    expect(embyLocation('host')).toBeNull();
    expect(tmdbIdFromItem({ Type: 'Movie', ProviderIds: { Tmdb: '603' } })).toEqual({
      type: 'movie',
      id: 603,
    });
    expect(tmdbIdFromItem({ Type: 'Episode', ProviderIds: { Tmdb: '1' } })).toBeNull();
  });
});

describe('Emby, derniers ajouts', () => {
  it('films et épisodes ; identifiant invalide ignoré ; affiche de la série', () => {
    expect(
      normalizeEmbyLatest({
        Items: [
          {
            Id: '3001',
            Type: 'Movie',
            Name: 'Film',
            ProductionYear: 2018,
            DateCreated: '2026-11-20T18:00:00Z',
          },
          { Id: '3002', Type: 'Episode', Name: 'Ep', SeriesName: 'Série', SeriesId: '3100' },
          { Id: '../x', Type: 'Movie', Name: 'Piège' },
          'garbage',
        ],
      }),
    ).toEqual([
      {
        id: '3001',
        title: 'Film',
        seriesName: null,
        year: '2018',
        mediaType: 'movie',
        poster: 'api/emby/image?item=3001',
        addedAt: '2026-11-20T18:00:00Z',
      },
      {
        id: '3002',
        title: 'Ep',
        seriesName: 'Série',
        year: null,
        mediaType: 'episode',
        poster: 'api/emby/image?item=3100',
        addedAt: null,
      },
    ]);
    expect(normalizeEmbyLatest(null)).toEqual([]);
  });
});
