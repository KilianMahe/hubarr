// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages BookOrbit de la famille Livres (#508) : normalisation des réponses de
// BookOrbit 3.12 (relevées sur une instance de test, non décrites par la
// spécification) et traduction des filtres de Hubarr en requête `BookQuery`
// (`POST /books/query`, `POST /libraries/{id}/books`) ; listes d'auteurs et de
// séries (`GET /authors`, `GET /series`). Lecture tolérante comme
// `normalize.ts` ; les chemins du serveur BookOrbit (`folderPath`,
// `files[].absolutePath`) ne sont jamais repris.

import {
  BOOKORBIT_AUDIO_FORMATS,
  BOOKORBIT_PAGE_SIZE,
  BOOKORBIT_READ_STATUSES,
  isBookorbitAudioFormat,
  type BookorbitAuthor,
  type BookorbitAuthorSummary,
  type BookorbitAuthorsPage,
  type BookorbitBookKind,
  type BookGroupsQuery,
  type BookorbitBookDetail,
  type BookorbitBooksPage,
  type BookorbitBooksQuery,
  type BookorbitLibraryBook,
  type BookorbitReadStatus,
  type BookorbitSeries,
  type BookorbitSeriesPage,
  type BookorbitSeriesSummary,
} from '@hubarr/shared';
import {
  invalid,
  isRecord,
  normalizeBookCard,
  num,
  primaryFormat,
  progressOf,
  text,
} from './normalize';

export const integer = (value: unknown): number | null => {
  const n = num(value);
  return n !== null && Number.isInteger(n) ? n : null;
};

const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.flatMap((item) => {
        const name = text(item);
        return name === null ? [] : [name];
      })
    : [];

export function readStatusOf(value: unknown): BookorbitReadStatus | null {
  const status = isRecord(value) ? text(value.status) : null;
  return status !== null && (BOOKORBIT_READ_STATUSES as readonly string[]).includes(status)
    ? (status as BookorbitReadStatus)
    : null;
}

/** Numéro dans une série : chaîne (« 2.5 ») ou nombre selon les réponses. */
function seriesIndexOf(value: unknown): string | null {
  const n = num(value);
  return n !== null ? String(n) : text(value);
}

/**
 * Carte de livre (rayon, parcours, série, auteur) avec sa série et son statut,
 * `null` si elle est inutilisable ou si le livre a disparu du disque.
 */
export function normalizeLibraryBook(raw: unknown): BookorbitLibraryBook | null {
  const book = normalizeBookCard(raw);
  if (book === null || !isRecord(raw)) return null;
  return {
    ...book,
    libraryId: integer(raw.libraryId) ?? 0,
    seriesId: integer(raw.seriesId),
    seriesName: text(raw.seriesName),
    seriesIndex: seriesIndexOf(raw.seriesIndex),
    readStatus: readStatusOf(raw.readStatus),
    publishedYear: integer(raw.publishedYear),
  };
}

function libraryBooks(items: unknown): BookorbitLibraryBook[] {
  return Array.isArray(items)
    ? items.flatMap((item) => {
        const book = normalizeLibraryBook(item);
        return book === null ? [] : [book];
      })
    : [];
}

/** Rayon du tableau de bord (`{ books, total }`) en livres de l'onglet Lecture. */
export function normalizeLibraryShelf(raw: unknown, path: string): BookorbitLibraryBook[] {
  if (!isRecord(raw) || !Array.isArray(raw.books)) throw invalid(path);
  return libraryBooks(raw.books);
}

/** Page de livres (`{ items, total, page, size }`) ; `page` est celle de Hubarr (à partir de 1). */
export function normalizeBooksPage(raw: unknown, path: string, page: number): BookorbitBooksPage {
  if (!isRecord(raw) || !Array.isArray(raw.items)) throw invalid(path);
  return {
    items: libraryBooks(raw.items),
    total: Math.max(0, integer(raw.total) ?? 0),
    page,
    perPage: BOOKORBIT_PAGE_SIZE,
  };
}

/** Bibliothèque de `GET /libraries` : identifiant et nom. */
export function libraryNames(raw: unknown, path: string): { id: number; name: string }[] {
  if (!Array.isArray(raw)) throw invalid(path);
  return raw.flatMap((library) => {
    if (!isRecord(library)) return [];
    const id = integer(library.id);
    return id === null ? [] : [{ id, name: text(library.name) ?? `#${String(id)}` }];
  });
}

// ── Correspondance d'un livre de Chaptarr (#528) ───────────────────────────

/** Identifiants d'un livre de BookOrbit : ASIN Audible (fiche seulement) et ISBN. */
export interface BookorbitIdentifiers {
  /** `undefined` : inconnu (carte de liste, sans `providerIds`). */
  asin?: string | null;
  isbns: string[];
}

/** Identifiants lus sur une carte (`isbn13`) ou une fiche (`isbn10`, `providerIds.audible`). */
export function identifiersOf(raw: unknown): BookorbitIdentifiers {
  if (!isRecord(raw)) return { isbns: [] };
  const isbns = [text(raw.isbn13), text(raw.isbn10)].flatMap((value) =>
    value === null ? [] : [value],
  );
  if (!isRecord(raw.providerIds)) return { isbns };
  return { asin: text(raw.providerIds.audible), isbns };
}

/** Livre candidat : sa carte et ses identifiants. */
export interface BookorbitCandidate extends BookorbitIdentifiers {
  book: BookorbitLibraryBook;
}

/** Livres présents trouvés par la recherche de BookOrbit (`q`), au plus `size`. */
export function candidatesQueryOf(q: string, size: number): Record<string, unknown> {
  return {
    q,
    filter: {
      type: 'group',
      join: 'AND',
      rules: [{ type: 'rule', field: 'fileAvailability', operator: 'isPresent' }],
    },
    pagination: { page: 0, size },
  };
}

/** Cartes d'une page de recherche avec leurs identifiants. */
export function normalizeCandidates(raw: unknown, path: string): BookorbitCandidate[] {
  if (!isRecord(raw) || !Array.isArray(raw.items)) throw invalid(path);
  return raw.items.flatMap((item) => {
    const book = normalizeLibraryBook(item);
    return book === null ? [] : [{ book, ...identifiersOf(item) }];
  });
}

// ── Requête de parcours ─────────────────────────────────────────────────────

export type Rule =
  | { type: 'rule'; field: string; operator: string; value?: string[] }
  | { type: 'group'; join: 'AND' | 'OR'; rules: Rule[] };

/** Règles d'un état de lecture (relevé #508) : le statut posé et la progression. */
function statusRules(status: BookorbitBooksQuery['status']): Rule[] {
  switch (status) {
    case 'reading':
      return [
        {
          type: 'group',
          join: 'OR',
          rules: [
            { type: 'rule', field: 'readProgress', operator: 'isInProgress' },
            {
              type: 'rule',
              field: 'readStatus',
              operator: 'includesAny',
              value: ['reading', 'rereading'],
            },
          ],
        },
      ];
    case 'finished':
      return [
        { type: 'rule', field: 'readStatus', operator: 'includesAny', value: ['read', 'skimmed'] },
      ];
    case 'want_to_read':
      return [
        { type: 'rule', field: 'readStatus', operator: 'includesAny', value: ['want_to_read'] },
      ];
    case 'unread':
      // `readProgress isUnread` seul compterait comme non lu un livre marqué « lu » à la main.
      return [
        { type: 'rule', field: 'readProgress', operator: 'isUnread' },
        {
          type: 'rule',
          field: 'readStatus',
          operator: 'excludesAll',
          value: ['read', 'skimmed', 'reading', 'rereading'],
        },
      ];
    case 'all':
      return [];
  }
}

const SORTS: Record<BookorbitBooksQuery['sort'], { field: string; dir: 'asc' | 'desc' }[]> = {
  added: [{ field: 'addedAt', dir: 'desc' }],
  title: [{ field: 'title', dir: 'asc' }],
  author: [
    { field: 'author', dir: 'asc' },
    { field: 'title', dir: 'asc' },
  ],
  last_read: [
    { field: 'lastReadAt', dir: 'desc' },
    { field: 'title', dir: 'asc' },
  ],
};

/** Règle du type de livre : livre audio = au moins un fichier audio, livre = aucun. */
export function kindRule(kind: BookorbitBookKind): Rule {
  return {
    type: 'rule',
    field: 'format',
    operator: kind === 'audiobook' ? 'includesAny' : 'excludesAll',
    value: [...BOOKORBIT_AUDIO_FORMATS],
  };
}

/**
 * Corps `BookQuery` du parcours : recherche, type d'après les formats de
 * fichier (livre audio = au moins un fichier audio), état de lecture, tri, page
 * (BookOrbit compte à partir de 0).
 */
export function bookQueryOf(query: BookorbitBooksQuery): Record<string, unknown> {
  // Les livres disparus du disque sont écartés, comme dans les widgets et les
  // statistiques (BookOrbit les renvoie sans cette règle).
  const rules: Rule[] = [{ type: 'rule', field: 'fileAvailability', operator: 'isPresent' }];
  if (query.kind !== 'all') rules.push(kindRule(query.kind));
  rules.push(...statusRules(query.status));
  return {
    ...(query.q === '' ? {} : { q: query.q }),
    filter: { type: 'group', join: 'AND', rules },
    sort: SORTS[query.sort],
    pagination: { page: query.page - 1, size: BOOKORBIT_PAGE_SIZE },
  };
}

// ── Fiches ──────────────────────────────────────────────────────────────────

/** Texte brut d'un résumé HTML (paragraphes et sauts de ligne gardés). */
export function htmlToText(value: string | null): string | null {
  if (value === null) return null;
  const plain = value
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return plain === '' ? null : plain;
}

/**
 * Avancement d'un livre : écoute (`audio-progress`, objet ou `null`) pour un
 * livre audio, sinon le plus avancé des fichiers lus (`progress`, liste).
 */
export function progressFrom(audio: unknown, files: unknown): number | null {
  if (isRecord(audio)) {
    const percent = progressOf(audio.percentage);
    if (percent !== null) return percent;
  }
  if (!Array.isArray(files)) return null;
  const percents = files.flatMap((file) => {
    const percent = isRecord(file) ? progressOf(file.percentage) : null;
    return percent === null ? [] : [percent];
  });
  return percents.length === 0 ? null : Math.max(...percents);
}

/** Fiche d'un livre (`GET /books/{id}`) et son avancement. */
export function normalizeBookDetail(
  raw: unknown,
  progress: number | null,
  path: string,
): BookorbitBookDetail {
  if (!isRecord(raw)) throw invalid(path);
  const id = integer(raw.id);
  if (id === null) throw invalid(path);
  const files = Array.isArray(raw.files) ? raw.files.filter(isRecord) : [];
  const format = primaryFormat(raw.files);
  const audio = isRecord(raw.audioMetadata) ? raw.audioMetadata : null;
  const readStatus = isRecord(raw.readStatus) ? raw.readStatus : null;
  const seriesId = integer(raw.seriesId);
  const seriesName = text(raw.seriesName);
  const covers = isRecord(raw.covers) ? Object.values(raw.covers) : [];
  const formats = [
    ...new Set(
      files.flatMap((file) => {
        const value = text(file.format);
        return value === null ? [] : [value.toLowerCase()];
      }),
    ),
  ];
  const fileDuration = files.reduce((sum, file) => sum + (num(file.durationSeconds) ?? 0), 0);
  return {
    id,
    title: text(raw.title) ?? `#${String(id)}`,
    subtitle: text(raw.subtitle),
    description: htmlToText(text(raw.description)),
    authors: Array.isArray(raw.authors)
      ? raw.authors.flatMap((author) => {
          if (!isRecord(author)) return [];
          const authorId = integer(author.id);
          const name = text(author.name);
          return authorId === null || name === null ? [] : [{ id: authorId, name }];
        })
      : [],
    narrators:
      audio !== null && Array.isArray(audio.narrators)
        ? audio.narrators.flatMap((narrator) => {
            const name = isRecord(narrator) ? text(narrator.name) : text(narrator);
            return name === null ? [] : [name];
          })
        : [],
    series:
      seriesId === null || seriesName === null
        ? null
        : { id: seriesId, name: seriesName, index: seriesIndexOf(raw.seriesIndex) },
    libraryId: integer(raw.libraryId) ?? 0,
    libraryName: text(raw.libraryName),
    kind: isBookorbitAudioFormat(format) ? 'audiobook' : 'ebook',
    format,
    formats,
    fileCount: files.length,
    sizeBytes: files.reduce((sum, file) => sum + Math.max(0, num(file.sizeBytes) ?? 0), 0),
    durationSeconds:
      (audio === null ? null : num(audio.durationSeconds)) ??
      (fileDuration > 0 ? fileDuration : null),
    pageCount: integer(raw.pageCount),
    publishedYear: integer(raw.publishedYear),
    publisher: text(raw.publisher),
    language: text(raw.language),
    isbn: text(raw.isbn13) ?? text(raw.isbn10),
    genres: strings(raw.genres),
    tags: strings(raw.tags),
    // `hasCover` n'est pas dans la fiche : une case de couverture remplie, ou une couverture extraite.
    hasCover: covers.some((cover) => cover !== null) || text(raw.coverSource) !== null,
    coverVersion: text(raw.coverVersion) ?? '',
    squareCover: text(raw.coverAspectRatio) === '1/1',
    addedAt: text(raw.addedAt),
    readStatus: readStatusOf(raw.readStatus),
    startedAt: readStatus === null ? null : text(readStatus.startedAt),
    finishedAt: readStatus === null ? null : text(readStatus.finishedAt),
    progress,
  };
}

/** Livres d'une série (`GET /series/{id}/books`, avec `seriesInfo`). */
export function normalizeSeries(raw: unknown, id: number, path: string): BookorbitSeries {
  if (!isRecord(raw) || !Array.isArray(raw.items)) throw invalid(path);
  const info = isRecord(raw.seriesInfo) ? raw.seriesInfo : {};
  const books = libraryBooks(raw.items);
  return {
    id,
    name: text(info.name) ?? books[0]?.seriesName ?? `#${String(id)}`,
    authors: strings(info.authors),
    readCount: Math.max(0, integer(info.readCount) ?? 0),
    total: Math.max(books.length, integer(raw.total) ?? 0),
    books,
  };
}

/** Auteur (`GET /authors/{id}`) et ses livres (`GET /authors/{id}/books`). */
export function normalizeAuthor(
  author: unknown,
  books: unknown,
  id: number,
  path: string,
): BookorbitAuthor {
  if (!isRecord(author) || !isRecord(books) || !Array.isArray(books.items)) throw invalid(path);
  const items = libraryBooks(books.items);
  return {
    id,
    name: text(author.name) ?? `#${String(id)}`,
    description: htmlToText(text(author.description)),
    hasImage: text(author.imageUrl) !== null,
    total: Math.max(items.length, integer(books.total) ?? 0),
    books: items,
  };
}

// ── Listes d'auteurs et de séries ───────────────────────────────────────────

/** Paramètres de `GET /authors` et `GET /series` (BookOrbit compte les pages à partir de 0). */
export function groupsParamsOf(query: BookGroupsQuery): Record<string, string> {
  const sort = {
    name: ['name', 'asc'],
    books: ['bookCount', 'desc'],
    added: ['lastAddedAt', 'desc'],
  }[query.sort];
  return {
    ...(query.q === '' ? {} : { q: query.q }),
    sort: sort[0] ?? 'name',
    order: sort[1] ?? 'asc',
    page: String(query.page - 1),
    size: String(BOOKORBIT_PAGE_SIZE),
  };
}

function authorSummary(raw: unknown): BookorbitAuthorSummary | null {
  if (!isRecord(raw)) return null;
  const id = integer(raw.id);
  const name = text(raw.name);
  if (id === null || name === null) return null;
  return {
    id,
    name,
    books: Math.max(0, integer(raw.bookCount) ?? 0),
    hasImage: text(raw.imageUrl) !== null,
    coverBookId: integer(raw.coverBookId),
  };
}

function seriesSummary(raw: unknown): BookorbitSeriesSummary | null {
  if (!isRecord(raw)) return null;
  const id = integer(raw.id);
  const name = text(raw.name);
  if (id === null || name === null) return null;
  const covers = Array.isArray(raw.coverBookIds) ? raw.coverBookIds : [];
  return {
    id,
    name,
    authors: strings(raw.authors),
    books: Math.max(0, integer(raw.bookCount) ?? 0),
    readCount: Math.max(0, integer(raw.readCount) ?? 0),
    readingCount: Math.max(0, integer(raw.readingCount) ?? 0),
    coverBookId: integer(covers[0]),
  };
}

function groupsPage<T>(
  raw: unknown,
  path: string,
  page: number,
  item: (value: unknown) => T | null,
): { items: T[]; total: number; page: number; perPage: number } {
  if (!isRecord(raw) || !Array.isArray(raw.items)) throw invalid(path);
  return {
    items: raw.items.flatMap((value) => {
      const row = item(value);
      return row === null ? [] : [row];
    }),
    total: Math.max(0, integer(raw.total) ?? 0),
    page,
    perPage: BOOKORBIT_PAGE_SIZE,
  };
}

/** Page d'auteurs (`GET /authors`). */
export function normalizeAuthorsPage(
  raw: unknown,
  path: string,
  page: number,
): BookorbitAuthorsPage {
  return groupsPage(raw, path, page, authorSummary);
}

/** Page de séries (`GET /series`). */
export function normalizeSeriesPage(raw: unknown, path: string, page: number): BookorbitSeriesPage {
  return groupsPage(raw, path, page, seriesSummary);
}
