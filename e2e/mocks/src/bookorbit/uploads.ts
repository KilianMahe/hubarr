// SPDX-License-Identifier: AGPL-3.0-or-later
// API d'upload du faux BookOrbit (#511), relevée sur BookOrbit 3.12.0 :
// `GET uploads/capabilities`, sessions (`POST uploads`, morceaux en multipart
// avec `Upload-Offset` et `Upload-Checksum`, `complete`, `GET`, `DELETE`).
//
// - envoi permis à une clé en écriture portant `library_upload` (ou `*`) ;
//   sinon 403 « Library upload permission is required » (sans `errorCode`) ;
// - session par fichier, rendue telle quelle pour la même clé d'idempotence ;
//   position attendue sinon 409 `UPLOAD_OFFSET_MISMATCH`, empreinte fausse
//   400 `UPLOAD_CHECKSUM_MISMATCH`, format refusé 400 `UPLOAD_FORMAT_UNSUPPORTED` ;
// - `complete` : 202, `processing`, puis `completed` au `GET` suivant. Le
//   premier fichier crée un livre (renommé `Livre importé <id>.<ext>`, comme le
//   modèle de nommage de BookOrbit renomme d'après le titre), les suivants
//   (`existing_book`) s'y ajoutent sous leur nom ; le même fichier renvoyé dans
//   la même bibliothèque échoue (`UPLOAD_DESTINATION_CONFLICT`) ;
// - livre importé : `GET books/{id}` (fichiers dans l'ordre naturel des noms)
//   et `PATCH books/{id}/metadata` (`audibleId`, `seriesName`, `seriesIndex`,
//   permission `library_edit_metadata`).

import { createHash, randomUUID } from 'node:crypto';
import { LIBRARIES } from './fixtures';

export const UPLOAD_CHUNK_SIZE = 16 * 1024 * 1024;
export const UPLOAD_FORMATS = [
  'epub',
  'kepub',
  'pdf',
  'djvu',
  'mobi',
  'azw',
  'azw3',
  'cbz',
  'cbr',
  'cb7',
  'fb2',
  'm4b',
  'm4a',
  'mp3',
  'opus',
  'ogg',
  'flac',
];
/** Dossier unique de chaque bibliothèque (`folders` des capacités). */
export const folderOf = (libraryId: number) => libraryId * 10;

type Target =
  | { kind: 'library'; libraryId: number; folderId: number }
  | { kind: 'existing_book'; bookId: number };

interface Session {
  id: string;
  filename: string;
  sizeBytes: number;
  receivedBytes: number;
  idempotencyKey: string;
  target: Target;
  sha256: string | null;
  hash: ReturnType<typeof createHash>;
  status: 'receiving' | 'processing' | 'completed' | 'failed' | 'cancelled';
  bookId: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

interface UploadedBook {
  id: number;
  libraryId: number;
  /** Nom et taille du fichier qui a créé le livre (doublon : même fichier, même bibliothèque). */
  source: { filename: string; sizeBytes: number };
  files: { filename: string; sizeBytes: number }[];
  audibleId: string | null;
  seriesName: string | null;
  seriesIndex: string | null;
}

const FIRST_BOOK_ID = 900;
let sessions = new Map<string, Session>();
let books = new Map<number, UploadedBook>();

export function resetUploads(): void {
  sessions = new Map();
  books = new Map();
}

/** Livres créés par l'upload (lus par les tests E2E). */
export function uploadedBooks(): UploadedBook[] {
  return [...books.values()];
}

export function canUpload(permissions: readonly string[]): boolean {
  return permissions.includes('*') || permissions.includes('library_upload');
}

export function capabilities(allowed: boolean) {
  return {
    maxFileSizeBytes: 4 * 1024 * 1024 * 1024,
    chunkSizeBytes: UPLOAD_CHUNK_SIZE,
    supportedFormats: UPLOAD_FORMATS,
    canUploadToLibrary: allowed,
    canUseBookDock: false,
    libraries: allowed
      ? LIBRARIES.map((library) => ({
          id: library.id,
          name: library.name,
          allowedFormats: [],
          organizationMode: library.organizationMode,
          folders: [{ id: folderOf(library.id), name: library.name.toLowerCase() }],
        }))
      : [],
  };
}

function view(session: Session) {
  return {
    id: session.id,
    filename: session.filename,
    sizeBytes: session.sizeBytes,
    receivedBytes: session.receivedBytes,
    chunkSizeBytes: UPLOAD_CHUNK_SIZE,
    status: session.status,
    target: session.target,
    errorCode: session.errorCode,
    errorMessage: session.errorMessage,
    bookId: session.bookId,
    bookDockFileId: null,
    expiresAt: new Date(Date.parse(session.createdAt) + 7 * 86_400_000).toISOString(),
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    completedAt: session.status === 'completed' ? session.updatedAt : null,
  };
}

export type UploadResult =
  | { ok: true; status: number; body: unknown }
  | { ok: false; status: number; message: string | string[]; errorCode?: string };

const fail = (status: number, message: string | string[], errorCode?: string): UploadResult => ({
  ok: false,
  status,
  message,
  ...(errorCode === undefined ? {} : { errorCode }),
});

const extension = (name: string) => /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';

export function createSession(body: unknown): UploadResult {
  const input = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const filename = typeof input.filename === 'string' ? input.filename : '';
  const sizeBytes = Number(input.sizeBytes);
  const idempotencyKey = typeof input.idempotencyKey === 'string' ? input.idempotencyKey : '';
  const target = input.target as Target | undefined;
  if (
    filename === '' ||
    !Number.isInteger(sizeBytes) ||
    sizeBytes < 1 ||
    !/^[A-Za-z0-9._:-]{8,100}$/.test(idempotencyKey) ||
    target === undefined
  ) {
    return fail(400, ['filename, sizeBytes, idempotencyKey and target are required']);
  }
  if (!UPLOAD_FORMATS.includes(extension(filename))) {
    return fail(
      400,
      `Unsupported file type .${extension(filename)}. Allowed types: ${UPLOAD_FORMATS.join(', ')}`,
      'UPLOAD_FORMAT_UNSUPPORTED',
    );
  }
  if (target.kind === 'library') {
    const library = LIBRARIES.find((item) => item.id === target.libraryId);
    if (library === undefined || target.folderId !== folderOf(library.id)) {
      return fail(404, 'Library not found');
    }
  } else if (!books.has(target.bookId)) {
    return fail(404, `Book ${String(target.bookId)} not found`);
  }
  const existing = [...sessions.values()].find((item) => item.idempotencyKey === idempotencyKey);
  if (existing !== undefined) {
    return existing.filename === filename && existing.sizeBytes === sizeBytes
      ? { ok: true, status: 201, body: view(existing) }
      : fail(
          409,
          'Idempotency key is already used by a different upload',
          'UPLOAD_SESSION_STATE_INVALID',
        );
  }
  const now = new Date().toISOString();
  const session: Session = {
    id: randomUUID(),
    filename,
    sizeBytes,
    receivedBytes: 0,
    idempotencyKey,
    target,
    sha256: typeof input.sha256 === 'string' ? input.sha256.toLowerCase() : null,
    hash: createHash('sha256'),
    status: 'receiving',
    bookId: null,
    errorCode: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
  };
  sessions.set(session.id, session);
  return { ok: true, status: 201, body: view(session) };
}

/** Contenu du premier fichier d'un corps multipart (BookOrbit ne regarde pas le nom du champ). */
export function multipartFile(body: Buffer, contentType: string): Buffer | null {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType);
  const mark = boundary?.[1] ?? boundary?.[2];
  if (mark === undefined) return null;
  const start = body.indexOf('\r\n\r\n', body.indexOf(`--${mark}`));
  if (start < 0) return null;
  const end = body.indexOf(`\r\n--${mark}`, start + 4);
  return end < 0 ? null : body.subarray(start + 4, end);
}

export function appendChunk(
  id: string,
  headers: { offset?: string; checksum?: string },
  chunk: Buffer | null,
): UploadResult {
  const session = sessions.get(id);
  if (session === undefined) return fail(404, 'Upload session not found');
  if (session.status !== 'receiving') {
    return fail(409, 'Upload session is not receiving', 'UPLOAD_SESSION_STATE_INVALID');
  }
  if (chunk === null) return fail(400, 'No chunk provided');
  if (headers.offset === undefined || !/^\d+$/.test(headers.offset)) {
    return fail(400, 'Upload-Offset must be a non-negative integer');
  }
  const offset = Number(headers.offset);
  if (offset !== session.receivedBytes) {
    return fail(
      409,
      `Expected upload offset ${String(session.receivedBytes)}, received ${String(offset)}`,
      'UPLOAD_OFFSET_MISMATCH',
    );
  }
  if (chunk.length === 0) return fail(400, 'Empty chunk', 'UPLOAD_EMPTY');
  if (offset + chunk.length > session.sizeBytes)
    return fail(400, 'Chunk too large', 'UPLOAD_TOO_LARGE');
  const checksum = headers.checksum?.replace(/^sha-?256[=:]/i, '').toLowerCase();
  if (checksum !== undefined && checksum !== createHash('sha256').update(chunk).digest('hex')) {
    return fail(400, 'Chunk checksum does not match', 'UPLOAD_CHECKSUM_MISMATCH');
  }
  session.hash.update(chunk);
  session.receivedBytes += chunk.length;
  session.updatedAt = new Date().toISOString();
  return { ok: true, status: 201, body: view(session) };
}

export function completeSession(id: string): UploadResult {
  const session = sessions.get(id);
  if (session === undefined) return fail(404, 'Upload session not found');
  if (session.receivedBytes !== session.sizeBytes) {
    return fail(
      409,
      `Upload is incomplete: ${String(session.receivedBytes)} of ${String(session.sizeBytes)} bytes received`,
      'UPLOAD_SESSION_STATE_INVALID',
    );
  }
  if (session.sha256 !== null && session.hash.copy().digest('hex') !== session.sha256) {
    session.status = 'failed';
    session.errorCode = 'UPLOAD_CHECKSUM_MISMATCH';
    session.errorMessage = 'File checksum does not match';
    return { ok: true, status: 202, body: view(session) };
  }
  session.status = 'processing';
  session.updatedAt = new Date().toISOString();
  return { ok: true, status: 202, body: view(session) };
}

/** Import « en tâche de fond » : fait à la première lecture après `complete`. */
function process(session: Session): void {
  if (session.status !== 'processing') return;
  const target = session.target;
  if (target.kind === 'library') {
    const id = FIRST_BOOK_ID + books.size;
    const filename = `Livre importé ${String(id)}.${extension(session.filename)}`;
    const conflict = [...books.values()].some(
      (book) =>
        book.libraryId === target.libraryId &&
        book.source.filename === session.filename &&
        book.source.sizeBytes === session.sizeBytes,
    );
    if (conflict) {
      session.status = 'failed';
      session.errorCode = 'UPLOAD_DESTINATION_CONFLICT';
      session.errorMessage = `A file named "${filename}" already exists at the target location`;
    } else {
      books.set(id, {
        id,
        libraryId: target.libraryId,
        source: { filename: session.filename, sizeBytes: session.sizeBytes },
        files: [{ filename, sizeBytes: session.sizeBytes }],
        audibleId: null,
        seriesName: null,
        seriesIndex: null,
      });
      session.bookId = id;
      session.status = 'completed';
    }
  } else {
    const book = books.get(target.bookId);
    if (book === undefined) {
      session.status = 'failed';
      session.errorCode = 'UPLOAD_TARGET_NOT_FOUND';
    } else {
      book.files.push({ filename: session.filename, sizeBytes: session.sizeBytes });
      session.bookId = book.id;
      session.status = 'completed';
    }
  }
  session.updatedAt = new Date().toISOString();
}

export function getSession(id: string): UploadResult {
  const session = sessions.get(id);
  if (session === undefined) return fail(404, 'Upload session not found');
  process(session);
  return { ok: true, status: 200, body: view(session) };
}

export function cancelSession(id: string): UploadResult {
  const session = sessions.get(id);
  if (session === undefined) return fail(404, 'Upload session not found');
  if (session.status === 'receiving' || session.status === 'processing') {
    session.status = 'cancelled';
    session.updatedAt = new Date().toISOString();
  }
  return { ok: true, status: 200, body: view(session) };
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** Fiche réduite d'un livre importé (`BookDetail`), fichiers dans l'ordre de lecture. */
export function uploadedBookDetail(id: number) {
  const book = books.get(id);
  if (book === undefined) return undefined;
  const files = [...book.files].sort((a, b) => collator.compare(a.filename, b.filename));
  return {
    id,
    libraryId: book.libraryId,
    libraryName: LIBRARIES.find((library) => library.id === book.libraryId)?.name ?? null,
    status: 'present',
    title: `Livre importé ${String(id)}`,
    providerIds: { audible: book.audibleId },
    seriesName: book.seriesName,
    seriesIndex: book.seriesIndex,
    files: files.map((file, index) => ({
      id: id * 100 + index,
      format: extension(file.filename),
      role: index === files.length - 1 ? 'primary' : 'content',
      sizeBytes: file.sizeBytes,
      filename: file.filename,
    })),
  };
}

const METADATA_FIELDS = ['audibleId', 'seriesName', 'seriesIndex'];
/** Numéro de série accepté par BookOrbit (`SERIES_INDEX_PATTERN`), en texte. */
const SERIES_INDEX = /^\d+(?:\.\d+)?$/;

/** Métadonnées d'un livre importé : seuls les champs envoyés changent. */
export function setMetadata(id: number, body: unknown): UploadResult {
  const book = books.get(id);
  if (book === undefined) return fail(404, `Book ${String(id)} not found`);
  const input = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const unknown = Object.keys(input).filter((key) => !METADATA_FIELDS.includes(key));
  if (unknown.length > 0)
    return fail(
      400,
      unknown.map((key) => `property ${key} should not exist`),
    );
  const { seriesIndex } = input;
  if (
    seriesIndex !== undefined &&
    (typeof seriesIndex !== 'string' || !SERIES_INDEX.test(seriesIndex))
  )
    return fail(400, ['seriesIndex must match /^\\d+(?:\\.\\d+)?$/']);
  if ('audibleId' in input)
    book.audibleId = typeof input.audibleId === 'string' ? input.audibleId : null;
  if ('seriesName' in input)
    book.seriesName = typeof input.seriesName === 'string' ? input.seriesName : null;
  if (typeof seriesIndex === 'string') book.seriesIndex = seriesIndex;
  return { ok: true, status: 200, body: uploadedBookDetail(id) };
}
