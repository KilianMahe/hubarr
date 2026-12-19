// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Audiobookshelf de la famille Livres (#618) : normalisation des
// réponses d'Audiobookshelf (relevées sur la version 2.39) et filtres, tris et
// pages calculés par Hubarr. Fonctions pures, testées seules.
//
// L'API d'Audiobookshelf ne cherche pas dans une liste paginée (sa recherche
// rend une douzaine de résultats par type) et ne compte que ses propres
// livres, ebooks compris : Hubarr lit donc toute la bibliothèque au format
// réduit (`/api/libraries/{id}/items?minified=1&limit=0`), avec la
// progression de `/api/me`, et filtre, trie et découpe lui-même. Seuls les
// livres audio comptent, comme dans les widgets (`normalizeItem`) ; un auteur
// ou une série sans livre audio n'apparaît pas. Aucun chemin du serveur
// (`path`, `relPath`, `coverPath`, `imagePath`) n'en sort.

import {
  AUDIOBOOKSHELF_PAGE_SIZE,
  type AudiobookshelfAuthor,
  type AudiobookshelfAuthorSummary,
  type AudiobookshelfBookDetail,
  type AudiobookshelfBooksQuery,
  type AudiobookshelfChapter,
  type AudiobookshelfLibrary,
  type AudiobookshelfLibraryBook,
  type AudiobookshelfListenStatus,
  type AudiobookshelfSeries,
  type AudiobookshelfSeriesSummary,
  type AudiobookshelfShelves,
  type BookGroupsQuery,
} from '@hubarr/shared';
import {
  AUDIOBOOKSHELF_SHELF_LIMIT,
  ID,
  invalid,
  isoOf,
  isRecord,
  itemProgressOf,
  normalizeItem,
  num,
  percentOf,
  text,
  type AudiobookshelfLibraryInfo,
  type ItemProgress,
} from './normalize';

type Progress = ReadonlyMap<string, ItemProgress>;

/** Texte comparable : minuscules, sans accents. */
function fold(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const name = text(entry);
    return name === null ? [] : [name];
  });
}

/** Année de parution (`"2021"` chez Audiobookshelf), `null` si illisible. */
function yearOf(value: unknown): number | null {
  const raw = text(value) ?? (num(value) === null ? null : String(value));
  if (raw === null) return null;
  const year = Number.parseInt(raw, 10);
  return Number.isInteger(year) && year > 0 && year < 10_000 ? year : null;
}

export function listenStatus(entry: ItemProgress | undefined): AudiobookshelfListenStatus {
  if (entry === undefined) return 'not_started';
  if (entry.finished) return 'finished';
  return entry.progress > 0 || (entry.currentTime ?? 0) > 0 ? 'in_progress' : 'not_started';
}

// ── Livres ──────────────────────────────────────────────────────────────────

/**
 * Livre d'une liste (format réduit ou complet), `null` pour tout ce que les
 * widgets écartent (podcast, ebook seul, fichiers manquants). `sequence` n'est
 * rempli que si la réponse porte une seule série (filtre par série).
 */
export function normalizeLibraryBook(
  raw: unknown,
  progress: Progress,
): AudiobookshelfLibraryBook | null {
  const book = normalizeItem(raw, progress);
  if (book === null || !isRecord(raw) || !isRecord(raw.media)) return null;
  const libraryId = text(raw.libraryId);
  if (libraryId === null || !ID.test(libraryId)) return null;
  const metadata = isRecord(raw.media.metadata) ? raw.media.metadata : {};
  const entry = progress.get(book.id);
  const series = isRecord(metadata.series) ? metadata.series : null;
  return {
    ...book,
    libraryId,
    narrator: text(metadata.narratorName),
    series: text(metadata.seriesName),
    sequence: series === null ? null : text(series.sequence),
    durationSeconds: Math.max(num(raw.media.duration) ?? 0, 0),
    publishedYear: yearOf(metadata.publishedYear),
    status: listenStatus(entry),
  };
}

/** Livre de la bibliothèque, avec ce qui sert à le chercher, le trier et le compter. */
export interface CatalogEntry {
  book: AudiobookshelfLibraryBook;
  /** Titre sans article de tête (`titleIgnorePrefix`). */
  sortTitle: string;
  /** Auteurs « Nom, Prénom » (`authorNameLF`). */
  sortAuthor: string;
  /** Texte de la recherche : titre, sous-titre, auteurs, narrateurs, série. */
  haystack: string;
  sizeBytes: number;
}

/** Bibliothèques de livres et leurs livres audio, lus en une fois et gardés une minute. */
export interface AudiobookshelfCatalog {
  libraries: AudiobookshelfLibraryInfo[];
  entries: CatalogEntry[];
}

/** Livres audio d'une page de `GET /api/libraries/{id}/items` (format réduit). */
export function catalogEntries(raw: unknown, progress: Progress, path: string): CatalogEntry[] {
  if (!isRecord(raw) || !Array.isArray(raw.results)) throw invalid(path);
  return raw.results.flatMap((item): CatalogEntry[] => {
    const book = normalizeLibraryBook(item, progress);
    if (book === null || !isRecord(item) || !isRecord(item.media)) return [];
    const metadata = isRecord(item.media.metadata) ? item.media.metadata : {};
    const subtitle = text(metadata.subtitle) ?? '';
    return [
      {
        book,
        sortTitle: text(metadata.titleIgnorePrefix) ?? book.title,
        sortAuthor: text(metadata.authorNameLF) ?? book.author ?? '',
        haystack: fold(
          [book.title, subtitle, book.author ?? '', book.narrator ?? '', book.series ?? ''].join(
            '\n',
          ),
        ),
        sizeBytes: Math.max(num(item.media.size) ?? num(item.size) ?? 0, 0),
      },
    ];
  });
}

/** Bibliothèques et leurs chiffres (livres audio, durée, taille). */
export function librarySummaries(catalog: AudiobookshelfCatalog): AudiobookshelfLibrary[] {
  return catalog.libraries.map((library) => {
    const entries = catalog.entries.filter((entry) => entry.book.libraryId === library.id);
    return {
      id: library.id,
      name: library.name,
      books: entries.length,
      durationSeconds: entries.reduce((sum, entry) => sum + entry.book.durationSeconds, 0),
      sizeBytes: entries.reduce((sum, entry) => sum + entry.sizeBytes, 0),
    };
  });
}

/** Page `page` (à partir de 1) d'une liste déjà filtrée et triée. */
export function pageOf<T>(items: readonly T[], page: number) {
  const start = (page - 1) * AUDIOBOOKSHELF_PAGE_SIZE;
  return {
    items: items.slice(start, start + AUDIOBOOKSHELF_PAGE_SIZE),
    total: items.length,
    page,
    perPage: AUDIOBOOKSHELF_PAGE_SIZE,
  };
}

const byDateDesc = (a: string | null, b: string | null): number => (b ?? '').localeCompare(a ?? '');

function compareEntries(sort: AudiobookshelfBooksQuery['sort']) {
  return (a: CatalogEntry, b: CatalogEntry): number => {
    const byTitle = collator.compare(a.sortTitle, b.sortTitle);
    switch (sort) {
      case 'title':
        return byTitle;
      case 'author':
        return collator.compare(a.sortAuthor, b.sortAuthor) || byTitle;
      case 'duration':
        return b.book.durationSeconds - a.book.durationSeconds || byTitle;
      case 'last_listened':
        // Jamais écouté : en fin de liste, du plus récemment ajouté au plus ancien.
        return (
          byDateDesc(a.book.listenedAt, b.book.listenedAt) ||
          byDateDesc(a.book.addedAt, b.book.addedAt) ||
          byTitle
        );
      default:
        return byDateDesc(a.book.addedAt, b.book.addedAt) || byTitle;
    }
  };
}

/** Onglet Livres : recherche, bibliothèque, état d'écoute, tri et page. */
export function filterBooks(catalog: AudiobookshelfCatalog, query: AudiobookshelfBooksQuery) {
  const needle = fold(query.q);
  const rows = catalog.entries
    .filter(
      (entry) =>
        (query.library === undefined || entry.book.libraryId === query.library) &&
        (query.status === 'all' || entry.book.status === query.status) &&
        (needle === '' || entry.haystack.includes(needle)),
    )
    .sort(compareEntries(query.sort));
  return pageOf(
    rows.map((entry) => entry.book),
    query.page,
  );
}

// ── Onglet Écoute ───────────────────────────────────────────────────────────

/**
 * Rayons « Continuer l'écoute » et « Suite de la série » de
 * `GET /api/libraries/{id}/personalized` (une réponse par bibliothèque) :
 * écoutes en cours, la plus récente d'abord, puis livre suivant de chaque
 * série commencée, dans l'ordre d'Audiobookshelf.
 */
export function normalizeShelves(
  responses: readonly unknown[],
  progress: Progress,
  path: string,
): AudiobookshelfShelves {
  const listening: AudiobookshelfLibraryBook[] = [];
  const continueSeries: AudiobookshelfLibraryBook[] = [];
  for (const raw of responses) {
    if (!Array.isArray(raw)) throw invalid(path);
    for (const shelf of raw) {
      if (!isRecord(shelf) || !Array.isArray(shelf.entities)) continue;
      const target =
        shelf.id === 'continue-listening'
          ? listening
          : shelf.id === 'continue-series'
            ? continueSeries
            : null;
      if (target === null) continue;
      for (const entity of shelf.entities) {
        const book = normalizeLibraryBook(entity, progress);
        if (book !== null && !target.some((other) => other.id === book.id)) target.push(book);
      }
    }
  }
  listening.sort((a, b) => byDateDesc(a.listenedAt, b.listenedAt));
  return {
    listening: listening.slice(0, AUDIOBOOKSHELF_SHELF_LIMIT),
    continueSeries: continueSeries.slice(0, AUDIOBOOKSHELF_SHELF_LIMIT),
  };
}

// ── Auteurs ─────────────────────────────────────────────────────────────────

/** Auteurs d'un livre tels qu'Audiobookshelf les joint (« A, B »). */
function authorNames(book: AudiobookshelfLibraryBook): string[] {
  return (book.author ?? '')
    .split(', ')
    .map((name) => name.trim())
    .filter((name) => name !== '');
}

interface AuthorRow extends AudiobookshelfAuthorSummary {
  addedAt: number;
}

/**
 * Auteurs de `GET /api/libraries/{id}/authors` (une réponse par
 * bibliothèque), avec leur nombre de livres audio compté dans le catalogue
 * (Audiobookshelf compte aussi les ebooks) ; un auteur sans livre audio est
 * écarté.
 */
export function authorRows(
  responses: readonly { libraryId: string; raw: unknown }[],
  catalog: AudiobookshelfCatalog,
  path: string,
): AuthorRow[] {
  const counts = new Map<string, number>();
  for (const entry of catalog.entries) {
    for (const name of authorNames(entry.book)) {
      const key = `${entry.book.libraryId}\n${fold(name)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return responses.flatMap(({ libraryId, raw }) => {
    const list = isRecord(raw) ? raw.authors : null;
    if (!Array.isArray(list)) throw invalid(path);
    return list.flatMap((author): AuthorRow[] => {
      if (!isRecord(author)) return [];
      const id = text(author.id);
      const name = text(author.name);
      if (id === null || !ID.test(id) || name === null) return [];
      const books = counts.get(`${libraryId}\n${fold(name)}`) ?? 0;
      if (books === 0) return [];
      const updatedAt = num(author.updatedAt);
      return [
        {
          id,
          name,
          books,
          hasImage: text(author.imagePath) !== null,
          imageVersion: updatedAt === null ? '' : String(Math.trunc(updatedAt)),
          addedAt: num(author.addedAt) ?? 0,
        },
      ];
    });
  });
}

interface Sortable {
  name: string;
  books: number;
  addedAt: number;
}

function compareGroups(sort: BookGroupsQuery['sort']) {
  return (a: Sortable, b: Sortable): number => {
    const byName = collator.compare(a.name, b.name);
    if (sort === 'books') return b.books - a.books || byName;
    if (sort === 'added') return b.addedAt - a.addedAt || byName;
    return byName;
  };
}

function filterGroups<T extends Sortable>(rows: readonly T[], query: BookGroupsQuery): T[] {
  const needle = fold(query.q);
  return rows
    .filter((row) => needle === '' || fold(row.name).includes(needle))
    .sort(compareGroups(query.sort));
}

/** Onglet Auteurs : recherche, tri et page. */
export function filterAuthors(rows: readonly AuthorRow[], query: BookGroupsQuery) {
  return pageOf(
    filterGroups(rows, query).map(({ addedAt: _addedAt, ...author }) => author),
    query.page,
  );
}

// ── Séries ──────────────────────────────────────────────────────────────────

/** Numéro de tome comparable (« 2.5 » → 2,5) ; sans numéro, en fin de série. */
function sequenceValue(sequence: string | null): number {
  const value = Number.parseFloat(sequence ?? '');
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
}

export function bySequence(a: AudiobookshelfLibraryBook, b: AudiobookshelfLibraryBook): number {
  return (
    sequenceValue(a.sequence) - sequenceValue(b.sequence) || collator.compare(a.title, b.title)
  );
}

function uniqueAuthors(books: readonly AudiobookshelfLibraryBook[]): string[] {
  const seen = new Map<string, string>();
  for (const book of books) {
    for (const name of authorNames(book)) if (!seen.has(fold(name))) seen.set(fold(name), name);
  }
  return [...seen.values()];
}

interface SeriesRow extends AudiobookshelfSeriesSummary {
  addedAt: number;
}

/**
 * Séries d'une page de `GET /api/libraries/{id}/series?minified=1` : livres
 * audio (dans l'ordre de la série), terminés et en cours, auteurs, couverture
 * du premier tome qui en a une. Une série sans livre audio est écartée.
 */
export function seriesRows(raw: unknown, progress: Progress, path: string): SeriesRow[] {
  if (!isRecord(raw) || !Array.isArray(raw.results)) throw invalid(path);
  return raw.results.flatMap((series): SeriesRow[] => {
    if (!isRecord(series) || !Array.isArray(series.books)) return [];
    const id = text(series.id);
    const name = text(series.name);
    if (id === null || !ID.test(id) || name === null) return [];
    const books = series.books.flatMap((item) => {
      const book = normalizeLibraryBook(item, progress);
      return book === null ? [] : [book];
    });
    if (books.length === 0) return [];
    return [
      {
        id,
        name,
        authors: uniqueAuthors(books),
        books: books.length,
        finishedCount: books.filter((book) => book.status === 'finished').length,
        inProgressCount: books.filter((book) => book.status === 'in_progress').length,
        coverBookId: books.find((book) => book.hasCover)?.id ?? null,
        addedAt: num(series.addedAt) ?? 0,
      },
    ];
  });
}

/** Nombre total de séries d'une page (pour lire les suivantes). */
export function seriesTotal(raw: unknown): number {
  return isRecord(raw) ? (num(raw.total) ?? 0) : 0;
}

/** Onglet Séries : recherche, tri et page. */
export function filterSeries(rows: readonly SeriesRow[], query: BookGroupsQuery) {
  return pageOf(
    filterGroups(rows, query).map(({ addedAt: _addedAt, ...series }) => series),
    query.page,
  );
}

// ── Fiches ──────────────────────────────────────────────────────────────────

function refs(value: unknown): { id: string; name: string; record: Record<string, unknown> }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const id = text(entry.id);
    const name = text(entry.name);
    return id === null || !ID.test(id) || name === null ? [] : [{ id, name, record: entry }];
  });
}

/** Résumé en texte brut : `descriptionPlain`, sinon la description sans balises. */
function plainDescription(metadata: Record<string, unknown>): string | null {
  const plain = text(metadata.descriptionPlain);
  if (plain !== null) return plain;
  const html = text(metadata.description);
  if (html === null) return null;
  return text(
    html
      .replace(/<br\s*\/?>|<\/p>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'"),
  );
}

function chaptersOf(value: unknown): AudiobookshelfChapter[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((chapter) => {
    if (!isRecord(chapter)) return [];
    const start = num(chapter.start);
    const end = num(chapter.end);
    if (start === null || end === null || start < 0 || end < start) return [];
    return [{ title: text(chapter.title) ?? '', start, end }];
  });
}

/** Formats des fichiers audio (extension sans le point), sans doublon. */
function formatsOf(audioFiles: unknown[]): string[] {
  const formats = audioFiles.flatMap((file) => {
    const metadata = isRecord(file) && isRecord(file.metadata) ? file.metadata : {};
    const ext = text(metadata.ext)?.replace(/^\./, '').toLowerCase();
    return ext === undefined || ext === '' ? [] : [ext];
  });
  return [...new Set(formats)];
}

/**
 * Fiche d'un livre (`GET /api/items/{id}?expanded=1&include=progress`),
 * `null` pour ce que les listes écartent (podcast, ebook seul, fichiers
 * manquants) : la route répond alors 404.
 */
export function normalizeBookDetail(
  raw: unknown,
  libraries: readonly AudiobookshelfLibraryInfo[],
): AudiobookshelfBookDetail | null {
  if (!isRecord(raw)) return null;
  const entry = itemProgressOf(raw.userMediaProgress) ?? undefined;
  const progress = new Map<string, ItemProgress>();
  const id = text(raw.id);
  if (id !== null && entry !== undefined) progress.set(id, entry);
  const book = normalizeLibraryBook(raw, progress);
  if (book === null || !isRecord(raw.media)) return null;
  const media = raw.media;
  const metadata = isRecord(media.metadata) ? media.metadata : {};
  const audioFiles = Array.isArray(media.audioFiles) ? media.audioFiles : [];
  const library = libraries.find((row) => row.id === book.libraryId);
  return {
    id: book.id,
    title: book.title,
    subtitle: text(metadata.subtitle),
    description: plainDescription(metadata),
    authors: refs(metadata.authors).map(({ id: authorId, name }) => ({ id: authorId, name })),
    narrators: strings(metadata.narrators),
    series: refs(metadata.series).map(({ id: seriesId, name, record }) => ({
      id: seriesId,
      name,
      sequence: text(record.sequence),
    })),
    libraryId: book.libraryId,
    libraryName: library?.name ?? null,
    durationSeconds: book.durationSeconds,
    sizeBytes: Math.max(num(raw.size) ?? num(media.size) ?? 0, 0),
    audioFiles: num(media.numAudioFiles) ?? audioFiles.length,
    formats: formatsOf(audioFiles),
    chapters: chaptersOf(media.chapters),
    publishedYear: book.publishedYear,
    publisher: text(metadata.publisher),
    language: text(metadata.language),
    isbn: text(metadata.isbn),
    asin: text(metadata.asin),
    genres: strings(metadata.genres),
    tags: strings(media.tags),
    explicit: metadata.explicit === true,
    abridged: metadata.abridged === true,
    hasCover: book.hasCover,
    coverVersion: book.coverVersion,
    squareCover: library?.squareCovers ?? true,
    addedAt: book.addedAt,
    status: book.status,
    progress: percentOf(entry),
    currentTime: entry?.currentTime ?? null,
    startedAt: isoOf(entry?.startedAt),
    finishedAt: isoOf(entry?.finishedAt),
    listenedAt: book.listenedAt,
  };
}

/** Livres audio d'une liste d'Audiobookshelf. */
function booksOf(list: unknown, progress: Progress): AudiobookshelfLibraryBook[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    const book = normalizeLibraryBook(item, progress);
    return book === null ? [] : [book];
  });
}

/** Série (`GET /api/series/{id}`) : identifiant, nom, description et bibliothèque. */
export function seriesHeader(
  raw: unknown,
  path: string,
): { id: string; name: string; description: string | null; libraryId: string } {
  if (!isRecord(raw)) throw invalid(path);
  const id = text(raw.id);
  const name = text(raw.name);
  const libraryId = text(raw.libraryId);
  if (id === null || name === null || libraryId === null || !ID.test(libraryId)) {
    throw invalid(path);
  }
  return { id, name, description: text(raw.description), libraryId };
}

/**
 * Fiche d'une série : en-tête de `GET /api/series/{id}` et livres de sa
 * bibliothèque filtrés sur elle (`filter=series.<id>`), dans l'ordre des tomes.
 */
export function normalizeSeriesDetail(
  header: ReturnType<typeof seriesHeader>,
  items: unknown,
  progress: Progress,
  path: string,
): AudiobookshelfSeries {
  if (!isRecord(items) || !Array.isArray(items.results)) throw invalid(path);
  const books = booksOf(items.results, progress).sort(bySequence);
  return {
    id: header.id,
    name: header.name,
    description: header.description,
    authors: uniqueAuthors(books),
    finishedCount: books.filter((book) => book.status === 'finished').length,
    total: books.length,
    books,
  };
}

/**
 * Fiche d'un auteur (`GET /api/authors/{id}?include=items`) : présentation,
 * portrait et livres audio, le plus récemment ajouté d'abord.
 */
export function normalizeAuthorDetail(
  raw: unknown,
  progress: Progress,
  path: string,
): AudiobookshelfAuthor {
  if (!isRecord(raw)) throw invalid(path);
  const id = text(raw.id);
  const name = text(raw.name);
  if (id === null || !ID.test(id) || name === null) throw invalid(path);
  const books = booksOf(raw.libraryItems, progress).sort(
    (a, b) => byDateDesc(a.addedAt, b.addedAt) || collator.compare(a.title, b.title),
  );
  const updatedAt = num(raw.updatedAt);
  return {
    id,
    name,
    description: text(raw.description),
    hasImage: text(raw.imagePath) !== null,
    imageVersion: updatedAt === null ? '' : String(Math.trunc(updatedAt)),
    total: books.length,
    books,
  };
}
