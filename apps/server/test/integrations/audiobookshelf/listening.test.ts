// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques d'écoute de « Mon Audiobookshelf » (#619), calculées par Hubarr
// sur les sessions (forme relevée sur Audiobookshelf 2.39) : podcasts et
// sessions vides écartés, jour et heure du début dans le fuseau du serveur,
// séries de jours, période (12 derniers mois ou année) et période d'avant,
// rythme, genres, tranches et durée typique des sessions, livres terminés.
// Les instants sont construits en heure locale : le test ne dépend pas du fuseau.

import { audiobookshelfPeriodStatsSchema } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  addDays,
  finishedBooks,
  listeningStats,
  normalizeSession,
  normalizeSessionsPage,
  periodStats,
  sessionBucket,
  typicalSeconds,
  weekStartOf,
  type ListeningSession,
} from '../../../src/integrations/audiobookshelf/listening';
import type { ItemProgress } from '../../../src/integrations/audiobookshelf/normalize';

/** Instant local (mois de 1 à 12). */
const at = (y: number, m: number, d: number, h = 8, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();
const NOW = at(2026, 12, 19, 10);

/** Session brute de `/api/me/listening-sessions`. */
function raw(extra: Record<string, unknown> = {}) {
  return {
    id: 's1',
    mediaType: 'book',
    libraryItemId: 'book-1',
    mediaMetadata: {
      title: 'Wayfarers',
      authors: [{ id: 'a', name: 'Becky Chambers' }],
      genres: ['Science Fiction', 'Space Opera'],
    },
    displayAuthor: 'Becky Chambers',
    date: '2026-12-19',
    dayOfWeek: 'Saturday',
    timeListening: 1191.4,
    startedAt: at(2026, 12, 19, 7, 30),
    updatedAt: at(2026, 12, 19, 7, 50),
    ...extra,
  };
}

function session(
  day: [number, number, number],
  seconds: number,
  extra: Partial<ListeningSession> = {},
) {
  const startedAt = at(day[0], day[1], day[2], extra.hour ?? 8);
  const normalized = normalizeSession(raw({ startedAt, timeListening: seconds }));
  if (normalized === null) throw new Error('session');
  return { ...normalized, ...extra };
}

const progress = (entries: Record<string, Partial<ItemProgress>>) =>
  new Map(
    Object.entries(entries).map(([id, entry]) => [
      id,
      {
        progress: 0,
        finished: false,
        currentTime: null,
        lastUpdate: null,
        startedAt: null,
        finishedAt: null,
        ...entry,
      },
    ]),
  );

describe('sessions d’écoute', () => {
  it('session d’un livre : jour, jour de la semaine et heure du début, genre et auteur principaux', () => {
    expect(normalizeSession(raw())).toEqual({
      itemId: 'book-1',
      startedAt: at(2026, 12, 19, 7, 30),
      seconds: 1191,
      day: '2026-12-19',
      weekday: 5,
      hour: 7,
      genre: 'Science Fiction',
      author: 'Becky Chambers',
    });
  });

  it('podcasts, sessions vides, illisibles ou à l’identifiant douteux écartés', () => {
    expect(normalizeSession(raw({ mediaType: 'podcast' }))).toBeNull();
    expect(normalizeSession(raw({ timeListening: 0 }))).toBeNull();
    expect(normalizeSession(raw({ startedAt: null }))).toBeNull();
    expect(normalizeSession(raw({ libraryItemId: '../me' }))).toBeNull();
    expect(normalizeSession('x')).toBeNull();
    // Durée en texte (anciennes versions), genre et auteur absents.
    expect(
      normalizeSession(raw({ timeListening: '60', mediaMetadata: {}, displayAuthor: '' })),
    ).toMatchObject({ seconds: 60, genre: null, author: null });
  });

  it('page : sessions retenues et nombre de pages ; forme inattendue refusée', () => {
    const page = normalizeSessionsPage(
      { total: 3, numPages: 2, sessions: [raw(), raw({ mediaType: 'podcast' })] },
      '/api/me/listening-sessions',
    );
    expect(page.sessions).toHaveLength(1);
    expect(page.pages).toBe(2);
    expect(() => normalizeSessionsPage({}, '/api/me/listening-sessions')).toThrow();
  });
});

describe('statistiques du moment', () => {
  it('aujourd’hui, 7 derniers jours et les 7 d’avant, séries, livres et avancement moyen', () => {
    const sessions = [
      session([2026, 12, 19], 600),
      session([2026, 12, 18], 1200),
      session([2026, 12, 18], 300),
      session([2026, 12, 17], 900),
      session([2026, 12, 10], 1000),
      session([2026, 12, 9], 500),
      session([2026, 12, 8], 500),
      session([2026, 12, 7], 500),
      session([2026, 12, 6], 500),
      // Hors des 12 derniers mois.
      session([2025, 12, 1], 5000),
    ];
    const stats = listeningStats(
      sessions,
      progress({
        a: { progress: 0.5 },
        b: { progress: 0.25 },
        c: { finished: true, progress: 1 },
        d: { progress: 0 },
      }),
      NOW,
    );
    expect(stats).toMatchObject({
      books: { inProgress: 2, completed: 1 },
      meanProgress: 37.5,
      todaySeconds: 600,
      weekSeconds: 3000,
      previousWeekSeconds: 3000,
      currentStreak: 3,
      longestStreak: 5,
      activeDays: 8,
    });
    expect(stats.days).toHaveLength(365);
    expect(stats.days[0]?.day).toBe('2025-12-20');
    expect(stats.days.at(-2)).toEqual({ day: '2026-12-18', seconds: 1500, sessions: 2 });
  });

  it('série en cours depuis hier quand rien n’est encore écouté aujourd’hui', () => {
    const stats = listeningStats(
      [session([2026, 12, 18], 60), session([2026, 12, 17], 60)],
      new Map(),
      NOW,
    );
    expect(stats.currentStreak).toBe(2);
    expect(stats.meanProgress).toBe(0);
  });
});

describe('statistiques d’une période', () => {
  const sessions = [
    session([2026, 12, 19], 600, { hour: 7 }),
    session([2026, 12, 18], 4000, { hour: 21 }),
    session([2026, 12, 15], 1200, { hour: 21, genre: null, author: null }),
    session([2026, 3, 1], 300, { genre: 'Fantasy', author: 'Brandon Sanderson' }),
    session([2025, 6, 1], 2000),
    session([2024, 6, 1], 100),
  ];
  const finished = progress({
    a: { finished: true, finishedAt: at(2026, 12, 18, 22) },
    b: { finished: true, finishedAt: at(2025, 6, 2) },
    c: { finished: true, finishedAt: null },
  });

  it('12 derniers mois : bornes, années, bilan, jours et période d’avant', () => {
    const stats = audiobookshelfPeriodStatsSchema.parse(
      periodStats(sessions, finished, 'last-12-months', NOW),
    );
    expect(stats.period).toEqual({
      key: 'last-12-months',
      startDay: '2025-12-20',
      endDay: '2026-12-19',
      today: '2026-12-19',
    });
    expect(stats.years).toEqual([2026, 2025, 2024]);
    expect(stats.summary).toEqual({
      totalSeconds: 6100,
      previousTotalSeconds: 2000,
      finished: 1,
      daysRead: 4,
      daysElapsed: 365,
      currentStreak: 2,
      longestStreak: 2,
      longestStreakEnd: '2026-12-19',
    });
    expect(stats.days).toHaveLength(365);
  });

  it('rythme : jour × heure, écoute seulement, lundi d’abord', () => {
    const { rhythm } = periodStats(sessions, finished, 'last-12-months', NOW);
    // 15/12/2026 : mardi ; 18/12 : vendredi ; 19/12 : samedi ; 1/3/2026 : dimanche.
    expect(rhythm).toEqual([
      { weekday: 1, hour: 21, readingSeconds: 0, listeningSeconds: 1200, sessions: 1 },
      { weekday: 4, hour: 21, readingSeconds: 0, listeningSeconds: 4000, sessions: 1 },
      { weekday: 5, hour: 7, readingSeconds: 0, listeningSeconds: 600, sessions: 1 },
      { weekday: 6, hour: 8, readingSeconds: 0, listeningSeconds: 300, sessions: 1 },
    ]);
  });

  it('genres : genre principal du livre, auteurs, sans genre compris', () => {
    const { genres } = periodStats(sessions, finished, 'last-12-months', NOW);
    expect(genres).toEqual({
      totalSeconds: 6100,
      items: [
        {
          name: 'Science Fiction',
          seconds: 4600,
          authors: [{ name: 'Becky Chambers', seconds: 4600 }],
          moreAuthors: 0,
        },
        { name: null, seconds: 1200, authors: [{ name: null, seconds: 1200 }], moreAuthors: 0 },
        {
          name: 'Fantasy',
          seconds: 300,
          authors: [{ name: 'Brandon Sanderson', seconds: 300 }],
          moreAuthors: 0,
        },
      ],
      moreGenres: 0,
      moreGenresSeconds: 0,
    });
  });

  it('sessions : tranches, durée typique et semaines jusqu’à aujourd’hui', () => {
    const { sessions: lengths } = periodStats(sessions, finished, 'last-12-months', NOW);
    expect(lengths.buckets).toEqual([
      { bucket: 'short', sessions: 2, seconds: 900 },
      { bucket: 'medium', sessions: 1, seconds: 1200 },
      { bucket: 'long', sessions: 0, seconds: 0 },
      { bucket: 'extended', sessions: 1, seconds: 4000 },
    ]);
    expect(lengths.typicalSeconds).toBe(4000);
    expect(lengths.weeks[0]?.weekStart).toBe('2025-12-15');
    expect(lengths.weeks.at(-1)).toEqual({
      weekStart: '2026-12-14',
      sessions: 3,
      seconds: 5800,
      typicalSeconds: 4000,
    });
  });

  it('année passée : jusqu’au 31 décembre, année d’avant entière ; année sans écoute', () => {
    const year = periodStats(sessions, finished, '2025', NOW);
    expect(year.period).toMatchObject({ startDay: '2025-01-01', endDay: '2025-12-31' });
    expect(year.days).toHaveLength(365);
    expect(year.summary).toMatchObject({
      totalSeconds: 2000,
      previousTotalSeconds: 100,
      finished: 1,
      daysRead: 1,
      longestStreakEnd: '2025-06-01',
    });
    const current = periodStats(sessions, finished, '2026', NOW);
    expect(current.days.at(-1)?.day).toBe('2026-12-19');
    const empty = periodStats(sessions, finished, '2020', NOW);
    expect(empty.summary).toMatchObject({
      totalSeconds: 0,
      longestStreak: 0,
      longestStreakEnd: null,
    });
    expect(empty.sessions.typicalSeconds).toBeNull();
  });
});

describe('outils', () => {
  it('jours, semaines, tranches et durée typique', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(weekStartOf('2026-12-19')).toBe('2026-12-14');
    expect(weekStartOf('2026-12-14')).toBe('2026-12-14');
    expect([60, 900, 1800, 3600].map(sessionBucket)).toEqual([
      'short',
      'medium',
      'long',
      'extended',
    ]);
    // La moitié du temps (2 100 s) n'est atteinte qu'avec la session de 2 600 s.
    expect(typicalSeconds([100, 1200, 300, 2600])).toBe(2600);
    expect(typicalSeconds([600, 600, 600])).toBe(600);
    expect(typicalSeconds([])).toBeNull();
  });

  it('livres terminés : date de fin, temps d’écoute, le plus récent d’abord', () => {
    const book = (id: string) => ({
      id,
      title: id,
      author: null,
      progress: 100,
      hasCover: false,
      coverVersion: '',
      addedAt: null,
      listenedAt: null,
      durationSeconds: 3600,
    });
    const books = finishedBooks(
      [book('old'), book('new'), book('undated'), book('open')],
      progress({
        old: { finished: true, finishedAt: at(2026, 1, 1) },
        new: { finished: true, finishedAt: at(2026, 12, 1) },
        undated: { finished: true, finishedAt: null },
        open: { progress: 0.5 },
      }),
      [
        { ...session([2026, 11, 30], 1800), itemId: 'new' },
        { ...session([2026, 12, 1], 1700), itemId: 'new' },
      ],
    );
    expect(books.map((entry) => [entry.id, entry.listenedSeconds])).toEqual([
      ['new', 3500],
      ['old', 0],
    ]);
    expect(books[0]?.finishedAt).toBe(new Date(at(2026, 12, 1)).toISOString());
  });
});
