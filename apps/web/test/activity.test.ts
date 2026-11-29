// SPDX-License-Identifier: AGPL-3.0-or-later
// Activité (P3e) : logique des graphiques et pages Tautulli et Tracearr
// montées (lectures en cours, statistiques, graphiques, historique).

import type { Chart } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { mount as mountComponent } from '@vue/test-utils';
import BarChart from '../src/features/activity/BarChart.vue';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import {
  activitySummary,
  chartIsEmpty,
  durationLabel,
  seriesColor,
  sessionDecision,
  sessionTech,
  stackChart,
} from '../src/features/activity/activity-api';
import { barIndexAt, niceScale } from '../src/app/chart-hover';
import { ACTIVITY } from './activity-fixtures';
import { click } from './arr-admin-fixtures';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('logique', () => {
  it('empilement, état vide, durées', () => {
    const chart: Chart = {
      categories: ['a', 'b'],
      series: [
        { name: 'M', data: [1, 2] },
        { name: 'T', data: [3] },
      ],
    };
    expect(stackChart(chart)).toEqual({ totals: [4, 2], max: 4 });
    expect(chartIsEmpty({ categories: ['a'], series: [{ name: 'M', data: [0] }] })).toBe(true);
    expect(chartIsEmpty(undefined)).toBe(true);
    expect(chartIsEmpty(chart)).toBe(false);
    expect(durationLabel(0)).toBe('0m');
    expect(durationLabel(7_500)).toBe('2h 05m');
    expect(durationLabel(720)).toBe('12m');
  });

  it('séries colorées par type, mode de lecture, détails techniques, résumé', () => {
    expect(seriesColor('Movies', 1)).toBe('primary');
    expect(seriesColor('TV', 0)).toBe('warning');
    expect(seriesColor('Music', 2)).toBe('success');
    expect(sessionDecision({ transcodeDecision: 'transcode' })).toEqual({
      key: 'dashboard.plex.decision.transcode',
      tone: 'warning',
    });
    expect(sessionDecision({ transcodeDecision: null })).toBeNull();
    const session = ACTIVITY.sessions[0];
    if (session === undefined) throw new Error('session absente');
    expect(
      sessionTech({ ...session, streamVideoCodec: 'hevc', dynamicRange: null }, 'Mbps'),
    ).toMatch(/^h264 → hevc · .* · 8 Mbps · LAN$/);
    const tr = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values);
    expect(
      activitySummary(
        {
          ...ACTIVITY,
          streamCount: 2,
          directPlayCount: 1,
          directStreamCount: 0,
          transcodeCount: 1,
          bandwidth: { totalKbps: 18_000, lanKbps: 12_000, wanKbps: 6_000 },
        },
        tr,
      ),
    ).toBe('2 streams · 1 direct play · 1 transcode · 18 Mbps (LAN 12 · WAN 6)');
  });
});

const t = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values);
const CHART: Chart = { categories: ['2026-11-20'], series: [{ name: 'Movies', data: [3] }] };
const EMPTY_STATS = {
  topMovies: [
    {
      ratingKey: '9',
      title: 'Brume',
      year: '2016',
      poster: null,
      plays: 4,
      duration: 3600,
      usersWatched: 0,
    },
  ],
  topShows: [],
  popularMovies: [],
  popularShows: [],
  topUsers: [],
  topPlatforms: [],
  mostConcurrent: [{ title: 'Concurrent Streams', count: 3, started: 1_776_781_800 }],
};

async function mount(
  path: string,
  routes: Parameters<typeof fakeFetch>[0],
  role: 'admin' | 'user' = 'user',
) {
  const fetch = fakeFetch({
    'GET /api/health/services': () => ({
      body: {
        services: { tautulli: true, tracearr: true, emby: true },
        instances: { radarr: [], sonarr: [] },
        ok: 2,
        total: 2,
        timestamp: '2026-11-21T12:00:00Z',
      },
    }),
    ...routes,
  });
  const services = {
    states: {
      tautulli: { configured: true, disabled: false },
      tracearr: { configured: true, disabled: false },
      emby: { configured: true, disabled: false },
    },
    instances: { radarr: [], sonarr: [] },
    sidebar: {},
  };
  const app = await mountApp(path, bootstrapOf({ user: { ...ADMIN, role }, services }));
  mounted.push(app.wrapper);
  await settle();
  return { ...app, fetch };
}

describe('pages', () => {
  it('Tautulli : en cours, statistiques, graphique, historique et métadonnées', async () => {
    const chartRoutes = Object.fromEntries(
      [
        'plays',
        'activity-hour',
        'activity-dow',
        'clients-stream-type',
        'plays-source-res',
        'plays-stream-res',
        'users-stream-type',
        'concurrent',
      ].map((p) => [`GET /api/tautulli/${p}`, () => ({ body: CHART })]),
    );
    const { fetch } = await mount('/tautulli', {
      'GET /api/tautulli/now-playing': () => ({ body: ACTIVITY }),
      'GET /api/tautulli/user-names': () => ({ body: [{ name: 'alice', id: '1' }] }),
      'GET /api/tautulli/stats': () => ({ body: EMPTY_STATS }),
      'GET /api/tautulli/history': () => ({
        body: [
          {
            ratingKey: '42',
            mediaType: 'movie',
            title: 'Orbite Basse',
            grandparentTitle: null,
            year: '2019',
            episodeCode: null,
            poster: null,
            userDisplayName: 'alice',
            watchedAt: 1_763_700_000,
            percentComplete: 100,
          },
        ],
      }),
      'GET /api/tautulli/libraries': () => ({
        body: [{ name: 'Films', type: 'movie', count: 12, childCount: null }],
      }),
      'GET /api/tautulli/users': () => ({ body: [] }),
      'GET /api/tautulli/metadata/42': () => ({
        body: {
          error: null,
          metadata: {
            mediaType: 'movie',
            title: 'Orbite Basse',
            grandparentTitle: null,
            year: '2019',
            season: null,
            episode: null,
            summary: 'Résumé E2E',
            tagline: null,
            contentRating: null,
            durationMs: 6_000_000,
            genres: [],
            ratings: { critic: null, audience: null },
            directors: [],
            writers: [],
            cast: [],
            studio: null,
            releaseDate: null,
            media: {
              resolution: null,
              videoCodec: null,
              audioCodec: null,
              container: null,
              bitrateKbps: 0,
            },
          },
        },
      }),
      ...chartRoutes,
    });
    expect(document.querySelector('[data-test="session-card"]')?.textContent).toContain(
      'Orbite Basse',
    );
    // En-tête « Activité » et source : Tautulli · Tracearr.
    expect(document.querySelector('[data-test="page-title"]')?.textContent).toBe('Activity');
    expect(
      document
        .querySelector('[data-test="activity-source-tautulli"]')
        ?.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(document.querySelector('[data-test="activity-source-tracearr"]')).not.toBeNull();
    expect(document.querySelector('[data-test="activity-summary"]')?.textContent).toContain(
      '1 stream · 1 direct play · 8 Mbps (LAN 8 · WAN 0)',
    );
    expect(document.querySelector('[data-test="session-mode"]')?.textContent).toBe('Direct Play');
    // Progression en minutes quand la durée est connue (plan des écarts D2).
    expect(document.querySelector('[data-test="session-progress"]')?.textContent).toBe(
      '40 / 100 min',
    );
    // Tuiles : film le plus vu, valeurs absentes en tiret ; graphique par jour.
    const tiles = document.querySelector('[data-test="activity-tiles"]');
    expect(tiles?.querySelector('[data-tile="movie"]')?.textContent).toContain('Brume');
    expect(tiles?.querySelector('[data-tile="movie"]')?.textContent).toContain('4 plays');
    expect(tiles?.querySelector('[data-tile="user"]')?.textContent).toContain('—');
    // Pic de flux : nombre et date du pic (« Tue, Apr 21 14:30 »).
    const peak = tiles?.querySelector('[data-tile="peak"]')?.textContent ?? '';
    expect(peak).toContain('3 streams');
    expect(peak).toMatch(/Apr 21 \d{2}:\d{2}/);
    expect(peak).not.toContain('Concurrent Streams');
    expect(document.querySelector('[data-test="activity-weekdays"]')).not.toBeNull();
    expect(document.querySelector('[data-test="tautulli-stats"]')?.textContent).toContain('Brume');
    expect(document.querySelectorAll('[data-test="bar-chart"]').length).toBeGreaterThan(0);
    expect(document.querySelector('[data-test="tautulli-libraries"]')?.textContent).toContain(
      'Films',
    );
    click('[data-test="tautulli-history-row"]');
    await settle();
    expect(document.querySelector('[data-test="tautulli-metadata"]')?.textContent).toContain(
      'Résumé E2E',
    );
    expect(
      fetch.calls.some((c) => c.url.startsWith('/api/tautulli/stats?range=30&metric=plays')),
    ).toBe(true);
  });

  it('Emby : source du sélecteur, lectures en cours, derniers ajouts', async () => {
    const { fetch } = await mount('/emby', {
      'GET /api/emby/activity': () => ({ body: ACTIVITY }),
      'GET /api/emby/latest': () => ({
        body: [
          {
            id: '3002',
            title: 'La Relève',
            seriesName: 'Marées Hautes',
            year: '2026',
            mediaType: 'episode',
            poster: null,
            addedAt: '2026-11-19T08:30:00Z',
          },
        ],
      }),
      'GET /api/emby/quicklook/3002': () => ({ body: { type: 'tv', id: 77 } }),
      'GET /api/tableau-de-bord/quicklook/tmdb/tv/77': () => ({ status: 404, body: {} }),
    });
    expect(
      document.querySelector('[data-test="activity-source-emby"]')?.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(document.querySelector('[data-test="session-card"]')?.textContent).toContain(
      'Orbite Basse',
    );
    const latest = document.querySelectorAll('[data-test="emby-latest-item"]');
    expect(latest).toHaveLength(1);
    expect(latest[0]?.textContent).toContain('Marées Hautes');
    expect(latest[0]?.textContent).toContain('La Relève');
    (latest[0] as HTMLElement).click();
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/emby/quicklook/3002')).toBe(true);
    click('[data-test="session-card"]');
    await settle();
    expect(document.body.textContent).toContain('40 / 100 min');
  });

  it('Tracearr : onglets (V9) — résumé, statistiques, historique paginé', async () => {
    let historyCalls = 0;
    const { fetch, router } = await mount('/tracearr', {
      'GET /api/tracearr/now-playing': () => ({
        body: { ...ACTIVITY, connected: false, error: 'unreachable', sessions: [] },
      }),
      'GET /api/tracearr/stats': () => ({
        body: {
          activeStreams: 0,
          totalUsers: 3,
          plays30d: 40,
          violations7d: 0,
          todayPlays: 2,
          watchTimeHours: 1.5,
          activeUsersToday: 1,
          alertsLast24h: 0,
        },
      }),
      'GET /api/tracearr/charts': () => ({
        body: {
          plays: CHART,
          concurrent: { categories: [], series: [] },
          hour: { categories: ['00', '01'], series: [{ name: 'Plays', data: [52, 1] }] },
          dow: CHART,
          platforms: CHART,
          quality: {
            directPlay: 1,
            directStream: 0,
            transcode: 1,
            total: 2,
            directPlayPercent: 50,
            directStreamPercent: 0,
            transcodePercent: 50,
          },
        },
      }),
      'GET /api/tracearr/history': () => {
        historyCalls += 1;
        return {
          body: {
            rows: [
              {
                quickLook: null,
                title: `F${historyCalls}`,
                year: null,
                mediaType: 'movie',
                poster: null,
                serverName: null,
                userKey: null,
                userDisplayName: 'bob',
                showTitle: null,
                platform: 'Web',
                watchedAt: 1_763_700_000,
                durationMs: 60_000,
                watched: true,
                percentComplete: 100,
                stoppedAt: 1_763_703_600,
                totalDurationMs: 120_000,
                product: 'Plex Web',
                player: 'Firefox',
                device: null,
                quality: '1080p',
                transcodeDecision: 'transcode',
                videoDecision: null,
                audioDecision: null,
                bitrateKbps: 8000,
              },
            ],
            nextCursor: historyCalls === 1 ? 'abc' : null,
          },
        };
      },
      'GET /api/tracearr/users': () => ({ body: [] }),
    });
    // Résumé : erreur de l'activité, compteurs, aperçu de l'historique, rien des autres onglets.
    expect(document.querySelector('[data-test="activity-error"]')).not.toBeNull();
    expect(document.querySelector('[data-test="tracearr-stats"]')?.textContent).toContain('40');
    expect(document.querySelectorAll('[data-test="tracearr-history-row"]')).toHaveLength(1);
    expect(document.querySelector('[data-test="tracearr-history-more"]')).toBeNull();
    expect(document.querySelector('[data-test="tracearr-users"]')).toBeNull();
    expect(fetch.calls.some((c) => c.url.startsWith('/api/tracearr/charts'))).toBe(false);
    expect(fetch.calls.some((c) => c.url === '/api/tracearr/users')).toBe(false);

    await router.push({ name: 'tracearr-stats' });
    await settle();
    expect(document.querySelector('[data-test="tracearr-quality"]')).not.toBeNull();
    // Infobulle des lectures par heure : « 00h » et ce qui est compté.
    const hourSvg = document.querySelectorAll<SVGElement>('[data-test="bar-chart-svg"]')[1];
    if (hourSvg === undefined) throw new Error('graphique par heure absent');
    hourSvg.getBoundingClientRect = () => ({ left: 0, width: 200 }) as DOMRect;
    hourSvg.dispatchEvent(new MouseEvent('click', { clientX: 10, bubbles: true }));
    await settle();
    const hourTip = document.querySelector('[data-test="chart-tooltip"]');
    expect(hourTip?.textContent).toContain('00h');
    expect(hourTip?.textContent).toContain('52 plays');

    await router.push({ name: 'tracearr-history' });
    await settle();
    click('[data-test="tracearr-history-more"]');
    await settle();
    expect(document.querySelectorAll('[data-test="tracearr-history-row"]')).toHaveLength(2);
    expect(fetch.calls.some((c) => c.url === '/api/tracearr/history?cursor=abc')).toBe(true);
    // Un clic sur une lecture ouvre sa fiche.
    click('[data-test="tracearr-history-row"]');
    await settle();
    const sheet = document.querySelector('[data-test="tracearr-history-detail"]');
    expect(sheet?.textContent).toContain('F1');
    expect(sheet?.textContent).toContain('bob');
    expect(
      sheet?.querySelector('[data-test="tracearr-history-detail-quality"]')?.textContent,
    ).toContain('1080p');
    expect(
      sheet?.querySelector('[data-test="tracearr-history-detail-stream"]')?.textContent,
    ).toContain('Transcode');
    expect(
      sheet?.querySelector('[data-test="tracearr-history-detail-watch_time"]')?.textContent,
    ).toContain('1m');
    expect(sheet?.querySelector('[data-test="tracearr-history-detail-watched"]')).not.toBeNull();
    click('[data-test="dialog-close"]');
    await settle();

    await router.push({ name: 'tracearr-users' });
    await settle();
    expect(document.querySelector('[data-test="tracearr-users"]')).not.toBeNull();
    expect(router.currentRoute.value.path).toBe('/tracearr/utilisateurs');
  });

  it('Tracearr : une lecture en cours s’ouvre sur son détail (V19)', async () => {
    await mount('/tracearr/en-cours', {
      'GET /api/tracearr/now-playing': () => ({
        body: {
          ...ACTIVITY,
          sessions: [
            {
              ...ACTIVITY.sessions[0],
              serverName: 'Salon',
              videoDecision: 'transcode',
              videoCodec: 'hevc',
              streamVideoCodec: 'h264',
              quickLook: { type: 'movie', id: 603 },
            },
          ],
        },
      }),
      'GET /api/tracearr/history': () => ({ body: { rows: [], nextCursor: null } }),
    });
    click('[data-test="session-card"]');
    await settle();
    const detail = document.querySelector('[data-test="session-detail"]');
    expect(detail?.querySelector('[data-test="session-detail-title"]')?.textContent).toBe(
      'Orbite Basse',
    );
    expect(detail?.querySelector('[data-test="session-detail-server"]')?.textContent).toBe('Salon');
    expect(detail?.querySelector('[data-test="session-detail-video"]')?.textContent).toBe(
      `${t('dashboard.plex.decision.transcode')} · hevc → h264`,
    );
    expect(detail?.querySelector('[data-test="session-detail-location"]')?.textContent).toBe(
      t('dashboard.plex.bandwidth.lan'),
    );
    expect(document.querySelector('[data-test="session-detail-open"]')).not.toBeNull();
    // Arrêter une lecture est réservé aux admins.
    expect(document.querySelector('[data-test="session-detail-terminate"]')).toBeNull();
  });

  it('Tracearr : un admin arrête une lecture depuis son détail, avec un message', async () => {
    const SESSION = '33333333-4444-5555-6666-777777777777';
    const { fetch } = await mount(
      '/tracearr/en-cours',
      {
        'GET /api/tracearr/now-playing': () => ({
          body: { ...ACTIVITY, sessions: [{ ...ACTIVITY.sessions[0], sessionKey: SESSION }] },
        }),
        'GET /api/tracearr/history': () => ({ body: { rows: [], nextCursor: null } }),
        [`POST /api/tracearr/streams/${SESSION}/terminate`]: () => ({ body: { ok: true } }),
      },
      'admin',
    );
    click('[data-test="session-card"]');
    await settle();
    click('[data-test="session-detail-terminate"]');
    await settle();
    expect(
      document.querySelector('[data-test="session-terminate-message"]')?.textContent,
    ).toContain('Orbite Basse');
    const input = document.querySelector<HTMLInputElement>(
      '[data-test="session-terminate-reason"] input',
    );
    if (input === null) throw new Error('champ du message absent');
    input.value = '  Pause dîner ';
    input.dispatchEvent(new Event('input'));
    await settle();
    click('[data-test="session-terminate-confirm"]');
    await settle();
    const call = fetch.calls.find((c) => c.method === 'POST');
    expect(call?.url).toBe(`/api/tracearr/streams/${SESSION}/terminate`);
    expect(call?.body).toEqual({ reason: 'Pause dîner' });
    expect(document.querySelector('[data-test="session-detail"]')).toBeNull();
  });

  it('Tracearr : un clic sur un utilisateur ouvre sa fiche (V23)', async () => {
    const KEY = 'AbCdEfGhIjKlMnOpQrStUv';
    const user = {
      key: KEY,
      displayName: 'alice',
      serverName: 'Plex Salon',
      lastSeen: 1_795_000_000,
      plays: 3,
      trustScore: 98,
    };
    const row = {
      quickLook: null,
      title: 'Film A',
      year: null,
      mediaType: 'movie',
      poster: null,
      serverName: null,
      userKey: KEY,
      userDisplayName: 'alice',
      showTitle: null,
      platform: 'Plex Web',
      watchedAt: 1_795_000_000,
      durationMs: 5_400_000,
      watched: true,
      percentComplete: 100,
    };
    const { router, fetch } = await mount('/tracearr/utilisateurs', {
      'GET /api/tracearr/users': () => ({ body: [user, { ...user, key: null, displayName: 'x' }] }),
      [`GET /api/tracearr/users/${KEY}`]: () => ({
        body: {
          user,
          stats: {
            plays: 1,
            watchTimeMs: 5_400_000,
            movies: 1,
            episodes: 0,
            lastSeen: 1_795_000_000,
            platforms: [{ name: 'Plex Web', plays: 1 }],
            topTitles: [{ name: 'Film A', plays: 1 }],
          },
          history: [row],
          scannedRows: 500,
          truncated: true,
        },
      }),
      'GET /api/tracearr/users/inconnu': () => ({ status: 404, body: { code: 'NOT_FOUND' } }),
    });
    // Cartes (V33) : les plus récemment actifs d'abord ; seules celles munies
    // d'un jeton mènent à la fiche.
    const cards = document.querySelectorAll('[data-test="tracearr-user-card"]');
    expect(cards).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-test="tracearr-user-card"][data-linked="true"]'),
    ).toHaveLength(1);
    click('[data-test="tracearr-user-card"][data-linked="true"]');
    await settle();
    expect(router.currentRoute.value.name).toBe('tracearr-user');
    expect(router.currentRoute.value.path).toBe(`/tracearr/utilisateurs/${KEY}`);
    expect(fetch.calls.some((c) => c.url === `/api/tracearr/users/${KEY}`)).toBe(true);
    const stats = document.querySelector('[data-test="tracearr-user-stats"]')?.textContent ?? '';
    expect(stats).toContain('1.5');
    expect(document.querySelector('[data-test="tracearr-user-name"]')?.textContent).toContain(
      'alice',
    );
    expect(document.querySelector('[data-test="tracearr-user-platforms"]')?.textContent).toContain(
      'Plex Web',
    );
    expect(document.querySelectorAll('[data-test="tracearr-user-history-row"]')).toHaveLength(1);
    expect(document.querySelector('[data-test="tracearr-user-window"]')?.textContent).toContain(
      '500',
    );

    await router.push('/tracearr/utilisateurs/inconnu');
    await settle();
    expect(document.querySelector('[data-test="tracearr-user-not-found"]')).not.toBeNull();
  });
});

describe('comparaison Tracearr', () => {
  const usage = (name: string, plays: number, hours: number) => ({
    name,
    plays,
    watchTimeMs: hours * 3_600_000,
  });
  const comparison = (period: string) => ({
    period,
    users: [
      {
        key: 'A'.repeat(22),
        displayName: 'Alice',
        plays: 6,
        watchTimeMs: 2 * 3_600_000,
        movies: 2,
        episodes: 4,
        lastSeen: 1_763_700_000,
        platforms: [usage('Plex Web', 4, 1), usage('Roku', 2, 1)],
      },
      {
        key: null,
        displayName: 'Bob',
        plays: 2,
        watchTimeMs: 5 * 3_600_000,
        movies: 2,
        episodes: 0,
        lastSeen: 1_763_600_000,
        platforms: [usage('Android TV', 2, 5)],
      },
    ],
    platforms: [usage('Plex Web', 4, 1), usage('Android TV', 2, 5), usage('Roku', 2, 1)],
    totals: { plays: 8, watchTimeMs: 7 * 3_600_000 },
    scannedRows: 5000,
    truncated: period === 'all',
  });

  it('classement par lectures ou par durée, plateformes, période, fenêtre atteinte signalée', async () => {
    const { fetch } = await mount('/tracearr/comparaison', {
      'GET /api/tracearr/comparison': (call) => ({
        body: comparison(new URL(call.url, 'http://x').searchParams.get('period') ?? ''),
      }),
    });
    const rows = () => [...document.querySelectorAll('[data-test="tracearr-compare-row"]')];
    const names = () =>
      rows().map((row) => row.querySelector('[data-test="tracearr-compare-name"]')?.textContent);
    expect(fetch.calls.some((c) => c.url === '/api/tracearr/comparison?period=30d')).toBe(true);
    expect(names()).toEqual(['Alice', 'Bob']);
    expect(rows()[0]?.textContent).toContain(t('tracearr.compare.share', { percent: 75 }));
    expect(
      rows()[0]?.querySelector('[data-test="tracearr-compare-platforms"]')?.textContent,
    ).toContain('Plex Web: 4 plays');
    // Fiche de l'utilisateur quand Tracearr donne un jeton.
    expect(rows()[0]?.querySelector('a')?.getAttribute('href')).toBe(
      `/tracearr/utilisateurs/${'A'.repeat(22)}`,
    );
    expect(rows()[1]?.querySelector('a')).toBeNull();
    expect(document.querySelector('[data-test="tracearr-compare-truncated"]')).toBeNull();

    // Par durée : Bob passe devant.
    click('[data-test="tracearr-compare-metric"] button:nth-child(2)');
    await settle();
    expect(names()).toEqual(['Bob', 'Alice']);
    expect(rows()[0]?.querySelector('[data-test="tracearr-compare-value"]')?.textContent).toBe(
      '5h 00m',
    );

    // Depuis le début : nouvelle requête, fenêtre de l'historique atteinte.
    click('[data-test="tracearr-compare-period"] button:nth-child(4)');
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/tracearr/comparison?period=all')).toBe(true);
    expect(document.querySelector('[data-test="tracearr-compare-truncated"]')?.textContent).toBe(
      t('tracearr.compare.truncated', { count: 5000 }),
    );
  });
});

describe('graphique (V8)', () => {
  it('étiquettes de l’axe en HTML, une colonne par catégorie, clairsemées au-delà de 12', () => {
    const categories = Array.from({ length: 24 }, (_, index) => `${index}h`);
    const wrapper = mountComponent(BarChart, {
      global: { plugins: [i18n, createHubarrVuetify().plugin] },
      props: { chart: { categories, series: [{ name: 'Plays', data: categories.map(() => 1) }] } },
    });
    expect(wrapper.find('svg text').exists()).toBe(false);
    const axis = wrapper.get('[data-test="bar-chart-axis"]');
    // Une étiquette sur deux, chacune sur deux colonnes (P5d.7, V32).
    const labels = axis.findAll('span');
    expect(labels.map((label) => label.text())).toEqual(categories.filter((_, i) => i % 2 === 0));
    expect(labels[0]?.attributes('style')).toContain('span 2');
    expect(axis.attributes('style')).toContain('repeat(24');
  });

  it('échelle graduée et infobulle de la catégorie au clic', async () => {
    const wrapper = mountComponent(BarChart, {
      attachTo: document.body,
      global: { plugins: [i18n, createHubarrVuetify().plugin] },
      props: {
        chart: {
          categories: ['Lun', 'Mar', 'Mer'],
          series: [
            { name: 'Direct', data: [3, 7, 0] },
            { name: 'Transcode', data: [1, 4, 2] },
          ],
        },
      },
    });
    // Plafond 11 → échelle ronde 0 à 15 par pas de 5 (`niceScale`).
    expect(
      wrapper.findAll('[data-test="bar-chart-yaxis"] span').map((tick) => tick.text()),
    ).toEqual(['0', '5', '10', '15']);
    const svg = wrapper.get('[data-test="bar-chart-svg"]');
    (svg.element as unknown as SVGElement).getBoundingClientRect = () =>
      ({ left: 0, width: 300 }) as DOMRect;
    await svg.trigger('click', { clientX: 150 });
    const tip = wrapper.get('[data-test="chart-tooltip"]');
    expect(tip.text()).toContain('Mar');
    expect(tip.findAll('[data-test="bar-chart-tip-row"]').map((row) => row.text())).toEqual([
      'Direct7',
      'Transcode4',
    ]);
    expect(tip.text()).toContain(`${t('activity.chart.total')}11`);
    // Flèche à droite : catégorie suivante ; Échap ferme.
    await svg.trigger('keydown', { key: 'ArrowRight' });
    expect(wrapper.get('[data-test="chart-tooltip"]').text()).toContain('Mer');
    await svg.trigger('keydown', { key: 'Escape' });
    expect(wrapper.find('[data-test="chart-tooltip"]').exists()).toBe(false);
    wrapper.unmount();
  });
});

describe('échelle (niceScale)', () => {
  it('pas rond, au moins 1, graduations depuis 0', () => {
    expect(niceScale(0)).toEqual({ max: 1, step: 1, ticks: [0, 1] });
    expect(niceScale(3)).toEqual({ max: 3, step: 1, ticks: [0, 1, 2, 3] });
    expect(niceScale(37)).toEqual({ max: 40, step: 10, ticks: [0, 10, 20, 30, 40] });
    expect(niceScale(9000).step).toBe(2500);
    expect(barIndexAt(-5, { left: 0, width: 100 }, 4)).toBe(0);
    expect(barIndexAt(99, { left: 0, width: 100 }, 4)).toBe(3);
    expect(barIndexAt(10, { left: 0, width: 0 }, 4)).toBeNull();
  });
});
