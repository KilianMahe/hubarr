// SPDX-License-Identifier: AGPL-3.0-or-later
// Statistiques de lecture du faux BookOrbit (#527), formes relevées sur
// BookOrbit 3.13.0 (#574, #578, types `my-reading-statistics` de BookOrbit) :
// `user-statistics/summary`, et les routes de l'onglet « My Reading » sur une
// période (`last-12-months` ou une année, fuseau UTC) : `reading-calendar`
// (jours lus seulement), `reading-year`, `reading-rhythm`, `genre-hours`,
// `where-you-stop` et `session-length` (`reading-heatmap` n'existe plus).
// Les jours suivent un motif fixe à partir d'aujourd'hui : six derniers jours
// lus (série en cours de 6), un trou, puis une lecture un jour sur trois ;
// les autres routes s'en déduisent (une session par jour lu, à heure fixe).

export const READING_SUMMARY = {
  trackedBooks: 6,
  startedBooks: 4,
  inProgressBooks: 2,
  completedBooks: 2,
  meanProgressPercent: 57.25,
};

/** Minutes lues `index` jours avant aujourd'hui (0 = aujourd'hui). */
function minutesAgo(index: number): number {
  if (index < 6) return [25, 40, 15, 55, 30, 45][index] ?? 0;
  if (index === 6) return 0;
  return index % 3 === 0 ? 20 + ((index * 7) % 50) : 0;
}

const DAY_MS = 86_400_000;
const dateKey = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Période demandée (`null` si invalide, 400) : l'année en cours par défaut, comme BookOrbit. */
function periodOf(period: string | undefined, now: Date) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const key = period ?? String(now.getUTCFullYear());
  let start: number;
  let end: number;
  if (key === 'last-12-months') {
    start = today - 364 * DAY_MS;
    end = today;
  } else if (/^\d{4}$/.test(key)) {
    start = Date.UTC(Number(key), 0, 1);
    end = Date.UTC(Number(key), 11, 31);
  } else {
    return null;
  }
  return {
    today,
    start,
    end,
    period: {
      key,
      startDay: dateKey(start),
      endDay: dateKey(end),
      today: dateKey(today),
      previousStartDay: dateKey(start - (end - start + DAY_MS)),
      previousEndDay: dateKey(start - DAY_MS),
      timezone: 'UTC',
    },
  };
}

/** Jours lus de la période, du plus ancien au plus récent. */
function readDays(range: { today: number; start: number; end: number }) {
  const days = [];
  for (let time = range.start; time <= Math.min(range.end, range.today); time += DAY_MS) {
    const index = Math.round((range.today - time) / DAY_MS);
    const seconds = minutesAgo(index) * 60;
    if (seconds === 0) continue;
    // Un jour sur quatre en écoute.
    const listening = index % 4 === 0;
    days.push({
      time,
      index,
      day: dateKey(time),
      readingSeconds: listening ? 0 : seconds,
      listeningSeconds: listening ? seconds : 0,
      sessionsCount: 1 + (index % 2),
    });
  }
  return days;
}

/**
 * `GET /user-statistics/reading-calendar?period=…` : `last-12-months` (365
 * jours jusqu'à aujourd'hui, par défaut l'année en cours) ou une année ;
 * `null` pour une période invalide (400).
 */
export function readingCalendar(period: string | undefined, now = new Date()) {
  const range = periodOf(period, now);
  if (range === null) return null;
  const days = readDays(range).map(({ day, readingSeconds, listeningSeconds, sessionsCount }) => ({
    day,
    readingSeconds,
    listeningSeconds,
    sessionsCount,
  }));
  return {
    period: range.period,
    days,
    parts: days.map((day) => ({
      day: day.day,
      device: 'web',
      medium: day.listeningSeconds > 0 ? 'listening' : 'reading',
      format: day.listeningSeconds > 0 ? 'm4b' : 'epub',
      seconds: day.readingSeconds + day.listeningSeconds,
    })),
  };
}

const total = (days: { readingSeconds: number; listeningSeconds: number }[]) =>
  days.reduce((sum, day) => sum + day.readingSeconds + day.listeningSeconds, 0);

/** `GET /user-statistics/reading-year?period=…` : bilan de la période (objectif de 24 livres). */
export function readingYear(period: string | undefined, now = new Date()) {
  const range = periodOf(period, now);
  if (range === null) return null;
  const days = readDays(range);
  const length = range.end - range.start + DAY_MS;
  const previous = readDays({
    today: range.today,
    start: range.start - length,
    end: range.start - DAY_MS,
  });
  const elapsedEnd = Math.min(range.end, range.today);
  return {
    period: range.period,
    availableYears: [now.getUTCFullYear(), now.getUTCFullYear() - 1],
    totalSeconds: total(days),
    previousTotalSeconds: total(previous),
    finishedCount: Math.floor(days.length / 8),
    goalBooks: 24,
    goalReachedOn: null,
    currentStreak: 6,
    longestStreak: 6,
    longestStreakEnd: dateKey(range.today),
    daysRead: days.length,
    daysElapsed: elapsedEnd < range.start ? 0 : Math.round((elapsedEnd - range.start) / DAY_MS) + 1,
  };
}

/** Heure de la session d'un jour : surtout le soir, parfois le matin ou à midi. */
const hourOf = (index: number) => [21, 8, 22, 12, 21, 18, 23][index % 7] ?? 21;

/** `GET /user-statistics/reading-rhythm?period=…` : cases lues (0 = dimanche). */
export function readingRhythm(period: string | undefined, now = new Date()) {
  const range = periodOf(period, now);
  if (range === null) return null;
  const cells = new Map<
    string,
    {
      dayOfWeek: number;
      hour: number;
      readingSeconds: number;
      listeningSeconds: number;
      sessionsCount: number;
    }
  >();
  for (const day of readDays(range)) {
    const dayOfWeek = new Date(day.time).getUTCDay();
    const hour = hourOf(day.index);
    const cell = cells.get(`${String(dayOfWeek)}-${String(hour)}`) ?? {
      dayOfWeek,
      hour,
      readingSeconds: 0,
      listeningSeconds: 0,
      sessionsCount: 0,
    };
    cell.readingSeconds += day.readingSeconds;
    cell.listeningSeconds += day.listeningSeconds;
    cell.sessionsCount += day.sessionsCount;
    cells.set(`${String(dayOfWeek)}-${String(hour)}`, cell);
  }
  return { period: range.period, cells: [...cells.values()] };
}

/** Parts du temps par genre, puis par auteur (six genres au plus, comme BookOrbit). */
const GENRES = [
  {
    name: 'Fantasy',
    share: 0.4,
    authors: [
      ['Robin Hobb', 0.7],
      ['Brandon Sanderson', 0.3],
    ],
  },
  { name: 'Science-fiction', share: 0.25, authors: [['Ursula K. Le Guin', 1]] },
  { name: 'Policier', share: 0.15, authors: [['Fred Vargas', 1]] },
  { name: 'Histoire', share: 0.1, authors: [['Mary Beard', 1]] },
  { name: null, share: 0.1, authors: [[null, 1]] },
] as const;

/** `GET /user-statistics/genre-hours?period=…`. */
export function genreHours(period: string | undefined, now = new Date()) {
  const range = periodOf(period, now);
  if (range === null) return null;
  const totalSeconds = total(readDays(range));
  if (totalSeconds === 0) {
    return {
      period: range.period,
      totalSeconds,
      genres: [],
      moreGenresCount: 0,
      moreGenresSeconds: 0,
    };
  }
  return {
    period: range.period,
    totalSeconds,
    genres: GENRES.map((genre) => {
      const seconds = Math.round(totalSeconds * genre.share);
      return {
        name: genre.name,
        seconds,
        authors: genre.authors.map(([name, share]) => ({
          name,
          seconds: Math.round(seconds * share),
          books: [],
        })),
        moreAuthorsCount: 0,
        moreAuthorsSeconds: 0,
      };
    }),
    moreGenresCount: 0,
    moreGenresSeconds: 0,
  };
}

/** `GET /user-statistics/where-you-stop?period=…` : entonnoirs fixes (lecture + écoute = tous). */
export function whereYouStop(period: string | undefined, now = new Date()) {
  const range = periodOf(period, now);
  if (range === null) return null;
  const funnel = (started: number, r25: number, r50: number, r75: number, finished: number) => ({
    started,
    reached25: r25,
    reached50: r50,
    reached75: r75,
    finished,
  });
  const reading = funnel(9, 8, 6, 5, 4);
  const listening = funnel(5, 4, 4, 3, 3);
  const sum = (a: typeof reading, b: typeof reading) =>
    funnel(
      a.started + b.started,
      a.reached25 + b.reached25,
      a.reached50 + b.reached50,
      a.reached75 + b.reached75,
      a.finished + b.finished,
    );
  const previousReading = funnel(7, 5, 4, 2, 2);
  const previousListening = funnel(3, 3, 2, 2, 1);
  return {
    period: range.period,
    current: { all: sum(reading, listening), reading, listening },
    previous: {
      all: sum(previousReading, previousListening),
      reading: previousReading,
      listening: previousListening,
    },
  };
}

const BUCKETS = ['short', 'medium', 'long', 'extended'] as const;
const bucketOf = (seconds: number) =>
  seconds < 900 ? 'short' : seconds < 1800 ? 'medium' : seconds < 3600 ? 'long' : 'extended';

/** Durée « typique » de BookOrbit : médiane pondérée par le temps. */
function typical(durations: number[]): number | null {
  if (durations.length === 0) return null;
  const sorted = [...durations].sort((a, b) => a - b);
  const half = sorted.reduce((sum, value) => sum + value, 0) / 2;
  let running = 0;
  for (const value of sorted) {
    running += value;
    if (running >= half) return value;
  }
  return sorted.at(-1) ?? null;
}

/** Lundi de la semaine d'un instant (UTC). */
const mondayOf = (time: number) => time - ((new Date(time).getUTCDay() + 6) % 7) * DAY_MS;

/** `GET /user-statistics/session-length?period=…` : une session par jour lu. */
export function sessionLength(period: string | undefined, now = new Date()) {
  const range = periodOf(period, now);
  if (range === null) return null;
  const days = readDays(range);
  const durations = days.map((day) => day.readingSeconds + day.listeningSeconds);
  const weeks = [];
  for (
    let week = mondayOf(range.start);
    week <= mondayOf(Math.min(range.end, range.today));
    week += 7 * DAY_MS
  ) {
    const inWeek = days
      .filter((day) => mondayOf(day.time) === week)
      .map((day) => day.readingSeconds + day.listeningSeconds);
    weeks.push({
      weekStart: dateKey(week),
      sessionsCount: inWeek.length,
      totalSeconds: inWeek.reduce((sum, value) => sum + value, 0),
      typicalSeconds: typical(inWeek),
    });
  }
  return {
    period: range.period,
    typicalSeconds: typical(durations),
    buckets: BUCKETS.map((bucket) => {
      const inBucket = durations.filter((value) => bucketOf(value) === bucket);
      return {
        bucket,
        sessionsCount: inBucket.length,
        totalSeconds: inBucket.reduce((sum, value) => sum + value, 0),
      };
    }),
    weeks,
  };
}
