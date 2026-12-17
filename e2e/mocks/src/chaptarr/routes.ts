// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux Chaptarr (API native v1, lot 36) monté sous `/chaptarr` : de quoi
// parcourir la page Livres (bibliothèque de livres et de livres audio,
// auteurs, séries (#500), fiches, suivi, recherche, ajout, suppression, file
// d'attente, sorties), le calendrier commun, les téléchargements bloqués (`POST
// /__stall`) et les fichiers orphelins (explorateur, `files.ts`, lot 36c),
// les imports (lot 36d : téléchargements non importés, `POST /__unimported`,
// aperçu et commande `ManualImport`), l'administrer (`admin.ts`, lot 36b) et
// le sonder (statut, santé, versions).
// État en mémoire, réinitialisé par `POST /__reset`. Clé d'API exigée
// (`X-Api-Key`).
//
// Comportements simulés : l'ajout répond selon le titre (`LOOKUP_BOOKS` :
// 200, 202 en attente, 409 ambigu, 422 refusé) ; l'ajout d'un nouvel auteur
// importe ses autres livres non suivis et ignore `monitored` du livre (#502) ;
// une recherche dont le terme contient « panne » répond 503 (serveur de
// métadonnées indisponible) ; une
// recherche de livre place les livres suivis sans fichier dans la file ; les
// commandes se terminent aussitôt.

import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { requestedPath } from '../media-files';
import { chaptarrAdmin } from './admin';
import { UNKNOWN_AUTHOR, UNTRACKED_BOOK, bookFilesystem } from './files';
import {
  LOOKUP_BOOKS,
  SERIES,
  seedLibrary,
  type MockAuthor,
  type MockBook,
  type MockBookFile,
  type MockMediaType,
  type MockSeries,
} from './fixtures';

export const CHAPTARR_API_KEY = 'e2e-chaptarr-key';

/** Image PNG 1 × 1 (gris) servie pour toutes les couvertures et portraits. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaGj4DwAEhgJ/0wZ2NwAAAABJRU5ErkJggg==',
  'base64',
);

interface QueueRecord {
  id: number;
  authorId: number;
  bookId: number;
  title: string;
  size: number;
  sizeleft: number;
  status: string;
  trackedDownloadStatus: string;
  trackedDownloadState: string;
  awaitingImportConfirmation: boolean;
  quality: { quality: { id: number; name: string } };
  protocol: string;
  downloadClient: string;
  downloadId: string;
  timeleft: string;
  statusMessages: { title: string; messages: string[] }[];
}

interface State {
  authors: MockAuthor[];
  books: MockBook[];
  files: MockBookFile[];
  queue: QueueRecord[];
  commands: Map<number, Record<string, unknown>>;
  nextId: number;
  /** Téléchargements non importés (lot 36d) : livre du grab et aperçu de l'import manuel. */
  unimported: Map<string, { grabBookId: number; files: Record<string, unknown>[] }>;
  /** Date d'import des fichiers de livres (résumé de la semaine, lot 39), par fichier. */
  importDates: Map<number, string>;
}

function initialState(): State {
  const { authors, books, files } = seedLibrary();
  // Premier fichier de livre importé hier.
  const importDates = new Map(
    files.slice(0, 1).map((file) => [file.id, new Date(Date.now() - 86_400_000).toISOString()]),
  );
  return {
    importDates,
    authors,
    books,
    files,
    queue: [
      {
        id: 1,
        authorId: 2,
        bookId: 21,
        title: 'Bastien.Ardoise-Orbite.Basse-EPUB',
        size: 3_000_000,
        sizeleft: 1_000_000,
        status: 'downloading',
        trackedDownloadStatus: 'ok',
        trackedDownloadState: 'downloading',
        awaitingImportConfirmation: false,
        quality: { quality: { id: 3, name: 'EPUB' } },
        protocol: 'torrent',
        downloadClient: 'qBittorrent',
        downloadId: 'HASHORBITE',
        timeleft: '00:02:00',
        statusMessages: [],
      },
      {
        id: 2,
        authorId: 1,
        bookId: 13,
        title: 'Adele.Marronnier-Le.Phare.des.Brumes-EPUB',
        size: 2_000_000,
        sizeleft: 0,
        status: 'completed',
        trackedDownloadStatus: 'ok',
        trackedDownloadState: 'importPending',
        awaitingImportConfirmation: true,
        quality: { quality: { id: 3, name: 'EPUB' } },
        protocol: 'torrent',
        downloadClient: 'qBittorrent',
        downloadId: 'HASHPHARE',
        timeleft: '00:00:00',
        statusMessages: [],
      },
    ],
    commands: new Map(),
    nextId: 10_000,
    unimported: new Map(),
  };
}

function paged<T>(records: T[], request: FastifyRequest) {
  const query = request.query as { page?: string; pageSize?: string };
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.max(1, Number(query.pageSize ?? 10));
  return {
    page,
    pageSize,
    totalRecords: records.length,
    records: records.slice((page - 1) * pageSize, page * pageSize),
  };
}

const ids = (value: unknown): number[] =>
  (Array.isArray(value) ? value : [value]).map(Number).filter((id) => id > 0);

const mediaTypeOf = (value: unknown): MockMediaType | null =>
  value === 'ebook' || value === 'audiobook' ? value : null;

export const chaptarrMock: FastifyPluginAsync = async (app) => {
  let state = initialState();
  const admin = chaptarrAdmin(app);

  app.addHook('onRequest', async (request, reply) => {
    if (/\/__(reset|stall|unimported)$/.test(request.url)) return;
    const query = request.query as { apikey?: string } | undefined;
    if (request.headers['x-api-key'] !== CHAPTARR_API_KEY && query?.apikey !== CHAPTARR_API_KEY) {
      await reply.code(401).send({ message: 'Unauthorized' });
    }
  });

  app.post('/__reset', async () => {
    state = initialState();
    admin.reset();
    return { ok: true };
  });
  // Scénario « bloqué » (lot 36c) : le premier élément de la file passe en
  // avertissement pendant le téléchargement.
  app.post('/__stall', async () => {
    const first = state.queue[0];
    if (first !== undefined) {
      first.trackedDownloadStatus = 'warning';
      first.statusMessages = [
        { title: first.title, messages: ['Aucune source disponible depuis 2 heures'] },
      ];
    }
    return { ok: true };
  });

  const notFound = { message: 'NotFound' };
  const nextId = () => (state.nextId += 1);
  const findAuthor = (id: unknown) => state.authors.find((author) => author.id === Number(id));
  const findBook = (id: unknown) => state.books.find((book) => book.id === Number(id));

  const bookStats = (book: MockBook) => {
    const files = state.files.filter((file) => file.bookId === book.id);
    return {
      bookFileCount: files.length,
      bookCount: 1,
      availableBookCount: files.length > 0 ? 1 : 0,
      totalBookCount: 1,
      sizeOnDisk: files.reduce((sum, file) => sum + file.size, 0),
      percentOfBooks: files.length > 0 ? 100 : 0,
    };
  };

  const authorRef = (author: MockAuthor | undefined) =>
    author
      ? { id: author.id, authorName: author.authorName, foreignAuthorId: author.foreignAuthorId }
      : null;

  const bookResource = (book: MockBook, includeAuthor = false) => ({
    ...book,
    disambiguation: '',
    titleSlug: book.foreignBookId,
    anyEditionOk: true,
    ebookMonitored: book.mediaType === 'ebook' ? book.monitored : null,
    audiobookMonitored: book.mediaType === 'audiobook' ? book.monitored : null,
    images: [{ coverType: 'cover', url: `/MediaCover/Books/${book.id}/cover.jpg?lastWrite=1` }],
    links: [],
    statistics: bookStats(book),
    grabbed: state.queue.some((item) => item.bookId === book.id),
    hasFiles: state.files.some((file) => file.bookId === book.id),
    ...(includeAuthor ? { author: authorRef(findAuthor(book.authorId)) } : {}),
  });

  const authorResource = (author: MockAuthor) => {
    const books = state.books.filter((book) => book.authorId === author.id);
    const stats = books.map(bookStats);
    return {
      ...author,
      ended: author.status === 'ended',
      cleanName: author.sortName.replace(/\s+/g, ''),
      monitored: author.ebookMonitored === true || author.audiobookMonitored === true,
      images: [
        // Chaptarr renvoie l'image d'auteur avec sa taille dans le nom (#499).
        {
          coverType: 'poster',
          url: `/MediaCover/Authors/${author.id}/poster-250.jpg?lastWrite=1`,
        },
      ],
      links: [
        { name: 'Hardcover', url: `https://hardcover.app/authors/${author.foreignAuthorId}` },
      ],
      statistics: {
        bookCount: books.length,
        bookFileCount: stats.reduce((sum, stat) => sum + stat.bookFileCount, 0),
        availableBookCount: stats.reduce((sum, stat) => sum + stat.availableBookCount, 0),
        totalBookCount: books.length,
        sizeOnDisk: stats.reduce((sum, stat) => sum + stat.sizeOnDisk, 0),
      },
    };
  };

  /** Place les livres suivis sans fichier (et absents de la file) dans la file d'attente. */
  const enqueue = (books: MockBook[]): number => {
    let count = 0;
    for (const book of books) {
      if (!book.monitored) continue;
      if (state.files.some((file) => file.bookId === book.id)) continue;
      if (state.queue.some((item) => item.bookId === book.id)) continue;
      state.queue.push({
        id: nextId(),
        authorId: book.authorId,
        bookId: book.id,
        title: `${book.title.replace(/\s+/g, '.')}-${book.mediaType === 'ebook' ? 'EPUB' : 'M4B'}`,
        size: 5_000_000,
        sizeleft: 5_000_000,
        status: 'queued',
        trackedDownloadStatus: 'ok',
        trackedDownloadState: 'downloading',
        awaitingImportConfirmation: false,
        quality: { quality: { id: 3, name: book.mediaType === 'ebook' ? 'EPUB' : 'M4B' } },
        protocol: 'torrent',
        downloadClient: 'qBittorrent',
        downloadId: `HASH${String(book.id)}`,
        timeleft: '00:10:00',
        statusMessages: [],
      });
      count += 1;
    }
    return count;
  };

  /** Livres de la bibliothèque d'une série (`<titre> #<position>`, même format), avec leur position. */
  const seriesBooks = (series: MockSeries) =>
    state.books.flatMap((book) => {
      const match = /^(.*) #(\S+)$/.exec(book.seriesTitle);
      return match?.[1] === series.title && book.mediaType === series.mediaType
        ? [{ book, position: match[2] ?? '' }]
        : [];
    });

  const seriesResource = (series: MockSeries) => {
    const members = seriesBooks(series);
    const lookup = LOOKUP_BOOKS.filter((entry) =>
      entry.seriesTitle.startsWith(`${series.title} #`),
    );
    return {
      ...series,
      titleSlug: series.foreignSeriesId,
      localSeriesId: `local-${String(series.id)}`,
      narrator: series.mediaType === 'audiobook' ? 'Jeanne Lecteur' : null,
      images: [],
      links: members.map(({ book, position }, index) => ({
        id: series.id * 100 + index,
        seriesId: series.id,
        bookId: book.id,
        position,
        seriesPosition: Number.parseInt(position, 10) || 0,
        positionOrder: Number(position) || 0,
      })),
      // Titres de la série connus du fournisseur, présents ou non.
      books: [
        ...members.map(({ book, position }) => ({
          title: book.title,
          foreignBookId: book.foreignBookId,
          authorName: findAuthor(book.authorId)?.authorName ?? null,
          position,
          releaseDate: book.releaseDate,
          images: [],
        })),
        ...lookup.map((entry) => ({
          title: entry.title,
          foreignBookId: entry.foreignBookId,
          authorName: entry.authorName,
          position: entry.seriesTitle.split('#')[1] ?? null,
          releaseDate: entry.releaseDate,
          images: [],
        })),
      ],
    };
  };

  // ── Système ───────────────────────────────────────────────────────────────
  app.get('/api/v1/system/status', async () => ({
    appName: 'Chaptarr',
    instanceName: 'Chaptarr',
    version: '0.9.1000',
    osName: 'ubuntu',
    isDocker: true,
    startTime: new Date(Date.now() - 3_600_000).toISOString(),
    urlBase: '',
  }));
  app.get('/api/v1/health', async () => []);
  app.get('/api/v1/update', async () => [
    { version: '0.9.1000', installed: true, installable: false, latest: true },
  ]);

  // ── Auteurs ───────────────────────────────────────────────────────────────
  app.get('/api/v1/author', async () => state.authors.map(authorResource));
  app.get('/api/v1/author/:id', async (request, reply) => {
    const author = findAuthor((request.params as { id: string }).id);
    return author ? authorResource(author) : reply.code(404).send(notFound);
  });
  app.put('/api/v1/author/:id/monitor/:mediaType', async (request, reply) => {
    const params = request.params as { id: string; mediaType: string };
    const author = findAuthor(params.id);
    const mediaType = mediaTypeOf(params.mediaType);
    if (!author || mediaType === null) return reply.code(404).send(notFound);
    const monitored = (request.body as { monitored?: boolean }).monitored ?? false;
    if (mediaType === 'ebook') author.ebookMonitored = monitored;
    else author.audiobookMonitored = monitored;
    return {};
  });
  app.delete('/api/v1/author/:id', async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    if (!findAuthor(id)) return reply.code(404).send(notFound);
    state.authors = state.authors.filter((author) => author.id !== id);
    const bookIds = state.books.filter((book) => book.authorId === id).map((book) => book.id);
    state.books = state.books.filter((book) => book.authorId !== id);
    state.files = state.files.filter((file) => !bookIds.includes(file.bookId));
    state.queue = state.queue.filter((item) => item.authorId !== id);
    return {};
  });

  // ── Séries (#500) ─────────────────────────────────────────────────────────
  // Comme Readarr : séries d'un auteur seulement (celles de ses livres) ; sans
  // `authorId`, liste vide.
  app.get('/api/v1/series', async (request) => {
    const authorId = Number((request.query as { authorId?: string }).authorId ?? 0);
    return SERIES.filter((series) =>
      seriesBooks(series).some(({ book }) => book.authorId === authorId),
    ).map(seriesResource);
  });
  app.get('/api/v1/series/:id', async (request, reply) => {
    const series = SERIES.find((item) => item.id === Number((request.params as { id: string }).id));
    return series ? seriesResource(series) : reply.code(404).send(notFound);
  });

  // ── Livres ────────────────────────────────────────────────────────────────
  app.get('/api/v1/book', async (request) => {
    const authorId = Number((request.query as { authorId?: string }).authorId ?? 0);
    return state.books
      .filter((book) => authorId === 0 || book.authorId === authorId)
      .map((book) => bookResource(book));
  });
  app.get('/api/v1/book/lookup', async (request, reply) => {
    const query = request.query as { term?: string; mediaType?: string };
    const term = (query.term ?? '').toLowerCase();
    if (term.includes('panne')) {
      return reply
        .code(503)
        .send({ error: 'MetadataUnavailable', message: 'Metadata server unavailable' });
    }
    const mediaType = mediaTypeOf(query.mediaType);
    const local = state.books
      .filter(
        (book) =>
          (mediaType === null || book.mediaType === mediaType) &&
          (book.title.toLowerCase().includes(term) || book.foreignBookId === term),
      )
      .map((book) => bookResource(book, true));
    // Chaque mot du terme dans le titre ou l'auteur (Audible cherche « titre auteur »).
    const words = term.split(/\s+/).filter((word) => word !== '');
    const remote = LOOKUP_BOOKS.filter((entry) => {
      const haystack = `${entry.title} ${entry.authorName}`.toLowerCase();
      return entry.foreignBookId === term || words.every((word) => haystack.includes(word));
    }).map((entry) => ({
      id: 0,
      title: entry.title,
      foreignBookId: entry.foreignBookId,
      seriesTitle: entry.seriesTitle,
      releaseDate: entry.releaseDate,
      pageCount: entry.pageCount,
      overview: entry.overview,
      author: { authorName: entry.authorName, foreignAuthorId: entry.foreignAuthorId },
    }));
    return [...remote, ...local];
  });
  app.get('/api/v1/book/:id', async (request, reply) => {
    const book = findBook((request.params as { id: string }).id);
    return book ? bookResource(book, true) : reply.code(404).send(notFound);
  });
  app.put('/api/v1/book/monitor', async (request) => {
    const body = request.body as { bookIds?: number[]; monitored?: boolean };
    for (const book of state.books) {
      if (body.bookIds?.includes(book.id)) book.monitored = body.monitored ?? book.monitored;
    }
    return {};
  });
  app.delete('/api/v1/book/:id', async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    if (!findBook(id)) return reply.code(404).send(notFound);
    state.books = state.books.filter((book) => book.id !== id);
    state.files = state.files.filter((file) => file.bookId !== id);
    state.queue = state.queue.filter((item) => item.bookId !== id);
    return {};
  });
  app.post('/api/v1/book', async (request, reply) => {
    const mediaType = mediaTypeOf((request.query as { mediaType?: string }).mediaType);
    const body = request.body as {
      foreignBookId?: string;
      monitored?: boolean;
      author?: { foreignAuthorId?: string; rootFolderPath?: string };
    };
    if (mediaType === null) {
      return reply.code(400).send({ error: 'MediaTypeRequired', message: 'mediaType is required' });
    }
    const entry = LOOKUP_BOOKS.find((candidate) => candidate.foreignBookId === body.foreignBookId);
    if (!entry)
      return reply.code(400).send({ error: 'InvalidProviderId', message: 'Unknown book' });
    if (entry.outcome === 'pending') {
      return reply
        .code(202)
        .send({ pendingId: 42, message: 'Metadata for this book is still being prepared' });
    }
    if (entry.outcome === 'refused') {
      return reply
        .code(422)
        .send({ error: 'MetadataRefused', message: 'This work cannot be imported (omnibus)' });
    }
    if (entry.outcome === 'ambiguous') {
      return reply.code(409).send({
        error: 'ProviderAmbiguity',
        message: 'Several local copies match this provider id',
        entityType: 'book',
        field: 'foreignBookId',
        providerId: entry.foreignBookId,
        mediaType,
        candidates: [
          {
            id: 11,
            entityType: 'book',
            title: 'Les Marées de septembre',
            authorName: 'Adèle Marronnier',
            mediaType: 'ebook',
            narrator: null,
            monitored: true,
            hasFiles: true,
          },
          {
            id: 12,
            entityType: 'book',
            title: 'Les Marées de septembre',
            authorName: 'Adèle Marronnier',
            mediaType: 'audiobook',
            narrator: 'Jeanne Lecteur',
            monitored: true,
            hasFiles: true,
          },
        ],
      });
    }
    let author = state.authors.find((row) => row.foreignAuthorId === entry.foreignAuthorId);
    const newAuthor = !author;
    if (!author) {
      author = {
        id: nextId(),
        authorName: entry.authorName,
        sortName: entry.authorName.toLowerCase(),
        foreignAuthorId: entry.foreignAuthorId,
        disambiguation: '',
        status: 'continuing',
        overview: '',
        genres: [],
        path: `${body.author?.rootFolderPath ?? '/books'}/${entry.authorName}`,
        ebookMonitored: mediaType === 'ebook' ? true : null,
        audiobookMonitored: mediaType === 'audiobook' ? true : null,
        added: new Date().toISOString(),
      };
      state.authors.push(author);
    }
    const authorId = author.id;
    const create = (source: (typeof LOOKUP_BOOKS)[number], monitored: boolean): MockBook => ({
      id: nextId(),
      authorId,
      title: source.title,
      foreignBookId: source.foreignBookId,
      seriesTitle: source.seriesTitle,
      mediaType,
      monitored,
      releaseDate: source.releaseDate,
      pageCount: source.pageCount,
      durationMinutes: mediaType === 'audiobook' ? 300 : null,
      narrator: null,
      overview: source.overview,
      genres: [],
      added: new Date().toISOString(),
    });
    // Nouvel auteur : comme Chaptarr, `monitored` du livre est ignoré et les
    // autres livres de l'auteur (la série) sont importés, non suivis (#502).
    const book = create(entry, newAuthor ? false : (body.monitored ?? true));
    state.books.push(book);
    if (newAuthor) {
      for (const sibling of LOOKUP_BOOKS) {
        if (
          sibling.foreignAuthorId === entry.foreignAuthorId &&
          sibling.foreignBookId !== entry.foreignBookId &&
          sibling.outcome === 'ok'
        ) {
          state.books.push(create(sibling, false));
        }
      }
    }
    return bookResource(book, true);
  });
  app.get('/api/v1/bookfile', async (request) => {
    const query = request.query as { bookId?: unknown; authorId?: unknown };
    const bookIds = ids(query.bookId);
    const authorId = Number(query.authorId ?? 0);
    return state.files
      .filter((file) => (authorId > 0 ? file.authorId === authorId : bookIds.includes(file.bookId)))
      .map((file) => ({
        id: file.id,
        authorId: file.authorId,
        bookId: file.bookId,
        path: file.path,
        size: file.size,
        mediaType: file.mediaType,
        narrator: null,
        dateAdded: new Date().toISOString(),
        quality: { quality: { id: 3, name: file.quality }, revision: { version: 1, real: 0 } },
        qualityCutoffNotMet: false,
      }));
  });
  app.get('/api/v1/calendar', async (request) => {
    const query = request.query as { start?: string; end?: string; unmonitored?: string };
    const start = query.start ?? '0000';
    const end = query.end ?? '9999';
    const unmonitored = query.unmonitored === 'true';
    return state.books
      .filter(
        (book) =>
          (unmonitored || book.monitored) && book.releaseDate >= start && book.releaseDate <= end,
      )
      .map((book) => bookResource(book, true));
  });

  // ── Profils, dossiers racine (administration, lot 36b) ────────────────────
  // Routes de `admin.ts`, aussi lues par l'ajout d'un livre (`?mediaType=`).

  // ── Explorateur de fichiers (fichiers orphelins, lot 36c) ─────────────────
  app.get('/api/v1/filesystem', async (request) => {
    const query = request.query as { path?: string; includeFiles?: string };
    return bookFilesystem(state.files, requestedPath(query.path), query.includeFiles === 'true');
  });

  // ── File d'attente ────────────────────────────────────────────────────────
  app.get('/api/v1/queue', async (request) => {
    const query = request.query as { includeAuthor?: string; includeBook?: string };
    const records = state.queue.map((item) => {
      const book = findBook(item.bookId);
      return {
        ...item,
        ...(query.includeAuthor === 'true' ? { author: authorRef(findAuthor(item.authorId)) } : {}),
        ...(query.includeBook === 'true' && book ? { book: bookResource(book) } : {}),
      };
    });
    return paged(records, request);
  });
  app.delete('/api/v1/queue/:id', async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    if (!state.queue.some((item) => item.id === id)) return reply.code(404).send(notFound);
    state.queue = state.queue.filter((item) => item.id !== id);
    return {};
  });

  // ── Import manuel (lot 36d) ───────────────────────────────────────────────
  /** Fichier de l'aperçu : identifié (livre, auteur, édition) si `bookId` est connu. */
  const previewResource = (path: string, bookId: number | null, downloadId: string | null) => {
    const book = bookId === null ? undefined : findBook(bookId);
    const extension = path.slice(path.lastIndexOf('.') + 1).toUpperCase();
    return {
      id: nextId(),
      path,
      name: path.slice(path.lastIndexOf('/') + 1),
      size: 2_000_000,
      author: book === undefined ? null : authorRef(findAuthor(book.authorId)),
      book: book === undefined ? null : bookResource(book),
      editionId: book === undefined ? null : book.id * 10,
      foreignEditionId: book === undefined ? null : `hc-ed:${String(book.id * 10)}`,
      quality: {
        quality: { id: extension === 'MOBI' ? 2 : 3, name: extension },
        revision: { version: 1, real: 0 },
      },
      indexerFlags: 0,
      downloadId,
      rejections: [],
      warnings: [],
      disableReleaseSwitching: false,
    };
  };

  // Scénario « téléchargements non importés » : « Le Phare des brumes » (livre
  // identifié, celui du grab, plus une couverture non identifiée) et un
  // téléchargement d'« Orbite basse » que Chaptarr identifie comme un autre livre.
  app.post('/__unimported', async () => {
    const blocked = (downloadId: string, bookId: number, title: string, message: string) => {
      state.queue.push({
        id: nextId(),
        authorId: findBook(bookId)?.authorId ?? 0,
        bookId,
        title,
        size: 2_000_000,
        sizeleft: 0,
        status: 'completed',
        trackedDownloadStatus: 'warning',
        trackedDownloadState: 'importPending',
        awaitingImportConfirmation: false,
        quality: { quality: { id: 3, name: 'EPUB' } },
        protocol: 'torrent',
        downloadClient: 'qBittorrent',
        downloadId,
        timeleft: '00:00:00',
        statusMessages: [{ title, messages: [message] }],
      });
    };
    const phare = '/downloads/Adele.Marronnier-Le.Phare.des.Brumes-RETAIL';
    blocked(
      'CHAPTARRIMPORT1',
      13,
      'Adele.Marronnier-Le.Phare.des.Brumes-RETAIL',
      'Book match is not close enough',
    );
    state.unimported.set('CHAPTARRIMPORT1', {
      grabBookId: 13,
      files: [
        previewResource(`${phare}/Le Phare des brumes.epub`, 13, 'CHAPTARRIMPORT1'),
        previewResource(`${phare}/cover.jpg`, null, 'CHAPTARRIMPORT1'),
      ],
    });
    blocked(
      'CHAPTARRIMPORT2',
      21,
      'Bastien.Ardoise-Orbite.Basse-RETAIL',
      'Book match is not close enough',
    );
    state.unimported.set('CHAPTARRIMPORT2', {
      grabBookId: 21,
      files: [
        previewResource(
          '/downloads/Bastien.Ardoise-Orbite.Basse-RETAIL/Vesper.epub',
          22,
          'CHAPTARRIMPORT2',
        ),
      ],
    });
    return { ok: true };
  });

  app.get('/api/v1/manualimport', async (request) => {
    const query = request.query as { downloadId?: string; folder?: string };
    if (query.downloadId !== undefined) return state.unimported.get(query.downloadId)?.files ?? [];
    const folder = (query.folder ?? '').replace(/\/+$/, '');
    const tracked = state.files.some((file) => file.path === UNTRACKED_BOOK);
    if (!tracked && UNTRACKED_BOOK.startsWith(`${folder}/`)) {
      return [previewResource(UNTRACKED_BOOK, 11, null)];
    }
    if (folder === UNKNOWN_AUTHOR || folder.startsWith(`${UNKNOWN_AUTHOR}/`)) {
      return [previewResource(`${UNKNOWN_AUTHOR}/Carnet perdu.epub`, null, null)];
    }
    return [];
  });

  // Livres importés depuis une date (résumé de la semaine, lot 39), avec livre et auteur.
  app.get('/api/v1/history/since', async (request) => {
    const { date, eventType } = request.query as { date?: string; eventType?: string };
    const since = Date.parse(date ?? '');
    if (eventType !== undefined && eventType !== 'bookFileImported') return [];
    return state.files.flatMap((file) => {
      const imported = state.importDates.get(file.id);
      const book = state.books.find((item) => item.id === file.bookId);
      const author = state.authors.find((item) => item.id === file.authorId);
      if (imported === undefined || book === undefined || author === undefined) return [];
      if (!Number.isNaN(since) && Date.parse(imported) < since) return [];
      return [
        {
          id: 30_000 + file.id,
          bookId: book.id,
          authorId: author.id,
          eventType: 'bookFileImported',
          date: imported,
          sourceTitle: file.path,
          quality: { quality: { id: 1, name: file.quality } },
          book: bookResource(book),
          author: authorResource(author),
        },
      ];
    });
  });

  app.get('/api/v1/history', async (request) => {
    const downloadId = (request.query as { downloadId?: string }).downloadId ?? '';
    const blocked = state.unimported.get(downloadId);
    return {
      page: 1,
      pageSize: 1_000,
      totalRecords: blocked === undefined ? 0 : 1,
      records:
        blocked === undefined
          ? []
          : [{ id: nextId(), bookId: blocked.grabBookId, eventType: 'grabbed', downloadId }],
    };
  });

  /** Commande `ManualImport` : fichiers suivis, téléchargement retiré de la file. */
  const manualImport = (files: { path?: string; bookId?: number; downloadId?: string }[]) => {
    for (const file of files) {
      const book = findBook(file.bookId);
      if (book !== undefined && typeof file.path === 'string') {
        const extension = file.path.slice(file.path.lastIndexOf('.') + 1).toUpperCase();
        const id = nextId();
        state.importDates.set(id, new Date().toISOString());
        state.files.push({
          id,
          bookId: book.id,
          authorId: book.authorId,
          path: file.path,
          size: 2_000_000,
          quality: extension,
          mediaType: book.mediaType,
        });
      }
      if (file.downloadId) {
        state.unimported.delete(file.downloadId);
        state.queue = state.queue.filter((item) => item.downloadId !== file.downloadId);
      }
    }
  };

  // ── Commandes ─────────────────────────────────────────────────────────────
  app.post('/api/v1/command', async (request) => {
    const body = request.body as { name: string; authorId?: number; bookIds?: number[] };
    let message = 'Completed';
    if (body.name === 'ManualImport') {
      manualImport((body as { files?: Parameters<typeof manualImport>[0] }).files ?? []);
    } else if (body.name === 'BookSearch') {
      const books = state.books.filter((book) => body.bookIds?.includes(book.id));
      message = `Completed. ${String(enqueue(books))} reports downloaded.`;
    } else if (body.name === 'AuthorSearch') {
      const books = state.books.filter((book) => book.authorId === body.authorId);
      message = `Completed. ${String(enqueue(books))} reports downloaded.`;
    }
    const command = {
      id: nextId(),
      name: body.name,
      commandName: body.name,
      status: 'completed',
      result: 'successful',
      message,
      queued: new Date().toISOString(),
      started: new Date().toISOString(),
      ended: new Date().toISOString(),
      body,
    };
    state.commands.set(command.id, command);
    return command;
  });
  app.get('/api/v1/command', async () => []);
  app.get('/api/v1/command/:id', async (request, reply) => {
    const command = state.commands.get(Number((request.params as { id: string }).id));
    return command ?? reply.code(404).send(notFound);
  });

  // ── Images ────────────────────────────────────────────────────────────────
  app.get('/api/v1/mediacover/:kind/:id/:file', async (request, reply) => {
    const { kind, id } = request.params as { kind: string; id: string };
    const exists = kind === 'author' ? findAuthor(id) : kind === 'book' ? findBook(id) : undefined;
    if (!exists) return reply.code(404).send(notFound);
    return reply.type('image/png').send(PIXEL);
  });
};
