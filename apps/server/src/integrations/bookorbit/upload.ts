// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi de fichiers à BookOrbit par son API d'upload (#511), relevée sur une
// instance 3.12 de test et dans son code source (`server/src/modules/upload`) :
//
// - clé en écriture (`access: write`) portant la permission `library_upload` ;
//   `GET uploads/capabilities` le dit sans rien écrire (`canUploadToLibrary`),
//   avec les bibliothèques visibles, leur organisation et leurs dossiers ;
// - une session par fichier : `POST uploads` (`filename`, `sizeBytes`,
//   `idempotencyKey`, `target`, `sha256`), morceaux en multipart
//   (`POST uploads/{id}/chunks`, en-têtes `Upload-Offset` et `Upload-Checksum`),
//   puis `POST uploads/{id}/complete` (202) : BookOrbit importe en tâche de
//   fond, la session passe `processing` puis `completed` (avec `bookId`) ou
//   `failed` (`errorCode`) ;
// - une même clé d'idempotence avec les mêmes paramètres rend la session
//   existante (reprise à `receivedBytes`).
//
// Les refus (4xx) remontent en `BookorbitRefusedError`, avec l'`errorCode` de
// BookOrbit, pour être traduits par le module.

import type { HttpClient } from '../http';
import { invalid, isRecord, num, text } from './normalize';
import { BookorbitRefusedError, refusalOf } from './requests';

const API = '/api/v1';
/** Délai d'un morceau (16 Mio par défaut) : BookOrbit abandonne lui-même après 120 s. */
const CHUNK_TIMEOUT_MS = 130_000;

/** Permission BookOrbit de l'envoi dans une bibliothèque (`Permission.LibraryUpload`). */
export const BOOKORBIT_LIBRARY_UPLOAD = 'library_upload';
/** Permission BookOrbit de la modification des métadonnées (`Permission.LibraryEditMetadata`). */
export const BOOKORBIT_EDIT_METADATA = 'library_edit_metadata';

export type BookorbitOrganization = 'book_per_file' | 'book_per_folder';

export interface BookorbitUploadLibrary {
  id: number;
  name: string;
  /** `book_per_folder` : un livre par dossier, seul mode qui accepte plusieurs fichiers par livre. */
  organization: BookorbitOrganization;
  folders: { id: number; name: string }[];
}

export interface BookorbitUploadCapabilities {
  /** La clé peut envoyer dans une bibliothèque (écriture et permission `library_upload`). */
  canUpload: boolean;
  chunkSize: number;
  maxFileSize: number;
  /** Extensions acceptées, en minuscules, sans point. */
  formats: string[];
  libraries: BookorbitUploadLibrary[];
}

export type BookorbitUploadStatus =
  'receiving' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'expired';

export interface BookorbitUploadSession {
  id: string;
  status: BookorbitUploadStatus;
  size: number;
  received: number;
  chunkSize: number;
  bookId: number | null;
  errorCode: string | null;
  errorMessage: string | null;
}

export type BookorbitUploadTarget =
  | { kind: 'library'; libraryId: number; folderId: number }
  | { kind: 'existing_book'; bookId: number };

export interface BookorbitUploadCreate {
  filename: string;
  size: number;
  idempotencyKey: string;
  target: BookorbitUploadTarget;
  /** SHA-256 du fichier entier (hexadécimal), vérifié par BookOrbit à la fin. */
  sha256: string;
}

const STATUSES: readonly BookorbitUploadStatus[] = [
  'receiving',
  'processing',
  'completed',
  'failed',
  'cancelled',
  'expired',
];

const positiveInt = (value: unknown): number | null => {
  const n = num(value);
  return n !== null && Number.isInteger(n) && n > 0 ? n : null;
};

export function normalizeCapabilities(raw: unknown, path: string): BookorbitUploadCapabilities {
  if (!isRecord(raw)) throw invalid(path);
  const libraries = Array.isArray(raw.libraries)
    ? raw.libraries.flatMap((entry): BookorbitUploadLibrary[] => {
        if (!isRecord(entry)) return [];
        const id = positiveInt(entry.id);
        if (id === null) return [];
        const folders = Array.isArray(entry.folders)
          ? entry.folders.flatMap((folder) => {
              if (!isRecord(folder)) return [];
              const folderId = positiveInt(folder.id);
              return folderId === null
                ? []
                : [{ id: folderId, name: text(folder.name) ?? `#${String(folderId)}` }];
            })
          : [];
        return [
          {
            id,
            name: text(entry.name) ?? `#${String(id)}`,
            organization:
              entry.organizationMode === 'book_per_file' ? 'book_per_file' : 'book_per_folder',
            folders,
          },
        ];
      })
    : [];
  return {
    canUpload: raw.canUploadToLibrary === true,
    chunkSize: positiveInt(raw.chunkSizeBytes) ?? 16 * 1024 * 1024,
    maxFileSize: positiveInt(raw.maxFileSizeBytes) ?? Number.MAX_SAFE_INTEGER,
    formats: Array.isArray(raw.supportedFormats)
      ? raw.supportedFormats.flatMap((format) => text(format)?.toLowerCase() ?? [])
      : [],
    libraries,
  };
}

export function normalizeSession(raw: unknown, path: string): BookorbitUploadSession {
  if (!isRecord(raw)) throw invalid(path);
  const id = text(raw.id);
  const status = STATUSES.find((value) => value === raw.status);
  if (id === null || status === undefined) throw invalid(path);
  return {
    id,
    status,
    size: num(raw.sizeBytes) ?? 0,
    received: num(raw.receivedBytes) ?? 0,
    chunkSize: positiveInt(raw.chunkSizeBytes) ?? 16 * 1024 * 1024,
    bookId: positiveInt(raw.bookId),
    errorCode: text(raw.errorCode),
    errorMessage: text(raw.errorMessage),
  };
}

/** Appel de l'API d'upload : un refus (4xx) lève `BookorbitRefusedError`. */
async function call(
  http: HttpClient,
  options: {
    method: 'GET' | 'POST' | 'DELETE' | 'PATCH';
    path: string;
    json?: unknown;
    body?: Uint8Array;
    headers?: Record<string, string>;
    timeoutMs?: number;
  },
): Promise<unknown> {
  const response = await http.request({
    method: options.method,
    path: options.path,
    ...(options.json === undefined ? {} : { json: options.json }),
    ...(options.body === undefined ? {} : { body: options.body }),
    ...(options.headers === undefined ? {} : { headers: options.headers }),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
    acceptStatus: (status) => status >= 400 && status < 500,
  });
  if (response.status >= 400) {
    throw new BookorbitRefusedError(refusalOf(response.status, response.data));
  }
  return response.data;
}

export async function uploadCapabilities(http: HttpClient): Promise<BookorbitUploadCapabilities> {
  const path = `${API}/uploads/capabilities`;
  return normalizeCapabilities(await call(http, { method: 'GET', path }), path);
}

export async function createUpload(
  http: HttpClient,
  input: BookorbitUploadCreate,
): Promise<BookorbitUploadSession> {
  const path = `${API}/uploads`;
  const data = await call(http, {
    method: 'POST',
    path,
    json: {
      filename: input.filename,
      sizeBytes: input.size,
      idempotencyKey: input.idempotencyKey,
      target: input.target,
      sha256: input.sha256,
    },
  });
  return normalizeSession(data, path);
}

/** Envoie un morceau à la position `offset` (qui doit valoir `received` de la session). */
export async function appendChunk(
  http: HttpClient,
  input: { id: string; offset: number; chunk: Buffer; sha256: string },
): Promise<BookorbitUploadSession> {
  const path = `${API}/uploads/${encodeURIComponent(input.id)}/chunks`;
  const boundary = `----hubarr${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="chunk"; filename="chunk"\r\nContent-Type: application/octet-stream\r\n\r\n`,
    ),
    input.chunk,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  const data = await call(http, {
    method: 'POST',
    path,
    body,
    headers: {
      'content-type': `multipart/form-data; boundary=${boundary}`,
      'upload-offset': String(input.offset),
      'upload-checksum': `sha256=${input.sha256}`,
    },
    timeoutMs: CHUNK_TIMEOUT_MS,
  });
  return normalizeSession(data, path);
}

export async function completeUpload(
  http: HttpClient,
  id: string,
): Promise<BookorbitUploadSession> {
  const path = `${API}/uploads/${encodeURIComponent(id)}/complete`;
  return normalizeSession(await call(http, { method: 'POST', path }), path);
}

export async function getUpload(http: HttpClient, id: string): Promise<BookorbitUploadSession> {
  const path = `${API}/uploads/${encodeURIComponent(id)}`;
  return normalizeSession(await call(http, { method: 'GET', path }), path);
}

export async function cancelUpload(http: HttpClient, id: string): Promise<void> {
  await call(http, { method: 'DELETE', path: `${API}/uploads/${encodeURIComponent(id)}` });
}

/** Fichiers d'un livre importé, dans l'ordre de lecture rendu par BookOrbit. */
export async function bookFiles(
  http: HttpClient,
  bookId: number,
): Promise<{ present: boolean; files: string[] }> {
  const path = `${API}/books/${String(bookId)}`;
  const data = await call(http, { method: 'GET', path });
  if (!isRecord(data)) throw invalid(path);
  return {
    present: data.status === undefined || data.status === 'present',
    files: Array.isArray(data.files)
      ? data.files.flatMap((file) => (isRecord(file) ? (text(file.filename) ?? []) : []))
      : [],
  };
}

/** Métadonnées venues d'Audible, posées sur un livre importé. */
export interface BookorbitBookMetadata {
  audibleId: string;
  /** Série et numéro du tome (`"1"`, `"2.5"`), seulement pour un tome de série. */
  series: { name: string; index: string } | null;
}

/** Numéro de série accepté par BookOrbit (`SERIES_INDEX_PATTERN`). */
const SERIES_INDEX = /^\d+(?:\.\d+)?$/;

/**
 * Numéro de série au format de BookOrbit, tiré de celui d'Audible (`"1"`,
 * `"Book 2"`, `"3.5"`) ; `null` s'il n'en contient pas.
 */
export function seriesIndexOf(sequence: string | null): string | null {
  const match = /\d+(?:\.\d+)?/.exec(sequence ?? '');
  if (match === null) return null;
  // Zéros de tête retirés (« 01 » → « 1 »), comme le numéro d'Audible.
  const index = match[0].replace(/^0+(?=\d)/, '');
  return SERIES_INDEX.test(index) ? index : null;
}

/**
 * Enregistre l'ASIN Audible, la série et le numéro du livre (permission
 * `library_edit_metadata`). BookOrbit crée la série si elle n'existe pas.
 */
export async function setBookMetadata(
  http: HttpClient,
  bookId: number,
  metadata: BookorbitBookMetadata,
): Promise<void> {
  await call(http, {
    method: 'PATCH',
    path: `${API}/books/${String(bookId)}/metadata`,
    json: {
      audibleId: metadata.audibleId,
      ...(metadata.series === null
        ? {}
        : { seriesName: metadata.series.name, seriesIndex: metadata.series.index }),
    },
  });
}

/** Permissions effectives et accès de la clé (`auth/me`). */
export async function keyPermissions(http: HttpClient): Promise<string[]> {
  const path = `${API}/auth/me`;
  const data = await call(http, { method: 'GET', path });
  if (!isRecord(data) || !Array.isArray(data.permissions)) return [];
  return data.permissions.filter((entry): entry is string => typeof entry === 'string');
}
