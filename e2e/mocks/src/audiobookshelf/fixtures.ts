// SPDX-License-Identifier: AGPL-3.0-or-later
// Données du faux Audiobookshelf (#616), à la forme relevée sur
// Audiobookshelf 2.39.0 : clés d'API liées à un utilisateur (simple
// utilisateur en lecture, utilisateur qui peut écrire, administrateur),
// réponse de `/status` et de `/api/me`, livres avec ou sans couverture.
// Widgets de l'accueil (#617) : bibliothèques (deux de livres, une de
// podcasts), livres au format réduit de `/api/libraries/{id}/items` (dont un
// ebook seul et un livre aux fichiers manquants, écartés par Hubarr) et
// écoutes en cours du simple utilisateur, avec leur progression. Pages de la
// famille Livres (#618) : auteurs (portrait ou non), séries (Mistborn, dont un
// tome terminé, suivi du tome suivant), rayons personnalisés, fiches d'un
// livre (chapitres, fichiers audio), d'une série et d'un auteur.

/** Clés d'API du faux Audiobookshelf ; les E2E reprennent celles de `e2e/playwright/specs/env.ts`. */
export const AUDIOBOOKSHELF_KEYS = {
  read: 'eyJabs.e2e-read-only-user-key',
  write: 'eyJabs.e2e-upload-user-key',
  admin: 'eyJabs.e2e-admin-user-key',
} as const;

export type AudiobookshelfKeyUser = keyof typeof AUDIOBOOKSHELF_KEYS;

export const SERVER_VERSION = '2.39.0';

export const STATUS = {
  app: 'audiobookshelf',
  serverVersion: SERVER_VERSION,
  isInit: true,
  language: 'en-us',
  authMethods: ['local'],
  authFormData: { authLoginCustomMessage: '' },
  ConfigPath: '/config',
  MetadataPath: '/metadata',
};

/** Utilisateur de la clé, `null` pour une clé inconnue. */
export function keyUser(key: string): AudiobookshelfKeyUser | null {
  const entry = Object.entries(AUDIOBOOKSHELF_KEYS).find(([, value]) => value === key);
  return entry === undefined ? null : (entry[0] as AudiobookshelfKeyUser);
}

const USERS = {
  read: { id: '979095ee-69c1-4e54-bbbe-f9498c17b365', username: 'hubarr', type: 'user' },
  write: { id: '5c1d2a8e-2f7b-4c39-9f0e-8d3b1e6a7c42', username: 'uploader', type: 'user' },
  admin: { id: '51b2b64b-735f-4f25-8416-e972f33843d1', username: 'root', type: 'root' },
} as const;

/** Réponse de `GET /api/me` (avec l'ancien jeton de session, que Hubarr ne lit jamais). */
export function me(user: AudiobookshelfKeyUser) {
  const writes = user !== 'read';
  return {
    ...USERS[user],
    email: null,
    token: `legacy-session-token-${user}`,
    mediaProgress: user === 'read' ? MEDIA_PROGRESS : [],
    seriesHideFromContinueListening: [],
    bookmarks: [],
    isActive: true,
    isLocked: false,
    lastSeen: null,
    createdAt: 1797634825648,
    permissions: {
      download: writes,
      update: user === 'admin',
      delete: user === 'admin',
      upload: writes,
      createEreader: user === 'admin',
      accessAllLibraries: true,
      accessAllTags: true,
      accessExplicitContent: true,
      selectedTagsNotAccessible: false,
    },
    librariesAccessible: [],
    itemTagsSelected: [],
    hasOpenIDLink: false,
  };
}

/** Date d'ajout de référence des livres (13/12/2026). */
const ADDED = 1797156000000;
const HOUR = 3_600_000;

/** Auteurs du faux serveur, par bibliothèque (un auteur d'Audiobookshelf appartient à une bibliothèque). */
export const AUTHORS = [
  {
    id: 'a1b2c3d4-0001-4000-8000-000000000001',
    libraryId: 'lib-audiobooks',
    name: 'Andy Weir',
    hasImage: true,
    description: 'American novelist, author of The Martian.',
  },
  {
    id: 'a1b2c3d4-0002-4000-8000-000000000002',
    libraryId: 'lib-audiobooks',
    name: 'Brandon Sanderson',
    hasImage: false,
    description: null,
  },
  {
    id: 'a1b2c3d4-0003-4000-8000-000000000003',
    libraryId: 'lib-audiobooks',
    name: 'Nobody',
    hasImage: false,
    description: null,
  },
  {
    id: 'a1b2c3d4-0004-4000-8000-000000000004',
    libraryId: 'lib-classics',
    name: 'Jane Austen',
    hasImage: false,
    description: null,
  },
  {
    id: 'a1b2c3d4-0005-4000-8000-000000000005',
    libraryId: 'lib-classics',
    name: 'H. G. Wells',
    hasImage: false,
    description: null,
  },
  {
    id: 'a1b2c3d4-0006-4000-8000-000000000006',
    libraryId: 'lib-classics',
    name: 'Nobody',
    hasImage: false,
    description: null,
  },
] as const;

/** Séries du faux serveur. */
export const SERIES = [
  {
    id: 'cafe0001-5e71-4e5a-9d2b-000000000001',
    libraryId: 'lib-audiobooks',
    name: 'Mistborn',
    description: 'Epic fantasy series.',
  },
] as const;

interface Item {
  id: string;
  libraryId: string;
  title: string;
  author: string | null;
  hasCover: boolean;
  /** Heures avant `ADDED` : ordre des ajouts. */
  age: number;
  audioFiles?: number;
  missing?: boolean;
  series?: { id: string; sequence: string };
}

/** Livres du faux serveur, le plus récemment ajouté d'abord. */
export const ITEMS: readonly Item[] = [
  {
    id: '4be7eaf8-33e6-43f7-ad49-e97f406f7b5f',
    libraryId: 'lib-audiobooks',
    title: 'Project Hail Mary',
    author: 'Andy Weir',
    hasCover: true,
    age: 0,
  },
  {
    id: '198bc113-49b2-40bd-9c40-e80ff514eb6a',
    libraryId: 'lib-audiobooks',
    title: 'The Martian',
    author: 'Andy Weir',
    hasCover: false,
    age: 2,
  },
  {
    id: '7d0e3c3a-5a8f-4b0e-9a34-0c2f1f7d6e11',
    libraryId: 'lib-classics',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    hasCover: true,
    age: 5,
  },
  {
    id: 'a3f1c2d4-6b7e-4c8d-9e0f-1a2b3c4d5e6f',
    libraryId: 'lib-audiobooks',
    title: 'Ebook Only',
    author: 'Nobody',
    hasCover: true,
    age: 1,
    audioFiles: 0,
  },
  {
    id: 'b4e2d3c5-7c8f-4d9e-8f1a-2b3c4d5e6f70',
    libraryId: 'lib-classics',
    title: 'Missing Files',
    author: 'Nobody',
    hasCover: true,
    age: 3,
    missing: true,
  },
  {
    id: 'c5f3e4d6-8d9a-4eaf-9a2b-3c4d5e6f7081',
    libraryId: 'lib-classics',
    title: 'The Time Machine',
    author: 'H. G. Wells',
    hasCover: true,
    age: 8,
  },
  {
    id: 'd6a4f5e7-9e0b-4fb0-8b3c-4d5e6f708192',
    libraryId: 'lib-audiobooks',
    title: 'The Final Empire',
    author: 'Brandon Sanderson',
    hasCover: true,
    age: 12,
    series: { id: 'cafe0001-5e71-4e5a-9d2b-000000000001', sequence: '1' },
  },
  {
    id: 'e7b5a6f8-0f1c-4ac1-9c4d-5e6f708192a3',
    libraryId: 'lib-audiobooks',
    title: 'The Well of Ascension',
    author: 'Brandon Sanderson',
    hasCover: true,
    age: 11,
    series: { id: 'cafe0001-5e71-4e5a-9d2b-000000000001', sequence: '2' },
  },
];

export function itemById(id: string) {
  return ITEMS.find((item) => item.id === id);
}

/** Réponse de `GET /api/libraries` : deux bibliothèques de livres et une de podcasts. */
export const LIBRARIES = {
  libraries: [
    {
      id: 'lib-audiobooks',
      name: 'Audiobooks',
      mediaType: 'book',
      displayOrder: 1,
      folders: [{ id: 'fol-lib-audiobooks', fullPath: '/audiobooks' }],
      settings: { coverAspectRatio: 1 },
    },
    {
      id: 'lib-classics',
      name: 'Classics',
      mediaType: 'book',
      displayOrder: 2,
      folders: [{ id: 'fol-lib-classics', fullPath: '/classics' }],
      settings: { coverAspectRatio: 0 },
    },
    {
      id: 'lib-podcasts',
      name: 'Podcasts',
      mediaType: 'podcast',
      displayOrder: 3,
      settings: { coverAspectRatio: 1 },
    },
  ],
};

const seriesOf = (item: Item) => SERIES.find((series) => series.id === item.series?.id);

/** Livre au format réduit d'Audiobookshelf 2.39 (chemins compris, que Hubarr ne renvoie jamais). */
export function minified(item: Item, extra: Record<string, unknown> = {}) {
  const addedAt = ADDED - item.age * HOUR;
  return {
    id: item.id,
    ino: '649644248522215260',
    libraryId: item.libraryId,
    folderId: `fol-${item.libraryId}`,
    path: `/audiobooks/${item.title}`,
    relPath: item.title,
    isFile: false,
    addedAt,
    updatedAt: addedAt + 60_000,
    isMissing: item.missing ?? false,
    isInvalid: false,
    mediaType: 'book',
    media: {
      id: `media-${item.id}`,
      metadata: {
        title: item.title,
        subtitle: null,
        authorName: item.author,
        authorNameLF: item.author?.split(' ').reverse().join(', ') ?? null,
        narratorName: 'Ray Porter',
        seriesName:
          item.series === undefined ? '' : `${seriesOf(item)?.name ?? ''} #${item.series.sequence}`,
        genres: [],
        publishedYear: '2021',
        language: 'English',
        explicit: false,
        abridged: false,
      },
      coverPath: item.hasCover ? `/metadata/items/${item.id}/cover.jpg` : null,
      tags: [],
      numTracks: item.audioFiles ?? 1,
      numAudioFiles: item.audioFiles ?? 1,
      numChapters: 20,
      duration: 58_000,
      size: 512_000_000,
      ebookFormat: (item.audioFiles ?? 1) === 0 ? 'epub' : null,
    },
    numFiles: 2,
    size: 512_000_000,
    ...extra,
  };
}

/**
 * Page de `GET /api/libraries/{id}/items`, triée par date d'ajout (`sort=addedAt`,
 * `desc=1`) ; `null` pour une bibliothèque inconnue. `filter` : `series.<id en
 * base64>` ne garde que les livres d'une série, avec `metadata.series` ;
 * `progress.<« finished » en base64>` les livres terminés (#619).
 */
export function libraryItems(libraryId: string, limit: number, filter?: string) {
  if (!LIBRARIES.libraries.some((library) => library.id === libraryId)) return null;
  const seriesId = filter?.startsWith('series.')
    ? Buffer.from(filter.slice('series.'.length), 'base64').toString('utf8')
    : null;
  // `progress.<« finished » en base64>` (#619) : livres terminés du simple utilisateur.
  const finishedOnly =
    filter?.startsWith('progress.') === true &&
    Buffer.from(filter.slice('progress.'.length), 'base64').toString('utf8') === 'finished';
  const finished = new Set(
    MEDIA_PROGRESS.filter((entry) => entry.isFinished).map((entry) => entry.libraryItemId),
  );
  const items = ITEMS.filter(
    (item) =>
      item.libraryId === libraryId &&
      (seriesId === null || item.series?.id === seriesId) &&
      (!finishedOnly || finished.has(item.id)),
  ).sort((a, b) => a.age - b.age);
  return {
    results: (limit > 0 ? items.slice(0, limit) : items).map((item) =>
      seriesId === null ? minified(item) : withSeries(item),
    ),
    total: items.length,
    limit,
    page: 0,
    sortBy: 'addedAt',
    sortDesc: true,
    filterBy: null,
    mediaType: 'book',
    minified: true,
    collapseseries: false,
    include: '',
  };
}

/** Progression du simple utilisateur (`mediaProgress` de `/api/me`). */
const MEDIA_PROGRESS = [
  {
    id: 'mp-1',
    libraryItemId: '198bc113-49b2-40bd-9c40-e80ff514eb6a',
    episodeId: null,
    duration: 58_000,
    progress: 0.62,
    currentTime: 35_960,
    isFinished: false,
    lastUpdate: ADDED + 5 * HOUR,
  },
  {
    id: 'mp-2',
    libraryItemId: '7d0e3c3a-5a8f-4b0e-9a34-0c2f1f7d6e11',
    episodeId: null,
    duration: 58_000,
    progress: 0.15,
    currentTime: 8700,
    isFinished: false,
    lastUpdate: ADDED + 2 * HOUR,
  },
  {
    id: 'mp-3',
    libraryItemId: 'd6a4f5e7-9e0b-4fb0-8b3c-4d5e6f708192',
    episodeId: null,
    duration: 58_000,
    progress: 1,
    currentTime: 58_000,
    isFinished: true,
    startedAt: ADDED - 48 * HOUR,
    finishedAt: ADDED - 10 * HOUR,
    lastUpdate: ADDED - 10 * HOUR,
  },
];

/** Réponse de `GET /api/me/items-in-progress` du simple utilisateur. */
export function itemsInProgress(user: AudiobookshelfKeyUser) {
  if (user !== 'read') return { libraryItems: [] };
  return {
    libraryItems: MEDIA_PROGRESS.filter((progress) => !progress.isFinished).flatMap((progress) => {
      const item = itemById(progress.libraryItemId);
      return item === undefined
        ? []
        : [minified(item, { progressLastUpdate: progress.lastUpdate })];
    }),
  };
}

/** Livre au format réduit avec sa série (réponse filtrée sur une série). */
function withSeries(item: Item) {
  const book = minified(item);
  const series = seriesOf(item);
  return series === undefined || item.series === undefined
    ? book
    : {
        ...book,
        media: {
          ...book.media,
          metadata: {
            ...book.media.metadata,
            series: { id: series.id, name: series.name, sequence: item.series.sequence },
          },
        },
      };
}

const authorOf = (item: Item) =>
  AUTHORS.find((author) => author.libraryId === item.libraryId && author.name === item.author);

/**
 * Rayons de `GET /api/libraries/{id}/personalized` : écoutes en cours, suite
 * d'une série commencée (tome suivant d'un tome terminé), ajouts récents.
 * Seul le simple utilisateur a une progression.
 */
export function personalized(libraryId: string, user: AudiobookshelfKeyUser) {
  if (!LIBRARIES.libraries.some((library) => library.id === libraryId)) return null;
  const inLibrary = ITEMS.filter((item) => item.libraryId === libraryId && item.missing !== true);
  const progress = user === 'read' ? MEDIA_PROGRESS : [];
  const listening = progress
    .filter((entry) => !entry.isFinished)
    .flatMap((entry) => inLibrary.filter((item) => item.id === entry.libraryItemId));
  const finished = progress.filter((entry) => entry.isFinished);
  const next = inLibrary.filter((item) =>
    finished.some((entry) => {
      const done = itemById(entry.libraryItemId);
      return (
        done?.series !== undefined &&
        item.series?.id === done.series.id &&
        Number(item.series.sequence) === Number(done.series.sequence) + 1
      );
    }),
  );
  const shelf = (id: string, label: string, items: Item[]) => ({
    id,
    label,
    labelStringKey: label.replace(/ /g, ''),
    type: 'book',
    entities: items.map((item) => (id === 'continue-series' ? withSeries(item) : minified(item))),
    total: items.length,
  });
  return [
    shelf('continue-listening', 'Continue Listening', listening),
    shelf('continue-series', 'Continue Series', next),
    shelf(
      'recently-added',
      'Recently Added',
      [...inLibrary].sort((a, b) => a.age - b.age),
    ),
  ].filter((entry) => entry.entities.length > 0);
}

/** Réponse de `GET /api/libraries/{id}/authors` : tous les auteurs, livres comptés (ebooks compris). */
export function libraryAuthors(libraryId: string) {
  if (!LIBRARIES.libraries.some((library) => library.id === libraryId)) return null;
  return {
    authors: AUTHORS.filter((author) => author.libraryId === libraryId).map((author, index) =>
      authorJson(author, {
        numBooks: ITEMS.filter((item) => authorOf(item)?.id === author.id).length,
        addedAt: ADDED - index * HOUR,
      }),
    ),
  };
}

function authorJson(author: (typeof AUTHORS)[number], extra: Record<string, unknown> = {}) {
  return {
    id: author.id,
    asin: null,
    name: author.name,
    description: author.description,
    imagePath: author.hasImage ? `/metadata/authors/${author.id}.jpg` : null,
    libraryId: author.libraryId,
    addedAt: ADDED,
    updatedAt: ADDED + HOUR,
    ...extra,
  };
}

/** Page de `GET /api/libraries/{id}/series?minified=1` (livres de chaque série dans l'ordre). */
export function librarySeries(libraryId: string, limit: number, page: number) {
  if (!LIBRARIES.libraries.some((library) => library.id === libraryId)) return null;
  const all = SERIES.filter((series) => series.libraryId === libraryId);
  const size = limit > 0 ? limit : all.length;
  return {
    results: all.slice(page * size, (page + 1) * size).map((series) => ({
      ...seriesJson(series),
      books: ITEMS.filter((item) => item.series?.id === series.id)
        .sort((a, b) => Number(a.series?.sequence) - Number(b.series?.sequence))
        .map((item) => minified(item)),
    })),
    total: all.length,
    limit,
    page,
    sortDesc: false,
    minified: true,
    include: '',
  };
}

function seriesJson(series: (typeof SERIES)[number]) {
  return {
    id: series.id,
    name: series.name,
    nameIgnorePrefix: series.name,
    description: series.description,
    addedAt: ADDED - 11 * HOUR,
    updatedAt: ADDED - 11 * HOUR,
    libraryId: series.libraryId,
  };
}

/** Réponse de `GET /api/series/{id}`, `null` pour une série inconnue. */
export function seriesById(id: string) {
  const series = SERIES.find((entry) => entry.id === id);
  return series === undefined ? null : seriesJson(series);
}

/** Réponse de `GET /api/authors/{id}?include=items`, `null` pour un auteur inconnu. */
export function authorById(id: string, includeItems: boolean) {
  const author = AUTHORS.find((entry) => entry.id === id);
  if (author === undefined) return null;
  return authorJson(
    author,
    includeItems
      ? {
          libraryItems: ITEMS.filter((item) => authorOf(item)?.id === author.id).map((item) =>
            minified(item),
          ),
        }
      : {},
  );
}

export function authorHasImage(id: string): boolean {
  return AUTHORS.some((author) => author.id === id && author.hasImage);
}

/**
 * Réponse de `GET /api/items/{id}?expanded=1&include=progress` : métadonnées
 * complètes (auteurs et séries avec leur identifiant), chapitres, fichiers
 * audio et progression de l'utilisateur ; `null` pour un livre inconnu.
 */
export function expandedItem(id: string, user: AudiobookshelfKeyUser) {
  const item = itemById(id);
  if (item === undefined) return null;
  const book = minified(item);
  const series = seriesOf(item);
  const author = authorOf(item);
  const audioFiles = item.audioFiles ?? 1;
  const progress = (user === 'read' ? MEDIA_PROGRESS : []).find(
    (entry) => entry.libraryItemId === id,
  );
  return {
    ...book,
    lastScan: ADDED,
    scanVersion: SERVER_VERSION,
    libraryFiles: [],
    media: {
      ...book.media,
      libraryItemId: id,
      metadata: {
        ...book.media.metadata,
        authors: author === undefined ? [] : [{ id: author.id, name: author.name }],
        narrators: ['Ray Porter'],
        series:
          series === undefined || item.series === undefined
            ? []
            : [{ id: series.id, name: series.name, sequence: item.series.sequence }],
        publisher: 'Audible Studios',
        description: `<p>${item.title}, read by <b>Ray Porter</b>.</p>`,
        descriptionPlain: `${item.title}, read by Ray Porter.`,
        isbn: null,
        asin: 'B08G9PRS1K',
      },
      audioFiles: Array.from({ length: audioFiles }, (_, index) => ({
        index: index + 1,
        ino: `ino-${String(index)}`,
        metadata: {
          filename: `part-${String(index + 1)}.m4b`,
          ext: '.m4b',
          path: `/audiobooks/${item.title}/part-${String(index + 1)}.m4b`,
          relPath: `part-${String(index + 1)}.m4b`,
          size: 512_000_000,
        },
        format: 'QuickTime / MOV',
        duration: 58_000,
        mimeType: 'audio/mp4',
      })),
      chapters: [
        { id: 0, start: 0, end: 1800, title: 'Chapter 1' },
        { id: 1, start: 1800, end: 4200, title: 'Chapter 2' },
        { id: 2, start: 4200, end: 58_000, title: 'Chapter 3' },
      ],
      tracks: [],
      ebookFile: null,
    },
    userMediaProgress:
      progress === undefined
        ? null
        : { ...progress, mediaItemId: `media-${id}`, mediaItemType: 'book' },
  };
}
