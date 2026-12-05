// SPDX-License-Identifier: AGPL-3.0-or-later
// Activité (P3e) : logique des graphiques et pages Tautulli et Tracearr
// montées (lectures en cours, statistiques, graphiques, historique).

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

describe('pages', () => {
  it('Tautulli : onglets résumé et statistiques, graphique, historique et métadonnées', async () => {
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
    const { fetch, router } = await mount('/tautulli', {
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
    // Onglet Résumé (lot 8.1) : résumé du visionnage, classements vides signalés.
    const summary = document.querySelector('[data-test="watch-summary"]');
    expect(summary?.querySelector('[data-tile="watch_time"]')?.textContent).toContain('2h 00m');
    expect(summary?.querySelector('[data-tile="transcoded"]')?.textContent).toContain('25 %');
    expect(document.querySelector('[data-test="watch-summary-users"]')?.textContent).toContain(
      'alice',
    );
    expect(document.querySelector('[data-test="watch-summary-movies"]')?.textContent).toContain(
      'No plays in this period',
    );
    expect(document.querySelector('[data-test="activity-tiles"]')).toBeNull();
    expect(fetch.calls.some((c) => c.url.startsWith('/api/tautulli/stats'))).toBe(false);

    // Onglet Statistiques : la page détaillée.
    await router.push({ name: 'tautulli-stats' });
    await settle();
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

  it('Plex : lectures, derniers ajouts (saison), bibliothèques ; bascule vers Emby', async () => {
    const { fetch, router } = await mount('/plex/en-cours', {
      'GET /api/plex/activity': () => ({ body: ACTIVITY }),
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
      'GET /api/plex/quicklook/5101': () => ({ body: { type: 'tv', id: 8101 } }),
      'GET /api/tableau-de-bord/quicklook/tmdb/tv/8101': () => ({ status: 404, body: {} }),
      'GET /api/emby/activity': () => ({ body: { ...ACTIVITY, sessions: [], streamCount: 0 } }),
      'GET /api/emby/latest': () => ({ body: [] }),
    });
    expect(
      document.querySelector('[data-test="activity-source-plex"]')?.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(document.querySelector('[data-test="session-card"]')?.textContent).toContain(
      'Orbite Basse',
    );
    const latest = document.querySelectorAll('[data-test="plex-latest-item"]');
    expect(latest).toHaveLength(1);
    expect(latest[0]?.textContent).toContain('Les Veilleurs');
    (latest[0] as HTMLElement).click();
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/plex/quicklook/5101')).toBe(true);
    const libraries = document.querySelector('[data-test="plex-libraries"]')?.textContent ?? '';
    expect(libraries).toContain('Films');
    expect(libraries).toContain('2 items');
    expect(libraries).toContain('1 item · 18 episodes');
    // Même vue pour Emby : la page suit la source (sans bibliothèques).
    await router.push('/emby');
    await settle();
    expect(document.querySelector('[data-test="emby-page"]')).not.toBeNull();
    expect(document.querySelector('[data-test="emby-libraries"]')).toBeNull();
    expect(fetch.calls.some((c) => c.url === '/api/emby/activity')).toBe(true);
    expect(fetch.calls.some((c) => c.url === '/api/emby/libraries')).toBe(false);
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
    expect(router.currentRoute.value.fullPath).toBe('/plex/moi');
    expect(document.querySelector('[data-test="plex-nav"]')).toBeNull();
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
      '/plex/moi',
      {
        'GET /api/plex/progress/me': () => ({
          body: { linked: true, available, resume: [], nextUp: [], paused: [] },
        }),
      },
      'user',
      { plex: 'read' },
    );
    expect(document.querySelector('[data-test="plex-nav"]')).not.toBeNull();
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
      await mount('/plex/moi', {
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
      '/plex/moi',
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
    expect(router.currentRoute.value.fullPath).toBe('/plex/utilisateurs');
    expect(document.querySelector('[data-tile="plays"]')?.textContent).toContain('4');
    expect(document.querySelector('[data-tile="watch_time"]')?.textContent).toContain('2h 40m');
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
    expect(router.currentRoute.value.fullPath).toBe('/plex/utilisateurs/101');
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

  it('Plex : onglets (lot 26.2) — résumé, statistiques et historique tirés de l’historique', async () => {
    const rank = (id: string, label: string, plays: number) => ({
      id,
      label,
      poster: null,
      userKey: null,
      plays,
      watchTimeMs: plays * 3_600_000,
    });
    const chart = (categories: string[]) => ({
      categories,
      series: [
        { name: 'movies', data: categories.map(() => 1) },
        { name: 'episodes', data: categories.map(() => 2) },
      ],
    });
    const historyRow = (i: number) => ({
      id: `h${String(i)}`,
      ratingKey: i === 0 ? '5001' : null,
      mediaType: i === 0 ? 'movie' : 'episode',
      title: i === 0 ? 'Orbite Basse' : `Épisode ${String(i)}`,
      seriesName: i === 0 ? null : 'Les Veilleurs',
      episodeCode: i === 0 ? null : `S01E${String(i).padStart(2, '0')}`,
      poster: null,
      userName: 'carol',
      viewedAt: 1_795_000_000 - i * 3_600,
      durationMs: i === 0 ? 6_000_000 : null,
    });
    const { fetch, router } = await mount('/plex', {
      'GET /api/plex/summary': () => ({
        body: {
          range: 30,
          available: true,
          totals: { plays: 12, watchTimeMs: 7_200_000, viewers: 2, transcodePercent: null },
          topUsers: [rank('user:101', 'carol', 8)],
          topMovies: [rank('movie:5001', 'Orbite Basse', 3)],
          topShows: [],
          topClients: [],
          truncated: false,
        },
      }),
      'GET /api/plex/history': (call) => {
        const start = Number(new URL(call.url, 'http://x').searchParams.get('start') ?? '0');
        return {
          body: {
            available: true,
            rows:
              start === 0 ? Array.from({ length: 6 }, (_, i) => historyRow(i)) : [historyRow(9)],
            nextStart: start === 0 ? 25 : null,
          },
        };
      },
      'GET /api/plex/stats': () => ({
        body: {
          range: 30,
          available: true,
          truncated: false,
          users: [
            { id: '1', name: 'alex' },
            { id: '101', name: 'carol' },
          ],
          totals: { plays: 12, watchTimeMs: 7_200_000 },
          topMovie: rank('movie:5001', 'Orbite Basse', 3),
          topShow: rank('show:5100', 'Les Veilleurs', 6),
          topUser: rank('user:101', 'carol', 8),
          busiestDay: { date: '2026-11-21', plays: 5 },
          daily: chart(['2026-11-20', '2026-11-21']),
          weekdays: chart(['1', '2', '3', '4', '5', '6', '7']),
          hours: chart(['0', '1']),
          byUser: { categories: ['carol'], series: [{ name: 'plays', data: [8] }] },
        },
      }),
      'GET /api/plex/quicklook/5001': () => ({ body: { type: 'movie', id: 7001 } }),
      'GET /api/tableau-de-bord/quicklook/tmdb/movie/7001': () => ({ status: 404, body: {} }),
    });
    // Résumé : page d'entrée, sans tuile transcodée ni classement des clients.
    expect(document.querySelector('[data-test="plex-page"]')?.getAttribute('data-section')).toBe(
      'summary',
    );
    const totals = document.querySelector('[data-test="watch-summary-totals"]');
    expect(totals?.querySelector('[data-tile="plays"]')?.textContent).toContain('12');
    expect(totals?.querySelector('[data-tile="transcoded"]')).toBeNull();
    expect(document.querySelector('[data-test="watch-summary-clients"]')).toBeNull();
    expect(document.querySelector('[data-test="watch-summary-users"]')?.textContent).toContain(
      'carol',
    );
    // Dernières lectures : cinq, puis « Tout voir » ; pas de lecture en cours ici.
    expect(document.querySelectorAll('[data-test="plex-history-row"]')).toHaveLength(5);
    expect(fetch.calls.some((c) => c.url === '/api/plex/activity')).toBe(false);
    const tabs = [...document.querySelectorAll('[data-test="plex-nav"] .v-tab')].map((tab) =>
      tab.textContent.trim(),
    );
    expect(tabs).toEqual(['Summary', 'Now playing', 'My Plex', 'Statistics', 'History']);

    // Statistiques : tuiles, jours traduits, filtre utilisateur.
    await router.push('/plex/statistiques');
    await settle();
    const tiles = document.querySelector('[data-test="plex-stats-tiles"]');
    expect(tiles?.querySelector('[data-tile="movie"]')?.textContent).toContain('Orbite Basse');
    expect(tiles?.querySelector('[data-tile="show"]')?.textContent).toContain('Les Veilleurs');
    expect(tiles?.querySelector('[data-tile="user"]')?.textContent).toContain('8 plays');
    expect(tiles?.querySelector('[data-tile="day"]')?.textContent).toContain('5 plays');
    expect(document.querySelector('[data-test="plex-stats-weekdays"]')?.textContent).toContain(
      t('calendar.weekdays.short.0'),
    );
    expect(document.querySelector('[data-test="plex-stats-weekdays"]')?.textContent).toContain(
      'Movies',
    );
    expect(fetch.calls.some((c) => c.url === '/api/plex/stats?range=30')).toBe(true);

    // Historique : page suivante, ouverture d'une lecture encore sur le serveur.
    await router.push('/plex/historique');
    await settle();
    expect(document.querySelectorAll('[data-test="plex-history-row"]')).toHaveLength(6);
    document.querySelector<HTMLElement>('[data-test="plex-history-more"]')?.click();
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/plex/history?start=25')).toBe(true);
    expect(document.querySelectorAll('[data-test="plex-history-row"]')).toHaveLength(7);
    expect(document.querySelector('[data-test="plex-history-more"]')).toBeNull();
    const first = document.querySelector<HTMLElement>('[data-test="plex-history-row"]');
    expect(first?.textContent).toContain('Orbite Basse');
    expect(first?.textContent).toContain('carol');
    first?.click();
    await settle();
    expect(fetch.calls.some((c) => c.url === '/api/plex/quicklook/5001')).toBe(true);
  });

  it('Emby : compte non relié ou non admin → message dans « Mon Emby », ni page du suivi', async () => {
    const { fetch, router } = await mount('/emby', {
      'GET /api/emby/activity': () => ({ body: ACTIVITY }),
      'GET /api/emby/latest': () => ({ body: [] }),
      'GET /api/emby/progress/me': () => ({
        body: { linked: false, available: true, resume: [], nextUp: [], paused: [] },
      }),
    });
    const tabs = [...document.querySelectorAll('[data-test="emby-nav"] .v-tab')].map((tab) =>
      tab.textContent.trim(),
    );
    expect(tabs).toEqual(['Now playing', 'My Emby']);
    // Le suivi du compte n'est lu que dans son onglet.
    expect(fetch.calls.some((c) => c.url === '/api/emby/progress/me')).toBe(false);
    await router.push('/emby/moi');
    await settle();
    expect(document.querySelector('[data-test="emby-progress-resume"]')).toBeNull();
    expect(document.querySelector('[data-test="emby-mine-unlinked"]')).not.toBeNull();
    await router.push('/emby/utilisateurs');
    await settle();
    expect(router.currentRoute.value.name).not.toBe('emby-users');
    expect(fetch.calls.some((c) => c.url === '/api/emby/progress/users')).toBe(false);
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
