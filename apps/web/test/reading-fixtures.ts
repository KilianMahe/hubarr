// SPDX-License-Identifier: AGPL-3.0-or-later
// Données et montage communs aux tests des statistiques de lecture BookOrbit
// (#527, #578) : jours de lecture, statistiques du moment et d'une période
// (année 2026 jusqu'au 13 décembre), livres du compte (#579 : en cours, suite
// des séries, historique et bilan), montage d'un composant avec session
// (admin par défaut), routeur, Vuetify et TanStack Query ; le montage sert
// aussi à « Mon Audiobookshelf » (#619, `listening-fixtures.ts`).

import type {
  AuthUser,
  BookorbitHistoryItem,
  BookorbitHistoryPage,
  BookorbitHistorySummary,
  BookorbitLibraryBook,
  BookorbitNightstand,
  BookorbitPeriodStats,
  BookorbitReadingDay,
  BookorbitReadingStats,
} from '@hubarr/shared';
import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query';
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { defineComponent, type Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { i18n } from '../src/app/plugins/i18n';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import { useSessionStore } from '../src/app/stores/session';
import { ADMIN, bootstrapOf } from './helpers';

/** `count` jours consécutifs finissant le 13/12/2026 (un dimanche). */
export function days(
  count: number,
  seconds: (index: number) => number = () => 0,
): BookorbitReadingDay[] {
  const end = Date.UTC(2026, 11, 13);
  return Array.from({ length: count }, (_, index) => {
    const value = seconds(index);
    return {
      day: new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10),
      seconds: value,
      sessions: value > 0 ? 1 : 0,
    };
  });
}

export const STATS: BookorbitReadingStats = {
  books: { tracked: 6, started: 4, inProgress: 2, completed: 2 },
  meanProgress: 57.3,
  todaySeconds: 1500,
  weekSeconds: 12_600,
  previousWeekSeconds: 8400,
  currentStreak: 6,
  longestStreak: 9,
  activeDays: 120,
  days: days(365, (index) => ((364 - index) % 3 === 0 ? 1800 : 0)),
};

/** Compte sans droit de lecture sur BookOrbit : « Mon BookOrbit » seulement (niveau personnel). */
export const PERSONAL_USER: AuthUser = {
  ...ADMIN,
  id: 2,
  role: 'user',
  email: 'reader@example.com',
  permissions: { bookorbit: 'personal' },
};

export function mountWith(
  component: Component,
  user: AuthUser = ADMIN,
  props: Record<string, unknown> = {},
) {
  const pinia = createPinia();
  useSessionStore(pinia).hydrate(
    bootstrapOf({
      user,
      services: {
        states: {
          bookorbit: { configured: true, disabled: false },
          audiobookshelf: { configured: true, disabled: false },
        },
        instances: { radarr: [], sonarr: [] },
        sidebar: {},
      },
    }),
  );
  const blank = defineComponent({ render: () => null });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: blank },
      { path: '/activite/mon-bookorbit', name: 'activity-mine-bookorbit', component: blank },
      { path: '/livres/bookorbit/:id', name: 'bookorbit-book', component: blank },
      {
        path: '/activite/mon-audiobookshelf',
        name: 'activity-mine-audiobookshelf',
        component: blank,
      },
      { path: '/livres/audiobookshelf/:id', name: 'audiobookshelf-book', component: blank },
    ],
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return mount(component, {
    props,
    attachTo: document.body,
    global: {
      plugins: [
        pinia,
        i18n,
        router,
        createHubarrVuetify().plugin,
        [VueQueryPlugin, { queryClient }],
      ],
    },
  });
}

const funnel = (started: number, r25: number, r50: number, r75: number, finished: number) => ({
  started,
  reached25: r25,
  reached50: r50,
  reached75: r75,
  finished,
});

/** Statistiques de l'année 2026 (#578). */
export const PERIOD_STATS: BookorbitPeriodStats = {
  period: { key: '2026', startDay: '2026-01-01', endDay: '2026-12-31', today: '2026-12-13' },
  years: [2026, 2025],
  summary: {
    totalSeconds: 360_000,
    previousTotalSeconds: 240_000,
    finished: 14,
    goalBooks: 20,
    goalReachedOn: null,
    daysRead: 110,
    daysElapsed: 347,
    currentStreak: 6,
    longestStreak: 12,
    longestStreakEnd: '2026-08-02',
  },
  days: days(347, (index) => (index % 3 === 0 ? 1800 : 0)),
  rhythm: [
    { weekday: 0, hour: 8, readingSeconds: 0, listeningSeconds: 1800, sessions: 2 },
    { weekday: 6, hour: 21, readingSeconds: 7200, listeningSeconds: 0, sessions: 4 },
  ],
  genres: {
    totalSeconds: 360_000,
    items: [
      {
        name: 'Fantasy',
        seconds: 180_000,
        authors: [
          { name: 'Robin Hobb', seconds: 120_000 },
          { name: null, seconds: 60_000 },
        ],
        moreAuthors: 2,
      },
      { name: null, seconds: 36_000, authors: [], moreAuthors: 0 },
    ],
    moreGenres: 3,
    moreGenresSeconds: 7200,
  },
  stops: {
    current: {
      all: funnel(20, 16, 12, 10, 8),
      reading: funnel(12, 10, 8, 7, 6),
      listening: funnel(8, 6, 4, 3, 2),
    },
    previous: {
      all: funnel(10, 8, 6, 5, 4),
      reading: funnel(6, 5, 4, 3, 3),
      listening: funnel(0, 0, 0, 0, 0),
    },
  },
  sessions: {
    typicalSeconds: 1500,
    buckets: [
      { bucket: 'short', sessions: 10, seconds: 4000 },
      { bucket: 'medium', sessions: 30, seconds: 40_000 },
      { bucket: 'long', sessions: 10, seconds: 30_000 },
      { bucket: 'extended', sessions: 0, seconds: 0 },
    ],
    weeks: [
      { weekStart: '2026-11-30', sessions: 3, seconds: 5400, typicalSeconds: 1800 },
      { weekStart: '2026-12-07', sessions: 0, seconds: 0, typicalSeconds: null },
    ],
  },
};

/** Libellé traduit (raccourci des tests). */
export const tr = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values);

/** Livre en cours n° `id` (lu le `id`/12/2026, du plus récent au plus ancien). */
const nightstandBook = (id: number): BookorbitNightstand['books'][number] => ({
  id,
  title: `Livre ${String(id)}`,
  authors: ['Jane Austen'],
  seriesName: id === 1 ? 'Saga' : null,
  hasCover: id !== 2,
  coverVersion: `v${String(id)}`,
  progress: 10 * id,
  lastReadAt: `2026-12-${String(13 - id).padStart(2, '0')}T10:00:00.000Z`,
  medium: id === 3 ? 'listening' : 'reading',
  timeLeftSeconds: id === 4 ? null : 3600 * id,
  stalled: id === 5,
});

/** Sept livres en cours affichés sur neuf. */
export const NIGHTSTAND: BookorbitNightstand = {
  total: 9,
  books: [1, 2, 3, 4, 5, 6, 7].map(nightstandBook),
};

export const UP_NEXT: BookorbitLibraryBook[] = [
  {
    id: 11,
    title: 'Dracula',
    authors: ['Bram Stoker'],
    format: 'epub',
    kind: 'ebook',
    progress: null,
    hasCover: true,
    coverVersion: 'v11',
    addedAt: null,
    readAt: null,
    libraryId: 1,
    seriesId: 1,
    seriesName: 'Gothic Tales',
    seriesIndex: '2',
    readStatus: null,
    publishedYear: 1897,
  },
];

const read = (overrides: Partial<BookorbitHistoryItem> & { id: number }): BookorbitHistoryItem => ({
  bookId: overrides.id,
  title: `Lecture ${String(overrides.id)}`,
  authors: ['H. G. Wells'],
  seriesName: null,
  seriesIndex: null,
  hasCover: true,
  coverVersion: 'c',
  startedOn: '2026-11-20',
  endedOn: '2026-12-02',
  outcome: 'completed',
  readNumber: 1,
  progress: null,
  sessions: 9,
  seconds: 14_400,
  rating: 4.5,
  ...overrides,
});

/** Première page de l'historique : deux lectures en décembre, une abandonnée en septembre, une sans date. */
export const HISTORY_PAGE: BookorbitHistoryPage = {
  items: [
    read({ id: 1, readNumber: 2 }),
    read({ id: 2, endedOn: '2026-12-01', rating: null }),
    read({
      id: 3,
      bookId: null,
      hasCover: false,
      endedOn: '2026-09-01',
      outcome: 'abandoned',
      readNumber: null,
      progress: 23,
    }),
    read({ id: 4, startedOn: null, endedOn: null }),
  ],
  offset: 0,
  total: 60,
  months: [
    { month: '2026-12', reads: 3 },
    { month: '2026-09', reads: 1 },
    { month: 'undated', reads: 1 },
  ],
};

export const HISTORY_SUMMARY: BookorbitHistorySummary = {
  year: null,
  years: [2026, 2025],
  reads: 12,
  rereads: 2,
  pages: 3456,
  seconds: 180_000,
  averageRating: 4.25,
  outcomes: { completed: 12, skimmed: 3, abandoned: 2 },
  goal: null,
};
