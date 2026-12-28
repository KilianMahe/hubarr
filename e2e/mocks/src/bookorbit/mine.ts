// SPDX-License-Identifier: AGPL-3.0-or-later
// Livres du lecteur pour « Mon BookOrbit » (#579), au format de BookOrbit
// 3.13 : `user-statistics/nightstand` (livres en cours d'après les
// progressions des fixtures, « Frankenstein » délaissé), `reading-history`
// (lectures finies de 2025 et 2026 : terminées, relue, survolée, abandonnée,
// et un livre retiré de la bibliothèque) et `reading-history/summary`.

import { BOOKS, type BookorbitBookCard } from './fixtures';

const OUTCOMES = ['completed', 'skimmed', 'abandoned'] as const;
type Outcome = (typeof OUTCOMES)[number];

const isAudio = (book: BookorbitBookCard) => book.files[0]?.format !== 'epub';

/** Livres délaissés (pas ouverts depuis plus de 14 jours). */
const STALLED = new Set([7]);

/** Comme BookOrbit, `nightstand` ignore l'avancement d'écoute : un livre audio y est à 0 %. */
const nightstandPercentage = (book: BookorbitBookCard) =>
  isAudio(book) ? 0 : (book.readingProgress ?? 0);

export function nightstand() {
  const books = BOOKS.filter(
    (book) =>
      book.readingProgress !== null && book.readingProgress > 0 && book.readingProgress < 100,
  )
    .map((book) => ({
      bookId: book.id,
      title: book.title,
      authors: book.authors,
      hasCover: book.hasCover,
      coverVersion: book.hasCover ? book.coverVersion : null,
      percentage: nightstandPercentage(book),
      lastReadAt: book.readStatus?.updatedAt ?? book.updatedAt,
      medium: isAudio(book) ? 'listening' : 'reading',
      timeLeftSeconds: Math.round((100 - nightstandPercentage(book)) * 180),
      stalled: STALLED.has(book.id),
      ...(book.seriesName === null ? {} : { seriesName: book.seriesName }),
    }))
    .sort((a, b) => b.lastReadAt.localeCompare(a.lastReadAt));
  return { total: books.length, books };
}

interface Read {
  bookId: number | null;
  title: string;
  authors: string[];
  startedOn: string | null;
  endedOn: string | null;
  outcome: Outcome;
  progressPercent: number | null;
  seconds: number;
  sessions: number;
  rating: number | null;
  pages: number;
}

/** Lectures finies, la plus récente d'abord. */
function buildReads(): Read[] {
  const book = (id: number) => {
    const found = BOOKS.find((item) => item.id === id);
    if (found === undefined) throw new Error(`Livre ${String(id)} absent des fixtures`);
    return { bookId: id, title: found.title, authors: found.authors };
  };
  return [
    {
      ...book(12),
      startedOn: '2026-11-20',
      endedOn: '2026-12-02',
      outcome: 'completed',
      progressPercent: null,
      seconds: 14_400,
      sessions: 9,
      rating: 4.5,
      pages: 0,
    },
    {
      ...book(6),
      startedOn: '2026-10-01',
      endedOn: '2026-10-12',
      outcome: 'completed',
      progressPercent: null,
      seconds: 10_800,
      sessions: 7,
      rating: 4,
      pages: 192,
    },
    {
      ...book(10),
      startedOn: '2026-08-03',
      endedOn: '2026-09-01',
      outcome: 'abandoned',
      progressPercent: 23,
      seconds: 7_200,
      sessions: 5,
      rating: null,
      pages: 0,
    },
    {
      ...book(6),
      startedOn: '2026-03-02',
      endedOn: '2026-03-09',
      outcome: 'skimmed',
      progressPercent: 60,
      seconds: 3_600,
      sessions: 3,
      rating: null,
      pages: 0,
    },
    {
      bookId: null,
      title: 'Le Comte de Monte-Cristo',
      authors: ['Alexandre Dumas'],
      startedOn: '2025-06-01',
      endedOn: '2025-07-15',
      outcome: 'completed',
      progressPercent: null,
      seconds: 54_000,
      sessions: 31,
      rating: 5,
      pages: 1_276,
    },
    {
      ...book(6),
      startedOn: '2025-02-10',
      endedOn: '2025-02-20',
      outcome: 'completed',
      progressPercent: null,
      seconds: 11_400,
      sessions: 6,
      rating: 3.5,
      pages: 192,
    },
  ];
}

const READS = buildReads();

const yearOf = (read: Read) => (read.endedOn === null ? null : Number(read.endedOn.slice(0, 4)));

function inYear(year: number | undefined) {
  return READS.filter((read) => year === undefined || yearOf(read) === year);
}

/** Numéro de chaque lecture terminée de son livre, de la plus ancienne à la plus récente. */
function readNumbers(): Map<Read, number> {
  const numbers = new Map<Read, number>();
  const seen = new Map<string, number>();
  for (const read of [...READS].reverse()) {
    if (read.outcome !== 'completed') continue;
    const key = String(read.bookId ?? read.title);
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    numbers.set(read, n);
  }
  return numbers;
}

export interface HistoryParams {
  year?: string;
  outcomes?: string;
  offset?: string;
  limit?: string;
}

/** Valeur entière d'un paramètre, `null` si elle est invalide (400 comme BookOrbit). */
function intParam(value: string | undefined, min: number, max: number): number | null | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/** `GET reading-history` ; `null` pour une requête invalide. */
export function readingHistory(params: HistoryParams) {
  const year = intParam(params.year, 1000, 9999);
  const offsetParam = intParam(params.offset, 0, Number.MAX_SAFE_INTEGER);
  const limitParam = intParam(params.limit, 1, 200);
  if (year === null || offsetParam === null || limitParam === null) return null;
  const offset = offsetParam ?? 0;
  const limit = limitParam ?? 50;
  const wanted = (params.outcomes ?? 'completed').split(',').filter(Boolean);
  if (!wanted.every((outcome) => (OUTCOMES as readonly string[]).includes(outcome))) return null;
  const numbers = readNumbers();
  const all = inYear(year).filter((read) => wanted.includes(read.outcome));
  const months = new Map<string, number>();
  for (const read of all) {
    const month = read.endedOn?.slice(0, 7) ?? 'undated';
    months.set(month, (months.get(month) ?? 0) + 1);
  }
  const items = all.slice(offset, offset + limit).map((read) => {
    const card = read.bookId === null ? undefined : BOOKS.find((b) => b.id === read.bookId);
    return {
      id: 100 + READS.indexOf(read),
      bookId: read.bookId,
      title: read.title,
      authors: read.authors,
      seriesName: card?.seriesName ?? null,
      seriesIndex: card?.seriesIndex ?? null,
      format: card?.files[0]?.format ?? null,
      pageCount: card?.pageCount ?? null,
      coverVersion: card?.hasCover === true ? card.coverVersion : null,
      startedOn: read.startedOn,
      endedOn: read.endedOn,
      outcome: read.outcome,
      readNumber: numbers.get(read) ?? null,
      completedReads: 1,
      progressPercent: read.progressPercent,
      sessions: read.sessions,
      seconds: read.seconds,
      sources: [],
      rating: read.rating === null ? null : Math.round(read.rating),
      ratingExact: read.rating,
      highlightCount: 0,
      journalCount: 0,
      removedAt: read.bookId === null ? '2026-01-05T10:00:00.000Z' : null,
    };
  });
  return {
    items,
    offset,
    limit,
    total: all.length,
    months:
      offset === 0
        ? [...months].map(([month, count]) => ({
            month,
            reads: count,
            completed: count,
            rereads: 0,
            pages: 0,
            seconds: 0,
          }))
        : null,
  };
}

/** `GET reading-history/summary` ; `null` pour une année invalide. */
export function readingHistorySummary(params: { year?: string }) {
  const year = intParam(params.year, 1000, 9999);
  if (year === null) return null;
  const numbers = readNumbers();
  const period = inYear(year);
  const completed = period.filter((read) => read.outcome === 'completed');
  const rated = completed.filter((read) => read.rating !== null);
  const years = [...new Set(READS.filter((r) => r.outcome === 'completed').map(yearOf))]
    .filter((y): y is number => y !== null)
    .map((y) => ({ year: y, reads: completed.filter((read) => yearOf(read) === y).length }));
  const count = (outcome: Outcome) => period.filter((read) => read.outcome === outcome).length;
  return {
    year: year ?? null,
    quarter: null,
    years,
    undatedReads: 0,
    reads: completed.length,
    books: new Set(completed.map((read) => read.bookId ?? read.title)).size,
    rereads: completed.filter((read) => (numbers.get(read) ?? 1) > 1).length,
    pages: completed.reduce((sum, read) => sum + read.pages, 0),
    seconds: period.reduce((sum, read) => sum + read.seconds, 0),
    daysRead: period.reduce((sum, read) => sum + read.sessions, 0),
    averageRating:
      rated.length === 0
        ? null
        : rated.reduce((sum, read) => sum + (read.rating ?? 0), 0) / rated.length,
    ratedReads: rated.length,
    notCounted: period.length - completed.length,
    outcomes: {
      completed: count('completed'),
      skimmed: count('skimmed'),
      abandoned: count('abandoned'),
    },
    months: [],
    records: { longestBook: null, mostReread: null, longestRead: null, fastest: null },
    formats: [],
    sources: [],
    goal: year === 2026 ? { target: 24, reached: completed.length, metOn: null } : null,
  };
}
