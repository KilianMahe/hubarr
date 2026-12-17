// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux BookOrbit des tests de l'import (#511) : API d'upload relevée sur
// BookOrbit 3.12 (capacités, sessions, morceaux en multipart avec
// `Upload-Offset` et `Upload-Checksum`, `complete` puis `processing` →
// `completed` à la lecture suivante), fiche du livre créé (fichiers dans
// l'ordre naturel des noms, le premier renommé d'après le titre) et
// `PATCH metadata`. Les octets reçus sont gardés par fichier.

import { createHash } from 'node:crypto';
import type { MockAgent } from 'undici';

export const BOOKORBIT_ORIGIN = 'http://bookorbit.test:3000';

export interface FakeBookorbitOptions {
  /** `false` : clé sans le droit d'envoyer (`canUploadToLibrary: false`). */
  canUpload?: boolean;
  permissions?: string[];
  chunkSize?: number;
  /** Erreur de la session à l'import (`UPLOAD_DESTINATION_CONFLICT`…). */
  failImport?: string;
  /** Refus du n-ième morceau reçu (`UPLOAD_OFFSET_MISMATCH`), pour la reprise. */
  dropChunk?: number;
  organization?: 'book_per_file' | 'book_per_folder';
}

interface Session {
  id: string;
  filename: string;
  size: number;
  sha256: string;
  target: { kind: string; libraryId?: number; folderId?: number; bookId?: number };
  data: Buffer[];
  received: number;
  status: string;
  bookId: number | null;
  errorCode: string | null;
}

interface Request {
  method: string;
  path: string;
  headers: Record<string, string>;
  raw: Buffer;
}

interface Reply {
  status?: number;
  body?: unknown;
}

const collator = new Intl.Collator('en', { numeric: true });

/** Contenu du premier fichier d'un corps multipart. */
function chunkOf(request: Request): Buffer | null {
  const boundary = /boundary=([^;]+)/.exec(request.headers['content-type'] ?? '')?.[1];
  if (boundary === undefined) return null;
  const start = request.raw.indexOf('\r\n\r\n');
  const end = request.raw.indexOf(`\r\n--${boundary}--`);
  return start < 0 || end < 0 ? null : request.raw.subarray(start + 4, end);
}

interface BookMetadata {
  audibleId: string | null;
  seriesName: string | null;
  seriesIndex: string | null;
}

export function fakeBookorbit(agent: MockAgent, options: FakeBookorbitOptions = {}) {
  const sessions = new Map<string, Session>();
  const books = new Map<number, BookMetadata & { files: string[] }>();
  const calls: Request[] = [];
  let chunks = 0;
  const chunkSize = options.chunkSize ?? 16_777_216;
  const permissions = options.permissions ?? ['library_upload'];

  const view = (session: Session) => ({
    id: session.id,
    filename: session.filename,
    sizeBytes: session.size,
    receivedBytes: session.received,
    chunkSizeBytes: chunkSize,
    status: session.status,
    target: session.target,
    errorCode: session.errorCode,
    errorMessage: session.errorCode,
    bookId: session.bookId,
  });

  /** Import « en tâche de fond », fait à la première lecture après `complete`. */
  const process = (session: Session) => {
    if (session.status !== 'processing') return;
    if (options.failImport !== undefined) {
      session.status = 'failed';
      session.errorCode = options.failImport;
      return;
    }
    if (session.target.kind === 'existing_book') {
      const id = session.target.bookId ?? 0;
      books.get(id)?.files.push(session.filename);
      session.bookId = id;
    } else {
      const id = 500 + books.size;
      const extension = session.filename.split('.').pop() ?? 'm4b';
      books.set(id, {
        files: [`The Book.${extension}`],
        audibleId: null,
        seriesName: null,
        seriesIndex: null,
      });
      session.bookId = id;
    }
    session.status = 'completed';
  };

  const handle = (request: Request): Reply => {
    const rest = request.path.replace(/^\/api\/v1\//, '');
    const [resource, id, action] = rest.split('/');
    if (request.method === 'GET' && rest === 'auth/me') {
      return { body: { id: 1, username: 'reader', permissions } };
    }
    if (request.method === 'GET' && rest === 'uploads/capabilities') {
      return {
        body: {
          maxFileSizeBytes: 4_294_967_296,
          chunkSizeBytes: chunkSize,
          supportedFormats: ['epub', 'pdf', 'm4b', 'm4a', 'mp3', 'flac'],
          canUploadToLibrary: options.canUpload ?? true,
          canUseBookDock: false,
          libraries:
            options.canUpload === false
              ? []
              : [
                  {
                    id: 2,
                    name: 'Audiobooks',
                    allowedFormats: [],
                    organizationMode: options.organization ?? 'book_per_folder',
                    folders: [{ id: 20, name: 'audio' }],
                  },
                ],
        },
      };
    }
    if (request.method === 'POST' && rest === 'uploads') {
      const body = JSON.parse(request.raw.toString('utf8')) as Record<string, unknown>;
      const session: Session = {
        id: `00000000-0000-4000-8000-${String(sessions.size + 1).padStart(12, '0')}`,
        filename: String(body.filename),
        size: Number(body.sizeBytes),
        sha256: String(body.sha256),
        target: body.target as Session['target'],
        data: [],
        received: 0,
        status: 'receiving',
        bookId: null,
        errorCode: null,
      };
      sessions.set(session.id, session);
      return { status: 201, body: view(session) };
    }
    if (resource === 'uploads' && id !== undefined) {
      const session = sessions.get(id);
      if (session === undefined)
        return { status: 404, body: { message: 'Upload session not found' } };
      if (request.method === 'POST' && action === 'chunks') {
        const chunk = chunkOf(request);
        if (chunk === null) return { status: 400, body: { message: 'No chunk provided' } };
        chunks += 1;
        if (chunks === options.dropChunk) {
          return {
            status: 409,
            body: { message: 'Expected offset', errorCode: 'UPLOAD_OFFSET_MISMATCH' },
          };
        }
        if (Number(request.headers['upload-offset']) !== session.received) {
          return { status: 409, body: { errorCode: 'UPLOAD_OFFSET_MISMATCH' } };
        }
        if (
          request.headers['upload-checksum'] !==
          `sha256=${createHash('sha256').update(chunk).digest('hex')}`
        ) {
          return { status: 400, body: { errorCode: 'UPLOAD_CHECKSUM_MISMATCH' } };
        }
        session.data.push(Buffer.from(chunk));
        session.received += chunk.length;
        return { status: 201, body: view(session) };
      }
      if (request.method === 'POST' && action === 'complete') {
        const whole = createHash('sha256').update(Buffer.concat(session.data)).digest('hex');
        session.status = whole === session.sha256 ? 'processing' : 'failed';
        if (session.status === 'failed') session.errorCode = 'UPLOAD_CHECKSUM_MISMATCH';
        return { status: 202, body: view(session) };
      }
      if (request.method === 'DELETE') {
        session.status = 'cancelled';
        return { body: view(session) };
      }
      process(session);
      return { body: view(session) };
    }
    if (resource === 'books' && id !== undefined) {
      const book = books.get(Number(id));
      if (book === undefined) return { status: 404, body: { message: 'Book not found' } };
      if (request.method === 'PATCH') {
        if (!permissions.includes('library_edit_metadata')) {
          return { status: 403, body: { message: 'Missing permission: library_edit_metadata' } };
        }
        Object.assign(book, JSON.parse(request.raw.toString('utf8')) as Partial<BookMetadata>);
        return { body: {} };
      }
      return {
        body: {
          id: Number(id),
          status: 'present',
          files: [...book.files].sort(collator.compare).map((filename) => ({ filename })),
        },
      };
    }
    return { status: 404, body: { message: 'Not Found' } };
  };

  agent
    .get(BOOKORBIT_ORIGIN)
    .intercept({ path: () => true, method: () => true })
    .reply((options) => {
      const headers = Object.fromEntries(
        Object.entries((options.headers ?? {}) as Record<string, string>).map(([k, v]) => [
          k.toLowerCase(),
          v,
        ]),
      );
      const raw =
        typeof options.body === 'string'
          ? Buffer.from(options.body)
          : options.body instanceof Uint8Array
            ? Buffer.from(options.body)
            : Buffer.alloc(0);
      const request = {
        method: options.method,
        path: new URL(options.path, BOOKORBIT_ORIGIN).pathname,
        headers,
        raw,
      };
      calls.push(request);
      const reply = handle(request);
      return {
        statusCode: reply.status ?? 200,
        data: JSON.stringify(reply.body ?? {}),
        responseOptions: { headers: { 'content-type': 'application/json' } },
      };
    })
    .persist();

  return {
    calls,
    sessions: () => [...sessions.values()],
    books,
    /** Contenu reçu pour un nom de fichier envoyé. */
    received: (filename: string) =>
      Buffer.concat([...sessions.values()].find((s) => s.filename === filename)?.data ?? []),
  };
}
