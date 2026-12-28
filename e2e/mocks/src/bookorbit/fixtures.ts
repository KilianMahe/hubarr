// SPDX-License-Identifier: AGPL-3.0-or-later
// Données du faux BookOrbit (#507), formes relevées sur BookOrbit 3.12.0
// (instance de test, livres du domaine public) : cartes de livre des rayons
// (`BookCard`), bibliothèques et leurs statistiques, `auth/me`, `app-info`.
// Deux bibliothèques : ebooks (epub, dont un livre disparu du disque,
// `status: missing`) et livres audio (m4b sans couverture, mp3 en deux
// fichiers). Lectures en cours : deux ebooks, un livre audio.
//
// Onglet Lecture (#508) : fiches (`BookDetail`, sans chemin du serveur côté
// Hubarr), progression par fichier ou d'écoute, série « Gothic Tales »
// (Frankenstein, Dracula), auteurs, statuts « à lire » (Moby Dick) et « lu »
// (Alice). Le rayon « Suite de la série » renvoie Dracula : le faux service
// ne recalcule pas la règle de BookOrbit (tome non commencé après un tome
// terminé).

/** Clés reconnues : lecture seule, lecture et écriture, administrateur. */
export const BOOKORBIT_READ_KEY = 'bok_e2eReadOnlyKey000000000000000000000000000000';
export const BOOKORBIT_WRITE_KEY = 'bok_e2eReadWriteKey00000000000000000000000000000';
export const BOOKORBIT_ADMIN_KEY = 'bok_e2eAdminKey000000000000000000000000000000000';
/** Clés portant la permission des demandes (#509), en lecture et en écriture. */
export const BOOKORBIT_REQUESTS_READ_KEY = 'bok_e2eRequestsReadKey00000000000000000000000000';
export const BOOKORBIT_REQUESTS_WRITE_KEY = 'bok_e2eRequestsWriteKey0000000000000000000000000';
/**
 * Clé personnelle d'un lecteur (#527), saisie dans son Profil Hubarr pour
 * « Mon BookOrbit » : en lecture, d'un autre utilisateur BookOrbit ; porte la
 * permission de Découvrir (`discover_external`, Vikunja #298).
 */
export const BOOKORBIT_PERSONAL_KEY = 'bok_e2ePersonalKey000000000000000000000000000000';
/** Clé personnelle du même lecteur, en écriture : actions de Découvrir (Vikunja #302). */
export const BOOKORBIT_PERSONAL_WRITE_KEY = 'bok_e2ePersonalWriteKey0000000000000000000000000';
/** Clé en écriture portant la permission « Upload » (`library_upload`, #511). */
export const BOOKORBIT_UPLOAD_KEY = 'bok_e2eUploadKey00000000000000000000000000000000';
/** Clé en lecture portant la permission « Upload » : l'envoi reste refusé (#511). */
export const BOOKORBIT_UPLOAD_READ_KEY = 'bok_e2eUploadReadKey0000000000000000000000000000';

export type BookorbitKeyAccess = 'read' | 'write' | 'admin';

export function keyAccess(key: string | undefined): BookorbitKeyAccess | null {
  if (key === BOOKORBIT_READ_KEY) return 'read';
  if (key === BOOKORBIT_WRITE_KEY) return 'write';
  if (key === BOOKORBIT_ADMIN_KEY) return 'admin';
  if (key === BOOKORBIT_REQUESTS_READ_KEY) return 'read';
  if (key === BOOKORBIT_REQUESTS_WRITE_KEY) return 'write';
  if (key === BOOKORBIT_PERSONAL_KEY) return 'read';
  if (key === BOOKORBIT_PERSONAL_WRITE_KEY) return 'write';
  if (key === BOOKORBIT_UPLOAD_KEY) return 'write';
  if (key === BOOKORBIT_UPLOAD_READ_KEY) return 'read';
  return null;
}

/** Permissions de la clé (`auth/me`) : `*` pour une clé administrateur. */
export function keyPermissions(key: string | undefined): string[] {
  if (key === BOOKORBIT_ADMIN_KEY) return ['*'];
  if (key === BOOKORBIT_REQUESTS_READ_KEY) return ['manage_book_requests'];
  if (key === BOOKORBIT_REQUESTS_WRITE_KEY) return ['book_request_access', 'manage_book_requests'];
  if (key === BOOKORBIT_UPLOAD_KEY || key === BOOKORBIT_UPLOAD_READ_KEY) return ['library_upload'];
  if (key === BOOKORBIT_PERSONAL_KEY) return ['discover_external'];
  if (key === BOOKORBIT_PERSONAL_WRITE_KEY) return ['book_request_access', 'discover_external'];
  return [];
}

export const BOOKORBIT_VERSION = 'v3.14.0';

interface BookSeed {
  id: number;
  libraryId: number;
  title: string;
  authors: string[];
  format: 'epub' | 'm4b' | 'mp3';
  /** Tailles des fichiers (plusieurs pour un livre audio en mp3). */
  sizes: number[];
  hasCover: boolean;
  addedAt: string;
  status?: 'present' | 'missing';
  /** Avancement (0-100) et date de dernière lecture. */
  progress?: { percent: number; updatedAt: string };
  language?: string;
  publishedYear?: number;
  pageCount?: number;
  series?: { id: number; name: string; index: string };
  /** Statut posé à la main (sans progression) : à lire, lu. */
  readStatus?: { status: 'want_to_read' | 'read'; finishedAt?: string };
  /** Résumé, en HTML comme BookOrbit le stocke parfois. */
  description?: string;
  narrators?: string[];
  durationSeconds?: number;
  /** ASIN Audible de la fiche (`providerIds.audible`). */
  audibleId?: string;
  publisher?: string;
  isbn13?: string;
}

const SEEDS: BookSeed[] = [
  {
    id: 12,
    libraryId: 2,
    title: 'The Time Machine',
    authors: ['H. G. Wells'],
    format: 'mp3',
    sizes: [6_890_816, 4_800_320],
    hasCover: true,
    addedAt: '2026-12-12T20:14:03.112Z',
    narrators: ['Mark Nelson'],
    durationSeconds: 11_691,
    publishedYear: 1895,
  },
  {
    id: 11,
    libraryId: 1,
    title: 'Dracula',
    authors: ['Bram Stoker'],
    format: 'epub',
    sizes: [1_032_557],
    hasCover: true,
    addedAt: '2026-12-11T09:41:55.904Z',
    language: 'en',
    publishedYear: 1897,
    series: { id: 1, name: 'Gothic Tales', index: '2' },
    description:
      '<p>Jonathan Harker travels to <i>Transylvania</i>.</p><p>Count Dracula &amp; his castle.</p>',
    publisher: 'Archibald Constable and Company',
  },
  {
    id: 10,
    libraryId: 1,
    title: 'Moby Dick; Or, The Whale',
    authors: ['Herman Melville'],
    format: 'epub',
    sizes: [1_287_301],
    hasCover: true,
    addedAt: '2026-12-10T18:02:11.530Z',
    language: 'en',
    publishedYear: 1851,
    readStatus: { status: 'want_to_read' },
  },
  {
    id: 7,
    libraryId: 1,
    title: 'Frankenstein; or, The modern Prometheus',
    authors: ['Mary Wollstonecraft Shelley'],
    format: 'epub',
    sizes: [440_216],
    hasCover: true,
    addedAt: '2026-12-08T13:01:59.690Z',
    progress: { percent: 8, updatedAt: '2026-12-13T08:12:09.766Z' },
    language: 'en',
    series: { id: 1, name: 'Gothic Tales', index: '1' },
    publishedYear: 1818,
  },
  {
    id: 6,
    libraryId: 1,
    title: "Alice's Adventures in Wonderland",
    authors: ['Lewis Carroll'],
    format: 'epub',
    sizes: [189_251],
    hasCover: true,
    addedAt: '2026-12-08T13:01:59.496Z',
    language: 'en',
    readStatus: { status: 'read', finishedAt: '2026-11-30T00:00:00.000Z' },
  },
  {
    id: 5,
    libraryId: 1,
    title: 'Pride and Prejudice',
    authors: ['Jane Austen'],
    format: 'epub',
    sizes: [24_864_480],
    hasCover: true,
    addedAt: '2026-12-08T13:01:59.560Z',
    progress: { percent: 42.5, updatedAt: '2026-12-13T09:02:09.675Z' },
    language: 'en',
    pageCount: 432,
    publishedYear: 1813,
    isbn13: '9780141439518',
    description: 'A novel of manners by Jane Austen.',
  },
  {
    id: 3,
    libraryId: 1,
    title: 'pg1342.epub',
    authors: [],
    format: 'epub',
    sizes: [],
    hasCover: false,
    addedAt: '2026-12-08T13:01:34.525Z',
    status: 'missing',
  },
  {
    id: 2,
    libraryId: 2,
    title: 'Happy Prince and Other Tales',
    authors: ['Oscar Wilde'],
    format: 'm4b',
    sizes: [49_016_155],
    hasCover: false,
    addedAt: '2026-12-08T13:01:41.050Z',
    progress: { percent: 31.2, updatedAt: '2026-12-13T10:02:09.814Z' },
    narrators: ['Mil Nicholson'],
    durationSeconds: 14_388,
    // Livre audio de « Gothic Tales » : série mixte (fiche de série, #625).
    series: { id: 1, name: 'Gothic Tales', index: '3' },
  },
];

let fileId = 0;

/** Statut de lecture : « en cours » avec une progression, sinon le statut posé. */
function readStatusOf(seed: BookSeed) {
  if (seed.progress) {
    return {
      status: 'reading',
      source: 'auto',
      startedAt: '2026-12-08T00:00:00.000Z',
      finishedAt: null,
      updatedAt: seed.progress.updatedAt,
    };
  }
  if (seed.readStatus) {
    return {
      status: seed.readStatus.status,
      source: 'manual',
      startedAt: null,
      finishedAt: seed.readStatus.finishedAt ?? null,
      updatedAt: '2026-12-09T10:00:00.000Z',
    };
  }
  return null;
}

/** Carte de livre d'un rayon, comme BookOrbit la renvoie. */
function bookCard(seed: BookSeed) {
  const status = seed.status ?? 'present';
  const files =
    status === 'missing'
      ? []
      : seed.sizes.map((sizeBytes, index) => ({
          id: (fileId += 1),
          format: seed.format,
          role: index === 0 ? 'primary' : 'content',
          sizeBytes,
          ...(seed.format === 'epub'
            ? { mediaOverlay: { available: false, durationSeconds: null } }
            : {}),
        }));
  const audio = seed.format !== 'epub';
  return {
    id: seed.id,
    libraryId: seed.libraryId,
    status,
    coverAspectRatio: audio ? '1/1' : '2/3',
    title: seed.title,
    seriesId: seed.series?.id ?? null,
    seriesName: seed.series?.name ?? null,
    seriesIndex: seed.series?.index ?? null,
    seriesUnit: null,
    seriesVolumeIndex: null,
    seriesMemberships: seed.series
      ? [
          {
            seriesId: seed.series.id,
            seriesName: seed.series.name,
            seriesIndex: seed.series.index,
            unit: null,
            volumeIndex: null,
            displayOrder: 0,
            expectedBookCount: null,
          },
        ]
      : [],
    authors: seed.authors,
    files,
    publishedDate: null,
    publishedYear: seed.publishedYear ?? null,
    language: seed.language ?? null,
    genres: [],
    rating: null,
    ratingExact: null,
    readingProgress: seed.progress?.percent ?? null,
    readStatus: readStatusOf(seed),
    addedAt: seed.addedAt,
    updatedAt: seed.addedAt,
    coverVersion: seed.hasCover ? `ebook:${seed.addedAt}:-` : `legacy:${seed.addedAt}`,
    metadataScore: null,
    hasCover: seed.hasCover,
    hasMetadataLocks: false,
    lockedFields: [],
    subtitle: null,
    publisher: seed.publisher ?? null,
    editionName: null,
    pageCount: seed.pageCount ?? null,
    isbn13: seed.isbn13 ?? null,
    hardcoverId: null,
    hardcoverEditionId: null,
    narrators: seed.narrators ?? [],
    tags: [],
    customMetadata: [],
  };
}

export type BookorbitBookCard = ReturnType<typeof bookCard>;

export const BOOKS: BookorbitBookCard[] = SEEDS.map(bookCard);

/**
 * Jumeaux de livres du faux Chaptarr (#528), absents par défaut pour ne pas
 * changer les chiffres des autres tests : « Éloge de la lenteur numérique »
 * en livre audio commencé et « Station Vesper » en ebook lu (sous-titre en
 * plus). Livres de Chaptarr qu'aucun autre test n'ouvre : Hubarr garde la
 * correspondance dix minutes.
 */
const TWIN_SEEDS: BookSeed[] = [
  {
    id: 101,
    libraryId: 2,
    title: 'Éloge de la lenteur numérique',
    authors: ['Céleste Vigneron'],
    format: 'm4b',
    sizes: [310_000_000],
    hasCover: true,
    addedAt: '2026-12-13T08:00:00.000Z',
    progress: { percent: 64, updatedAt: '2026-12-13T21:00:00.000Z' },
    narrators: ['Paul Récitant'],
    durationSeconds: 32_400,
  },
  {
    id: 102,
    libraryId: 1,
    title: 'Station Vesper : roman',
    authors: ['Bastien Ardoise'],
    format: 'epub',
    sizes: [1_800_000],
    hasCover: false,
    addedAt: '2026-12-13T08:05:00.000Z',
    readStatus: { status: 'read', finishedAt: '2026-12-10T00:00:00.000Z' },
  },
];
/**
 * Jumeaux des tomes de la série Audible « Les Chroniques du Phare » (#533),
 * absents par défaut : « La Lanterne » (même titre et autrice, sans ASIN) et
 * « Chroniques du Phare 2 » (autre titre, ASIN du tome 2 sur la fiche).
 */
const AUDIBLE_TWIN_SEEDS: BookSeed[] = [
  {
    id: 111,
    libraryId: 2,
    title: 'La Lanterne',
    authors: ['Maëlle Kerbrat'],
    format: 'm4b',
    sizes: [280_000_000],
    hasCover: false,
    addedAt: '2026-12-14T08:00:00.000Z',
  },
  {
    id: 112,
    libraryId: 2,
    title: 'Chroniques du Phare 2',
    authors: ['M. Kerbrat'],
    format: 'm4b',
    sizes: [300_000_000],
    hasCover: false,
    addedAt: '2026-12-14T08:05:00.000Z',
    audibleId: 'B0PHARE102',
  },
];
const twins = { chaptarr: false, audible: false };

function setTwins(kind: keyof typeof twins, seeds: readonly BookSeed[], on: boolean): void {
  twins[kind] = on;
  for (let index = BOOKS.length - 1; index >= 0; index -= 1) {
    if (seeds.some((seed) => seed.id === BOOKS[index]?.id)) BOOKS.splice(index, 1);
  }
  if (on) BOOKS.push(...seeds.map(bookCard));
}

/** Ajoute (`on`) ou retire les jumeaux des livres de Chaptarr ; `__reset` les retire. */
export function setChaptarrTwins(on: boolean): void {
  setTwins('chaptarr', TWIN_SEEDS, on);
}

/** Ajoute (`on`) ou retire les jumeaux des tomes Audible (#533) ; `__reset` les retire. */
export function setAudibleTwins(on: boolean): void {
  setTwins('audible', AUDIBLE_TWIN_SEEDS, on);
}

export function bookById(id: number): BookorbitBookCard | undefined {
  return BOOKS.find((book) => book.id === id);
}

const isAudio = (book: BookorbitBookCard) => book.files[0]?.format !== 'epub';

/** Rayon du tableau de bord : `{ books, total }`, au plus `limit` livres. */
export function scroller(type: string, limit: number) {
  let books: BookorbitBookCard[];
  if (type === 'recently-added') {
    books = [...BOOKS].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  } else if (type === 'continue-reading' || type === 'continue-listening') {
    books = BOOKS.filter(
      (book) =>
        book.readingProgress !== null &&
        book.readingProgress > 0 &&
        book.readingProgress < 100 &&
        isAudio(book) === (type === 'continue-listening'),
    );
  } else if (type === 'want-to-read') {
    books = BOOKS.filter((book) => book.readStatus?.status === 'want_to_read');
  } else if (type === 'up-next-in-series') {
    books = BOOKS.filter((book) => book.id === UP_NEXT_ID);
  } else {
    books = [];
  }
  return { books: books.slice(0, limit), total: type.startsWith('continue') ? books.length : null };
}

/** « Suite de la série » : Dracula, tome 2 de « Gothic Tales ». */
const UP_NEXT_ID = 11;

/** Bibliothèques (`GET /libraries`), champs principaux seulement. */
export const LIBRARIES = [
  { id: 2, name: 'Audiobooks', icon: 'headphones', displayOrder: 0, watch: false, readOnly: false },
  { id: 1, name: 'Ebooks', icon: 'book', displayOrder: 0, watch: false, readOnly: false },
].map((library) => ({
  ...library,
  coverAspectRatio: '2/3',
  autoScanCronExpression: null,
  allowedFormats: [],
  organizationMode: 'book_per_folder',
  addedAtSource: 'imported',
  scanMode: 'auto',
  pollInterval: 300,
}));

/** Statistiques d'une bibliothèque : livres présents, par format du fichier principal. */
export function libraryStats(id: number) {
  const books = BOOKS.filter((book) => book.libraryId === id && book.status === 'present');
  const formatCounts: Record<string, number> = {};
  for (const book of books) {
    const format = book.files[0]?.format;
    if (format !== undefined) formatCounts[format] = (formatCounts[format] ?? 0) + 1;
  }
  return {
    totalBooks: books.length,
    totalSizeBytes: books.reduce(
      (sum, book) => sum + book.files.reduce((s, file) => s + file.sizeBytes, 0),
      0,
    ),
    formatCounts,
    heldFormatCounts: formatCounts,
  };
}

/** `GET /auth/me` avec une clé : administrateur seulement pour une clé `admin`. */
export function me(access: BookorbitKeyAccess, permissions: string[], key?: string) {
  const admin = access === 'admin';
  // La clé personnelle (#527) est celle d'un autre utilisateur BookOrbit.
  const personal = key === BOOKORBIT_PERSONAL_KEY || key === BOOKORBIT_PERSONAL_WRITE_KEY;
  return {
    id: personal ? 2 : 1,
    username: personal ? 'alice' : 'reader',
    name: personal ? 'Alice' : 'Reader',
    email: personal ? 'alice@example.test' : 'reader@example.test',
    active: true,
    isSuperuser: admin,
    isDefaultPassword: false,
    // Avertissement de Découvrir accepté (Vikunja #298).
    settings: personal ? { discoveryAcknowledged: true } : {},
    avatarUrl: null,
    provisioningMethod: 'local',
    authenticationMethod: 'api_key',
    permissions,
  };
}

export const APP_INFO = {
  instanceId: '7b0e2f5c-3a9d-4e61-9c2a-0d5f1b8e4a73',
  version: BOOKORBIT_VERSION,
  updateAvailable: false,
  latestVersion: BOOKORBIT_VERSION,
  maxUploadSizeMb: 4096,
  features: ['annotation-stars', 'book-journal', 'book-request-pairs'],
  storyGuides: { building: false, served: false },
  visionScan: { enabled: false },
  readingHelp: { enabled: false, careful: false, passageTokens: 8000 },
  readAloud: { workerConfigured: false },
};

// ── Onglet Lecture (#508) ───────────────────────────────────────────────────

const AUTHOR_NAMES = [
  'H. G. Wells',
  'Bram Stoker',
  'Herman Melville',
  'Mary Wollstonecraft Shelley',
  'Lewis Carroll',
  'Jane Austen',
  'Oscar Wilde',
] as const;

/** Identifiant d'un auteur (1 à 7), `undefined` s'il est inconnu. */
export function authorId(name: string): number | undefined {
  const index = (AUTHOR_NAMES as readonly string[]).indexOf(name);
  return index < 0 ? undefined : index + 1;
}

function seedOf(id: number): BookSeed | undefined {
  return [
    ...SEEDS,
    ...(twins.chaptarr ? TWIN_SEEDS : []),
    ...(twins.audible ? AUDIBLE_TWIN_SEEDS : []),
  ].find((seed) => seed.id === id);
}

/** Fiche d'un livre (`GET /books/{id}`), avec les chemins du serveur que Hubarr ne doit pas renvoyer. */
export function bookDetail(id: number) {
  const card = bookById(id);
  const seed = seedOf(id);
  if (card === undefined || seed === undefined) return undefined;
  const audio = seed.format !== 'epub';
  const folder = `/books/${audio ? 'audio' : 'ebooks'}/${String(id)}`;
  return {
    id,
    libraryId: card.libraryId,
    libraryReadOnly: false,
    libraryName: LIBRARIES.find((library) => library.id === card.libraryId)?.name ?? null,
    status: card.status,
    folderPath: folder,
    addedAt: card.addedAt,
    updatedAt: card.updatedAt,
    title: card.title,
    subtitle: null,
    description: seed.description ?? null,
    isbn10: null,
    isbn13: seed.isbn13 ?? null,
    publisher: seed.publisher ?? null,
    publishedDate: null,
    publishedYear: seed.publishedYear ?? null,
    editionName: null,
    originalPublishedYear: null,
    language: seed.language ?? null,
    pageCount: seed.pageCount ?? null,
    seriesId: card.seriesId,
    seriesName: card.seriesName,
    seriesIndex: card.seriesIndex,
    seriesMemberships: card.seriesMemberships,
    rating: null,
    ratingExact: null,
    personalNote: null,
    personalNoteUpdatedAt: null,
    communityRatings: [],
    coverSource: seed.hasCover ? 'extracted' : null,
    coverMedia: [audio ? 'audio' : 'ebook'],
    covers: {
      ebook:
        seed.hasCover && !audio
          ? { source: 'extracted', updatedAt: seed.addedAt, width: 600, height: 900 }
          : null,
      audio:
        seed.hasCover && audio
          ? { source: 'extracted', updatedAt: seed.addedAt, width: 600, height: 600 }
          : null,
    },
    coverAspectRatio: card.coverAspectRatio,
    coverVersion: card.coverVersion,
    hardcoverEditionId: null,
    lockedFields: [],
    providerIds: { google: null, goodreads: null, amazon: null, audible: seed.audibleId ?? null },
    providerLinks: {},
    authors: seed.authors.map((name) => ({ id: authorId(name) ?? 0, name, sortName: null })),
    genres: audio ? ['Audiobook'] : [],
    tags: [],
    genreRefs: [],
    tagRefs: [],
    files: card.files.map((file, index) => ({
      ...file,
      absolutePath: `${folder}/${String(index + 1).padStart(2, '0')}.${seed.format}`,
      createdAt: card.addedAt,
      filename: `${String(index + 1).padStart(2, '0')}.${seed.format}`,
      fileHash: null,
      contentVersion: card.addedAt,
      durationSeconds:
        audio && seed.durationSeconds !== undefined
          ? Math.round(seed.durationSeconds / card.files.length)
          : null,
    })),
    lastWrittenAt: null,
    metadataScore: 60,
    readStatus: card.readStatus,
    audioMetadata: audio
      ? {
          narrators: (seed.narrators ?? []).map((name, index) => ({
            id: index + 1,
            name,
            sortName: null,
            displayOrder: index,
          })),
          durationSeconds: seed.durationSeconds ?? null,
          abridged: false,
          chapters: null,
          chaptersSource: null,
          chaptersUpdatedAt: null,
        }
      : null,
    comicMetadata: null,
    collections: [],
    customMetadata: [],
    linkedBooks: [],
    linkGroupId: null,
    linkIsLead: false,
    linkSelf: null,
  };
}

/** Progression par fichier (`GET /books/{id}/progress`) : ebooks commencés seulement. */
export function bookProgress(id: number) {
  const card = bookById(id);
  const seed = seedOf(id);
  if (card === undefined || seed?.progress === undefined || seed.format !== 'epub') return [];
  return [
    {
      fileId: card.files[0]?.id ?? 0,
      cfi: null,
      pageNumber: null,
      positionSeconds: null,
      mediaOverlayFragment: null,
      mediaOverlaySectionIndex: null,
      percentage: seed.progress.percent,
      koboLocationSource: null,
      koboLocationType: null,
      koboLocationValue: null,
      koboContentSourceProgressPercent: null,
      koreaderProgress: null,
      updatedAt: seed.progress.updatedAt,
    },
  ];
}

/** Progression d'écoute (`GET /books/{id}/audio-progress`), `null` sans écoute. */
export function audioProgress(id: number) {
  const card = bookById(id);
  const seed = seedOf(id);
  if (card === undefined || seed?.progress === undefined || seed.format === 'epub') return null;
  return {
    userId: 1,
    bookId: id,
    percentage: seed.progress.percent,
    currentFileId: card.files[0]?.id ?? 0,
    positionSeconds: Math.round(((seed.durationSeconds ?? 0) * seed.progress.percent) / 100),
    revision: 1,
    capturedAt: seed.progress.updatedAt,
    operationId: null,
    manifestRevision: null,
    updatedAt: seed.progress.updatedAt,
  };
}

interface QueryRule {
  type: 'rule' | 'group';
  field?: string;
  operator?: string;
  value?: unknown;
  join?: 'AND' | 'OR';
  rules?: QueryRule[];
}

export interface BookQueryBody {
  q?: string;
  filter?: QueryRule;
  sort?: { field: string; dir: 'asc' | 'desc' }[];
  pagination?: { page?: number; size?: number };
}

const values = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((item) => String(item)) : [];

/** Règles que Hubarr envoie (format, progression, statut, série), les autres laissent tout passer. */
function matches(book: BookorbitBookCard, rule: QueryRule): boolean {
  if (rule.type === 'group') {
    const results = (rule.rules ?? []).map((child) => matches(book, child));
    return rule.join === 'OR' ? results.some(Boolean) : results.every(Boolean);
  }
  const progress = book.readingProgress ?? 0;
  const status = book.readStatus?.status ?? null;
  const formats = book.files.map((file) => file.format as string);
  switch (`${rule.field ?? ''}:${rule.operator ?? ''}`) {
    case 'format:includesAny':
      return formats.some((format) => values(rule.value).includes(format));
    case 'format:excludesAll':
      return !formats.some((format) => values(rule.value).includes(format));
    case 'readProgress:isUnread':
      return progress === 0;
    case 'readProgress:isInProgress':
      return progress > 0 && progress < 100;
    case 'readProgress:isFinished':
      return progress >= 100;
    case 'readStatus:includesAny':
      return status !== null && values(rule.value).includes(status);
    case 'readStatus:excludesAll':
      return status === null || !values(rule.value).includes(status);
    case 'fileAvailability:isPresent':
      return book.status === 'present';
    case 'series:isNotEmpty':
      return book.seriesMemberships.length > 0;
    default:
      return true;
  }
}

const SORT_KEYS: Record<string, (book: BookorbitBookCard) => string> = {
  addedAt: (book) => book.addedAt,
  title: (book) => book.title.toLowerCase(),
  author: (book) => (book.authors[0] ?? '').toLowerCase(),
  lastReadAt: (book) => book.readStatus?.updatedAt ?? '',
};

/** Parcours (`POST /books/query`, `POST /libraries/{id}/books`) : `{ items, total, page, size }`. */
export function queryBooks(body: BookQueryBody, libraryId?: number) {
  const q = (body.q ?? '').trim().toLowerCase();
  let books = BOOKS.filter(
    (book) =>
      (libraryId === undefined || book.libraryId === libraryId) &&
      (q === '' ||
        book.title.toLowerCase().includes(q) ||
        book.authors.some((author) => author.toLowerCase().includes(q))) &&
      (body.filter === undefined || matches(book, body.filter)),
  );
  for (const { field, dir } of [...(body.sort ?? [])].reverse()) {
    const key = SORT_KEYS[field];
    if (key === undefined) continue;
    books = [...books].sort((a, b) => key(a).localeCompare(key(b)) * (dir === 'desc' ? -1 : 1));
  }
  const page = body.pagination?.page ?? 0;
  const size = body.pagination?.size ?? 50;
  return { items: books.slice(page * size, (page + 1) * size), total: books.length, page, size };
}

/** Livres d'une série (`GET /series/{id}/books`), `undefined` si elle est inconnue. */
export function seriesBooks(id: number) {
  const items = BOOKS.filter((book) => book.seriesId === id).sort((a, b) =>
    (a.seriesIndex ?? '').localeCompare(b.seriesIndex ?? ''),
  );
  const first = items[0];
  if (first === undefined) return undefined;
  return {
    items,
    total: items.length,
    page: 0,
    size: 50,
    seriesInfo: {
      id,
      name: first.seriesName,
      bookCount: items.length,
      workCount: items.length,
      readCount: items.filter((book) => book.readStatus?.status === 'read').length,
      ownedVolumeCount: items.length,
      readVolumeCount: 0,
      authors: [...new Set(items.flatMap((book) => book.authors))],
      possibleGaps: [],
      expectedBookCount: null,
      unitCounts: { volume: items.length, chapter: 0, issue: 0 },
      chapterReadCount: 0,
      chapterGaps: [],
      chapterGapPositions: [],
    },
  };
}

/** Auteur (`GET /authors/{id}`), `undefined` s'il est inconnu. */
export function author(id: number) {
  const name = AUTHOR_NAMES[id - 1];
  if (name === undefined) return undefined;
  const books = BOOKS.filter((book) => book.authors.includes(name));
  return {
    id,
    name,
    sortName: null,
    description: id === 2 ? '<p>Irish author, best known for <b>Dracula</b>.</p>' : null,
    bookCount: books.length,
    workCount: books.length,
    lastAddedAt: books[0]?.addedAt ?? null,
    coverBookId: null,
    gender: null,
    birthDate: null,
    birthYear: null,
    deathDate: null,
    deathYear: null,
    website: null,
    genres: [],
    influences: [],
    metadataProvider: null,
    metadataProviderId: null,
    metadataProviderPinned: false,
    imageUrl: authorImageUrl(id),
  };
}

/** Seul Bram Stoker a un portrait (onglet Auteurs, #508). */
export const authorHasImage = (id: number) => id === 2;
const authorImageUrl = (id: number) =>
  authorHasImage(id) ? `/api/v1/authors/${String(id)}/thumbnail?v=1` : null;

/** Paramètres de `GET /authors` et `GET /series` (BookOrbit : page à partir de 0). */
export interface GroupListParams {
  q?: string;
  sort?: string;
  order?: string;
  page?: string;
  size?: string;
}

function listPage<T extends { name: string; bookCount: number; lastAddedAt: string | null }>(
  rows: T[],
  params: GroupListParams,
) {
  const q = (params.q ?? '').trim().toLowerCase();
  const key = (row: T): string | number =>
    params.sort === 'bookCount'
      ? row.bookCount
      : params.sort === 'lastAddedAt'
        ? (row.lastAddedAt ?? '')
        : row.name.toLowerCase();
  const sorted = rows
    .filter((row) => q === '' || row.name.toLowerCase().includes(q))
    .sort((a, b) => {
      const [x, y] = [key(a), key(b)];
      const order = x < y ? -1 : x > y ? 1 : 0;
      return params.order === 'desc' ? -order : order;
    });
  const page = Number(params.page ?? 0);
  const size = Number(params.size ?? 50);
  return {
    items: sorted.slice(page * size, (page + 1) * size),
    total: sorted.length,
    page,
    size,
  };
}

const present = () => BOOKS.filter((book) => book.status === 'present');

/** Liste des auteurs (`GET /authors`) : ceux qui ont un livre présent. */
export function authorsList(params: GroupListParams) {
  const rows = AUTHOR_NAMES.flatMap((name, index) => {
    const books = present()
      .filter((book) => book.authors.includes(name))
      .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    if (books.length === 0) return [];
    const id = index + 1;
    return [
      {
        id,
        name,
        sortName: null,
        description: null,
        bookCount: books.length,
        workCount: books.length,
        lastAddedAt: books[0]?.addedAt ?? null,
        coverBookId: books.find((book) => book.hasCover)?.id ?? null,
        imageUrl: authorImageUrl(id),
      },
    ];
  });
  return listPage(rows, params);
}

/** Liste des séries (`GET /series`), avec les facettes de BookOrbit. */
export function seriesList(params: GroupListParams) {
  const ids = [
    ...new Set(present().flatMap((book) => (book.seriesId === null ? [] : [book.seriesId]))),
  ];
  const rows = ids.map((id) => {
    const books = present()
      .filter((book) => book.seriesId === id)
      .sort((a, b) => (a.seriesIndex ?? '').localeCompare(b.seriesIndex ?? ''));
    return {
      id,
      name: books[0]?.seriesName ?? '',
      bookCount: books.length,
      workCount: books.length,
      readCount: books.filter((book) => book.readStatus?.status === 'read').length,
      readingCount: books.filter((book) => book.readStatus?.status === 'reading').length,
      authors: [...new Set(books.flatMap((book) => book.authors))],
      coverBookIds: books.map((book) => book.id),
      lastAddedAt:
        books
          .map((book) => book.addedAt)
          .sort()
          .at(-1) ?? null,
      libraryNames: ['Ebooks'],
      expectedBookCount: null,
    };
  });
  return { ...listPage(rows, params), facets: { all: rows.length } };
}

/** Livres d'un auteur (`GET /authors/{id}/books`), le plus récent d'abord. */
export function authorBooks(id: number) {
  const name = AUTHOR_NAMES[id - 1];
  if (name === undefined) return undefined;
  const items = BOOKS.filter((book) => book.authors.includes(name)).sort((a, b) =>
    b.addedAt.localeCompare(a.addedAt),
  );
  return { items, total: items.length, bookTotal: items.length, page: 0, size: 50 };
}
