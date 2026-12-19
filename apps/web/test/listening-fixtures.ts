// SPDX-License-Identifier: AGPL-3.0-or-later
// Données communes aux tests de « Mon Audiobookshelf » (#619) : statistiques
// du moment et d'une période (12 derniers mois jusqu'au 13 décembre 2026,
// écoute seulement, sans objectif ni abandons), écoutes en cours et livres
// terminés. Le montage est celui des tests de BookOrbit (`reading-fixtures.ts`).

import type {
  AudiobookshelfBook,
  AudiobookshelfFinishedBook,
  AudiobookshelfListeningStats,
  AudiobookshelfPeriodStats,
  AuthUser,
} from '@hubarr/shared';
import { ADMIN } from './helpers';
import { PERIOD_STATS, days } from './reading-fixtures';

export const LISTENING_STATS: AudiobookshelfListeningStats = {
  books: { inProgress: 3, completed: 5 },
  meanProgress: 41.6,
  todaySeconds: 1200,
  weekSeconds: 9000,
  previousWeekSeconds: 12_000,
  currentStreak: 4,
  longestStreak: 11,
  activeDays: 80,
  days: days(365, (index) => ((364 - index) % 4 === 0 ? 2400 : 0)),
};

export const LISTENING_PERIOD: AudiobookshelfPeriodStats = {
  period: {
    key: 'last-12-months',
    startDay: '2025-12-14',
    endDay: '2026-12-13',
    today: '2026-12-13',
  },
  years: [2026, 2025],
  summary: {
    totalSeconds: 180_000,
    previousTotalSeconds: 0,
    finished: 5,
    daysRead: 80,
    daysElapsed: 365,
    currentStreak: 4,
    longestStreak: 11,
    longestStreakEnd: '2026-03-08',
  },
  days: days(365, (index) => (index % 4 === 0 ? 2400 : 0)),
  rhythm: [{ weekday: 4, hour: 21, readingSeconds: 0, listeningSeconds: 9000, sessions: 6 }],
  genres: PERIOD_STATS.genres,
  sessions: PERIOD_STATS.sessions,
};

const book = (id: string, title: string, progress: number | null): AudiobookshelfBook => ({
  id,
  title,
  author: 'Becky Chambers',
  progress,
  hasCover: id !== 'no-cover',
  coverVersion: '1797',
  addedAt: null,
  listenedAt: '2026-12-12T20:00:00.000Z',
});

/** Six écoutes en cours : cinq montrées, puis toutes. */
export const IN_PROGRESS = {
  books: [
    book('wayfarers', 'Wayfarers', 40),
    book('no-cover', 'No Cover', 10),
    ...['a', 'b', 'c', 'd'].map((id) => book(`book-${id}`, `Book ${id}`, 50)),
  ],
};

const finished = (
  id: string,
  finishedAt: string,
  listenedSeconds: number,
): AudiobookshelfFinishedBook => ({
  ...book(id, `Finished ${id}`, 100),
  finishedAt,
  durationSeconds: 36_000,
  listenedSeconds,
});

/** Livres terminés, le plus récent d'abord : deux en décembre, un en novembre. */
export const HISTORY = {
  books: [
    finished('dec-2', '2026-12-10T12:00:00.000Z', 30_000),
    finished('dec-1', '2026-12-02T12:00:00.000Z', 0),
    finished('nov-1', '2026-11-15T12:00:00.000Z', 36_000),
  ],
};

/** Compte au niveau personnel sur Audiobookshelf : ni pages, ni fiches. */
export const PERSONAL_LISTENER: AuthUser = {
  ...ADMIN,
  id: 3,
  role: 'user',
  email: 'listener@example.com',
  permissions: { audiobookshelf: 'personal' },
};
