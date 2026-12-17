// SPDX-License-Identifier: AGPL-3.0-or-later
// Demandes de livres du faux BookOrbit (#509), relevées sur BookOrbit 3.12.0
// (`BookRequestItem`, `BookRequestViewCounts`) : file des approbateurs
// (`GET admin/book-requests`, `view-counts`) filtrée par section, état, type
// et recherche, et décisions (`POST admin/book-requests/{id}/approve|reject`)
// qui modifient l'état (remis à zéro par `POST /bookorbit/__reset`).
// Refus de BookOrbit reproduits : demande déjà décidée
// (`BOOK_REQUEST_NOT_PENDING` + `errorMeta`), approbation sans bibliothèque
// (`BOOK_REQUEST_DESTINATION_REQUIRED`), demande inconnue (404).

import { LIBRARIES } from './fixtures';

type Status =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'searching'
  | 'grabbed'
  | 'downloading'
  | 'importing'
  | 'needs_review'
  | 'available'
  | 'failed';

/** Sections de la file (`BOOK_REQUEST_VIEW_STATUSES` de BookOrbit). */
const VIEW_STATUSES: Record<string, readonly Status[]> = {
  needs_action: ['pending', 'approved', 'needs_review', 'failed'],
  in_progress: ['searching', 'grabbed', 'downloading', 'importing'],
  finished: ['available'],
  closed: ['rejected', 'cancelled'],
};

interface Seed {
  id: number;
  user: [number, string, string];
  kind: 'ebook' | 'audiobook';
  status: Status;
  title: string;
  subtitle?: string;
  authors: string[];
  series?: [string, number];
  year?: number;
  language?: string;
  note?: string;
  library?: number;
  decided?: string;
  decisionNote?: string;
  bookId?: number;
  reason?: [string, string];
  download?: { release: string; status: string; progress: number };
  createdAt: string;
}

const ALICE: Seed['user'] = [2, 'alice', 'Alice Martin'];
const BOB: Seed['user'] = [3, 'bob', 'Bob'];

const SEEDS: Seed[] = [
  {
    id: 1,
    user: ALICE,
    kind: 'ebook',
    status: 'pending',
    title: 'Dune',
    subtitle: 'Book One',
    authors: ['Frank Herbert'],
    series: ['Dune', 1],
    year: 1965,
    language: 'en',
    note: 'Version française si possible',
    createdAt: '2026-12-13T09:12:40.000Z',
  },
  {
    id: 2,
    user: ALICE,
    kind: 'audiobook',
    status: 'pending',
    title: 'Project Hail Mary',
    authors: ['Andy Weir'],
    year: 2021,
    language: 'en',
    library: 2,
    createdAt: '2026-12-13T10:02:11.000Z',
  },
  {
    id: 3,
    user: BOB,
    kind: 'ebook',
    status: 'pending',
    title: 'Le Petit Prince',
    authors: ['Antoine de Saint-Exupéry'],
    year: 1943,
    language: 'fr',
    library: 1,
    createdAt: '2026-12-13T11:30:05.000Z',
  },
  {
    id: 4,
    user: BOB,
    kind: 'ebook',
    status: 'failed',
    title: 'Neuromancer',
    authors: ['William Gibson'],
    year: 1984,
    library: 1,
    decided: '2026-12-12T08:00:00.000Z',
    reason: ['NO_INDEXERS', 'No indexer is configured'],
    createdAt: '2026-12-11T18:45:00.000Z',
  },
  {
    id: 5,
    user: ALICE,
    kind: 'ebook',
    status: 'downloading',
    title: 'Foundation',
    authors: ['Isaac Asimov'],
    series: ['Foundation', 1],
    year: 1951,
    library: 1,
    decided: '2026-12-12T09:00:00.000Z',
    download: {
      release: 'Isaac Asimov - Foundation (1951) [EPUB]',
      status: 'downloading',
      progress: 42,
    },
    createdAt: '2026-12-12T07:20:00.000Z',
  },
  {
    id: 6,
    user: BOB,
    kind: 'ebook',
    status: 'available',
    title: 'Pride and Prejudice',
    authors: ['Jane Austen'],
    year: 1813,
    library: 1,
    decided: '2026-12-10T10:00:00.000Z',
    bookId: 5,
    createdAt: '2026-12-10T09:00:00.000Z',
  },
  {
    id: 7,
    user: BOB,
    kind: 'audiobook',
    status: 'rejected',
    title: 'The Hobbit',
    authors: ['J. R. R. Tolkien'],
    library: 2,
    decided: '2026-12-09T15:00:00.000Z',
    decisionNote: 'Déjà dans la bibliothèque',
    createdAt: '2026-12-09T14:00:00.000Z',
  },
];

type Item = ReturnType<typeof itemOf>;

const libraryName = (id: number | null) =>
  id === null ? null : (LIBRARIES.find((library) => library.id === id)?.name ?? null);

function itemOf(seed: Seed) {
  const [userId, username, name] = seed.user;
  const library = seed.library ?? null;
  return {
    id: seed.id,
    userId,
    requesterUsername: username,
    requesterName: name,
    mediaKind: seed.kind,
    status: seed.status,
    title: seed.title,
    subtitle: seed.subtitle ?? null,
    authors: seed.authors,
    seriesName: seed.series?.[0] ?? null,
    seriesIndex: seed.series?.[1] ?? null,
    isbn10: null,
    isbn13: null,
    publishedYear: seed.year ?? null,
    language: seed.language ?? null,
    // Adresse d'un fournisseur externe : jamais relayée par Hubarr.
    coverUrl: `https://covers.example.test/${String(seed.id)}.jpg`,
    providerKey: null,
    providerId: null,
    metadataSources: [],
    preferredFormats: [],
    note: seed.note ?? null,
    targetLibraryId: library,
    targetLibraryName: libraryName(library),
    targetFolderId: null,
    decidedByUserId: seed.decided === undefined ? null : 1,
    decidedByUsername: seed.decided === undefined ? null : 'reader',
    decidedByName: seed.decided === undefined ? null : 'Reader',
    decidedAt: seed.decided ?? null,
    decisionNote: seed.decisionNote ?? null,
    matchedBookId: seed.bookId ?? null,
    bookDockFileId: null,
    selfServe: false,
    fulfillerUserId: null,
    statusReason: seed.reason?.[1] ?? null,
    failureCode: seed.reason?.[0] ?? null,
    failureMeta: null,
    subscribers: [],
    download:
      seed.download === undefined
        ? null
        : {
            id: seed.id * 10,
            requestId: seed.id,
            downloadClientId: 1,
            downloadClientName: 'qBittorrent',
            downloadClientColor: null,
            alwaysDeletesRemote: false,
            source: 'magnet',
            indexerId: 1,
            indexerName: 'Prowlarr',
            indexerColor: null,
            automated: true,
            releaseTitle: seed.download.release,
            releaseSizeBytes: 2_400_000,
            clientKey: `hash${String(seed.id)}`,
            status: seed.download.status,
            progressPercent: seed.download.progress,
            downloadedBytes: Math.round((2_400_000 * seed.download.progress) / 100),
            totalBytes: 2_400_000,
            errorMessage: null,
            grabbedAt: seed.decided ?? null,
            completedAt: null,
            importedAt: null,
            releaseUnits: null,
            createdAt: seed.decided ?? seed.createdAt,
          },
    dismissed: false,
    companionRequestId: null,
    targetBookId: null,
    createdAt: seed.createdAt,
    updatedAt: seed.decided ?? seed.createdAt,
  };
}

let requests: Item[] = SEEDS.map(itemOf);

export function resetRequests(): void {
  requests = SEEDS.map(itemOf);
}

export interface RequestListParams {
  view?: string;
  status?: string;
  mediaKind?: string;
  q?: string;
  sortBy?: string;
  sortDir?: string;
  page?: string;
  limit?: string;
}

function matching(params: RequestListParams, withView: boolean): Item[] {
  const needle = (params.q ?? '').trim().toLowerCase();
  const statuses = withView && params.view !== undefined ? VIEW_STATUSES[params.view] : undefined;
  return requests.filter(
    (item) =>
      (statuses === undefined || statuses.includes(item.status)) &&
      (params.status === undefined || item.status === params.status) &&
      (params.mediaKind === undefined || item.mediaKind === params.mediaKind) &&
      (needle === '' || `${item.title} ${item.authors.join(' ')}`.toLowerCase().includes(needle)),
  );
}

/** `GET admin/book-requests` : `{ items, total }`, trié par date de demande. */
export function listRequests(params: RequestListParams) {
  const direction = params.sortDir === 'asc' ? 1 : -1;
  const rows = matching(params, true).sort(
    (a, b) => direction * a.createdAt.localeCompare(b.createdAt),
  );
  const limit = Math.min(100, Math.max(1, Number(params.limit ?? 20) || 20));
  const page = Math.max(1, Number(params.page ?? 1) || 1);
  return { items: rows.slice((page - 1) * limit, page * limit), total: rows.length };
}

/** `GET admin/book-requests/view-counts` : demandes de chaque section. */
export function requestCounts(params: RequestListParams) {
  const rows = matching(params, false);
  const count = (view: string) =>
    rows.filter((item) => VIEW_STATUSES[view]?.includes(item.status)).length;
  return {
    active: rows.length,
    needs_action: count('needs_action'),
    in_progress: count('in_progress'),
    finished: count('finished'),
    closed: count('closed'),
    hidden: 0,
    awaitingManualPick: 0,
  };
}

export type DecisionResult =
  | { ok: true; item: Item }
  | { ok: false; status: number; message: string; errorCode?: string; errorMeta?: unknown };

/** Approbation ou refus d'une demande en attente, comme `BookRequestService`. */
export function decide(
  id: number,
  action: 'approve' | 'reject',
  body: { decisionNote?: unknown; targetLibraryId?: unknown },
): DecisionResult {
  const item = requests.find((entry) => entry.id === id);
  if (item === undefined) return { ok: false, status: 404, message: 'Book request not found' };
  if (item.status !== 'pending') {
    return {
      ok: false,
      status: 400,
      message: `Only a pending request can be ${action === 'approve' ? 'approved' : 'rejected'}; this one is ${item.status}`,
      errorCode: 'BOOK_REQUEST_NOT_PENDING',
      errorMeta: { action, status: item.status },
    };
  }
  const note = typeof body.decisionNote === 'string' ? body.decisionNote : null;
  if (action === 'approve') {
    const library =
      typeof body.targetLibraryId === 'number' ? body.targetLibraryId : item.targetLibraryId;
    if (library === null) {
      return {
        ok: false,
        status: 400,
        message: 'Pick a destination library before approving this request',
        errorCode: 'BOOK_REQUEST_DESTINATION_REQUIRED',
      };
    }
    item.targetLibraryId = library;
    item.targetLibraryName = libraryName(library);
  }
  const now = new Date().toISOString();
  item.status = action === 'approve' ? 'approved' : 'rejected';
  item.decidedByUserId = 1;
  item.decidedByUsername = 'reader';
  item.decidedByName = 'Reader';
  item.decidedAt = now;
  item.decisionNote = note;
  item.updatedAt = now;
  return { ok: true, item };
}
