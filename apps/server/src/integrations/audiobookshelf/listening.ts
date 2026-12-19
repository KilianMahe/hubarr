// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques d'écoute de « Mon Audiobookshelf » (#619), calculées par
// Hubarr : Audiobookshelf ne donne que les sessions d'écoute de l'utilisateur
// de la clé (`GET /api/me/listening-sessions`, triées par `updatedAt`
// décroissant) et l'avancement de chaque livre (`mediaProgress` de `/api/me`).
// Relevé sur Audiobookshelf 2.39 : une session porte `mediaType`,
// `libraryItemId`, `startedAt` (ms), `timeListening` (s) et `mediaMetadata`
// (titre, auteurs, genres). Seuls les livres audio comptent (les épisodes de
// podcast sont écartés). Jour et heure d'une session : ceux de son début,
// dans le fuseau du serveur Hubarr (`TZ`).
//
// Les contrats reprennent ceux de « Mon BookOrbit » (périodes, jours,
// rythme, genres, durée des sessions) : mêmes définitions, mêmes graphiques.
// Fonctions pures, testées seules.

import {
  BOOKORBIT_ROLLING_PERIOD,
  BOOKORBIT_SESSION_BUCKETS,
  type AudiobookshelfBook,
  type AudiobookshelfFinishedBook,
  type AudiobookshelfListeningStats,
  type AudiobookshelfPeriodStats,
  type BookorbitPeriodKey,
  type BookorbitReadingDay,
  type BookorbitSessionBucket,
} from '@hubarr/shared';
import { nextDay, readingStreaks } from '../bookorbit/stats';
import { listenStatus } from './library';
import { ID, invalid, isRecord, isoOf, num, text, type ItemProgress } from './normalize';

/** Session d'écoute d'un livre audio, réduite à ce que les statistiques utilisent. */
export interface ListeningSession {
  itemId: string;
  /** Début de la session (ms). */
  startedAt: number;
  /** Temps d'écoute (secondes entières). */
  seconds: number;
  /** Jour (`AAAA-MM-JJ`), jour de la semaine (0 = lundi) et heure du début, fuseau du serveur. */
  day: string;
  weekday: number;
  hour: number;
  /** Genre principal et premier auteur du livre, `null` sans genre ou sans auteur. */
  genre: string | null;
  author: string | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Jour `AAAA-MM-JJ` d'un instant, dans le fuseau du serveur. */
export function localDay(ms: number): string {
  const date = new Date(ms);
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Jour `AAAA-MM-JJ` décalé de `delta` jours (calendrier, sans heure). */
export function addDays(day: string, delta: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

/** Jours de `from` à `to` compris. */
function daysBetween(from: string, to: string): number {
  return (
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1
  );
}

/** Lundi de la semaine d'un jour. */
export function weekStartOf(day: string): string {
  const weekday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(day, -weekday);
}

function firstName(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  for (const entry of value) {
    const name = isRecord(entry) ? text(entry.name) : text(entry);
    if (name !== null) return name;
  }
  return null;
}

/** Session d'un livre audio, `null` pour un podcast, une session vide ou illisible. */
export function normalizeSession(raw: unknown): ListeningSession | null {
  if (!isRecord(raw) || raw.mediaType !== 'book') return null;
  const itemId = text(raw.libraryItemId);
  const startedAt = num(raw.startedAt);
  const listened = num(
    typeof raw.timeListening === 'string' ? Number(raw.timeListening) : raw.timeListening,
  );
  if (itemId === null || !ID.test(itemId) || startedAt === null || startedAt <= 0) return null;
  if (listened === null || listened < 1) return null;
  const metadata = isRecord(raw.mediaMetadata) ? raw.mediaMetadata : {};
  const date = new Date(startedAt);
  return {
    itemId,
    startedAt,
    seconds: Math.round(listened),
    day: localDay(startedAt),
    weekday: (date.getDay() + 6) % 7,
    hour: date.getHours(),
    genre: firstName(metadata.genres),
    author: firstName(metadata.authors) ?? text(raw.displayAuthor),
  };
}

/** Une page de `GET /api/me/listening-sessions` : sessions de livres audio et nombre de pages. */
export function normalizeSessionsPage(
  raw: unknown,
  path: string,
): { sessions: ListeningSession[]; pages: number } {
  if (!isRecord(raw) || !Array.isArray(raw.sessions)) throw invalid(path);
  return {
    sessions: raw.sessions.flatMap((session) => normalizeSession(session) ?? []),
    pages: Math.max(0, Math.trunc(num(raw.numPages) ?? 0)),
  };
}

/** Temps d'écoute et sessions par jour. */
function totalsByDay(sessions: readonly ListeningSession[]) {
  const totals = new Map<string, { seconds: number; sessions: number }>();
  for (const session of sessions) {
    const total = totals.get(session.day) ?? { seconds: 0, sessions: 0 };
    total.seconds += session.seconds;
    total.sessions += 1;
    totals.set(session.day, total);
  }
  return totals;
}

/** Jours de `start` à `end`, jours vides compris. */
function fillDays(
  totals: ReadonlyMap<string, { seconds: number; sessions: number }>,
  start: string,
  end: string,
): BookorbitReadingDay[] {
  const days: BookorbitReadingDay[] = [];
  for (let day = start; day <= end; day = nextDay(day)) {
    const total = totals.get(day);
    days.push({ day, seconds: total?.seconds ?? 0, sessions: total?.sessions ?? 0 });
  }
  return days;
}

const sum = (days: readonly BookorbitReadingDay[]) =>
  days.reduce((total, day) => total + day.seconds, 0);

/** Premier jour des 12 derniers mois (365 jours, aujourd'hui compris), comme BookOrbit. */
export const rollingStart = (today: string) => addDays(today, -364);

/**
 * Série de jours d'écoute en cours : jusqu'à aujourd'hui, ou hier si rien
 * n'est encore écouté aujourd'hui, quelle que soit la période.
 */
function currentStreak(totals: ReadonlyMap<string, { seconds: number }>, today: string): number {
  let day = (totals.get(today)?.seconds ?? 0) > 0 ? today : addDays(today, -1);
  let streak = 0;
  while ((totals.get(day)?.seconds ?? 0) > 0) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

/** Livres en cours et terminés, avancement moyen des livres en cours (0-100). */
function bookCounts(progress: ReadonlyMap<string, ItemProgress>) {
  let completed = 0;
  const open: number[] = [];
  for (const entry of progress.values()) {
    const status = listenStatus(entry);
    if (status === 'finished') completed += 1;
    else if (status === 'in_progress') open.push(Math.min(Math.max(entry.progress, 0), 1) * 100);
  }
  const mean = open.length === 0 ? 0 : open.reduce((a, b) => a + b, 0) / open.length;
  return {
    books: { inProgress: open.length, completed },
    meanProgress: Math.round(mean * 10) / 10,
  };
}

/** Statistiques du moment : aujourd'hui, 7 derniers jours, séries, 12 derniers mois. */
export function listeningStats(
  sessions: readonly ListeningSession[],
  progress: ReadonlyMap<string, ItemProgress>,
  now: number,
): AudiobookshelfListeningStats {
  const today = localDay(now);
  const totals = totalsByDay(sessions);
  const days = fillDays(totals, rollingStart(today), today);
  return {
    ...bookCounts(progress),
    todaySeconds: days.at(-1)?.seconds ?? 0,
    weekSeconds: sum(days.slice(-7)),
    previousWeekSeconds: sum(days.slice(-14, -7)),
    currentStreak: currentStreak(totals, today),
    longestStreak: readingStreaks(days).longest,
    activeDays: days.filter((day) => day.seconds > 0).length,
    days,
  };
}

/** Plus longue série de jours d'une liste de jours consécutifs, et son dernier jour. */
function longestRun(days: readonly BookorbitReadingDay[]): { length: number; end: string | null } {
  let best = { length: 0, end: null as string | null };
  let running = 0;
  for (const { day, seconds } of days) {
    running = seconds > 0 ? running + 1 : 0;
    if (running > best.length) best = { length: running, end: day };
  }
  return best;
}

/** Tranche de durée d'une session : < 15 min, < 30 min, < 1 h, 1 h et plus. */
export function sessionBucket(seconds: number): BookorbitSessionBucket {
  if (seconds < 15 * 60) return 'short';
  if (seconds < 30 * 60) return 'medium';
  if (seconds < 60 * 60) return 'long';
  return 'extended';
}

/**
 * Durée « typique » des sessions, comme BookOrbit : la moitié du temps
 * d'écoute s'est passée en sessions de cette durée ou moins ; `null` sans session.
 */
export function typicalSeconds(lengths: readonly number[]): number | null {
  const sorted = [...lengths].sort((a, b) => a - b);
  const half = sorted.reduce((a, b) => a + b, 0) / 2;
  let running = 0;
  for (const length of sorted) {
    running += length;
    if (running >= half) return length;
  }
  return null;
}

/** Genres affichés, auteurs par genre. */
const TOP_GENRES = 6;
const TOP_AUTHORS = 5;

function genres(sessions: readonly ListeningSession[]): AudiobookshelfPeriodStats['genres'] {
  const byGenre = new Map<
    string | null,
    { seconds: number; authors: Map<string | null, number> }
  >();
  for (const session of sessions) {
    const genre = byGenre.get(session.genre) ?? {
      seconds: 0,
      authors: new Map<string | null, number>(),
    };
    genre.seconds += session.seconds;
    genre.authors.set(session.author, (genre.authors.get(session.author) ?? 0) + session.seconds);
    byGenre.set(session.genre, genre);
  }
  const ranked = [...byGenre.entries()].sort((a, b) => b[1].seconds - a[1].seconds);
  const rest = ranked.slice(TOP_GENRES);
  return {
    totalSeconds: sessions.reduce((total, session) => total + session.seconds, 0),
    items: ranked.slice(0, TOP_GENRES).map(([name, genre]) => {
      const authors = [...genre.authors.entries()].sort((a, b) => b[1] - a[1]);
      return {
        name,
        seconds: genre.seconds,
        authors: authors
          .slice(0, TOP_AUTHORS)
          .map(([author, seconds]) => ({ name: author, seconds })),
        moreAuthors: Math.max(0, authors.length - TOP_AUTHORS),
      };
    }),
    moreGenres: rest.length,
    moreGenresSeconds: rest.reduce((total, [, genre]) => total + genre.seconds, 0),
  };
}

function rhythm(sessions: readonly ListeningSession[]): AudiobookshelfPeriodStats['rhythm'] {
  const cells = new Map<number, { seconds: number; sessions: number }>();
  for (const session of sessions) {
    const key = session.weekday * 24 + session.hour;
    const cell = cells.get(key) ?? { seconds: 0, sessions: 0 };
    cell.seconds += session.seconds;
    cell.sessions += 1;
    cells.set(key, cell);
  }
  return [...cells.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([key, cell]) => ({
      weekday: Math.floor(key / 24),
      hour: key % 24,
      readingSeconds: 0,
      listeningSeconds: cell.seconds,
      sessions: cell.sessions,
    }));
}

function sessionLengths(
  sessions: readonly ListeningSession[],
  start: string,
  end: string,
): AudiobookshelfPeriodStats['sessions'] {
  const buckets = new Map<BookorbitSessionBucket, { sessions: number; seconds: number }>(
    BOOKORBIT_SESSION_BUCKETS.map((bucket) => [bucket, { sessions: 0, seconds: 0 }]),
  );
  const weeks = new Map<string, number[]>();
  for (let week = weekStartOf(start); week <= end; week = addDays(week, 7)) weeks.set(week, []);
  for (const session of sessions) {
    const bucket = buckets.get(sessionBucket(session.seconds));
    if (bucket !== undefined) {
      bucket.sessions += 1;
      bucket.seconds += session.seconds;
    }
    weeks.get(weekStartOf(session.day))?.push(session.seconds);
  }
  return {
    typicalSeconds: typicalSeconds(sessions.map((session) => session.seconds)),
    buckets: BOOKORBIT_SESSION_BUCKETS.map((bucket) => ({
      bucket,
      sessions: buckets.get(bucket)?.sessions ?? 0,
      seconds: buckets.get(bucket)?.seconds ?? 0,
    })),
    weeks: [...weeks.entries()].map(([weekStart, lengths]) => ({
      weekStart,
      sessions: lengths.length,
      seconds: lengths.reduce((a, b) => a + b, 0),
      typicalSeconds: typicalSeconds(lengths),
    })),
  };
}

/** Premier et dernier jour d'une période (31 décembre pour une année). */
export function periodBounds(key: BookorbitPeriodKey, today: string) {
  return key === BOOKORBIT_ROLLING_PERIOD
    ? { startDay: rollingStart(today), endDay: today }
    : { startDay: `${key}-01-01`, endDay: `${key}-12-31` };
}

/** Statistiques d'une période : 12 derniers mois ou une année. */
export function periodStats(
  sessions: readonly ListeningSession[],
  progress: ReadonlyMap<string, ItemProgress>,
  key: BookorbitPeriodKey,
  now: number,
): AudiobookshelfPeriodStats {
  const today = localDay(now);
  const { startDay, endDay } = periodBounds(key, today);
  const lastDay = endDay < today ? endDay : today;
  const totals = totalsByDay(sessions);
  const days = startDay <= lastDay ? fillDays(totals, startDay, lastDay) : [];
  const inPeriod = sessions.filter((s) => s.day >= startDay && s.day <= lastDay);
  // Période d'avant : même durée, juste avant le premier jour.
  const length = daysBetween(startDay, endDay);
  const previousStart = addDays(startDay, -length);
  const previousEnd = addDays(startDay, -1);
  const previousTotalSeconds = sessions
    .filter((s) => s.day >= previousStart && s.day <= previousEnd)
    .reduce((total, s) => total + s.seconds, 0);
  let finished = 0;
  for (const entry of progress.values()) {
    if (!entry.finished || entry.finishedAt === null) continue;
    const day = localDay(entry.finishedAt);
    if (day >= startDay && day <= lastDay) finished += 1;
  }
  const longest = longestRun(days);
  const currentYear = Number(today.slice(0, 4));
  const years = new Set([currentYear, ...sessions.map((s) => Number(s.day.slice(0, 4)))]);
  return {
    period: { key, startDay, endDay, today },
    years: [...years].filter((year) => year <= currentYear).sort((a, b) => b - a),
    summary: {
      totalSeconds: sum(days),
      previousTotalSeconds,
      finished,
      daysRead: days.filter((day) => day.seconds > 0).length,
      daysElapsed: days.length,
      currentStreak: currentStreak(totals, today),
      longestStreak: longest.length,
      longestStreakEnd: longest.end,
    },
    days,
    rhythm: rhythm(inPeriod),
    genres: genres(inPeriod),
    sessions: sessionLengths(inPeriod, startDay, lastDay),
  };
}

/**
 * Livres terminés (`books` : livres audio marqués terminés, avec leur durée),
 * du plus récemment terminé au plus ancien, avec le temps d'écoute du compte.
 * Un livre sans date de fin (marqué terminé par une ancienne version) est écarté.
 */
export function finishedBooks(
  books: readonly (AudiobookshelfBook & { durationSeconds: number })[],
  progress: ReadonlyMap<string, ItemProgress>,
  sessions: readonly ListeningSession[],
): AudiobookshelfFinishedBook[] {
  const listened = new Map<string, number>();
  for (const session of sessions) {
    listened.set(session.itemId, (listened.get(session.itemId) ?? 0) + session.seconds);
  }
  return books
    .flatMap((book) => {
      const entry = progress.get(book.id);
      const finishedAt = entry?.finished === true ? isoOf(entry.finishedAt) : null;
      if (finishedAt === null) return [];
      return [{ ...book, finishedAt, listenedSeconds: listened.get(book.id) ?? 0 }];
    })
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
}
