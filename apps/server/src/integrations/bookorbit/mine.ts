// SPDX-License-Identifier: AGPL-3.0-or-later
// Livres de « Mon BookOrbit » (#579), d'après BookOrbit 3.13 :
// - `user-statistics/nightstand` (`NightstandResponse`) → lectures en cours,
//   dont l'avancement d'écoute est relu dans `books/{id}/audio-progress`
//   (Vikunja #299) : BookOrbit n'y compte que celui des ebooks ;
// - `reading-history` (`ReadingHistoryPage`) → lectures finies, paginées ;
// - `reading-history/summary` (`ReadingHistorySummary`) → bilan d'une année.
// Lecture tolérante : champ absent = 0 ou `null`, élément illisible écarté ;
// seule une forme vraiment inattendue (pas d'objet, pas de liste) lève
// `invalid_response`.

import {
  BOOKORBIT_OUTCOMES,
  type BookorbitHistoryItem,
  type BookorbitHistoryPage,
  type BookorbitHistorySummary,
  type BookorbitNightstand,
  type BookorbitNightstandBook,
  type BookorbitOutcome,
} from '@hubarr/shared';
import { invalid, isRecord, num, text } from './normalize';
import { count } from './stats';

const integer = (value: unknown): number | null => {
  const n = num(value);
  return n !== null && Number.isInteger(n) ? n : null;
};

const percent = (value: unknown): number | null => {
  const n = num(value);
  return n === null ? null : Math.min(100, Math.max(0, n));
};

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.flatMap((item) => text(item) ?? []) : [];

const isOutcome = (value: unknown): value is BookorbitOutcome =>
  (BOOKORBIT_OUTCOMES as readonly unknown[]).includes(value);

/** Note de 0,5 à 5 (la note fractionnaire d'abord), `null` sans note. */
function ratingOf(raw: Record<string, unknown>): number | null {
  const rating = num(raw.ratingExact) ?? num(raw.rating);
  return rating === null || rating <= 0 ? null : Math.min(5, rating);
}

function nightstandBook(raw: unknown): BookorbitNightstandBook | null {
  if (!isRecord(raw)) return null;
  const id = integer(raw.bookId);
  const lastReadAt = text(raw.lastReadAt);
  if (id === null || lastReadAt === null) return null;
  const timeLeft = num(raw.timeLeftSeconds);
  return {
    id,
    title: text(raw.title) ?? `#${String(id)}`,
    authors: strings(raw.authors),
    seriesName: text(raw.seriesName),
    hasCover: raw.hasCover === true,
    coverVersion: text(raw.coverVersion) ?? '',
    progress: percent(raw.percentage) ?? 0,
    lastReadAt,
    medium: raw.medium === 'listening' ? 'listening' : 'reading',
    timeLeftSeconds: timeLeft === null ? null : count(timeLeft),
    stalled: raw.stalled === true,
  };
}

/** `user-statistics/nightstand` : livres en cours, dans l'ordre de BookOrbit. */
export function normalizeNightstand(raw: unknown, path: string): BookorbitNightstand {
  if (!isRecord(raw) || !Array.isArray(raw.books)) throw invalid(path);
  const books = raw.books.flatMap((book) => nightstandBook(book) ?? []);
  return { total: Math.max(count(raw.total), books.length), books };
}

/**
 * Livre dont l'avancement est à relire dans `audio-progress` : il est écouté,
 * ou BookOrbit ne lui connaît aucun avancement (une écoute sans session y est
 * donnée comme une lecture à 0 %).
 */
export function needsAudioProgress(book: BookorbitNightstandBook): boolean {
  return book.medium === 'listening' || book.progress === 0;
}

/** En deçà (en %), BookOrbit estime le temps restant au rythme habituel du lecteur. */
const USUAL_PACE_MAX_PROGRESS = 0.5;

/**
 * Remplace l'avancement de `nightstand` par celui de l'écoute (`null` ou
 * illisible : livre inchangé). Le temps restant de BookOrbit part du même
 * avancement faux : il est ramené à la part qui reste quand il vient du rythme
 * habituel, sinon (rythme calculé sur l'avancement de l'ebook) retiré.
 */
export function withAudioProgress(
  book: BookorbitNightstandBook,
  audio: unknown,
): BookorbitNightstandBook {
  const progress = isRecord(audio) ? percent(audio.percentage) : null;
  if (progress === null) return book;
  const listened = { ...book, medium: 'listening' as const, progress };
  if (progress === book.progress || book.timeLeftSeconds === null) return listened;
  const usable = progress < 100 && book.progress <= USUAL_PACE_MAX_PROGRESS;
  return {
    ...listened,
    timeLeftSeconds: usable
      ? count((book.timeLeftSeconds * (100 - progress)) / (100 - book.progress))
      : null,
  };
}

function historyItem(raw: unknown): BookorbitHistoryItem | null {
  if (!isRecord(raw)) return null;
  const id = integer(raw.id);
  if (id === null || !isOutcome(raw.outcome)) return null;
  const bookId = integer(raw.bookId);
  const coverVersion = text(raw.coverVersion);
  const readNumber = integer(raw.readNumber);
  return {
    id,
    bookId,
    title: text(raw.title) ?? (bookId === null ? `#${String(id)}` : `#${String(bookId)}`),
    authors: strings(raw.authors),
    seriesName: text(raw.seriesName),
    seriesIndex: text(raw.seriesIndex),
    // Un livre retiré n'a plus de couverture à servir.
    hasCover: bookId !== null && coverVersion !== null,
    coverVersion: coverVersion ?? '',
    startedOn: text(raw.startedOn),
    endedOn: text(raw.endedOn),
    outcome: raw.outcome,
    readNumber:
      raw.outcome === 'completed' && readNumber !== null && readNumber > 0 ? readNumber : null,
    progress: raw.outcome === 'completed' ? null : percent(raw.progressPercent),
    sessions: count(raw.sessions),
    seconds: count(raw.seconds),
    rating: ratingOf(raw),
  };
}

/** `reading-history` : une page ; les mois n'arrivent qu'avec la première. */
export function normalizeHistoryPage(raw: unknown, path: string): BookorbitHistoryPage {
  if (!isRecord(raw) || !Array.isArray(raw.items)) throw invalid(path);
  const months = Array.isArray(raw.months)
    ? raw.months.flatMap((month) => {
        if (!isRecord(month)) return [];
        const key = text(month.month);
        return key === null ? [] : [{ month: key, reads: count(month.reads) }];
      })
    : null;
  return {
    items: raw.items.flatMap((item) => historyItem(item) ?? []),
    offset: count(raw.offset),
    total: count(raw.total),
    months,
  };
}

/** `reading-history/summary` : bilan d'une année (ou de toutes, `year` absent). */
export function normalizeHistorySummary(raw: unknown, path: string): BookorbitHistorySummary {
  if (!isRecord(raw)) throw invalid(path);
  const years = Array.isArray(raw.years)
    ? raw.years.flatMap((entry) => {
        const year = isRecord(entry) ? integer(entry.year) : null;
        return year === null ? [] : [year];
      })
    : [];
  const outcomes = isRecord(raw.outcomes) ? raw.outcomes : {};
  const goal = isRecord(raw.goal) ? raw.goal : null;
  const average = num(raw.averageRating);
  return {
    year: integer(raw.year),
    years: [...new Set(years)].sort((a, b) => b - a),
    reads: count(raw.reads),
    rereads: count(raw.rereads),
    pages: count(raw.pages),
    seconds: count(raw.seconds),
    averageRating: average === null || average <= 0 ? null : Math.min(5, average),
    outcomes: {
      completed: count(outcomes.completed),
      skimmed: count(outcomes.skimmed),
      abandoned: count(outcomes.abandoned),
    },
    goal:
      goal === null
        ? null
        : { target: count(goal.target), reached: count(goal.reached), metOn: text(goal.metOn) },
  };
}
