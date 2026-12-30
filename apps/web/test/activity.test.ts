// SPDX-License-Identifier: AGPL-3.0-or-later
// Activité (P3e ; page unique, lot 9 de la refonte Cinéma) : logique des
// graphiques et page Activité montée (onglets communs fusionnés, Mon Plex,
// Utilisateurs, Comparaison, Tautulli).

import type { Chart, UserPermissions } from '@hubarr/shared';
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
import { hubActivity } from '../src/features/activity/activity-hub';
import { barIndexAt, niceScale } from '../src/app/chart-hover';
import { ACTIVITY } from './activity-fixtures';
import { click } from './arr-admin-fixtures';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, setViewportWidth, settle } from './helpers';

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
    // Répartition inconnue (données fusionnées) : le total seul.
    const merged = hubActivity({
      sources: [],
      streamCount: 1,
      directPlayCount: 1,
      directStreamCount: 0,
      transcodeCount: 0,
      bandwidthKbps: 38_300,
      sessions: [],
    });
    if (merged === undefined) throw new Error('activité absente');
    expect(activitySummary(merged, tr)).toBe('1 stream · 1 direct play · 38.3 Mbps');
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
  // Lecture des sources : un compte sans droit sur Plex/Emby n'aurait que « Mon Plex ».
  permissions: UserPermissions = { tautulli: 'read', tracearr: 'read', emby: 'read', plex: 'read' },
) {
  const fetch = fakeFetch({
    'GET /api/health/services': () => ({
      body: {
        services: { tautulli: true, tracearr: true, emby: true, plex: true },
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
      plex: { configured: true, disabled: false },
    },
    instances: { radarr: [], sonarr: [] },
    sidebar: {},
  };
  const app = await mountApp(
    path,
    bootstrapOf({ user: { ...ADMIN, role, permissions }, services }),
  );
  mounted.push(app.wrapper);
  await settle();
  return { ...app, fetch };
}

// Fixtures de la page Activité fusionnée (lot 9).
const STATES = (...down: string[]) =>
  (['tracearr', 'tautulli', 'plex', 'emby'] as const).map((service) => ({
    service,
    available: !down.includes(service),
  }));
const HUB = {
  sources: ['tracearr', 'tautulli', 'plex', 'emby'],
  servers: [
    { key: 'plex e2e', name: 'Plex E2E', kind: 'plex' },
    { key: 'emby e2e', name: 'Emby E2E', kind: 'emby' },
  ],
};
const PLAY = {
  id: 'p1',
  sources: ['tracearr', 'tautulli', 'plex'],
  serverKey: 'plex e2e',
  serverName: 'Plex E2E',
  mediaType: 'movie',
  title: 'Lecture 1',
  showTitle: null,
  episodeCode: null,
  year: '2024',
  poster: null,
  quickLook: null,
  ratingKey: '5003',
  ratingSource: 'plex',
  userName: 'alice',
  userKey: null,
  startedAt: 1_795_000_000,
  stoppedAt: 1_795_003_600,
  watchedMs: 3_600_000,
  totalDurationMs: 3_600_000,
  percentComplete: 100,
  platform: 'Firefox',
  product: 'Plex Web',
  player: 'Firefox',
  device: null,
  quality: '1080p',
  transcodeDecision: 'transcode',
  videoDecision: null,
  audioDecision: null,
  bitrateKbps: 8000,
  watched: true,
};
const SESSION = {
  ...ACTIVITY.sessions[0],
  id: 's1',
  sources: ['tracearr', 'plex'],
  serverKey: 'plex e2e',
  serverName: 'Plex E2E',
  terminateId: null,
  ratingSource: 'plex',
};
const hubNow = (sessions: object[], ...down: string[]) => ({
  sources: STATES(...down),
  streamCount: sessions.length,
  directPlayCount: sessions.length,
  directStreamCount: 0,
  transcodeCount: 0,
  bandwidthKbps: 8000,
  sessions,
});
const RANK = {
  id: 'user:alice',
  label: 'alice',
  poster: null,
  userKey: null,
  plays: 8,
  watchTimeMs: 3_600_000,
};
const HUB_SUMMARY = {
  range: 30,
  period: 'month',
  available: true,
  totals: { plays: 12, watchTimeMs: 7_200_000, viewers: 2, transcodePercent: 25 },
  topUsers: [RANK],
  topMovies: [],
  topShows: [],
  topClients: [],
  daily: [],
  truncated: false,
  sources: STATES(),
  today: { plays: 2, watchTimeMs: 3_600_000, viewers: 1 },
  month: { plays: 12, viewers: 2 },
  alerts7d: 3,
  recent: [PLAY],
};
const split = (categories: string[]) => ({
  categories,
  series: [
    { name: 'movies', data: categories.map(() => 1) },
    { name: 'episodes', data: categories.map(() => 2) },
  ],
});
const HUB_STATS = {
  period: 'month',
  sources: STATES('tautulli'),
  available: true,
  truncated: false,
  users: [{ id: 'user:alice', name: 'alice' }],
  totals: {
    plays: 12,
    watchTimeMs: 7_200_000,
    viewers: 2,
    transcodePercent: 25,
    peakConcurrent: 3,
  },
  topUsers: [RANK],
  topMovies: [{ ...RANK, id: 'movie:lecture 1', label: 'Lecture 1' }],
  topShows: [],
  topClients: [],
  busiestDay: { date: '2026-11-20', plays: 5 },
  quality: { directPlay: 3, directStream: 1, transcode: 1 },
  daily: split(['2026-11-19', '2026-11-20']),
  weekdays: split(['1', '2', '3', '4', '5', '6', '7']),
  hours: split(['0', '1']),
  concurrent: { categories: ['2026-11-20'], series: [{ name: 'peak', data: [3] }] },
  platforms: split(['Firefox']),
  byUser: { categories: ['alice'], series: [{ name: 'plays', data: [8] }] },
};
const tabs = () =>
  [...document.querySelectorAll('[data-test="activity-nav"] .v-tab')].map((tab) =>
    tab.textContent.trim(),
  );

describe('page Activité', () => {
  it('Résumé : en-tête unique, onglets selon les sources, tuiles, lecture vue par trois sources', async () => {
    const { fetch } = await mount('/activite', {
      'GET /api/activite': () => ({ body: HUB }),
      'GET /api/activite/resume': () => ({ body: HUB_SUMMARY }),
      'GET /api/activite/en-cours': () => ({ body: hubNow([SESSION]) }),
      'GET /api/plex/quicklook/5003': () => ({ body: { type: 'movie', id: 603 } }),
      'GET /api/tableau-de-bord/quicklook/tmdb/movie/603': () => ({ status: 404, body: {} }),
    });
    expect(document.querySelector('[data-test="page-title"]')?.textContent).toBe('Activity');
    expect(
      document.querySelector('[data-test="activity-page"]')?.getAttribute('data-section'),
    ).toBe('summary');
    // Une seule page : « Mon Plex » / « Mon Emby » juste après « En cours »
    // (#490), puis Statistiques, Historique et les onglets d'une application ;
    // « Utilisateurs » exige l'écriture (#418).
    expect(tabs()).toEqual([
      'Summary',
      'Now playing',
      'My Plex',
      'My Emby',
      'Statistics',
      'History',
      'Comparison',
      'Tautulli',
    ]);
    const tiles = document.querySelector('[data-test="activity-summary-tiles"]');
    expect(tiles?.querySelectorAll('[data-tile]')).toHaveLength(6);
    expect(tiles?.querySelector('[data-tile="today_plays"]')?.textContent).toContain('2');
    expect(tiles?.querySelector('[data-tile="alerts"]')?.textContent).toContain('3');
    expect(document.querySelector('[data-test="watch-summary-users"]')?.textContent).toContain(
      'alice',
    );
    expect(document.querySelector('[data-test="session-card"]')?.textContent).toContain(
      'Orbite Basse',
    );
    // Dernières lectures : une seule ligne pour la lecture vue par trois sources.
    const rows = document.querySelectorAll('[data-test="activity-recent"] [data-test="play-row"]');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.getAttribute('data-sources')).toBe('tracearr,tautulli,plex');
    expect(rows[0]?.textContent).toContain('3 sources');
    (rows[0] as HTMLElement).click();
    await settle();
    const detail = document.querySelector('[data-test="play-detail"]');
    expect(detail?.querySelector('[data-test="play-detail-title"]')?.textContent).toContain(
      'Lecture 1',
    );
    const sources = detail?.querySelector('[data-test="play-detail-sources"]')?.textContent ?? '';
    for (const name of ['Tracearr', 'Tautulli', 'Plex']) expect(sources).toContain(name);
    expect(detail?.querySelector('[data-test="play-detail-quality"]')?.textContent).toBe('1080p');
    // Sans fiche TMDB : la fiche est résolue par la source de l'élément.
    click('[data-test="play-detail-open"]');
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/plex/quicklook/5003')).toBe(true);

    // Filtre par serveur : relu pour ce serveur, gardé d'un onglet à l'autre.
    click('[data-test="activity-server-plex e2e"]');
    await settle();
    expect(
      fetch.calls.some(
        (c) => c.url.startsWith('/api/activite/resume') && c.url.includes('server=plex'),
      ),
    ).toBe(true);
    expect(
      fetch.calls.some(
        (c) => c.url.startsWith('/api/activite/en-cours') && c.url.includes('server=plex'),
      ),
    ).toBe(true);
    click('[data-test="activity-server-all"]');
    await settle();
  });

  it('Statistiques et Historique : source injoignable signalée, période, page suivante, détail', async () => {
    let page = 0;
    const { fetch, router } = await mount(
      '/activite/statistiques',
      {
        'GET /api/activite': () => ({ body: HUB }),
        'GET /api/activite/statistiques': () => ({ body: HUB_STATS }),
        'GET /api/activite/historique': () => {
          page += 1;
          return {
            body: {
              sources: STATES(),
              rows: [{ ...PLAY, id: `p${String(page)}`, title: `Lecture ${String(page)}` }],
              nextCursor: page === 1 ? 25 : null,
              truncated: false,
            },
          };
        },
      },
      'admin',
    );
    expect(document.querySelector('[data-test="activity-sources-down"]')?.textContent).toContain(
      'Tautulli',
    );
    const tiles = document.querySelector('[data-test="activity-stats-tiles"]');
    expect(tiles?.querySelector('[data-tile="peak"]')?.textContent).toContain('3');
    expect(tiles?.querySelector('[data-tile="transcoded"]')?.textContent).toContain('25 %');
    expect(tiles?.querySelector('[data-tile="busiest_day"]')?.textContent).toContain('5 plays');
    expect(document.querySelector('[data-test="activity-stats-quality"]')).not.toBeNull();
    expect(
      document.querySelector('[data-test="activity-stats-top-movies"]')?.textContent,
    ).toContain('Lecture 1');
    click('[data-test="activity-stats-period"] button:nth-child(3)');
    await settle();
    expect(fetch.calls.some((c) => c.url.includes('/api/activite/statistiques?period=year'))).toBe(
      true,
    );

    await router.push({ name: 'activity-history' });
    await settle();
    const rows = () =>
      document.querySelectorAll('[data-test="activity-history"] [data-test="play-row"]');
    expect(rows()).toHaveLength(1);
    click('[data-test="activity-history-more"]');
    await settle();
    expect(rows()).toHaveLength(2);
    expect(fetch.calls.some((c) => c.url === '/api/activite/historique?cursor=25')).toBe(true);
    expect(document.querySelector('[data-test="activity-history-more"]')).toBeNull();
    (rows()[1] as HTMLElement).click();
    await settle();
    const detail = document.querySelector('[data-test="play-detail"]');
    expect(detail?.querySelector('[data-test="play-detail-title"]')?.textContent).toContain(
      'Lecture 2',
    );
    expect(detail?.querySelector('[data-test="play-detail-stream"]')?.textContent).toContain(
      'Transcode',
    );
    expect(detail?.querySelector('[data-test="play-detail-watched"]')).not.toBeNull();
  });

  it('En cours : derniers ajouts par serveur, bibliothèques ; un admin arrête une lecture par Tracearr', async () => {
    const KEY = '33333333-4444-5555-6666-777777777777';
    const { fetch } = await mount(
      '/activite/en-cours',
      {
        'GET /api/activite': () => ({ body: HUB }),
        'GET /api/activite/en-cours': () => ({
          body: hubNow([{ ...SESSION, sessionKey: 'plex-1', terminateId: KEY }]),
        }),
        'GET /api/plex/latest': () => ({
          body: [
            {
              id: '5101',
              title: 'Season 2',
              seriesName: 'Les Veilleurs',
              year: '2021',
              mediaType: 'season',
              poster: null,
              addedAt: '2026-11-19T08:30:00Z',
            },
          ],
        }),
        'GET /api/plex/libraries': () => ({
          body: [
            { name: 'Films', type: 'movie', count: 2, childCount: null },
            { name: 'Séries', type: 'show', count: 1, childCount: 18 },
          ],
        }),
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
        'GET /api/plex/quicklook/5101': () => ({ body: { type: 'tv', id: 8101 } }),
        'GET /api/tableau-de-bord/quicklook/tmdb/tv/8101': () => ({ status: 404, body: {} }),
        [`POST /api/tracearr/streams/${KEY}/terminate`]: () => ({ body: { ok: true } }),
      },
      'admin',
    );
    expect(document.querySelector('[data-test="activity-summary"]')?.textContent).toContain(
      '1 stream',
    );
    expect(document.querySelector('[data-test="plex-latest-item"]')?.textContent).toContain(
      'Les Veilleurs',
    );
    expect(document.querySelector('[data-test="emby-latest-item"]')?.textContent).toContain(
      'Marées Hautes',
    );
    const libraries = document.querySelector('[data-test="plex-libraries"]')?.textContent ?? '';
    expect(libraries).toContain('2 items');
    expect(libraries).toContain('1 item · 18 episodes');
    click('[data-test="plex-latest-item"]');
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/plex/quicklook/5101')).toBe(true);
    // Serveur Emby filtré : seuls ses derniers ajouts.
    click('[data-test="activity-server-emby e2e"]');
    await settle();
    expect(document.querySelector('[data-test="plex-latest"]')).toBeNull();
    expect(document.querySelector('[data-test="emby-latest"]')).not.toBeNull();
    click('[data-test="activity-server-all"]');
    await settle();

    // Lecture vue par Tracearr : son détail, puis l'arrêt par Tracearr.
    click('[data-test="session-card"]');
    await settle();
    expect(document.querySelector('[data-test="session-detail-server"]')?.textContent).toBe(
      'Plex E2E',
    );
    expect(document.querySelector('[data-test="session-detail-open"]')).not.toBeNull();
    click('[data-test="session-detail-terminate"]');
    await settle();
    click('[data-test="session-terminate-confirm"]');
    await settle();
    const call = fetch.calls.find((c) => c.method === 'POST');
    expect(call?.url).toBe(`/api/tracearr/streams/${KEY}/terminate`);
    expect(document.querySelector('[data-test="session-detail"]')).toBeNull();
  });

  it('lecture sans Tracearr : détail sans arrêt, même pour un admin', async () => {
    await mount(
      '/activite/en-cours',
      {
        'GET /api/activite': () => ({ body: HUB }),
        'GET /api/activite/en-cours': () => ({
          body: hubNow([
            {
              ...SESSION,
              sources: ['plex'],
              terminateId: null,
              videoDecision: 'transcode',
              videoCodec: 'hevc',
              streamVideoCodec: 'h264',
              quickLook: { type: 'movie', id: 603 },
            },
          ]),
        }),
        'GET /api/plex/latest': () => ({ body: [] }),
        'GET /api/plex/libraries': () => ({ body: [] }),
        'GET /api/emby/latest': () => ({ body: [] }),
      },
      'admin',
    );
    click('[data-test="session-card"]');
    await settle();
    const detail = document.querySelector('[data-test="session-detail"]');
    expect(detail?.querySelector('[data-test="session-detail-title"]')?.textContent).toBe(
      'Orbite Basse',
    );
    expect(detail?.querySelector('[data-test="session-detail-video"]')?.textContent).toBe(
      `${t('dashboard.plex.decision.transcode')} · hevc → h264`,
    );
    expect(detail?.querySelector('[data-test="session-detail-location"]')?.textContent).toBe(
      t('dashboard.plex.bandwidth.lan'),
    );
    expect(document.querySelector('[data-test="session-detail-open"]')).not.toBeNull();
    expect(document.querySelector('[data-test="session-detail-terminate"]')).toBeNull();
  });

  it('anciennes adresses : l’onglet équivalent de la page', async () => {
    const { router } = await mount('/tracearr/historique', {
      'GET /api/activite': () => ({ body: HUB }),
      'GET /api/activite/historique': () => ({
        body: { sources: STATES(), rows: [], nextCursor: null, truncated: false },
      }),
    });
    expect(router.currentRoute.value.fullPath).toBe('/activite/historique');
    expect(document.querySelector('[data-test="activity-history"]')?.textContent).toContain(
      t('activity.hub.history_empty'),
    );
  });

  it('Tautulli : statistiques détaillées, graphique, historique et métadonnées', async () => {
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
    const { fetch } = await mount('/activite/tautulli', {
      'GET /api/tautulli/now-playing': () => ({ body: ACTIVITY }),
      'GET /api/tautulli/summary': () => ({
        body: {
          range: 30,
          available: true,
          totals: { plays: 12, watchTimeMs: 7_200_000, viewers: 2, transcodePercent: 25 },
          topUsers: [
            {
              id: 'user:0',
              label: 'alice',
              poster: null,
              userKey: null,
              plays: 8,
              watchTimeMs: 3_600_000,
            },
          ],
          topMovies: [],
          topShows: [],
          topClients: [],
          daily: [],
          truncated: false,
        },
      }),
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
    expect(
      document.querySelector('[data-test="activity-page"]')?.getAttribute('data-section'),
    ).toBe('tautulli');
    // Ni lectures en cours ni résumé : ils sont dans les onglets communs.
    expect(document.querySelector('[data-test="session-card"]')).toBeNull();
    expect(fetch.calls.some((c) => c.url.startsWith('/api/tautulli/summary'))).toBe(false);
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

  it('Plex : niveau personnel — « Mon Plex » seul, sans onglets ni lecture du serveur', async () => {
    const { fetch, router } = await mount(
      '/plex/historique',
      {
        'GET /api/plex/progress/me': () => ({
          body: { linked: false, available: true, resume: [], nextUp: [], paused: [] },
        }),
      },
      'user',
      { plex: 'personal' },
    );
    expect(router.currentRoute.value.fullPath).toBe('/activite/mon-plex');
    expect(document.querySelector('[data-test="activity-nav"]')).toBeNull();
    expect(document.querySelector('[data-test="plex-mine-unlinked"]')?.textContent).toContain(
      t('media_server.mine.unlinked', { service: 'Plex' }),
    );
    expect(fetch.calls.filter((c) => c.url.startsWith('/api/plex/')).map((c) => c.url)).toEqual([
      '/api/plex/progress/me',
    ]);
  });

  it.each([
    ['empty', true],
    ['unavailable', false],
  ])('Plex : « Mon Plex » sans titre (%s) : un message', async (state, available) => {
    await mount(
      '/activite/mon-plex',
      {
        'GET /api/plex/progress/me': () => ({
          body: { linked: true, available, resume: [], nextUp: [], paused: [] },
        }),
      },
      'user',
      { plex: 'read' },
    );
    expect(document.querySelector('[data-test="activity-nav"]')).not.toBeNull();
    expect(document.querySelector(`[data-test="plex-mine-${state}"]`)).not.toBeNull();
  });

  it('Mon Plex sur mobile : séries en pause en rangée défilante, pas en grille', async () => {
    setViewportWidth(390);
    try {
      const paused = (id: string) => ({
        id,
        title: `Série ${id}`,
        poster: null,
        remaining: 3,
        percent: 40,
        lastViewedAt: null,
      });
      await mount('/activite/mon-plex', {
        'GET /api/plex/progress/me': () => ({
          body: {
            linked: true,
            available: true,
            resume: [],
            nextUp: [],
            paused: [paused('1'), paused('2'), paused('3')],
          },
        }),
      });
      const row = document.querySelector('[data-test="plex-progress-paused"]');
      expect(row?.classList.contains('media-row')).toBe(true);
      expect(row?.querySelector('.progress-grid')).toBeNull();
      expect(row?.querySelectorAll('[data-test="progress-grid-item"]')).toHaveLength(3);
      expect(row?.querySelector('[data-test="poster-progress"]')).not.toBeNull();
    } finally {
      setViewportWidth(1280);
    }
  });

  it('Plex : mon suivi dans son onglet ; liste des utilisateurs puis page d’un utilisateur (admin)', async () => {
    const movie = {
      id: '10',
      mediaType: 'movie',
      title: 'Orbite Basse',
      seriesName: null,
      seriesId: null,
      episodeCode: null,
      year: '2019',
      poster: null,
      progressPercent: 50,
      lastViewedAt: '2026-11-20T10:00:00Z',
    };
    const episode = {
      ...movie,
      id: '21',
      mediaType: 'episode',
      title: 'Pilote',
      seriesName: 'Les Veilleurs',
      seriesId: '20',
      episodeCode: 'S01E02',
      year: null,
      progressPercent: null,
      lastViewedAt: null,
    };
    const paused = {
      id: '31',
      title: 'En pause',
      poster: null,
      remaining: 7,
      percent: 30,
      lastViewedAt: null,
    };
    const carol = {
      id: '101',
      name: 'carol',
      account: { id: 2, displayName: 'Carol' },
      lastActivityAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
      plays: 3,
      watchTimeMs: 3_600_000,
    };
    const { fetch, router } = await mount(
      '/activite/mon-plex',
      {
        'GET /api/plex/progress/me': () => ({
          body: {
            linked: true,
            available: true,
            resume: [movie],
            nextUp: [episode],
            paused: [paused],
          },
        }),
        'GET /api/plex/progress/users': () => ({
          body: {
            available: true,
            history: { days: 30, plays: 4, watchTimeMs: 9_600_000, viewers: 2, truncated: false },
            users: [carol],
          },
        }),
        'GET /api/plex/progress/users/101': () => ({
          body: {
            user: carol,
            days: 30,
            progress: { available: true, resume: [], nextUp: [episode], paused: [paused] },
          },
        }),
        'GET /api/tracearr/users': () => ({ body: [] }),
        'GET /api/emby/progress/users': () => ({
          body: { available: false, history: null, users: [] },
        }),
        'GET /api/plex/quicklook/31': () => ({ body: { type: 'tv', id: 8101 } }),
        'GET /api/tableau-de-bord/quicklook/tmdb/tv/8101': () => ({ status: 404, body: {} }),
      },
      'admin',
    );
    const resume = document.querySelector('[data-test="plex-progress-resume"]');
    expect(resume?.textContent).toContain(t('watch_progress.resume'));
    expect(resume?.textContent).toContain('Orbite Basse');
    expect(resume?.querySelector('[data-test="poster-progress"]')).not.toBeNull();
    const next = document.querySelector('[data-test="plex-progress-next_up"]');
    expect(next?.textContent).toContain('Les Veilleurs');
    expect(next?.textContent).toContain('S01E02 · Pilote');
    expect(next?.querySelector('[data-test="poster-progress"]')).toBeNull();
    // Séries en pause : en grille.
    const grid = document.querySelector('[data-test="plex-progress-paused"]');
    expect(grid?.querySelector('[data-test="progress-grid-item"]')?.textContent).toContain(
      'En pause',
    );
    // Le suivi des autres n'est pas sur cette page : il a son onglet ; les
    // lectures en cours non plus.
    expect(fetch.calls.some((c) => c.url.startsWith('/api/plex/progress/users'))).toBe(false);
    expect(fetch.calls.some((c) => c.url === '/api/plex/activity')).toBe(false);

    // Ancienne adresse de l'onglet : redirigée vers « Utilisateurs ».
    await router.push('/plex/suivi');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/activite/utilisateurs');
    const plexUsers = document.querySelector('[data-test="plex-progress-users"]');
    expect(plexUsers?.querySelector('[data-tile="plays"]')?.textContent).toContain('4');
    expect(plexUsers?.querySelector('[data-tile="watch_time"]')?.textContent).toContain('2h 40m');
    // Un serveur par section : fiches Tracearr, Plex puis Emby.
    expect(document.querySelector('[data-test="tracearr-users"]')).not.toBeNull();
    expect(document.querySelector('[data-test="emby-progress-users"]')).not.toBeNull();
    const card = document.querySelector<HTMLElement>('[data-test="progress-user-card"]');
    expect(card?.textContent).toContain('carol');
    expect(card?.textContent).toContain(t('watch_progress.users.account', { name: 'Carol' }));
    expect(card?.textContent).toContain('1h 00m');
    expect(card?.querySelector('[data-test="progress-user-activity"]')?.textContent).toContain(
      t('watch_progress.users.last_activity', { when: '2 hours ago' }),
    );
    // Liste légère : le suivi d'un utilisateur n'est lu qu'à l'ouverture de sa page.
    expect(fetch.calls.some((c) => c.url === '/api/plex/progress/users/101')).toBe(false);
    card?.click();
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/activite/utilisateurs/plex/101');
    expect(document.querySelector('[data-test="progress-user-name"]')?.textContent).toContain(
      'carol',
    );
    const stats = document.querySelector('[data-test="progress-user-stats"]');
    expect(stats?.querySelector('[data-tile="plays"]')?.textContent).toContain('3');
    expect(stats?.querySelector('[data-tile="paused"]')?.textContent).toContain('1');
    expect(document.querySelector('[data-test="plex-progress-next_up"]')?.textContent).toContain(
      'Les Veilleurs',
    );
    document
      .querySelector<HTMLElement>(
        '[data-test="plex-progress-paused"] [data-test="progress-grid-item"] button',
      )
      ?.click();
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/plex/quicklook/31')).toBe(true);
  });

  it('Emby : compte non relié ou en lecture → message dans « Mon Emby », pas d’onglet Utilisateurs', async () => {
    const { fetch, router } = await mount('/emby', {
      'GET /api/activite': () => ({ body: HUB }),
      'GET /api/activite/resume': () => ({ body: HUB_SUMMARY }),
      'GET /api/activite/en-cours': () => ({ body: hubNow([]) }),
      'GET /api/tracearr/users': () => ({ body: [] }),
      'GET /api/emby/progress/me': () => ({
        body: { linked: false, available: true, resume: [], nextUp: [], paused: [] },
      }),
    });
    expect(router.currentRoute.value.fullPath).toBe('/activite');
    // Le suivi du compte n'est lu que dans son onglet.
    expect(fetch.calls.some((c) => c.url === '/api/emby/progress/me')).toBe(false);
    await router.push('/emby/moi');
    expect(router.currentRoute.value.fullPath).toBe('/activite/mon-emby');
    await settle();
    expect(document.querySelector('[data-test="emby-progress-resume"]')).toBeNull();
    expect(document.querySelector('[data-test="emby-mine-unlinked"]')).not.toBeNull();
    await router.push('/emby/utilisateurs');
    await settle();
    // Lecture seule : ni fiches Tracearr, ni suivi des utilisateurs d'Emby (#418).
    expect(router.currentRoute.value.name).toBe('activity');
    expect(document.querySelector('[data-test="tracearr-users"]')).toBeNull();
    expect(document.querySelector('[data-test="emby-progress-users"]')).toBeNull();
    expect(fetch.calls.some((c) => c.url === '/api/emby/progress/users')).toBe(false);
    expect(fetch.calls.some((c) => c.url === '/api/tracearr/users')).toBe(false);
    // Fiche d'un utilisateur par son adresse : refusée aussi.
    await router.push('/activite/utilisateurs/emby/abc');
    await settle();
    expect(router.currentRoute.value.name).not.toBe('activity-server-user');
  });

  it('Utilisateurs : droit d’écriture sur la source, Tracearr et Emby séparément (#418)', async () => {
    const { fetch } = await mount(
      '/activite/utilisateurs',
      {
        'GET /api/activite': () => ({ body: HUB }),
        'GET /api/tracearr/users': () => ({ body: [] }),
        'GET /api/emby/progress/users': () => ({
          body: { available: false, history: null, users: [] },
        }),
      },
      'user',
      { tracearr: 'read', emby: 'write', plex: 'read' },
    );
    expect(tabs()).toContain('Users');
    expect(document.querySelector('[data-test="emby-progress-users"]')).not.toBeNull();
    expect(document.querySelector('[data-test="plex-progress-users"]')).toBeNull();
    expect(document.querySelector('[data-test="tracearr-users"]')).toBeNull();
    expect(fetch.calls.some((c) => c.url === '/api/tracearr/users')).toBe(false);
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
    const { router, fetch } = await mount(
      '/tracearr/utilisateurs',
      {
        'GET /api/tracearr/users': () => ({
          body: [user, { ...user, key: null, displayName: 'x' }],
        }),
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
      },
      'user',
      { tracearr: 'write', plex: 'read' },
    );
    // Cartes (V33) : les plus récemment actifs d'abord ; seules celles munies
    // d'un jeton mènent à la fiche.
    const cards = document.querySelectorAll('[data-test="tracearr-user-card"]');
    expect(cards).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-test="tracearr-user-card"][data-linked="true"]'),
    ).toHaveLength(1);
    click('[data-test="tracearr-user-card"][data-linked="true"]');
    await settle();
    expect(router.currentRoute.value.name).toBe('activity-tracearr-user');
    expect(router.currentRoute.value.path).toBe(`/activite/utilisateurs/tracearr/${KEY}`);
    expect(fetch.calls.some((c) => c.url === `/api/tracearr/users/${KEY}`)).toBe(true);
    const stats = document.querySelector('[data-test="tracearr-user-stats"]')?.textContent ?? '';
    expect(stats).toContain('1.5');
    expect(document.querySelector('[data-test="tracearr-user-name"]')?.textContent).toContain(
      'alice',
    );
    expect(document.querySelector('[data-test="tracearr-user-platforms"]')?.textContent).toContain(
      'Plex Web',
    );
    expect(
      document.querySelectorAll('[data-test="tracearr-user-history"] [data-test="play-row"]'),
    ).toHaveLength(1);
    expect(document.querySelector('[data-test="tracearr-user-window"]')?.textContent).toContain(
      '500',
    );

    await router.push('/activite/utilisateurs/tracearr/inconnu');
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

  it('lecture seule : classement sans lien vers les fiches (#418)', async () => {
    await mount('/activite/comparaison', {
      'GET /api/tracearr/comparison': () => ({ body: comparison('30d') }),
    });
    const rows = [...document.querySelectorAll('[data-test="tracearr-compare-row"]')];
    expect(rows).toHaveLength(2);
    expect(rows.some((row) => row.querySelector('a') !== null)).toBe(false);
  });

  it('classement par lectures ou par durée, plateformes, période, fenêtre atteinte signalée', async () => {
    const { fetch } = await mount(
      '/activite/comparaison',
      {
        'GET /api/tracearr/comparison': (call) => ({
          body: comparison(new URL(call.url, 'http://x').searchParams.get('period') ?? ''),
        }),
      },
      'user',
      { tracearr: 'write' },
    );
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
      `/activite/utilisateurs/tracearr/${'A'.repeat(22)}`,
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
