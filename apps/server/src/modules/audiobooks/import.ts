// SPDX-License-Identifier: AGPL-3.0-or-later
// Import d'un livre téléchargé par la chaîne « Livres audio » dans BookOrbit
// (#511), déclenché à la main (« Importer dans BookOrbit » sur le tome) :
//
// 1. préparation, pendant la requête (rapide, ses échecs sont rendus tout de
//    suite) : réglages, téléchargement lu chez le client (`import-location`),
//    chemins convertis et vérifiés (`import-files`), fichiers choisis, droits
//    de la clé BookOrbit et bibliothèque cible ;
// 2. envoi, en tâche de fond (état `importing`) : un fichier après l'autre,
//    par morceaux lus sur le disque (jamais un fichier entier en mémoire),
//    reprise d'un morceau refusé à la position que BookOrbit attend, session
//    abandonnée (`DELETE`) en cas d'échec ;
// 3. vérification : le livre existe dans BookOrbit avec ses fichiers ; l'ASIN,
//    la série et le numéro du tome y sont enregistrés si la clé peut modifier
//    les métadonnées. État `imported`.
//
// Un import à la fois par livre. Rien n'est supprimé chez le client : le
// torrent continue d'être partagé. Un échec garde son motif sur la ligne du
// téléchargement (`importError`) ; un import interrompu par un redémarrage
// est marqué en échec au démarrage suivant (`recoverInterruptedImports`).
//
// L'import automatique (#541, `watcher.ts`) passe par le même point d'entrée
// (`trigger: 'auto'`). L'issue de l'envoi, manuel ou automatique, est notifiée
// (`import-report.ts`).

import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, readdir, realpath, stat } from 'node:fs/promises';
import { posix } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  audiobookImportReady,
  type AudiobookDownload,
  type AudiobookImportError,
  type AudiobookPathMapping,
  type AudiobookSettings,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import type { DbExecutor } from '../../db/client';
import { audiobookDownloads } from '../../db/schema';
import { ApiError } from '../../http/errors';
import { BookorbitRefusedError } from '../../integrations/bookorbit/requests';
import type { BookorbitClient } from '../../integrations/bookorbit/client';
import {
  BOOKORBIT_EDIT_METADATA,
  BOOKORBIT_LIBRARY_UPLOAD,
  type BookorbitBookMetadata,
  type BookorbitUploadSession,
  type BookorbitUploadTarget,
  seriesIndexOf,
} from '../../integrations/bookorbit/upload';
import { isUpstreamError } from '../../integrations/http';
import { isUnder, normalizePath } from '../orphans/paths';
import { isServiceConfigured } from '../services/config';
import { bookorbitClient } from '../services/clients';
import {
  bookKey,
  latestDownload,
  toApiDownload,
  updateDownload,
  type DownloadRow,
} from './download-store';
import {
  containerPath,
  isDeclared,
  planUploads,
  playOrderMatches,
  selectBookFiles,
  type PlannedUpload,
} from './import-files';
import { readClientDownload } from './import-location';
import { reportImport, type ImportTrigger } from './import-report';
import { readAudiobookSettings } from './settings';

/** Entrées lues au plus dans le dossier d'un téléchargement usenet. */
const MAX_ENTRIES = 2_000;
/** Essais d'un morceau refusé ou perdu avant l'abandon. */
const CHUNK_RETRIES = 3;
/** Attente de l'import par BookOrbit après la fin de l'envoi. */
const PROCESSING_TIMEOUT_MS = 10 * 60 * 1000;
/** Intervalle de relecture d'une session en cours d'import. */
const POLL_MS = 1_000;

/** Échec d'un import, avec son motif (`audiobooks.import_error.<code>`). */
export class ImportFailure extends Error {
  constructor(
    readonly code: AudiobookImportError,
    options?: { cause?: unknown },
  ) {
    super(code, options);
  }
}

const running = new WeakMap<FastifyInstance, Set<string>>();

function runningOf(app: FastifyInstance): Set<string> {
  let set = running.get(app);
  if (set === undefined) {
    set = new Set();
    running.set(app, set);
  }
  return set;
}

/** Import en cours pour ce livre (la surveillance de #541 n'en lance alors pas un second). */
export function importRunning(app: FastifyInstance, market: string, asin: string): boolean {
  return runningOf(app).has(bookKey(market, asin));
}

/** Import réglé et BookOrbit configuré. */
export function importConfigured(app: FastifyInstance): boolean {
  return (
    audiobookImportReady(readAudiobookSettings(app.db)) && isServiceConfigured(app.db, 'bookorbit')
  );
}

/** Imports laissés en cours par un arrêt du serveur : marqués en échec. */
export function recoverInterruptedImports(db: DbExecutor): number {
  return db
    .update(audiobookDownloads)
    .set({ state: 'completed', importError: 'upload_failed', updatedAt: new Date() })
    .where(eq(audiobookDownloads.state, 'importing'))
    .run().changes;
}

// ── Préparation ──────────────────────────────────────────────────────────────

interface PreparedFile extends PlannedUpload {
  size: number;
}

interface Prepared {
  files: PreparedFile[];
  library: { libraryId: number; folderId: number };
  chunkSize: number;
  canEditMetadata: boolean;
}

/** Fichiers d'un dossier (récursif), chemins du conteneur ; liens symboliques ignorés. */
async function listFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .slice(0, MAX_ENTRIES)
    .filter((entry) => entry.isFile())
    .map((entry) => posix.join(entry.parentPath.replace(/\\/g, '/'), entry.name));
}

/** Fichier lisible, réellement sous un dossier déclaré (liens résolus) ; sa taille. */
async function checkedSize(
  path: string,
  mappings: readonly AudiobookPathMapping[],
): Promise<number> {
  try {
    const real = await realpath(path);
    if (!isDeclared(real, mappings)) throw new ImportFailure('path_unmapped');
    const info = await stat(real);
    if (!info.isFile()) throw new ImportFailure('path_unreadable');
    return info.size;
  } catch (error) {
    if (error instanceof ImportFailure) throw error;
    throw new ImportFailure('path_unreadable', { cause: error });
  }
}

/** Chemins (conteneur) des fichiers du téléchargement fini. */
async function downloadFiles(
  download: { root: string; files: string[] | null },
  mappings: readonly AudiobookPathMapping[],
): Promise<string[]> {
  if (download.files === null) {
    const root = containerPath(download.root, mappings);
    if (root === null) throw new ImportFailure('path_unmapped');
    try {
      return await listFiles(root);
    } catch (error) {
      throw new ImportFailure('path_unreadable', { cause: error });
    }
  }
  const clientRoot = normalizePath(download.root.replace(/\\/g, '/'));
  return download.files.map((file) => {
    const normalized = normalizePath(file);
    const mapped = isUnder(normalized, clientRoot) ? containerPath(normalized, mappings) : null;
    if (mapped === null) throw new ImportFailure('path_unmapped');
    return mapped;
  });
}

/** Droits de la clé, bibliothèque et dossier cibles, fichiers à envoyer. */
async function prepare(
  app: FastifyInstance,
  bookorbit: BookorbitClient,
  settings: AudiobookSettings,
  row: DownloadRow,
): Promise<Prepared> {
  if (row.downloadId === null) throw new ImportFailure('download_missing');
  let download;
  try {
    download = await readClientDownload(app, row.client, row.downloadId);
  } catch (error) {
    if (isUpstreamError(error)) throw new ImportFailure('client_failed', { cause: error });
    throw error;
  }
  if (download.state === 'missing') {
    // Supprimé du client hors de Hubarr (#582) : en échec, comme à la surveillance.
    updateDownload(app.db, row.id, { state: 'failed', error: 'missing' });
    throw new ImportFailure('download_missing');
  }
  if (download.state === 'failed') {
    updateDownload(app.db, row.id, { state: 'failed' });
    throw new ImportFailure('download_failed');
  }
  if (download.state === 'downloading') throw new ImportFailure('not_finished');
  if (row.state === 'downloading') updateDownload(app.db, row.id, { state: 'completed' });

  const paths = await downloadFiles(download, settings.pathMappings);

  const bookorbitCall = async <T>(task: () => Promise<T>): Promise<T> => {
    try {
      return await task();
    } catch (error) {
      if (isUpstreamError(error) || error instanceof BookorbitRefusedError) {
        throw new ImportFailure('upload_failed', { cause: error });
      }
      throw error;
    }
  };
  const [capabilities, permissions] = await Promise.all([
    bookorbitCall(() => bookorbit.uploadCapabilities()),
    bookorbitCall(() => bookorbit.keyPermissions()),
  ]);
  if (!capabilities.canUpload) {
    // La permission sans le droit d'envoyer : la clé est en lecture seule.
    throw new ImportFailure(
      permissions.includes(BOOKORBIT_LIBRARY_UPLOAD) ? 'key_read_only' : 'key_permission',
    );
  }
  const library = capabilities.libraries.find((item) => item.id === settings.bookorbitLibraryId);
  const folder =
    library?.folders.find((item) => item.id === settings.bookorbitFolderId) ?? library?.folders[0];
  if (library === undefined || folder === undefined) throw new ImportFailure('library_missing');

  const selection = selectBookFiles(paths, capabilities.formats);
  if (selection.kind === 'none') throw new ImportFailure(selection.reason);
  if (selection.files.length > 1 && library.organization === 'book_per_file') {
    throw new ImportFailure('library_single_file');
  }
  const files: PreparedFile[] = [];
  for (const entry of planUploads(selection.files)) {
    const size = await checkedSize(entry.path, settings.pathMappings);
    if (size === 0 || size > capabilities.maxFileSize) throw new ImportFailure('file_refused');
    files.push({ ...entry, size });
  }
  return {
    files,
    library: { libraryId: library.id, folderId: folder.id },
    chunkSize: capabilities.chunkSize,
    canEditMetadata: permissions.includes(BOOKORBIT_EDIT_METADATA),
  };
}

// ── Envoi ────────────────────────────────────────────────────────────────────

/** Motif d'un refus de BookOrbit (création, morceau ou import d'une session). */
export function refusalCode(errorCode: string | null, status: number | null): AudiobookImportError {
  if (errorCode === 'API_KEY_READ_ONLY') return 'key_read_only';
  if (errorCode === 'UPLOAD_DESTINATION_CONFLICT') return 'already_exists';
  if (errorCode !== null && /FORMAT|TOO_LARGE|EMPTY/.test(errorCode)) return 'file_refused';
  if (status === 403) return 'key_permission';
  if (status === 404) return 'library_missing';
  return 'upload_failed';
}

function failureOf(error: unknown): ImportFailure {
  if (error instanceof ImportFailure) return error;
  if (error instanceof BookorbitRefusedError) {
    return new ImportFailure(refusalCode(error.refusal.errorCode, error.refusal.status), {
      cause: error,
    });
  }
  return new ImportFailure('upload_failed', { cause: error });
}

async function sha256File(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest('hex');
}

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

const TERMINAL = new Set(['completed', 'failed', 'cancelled', 'expired']);

/** Envoie un fichier ; renvoie le livre BookOrbit qui le contient. */
export async function uploadFile(
  bookorbit: BookorbitClient,
  file: PreparedFile,
  target: BookorbitUploadTarget,
  options: { idempotencyKey: string; chunkSize: number },
): Promise<number> {
  const digest = await sha256File(file.path).catch((error: unknown) => {
    throw new ImportFailure('path_unreadable', { cause: error });
  });
  let session: BookorbitUploadSession = await bookorbit
    .createUpload({
      filename: file.name,
      size: file.size,
      idempotencyKey: options.idempotencyKey,
      target,
      sha256: digest,
    })
    .catch((error: unknown) => {
      throw failureOf(error);
    });
  const id = session.id;
  try {
    const chunkSize = Math.max(1, Math.min(session.chunkSize, options.chunkSize));
    const buffer = Buffer.alloc(Math.min(chunkSize, file.size));
    let offset = session.received;
    let failures = 0;
    const handle = await open(file.path, 'r').catch((error: unknown) => {
      throw new ImportFailure('path_unreadable', { cause: error });
    });
    try {
      while (offset < file.size) {
        const length = Math.min(chunkSize, file.size - offset);
        const { bytesRead } = await handle.read(buffer, 0, length, offset);
        if (bytesRead !== length) throw new ImportFailure('path_unreadable');
        const chunk = buffer.subarray(0, length);
        try {
          session = await bookorbit.appendChunk({ id, offset, chunk, sha256: sha256(chunk) });
          offset = session.received;
          failures = 0;
        } catch (error) {
          failures += 1;
          if (failures > CHUNK_RETRIES) throw failureOf(error);
          // Reprise à la position que BookOrbit a gardée (morceau perdu ou en double).
          session = await bookorbit.getUpload(id);
          if (TERMINAL.has(session.status)) throw failureOf(error);
          offset = session.received;
        }
      }
    } finally {
      await handle.close();
    }
    session = await bookorbit.completeUpload(id);
    const deadline = Date.now() + PROCESSING_TIMEOUT_MS;
    while (!TERMINAL.has(session.status)) {
      session = await bookorbit.getUpload(id);
      if (TERMINAL.has(session.status)) break;
      if (Date.now() > deadline) throw new ImportFailure('upload_failed');
      await sleep(POLL_MS);
    }
    if (session.status !== 'completed') {
      throw new ImportFailure(refusalCode(session.errorCode, null));
    }
    if (session.bookId === null) throw new ImportFailure('not_found');
    return session.bookId;
  } catch (error) {
    if (!TERMINAL.has(session.status)) await bookorbit.cancelUpload(id).catch(() => undefined);
    throw failureOf(error);
  }
}

/** Envoie les fichiers préparés, vérifie le livre ; renvoie son identifiant BookOrbit. */
export async function sendBook(
  bookorbit: BookorbitClient,
  prepared: Prepared,
  input: { downloadId: number; metadata: BookorbitBookMetadata; log: FastifyBaseLogger },
): Promise<number> {
  // Clé d'idempotence propre à cet essai : un nouvel essai repart de zéro.
  const attempt = `hubarr-${String(input.downloadId)}-${Date.now().toString(36)}`;
  let bookId: number | null = null;
  for (const [index, file] of prepared.files.entries()) {
    const target: BookorbitUploadTarget =
      bookId === null
        ? { kind: 'library', ...prepared.library }
        : { kind: 'existing_book', bookId };
    const id = await uploadFile(bookorbit, file, target, {
      idempotencyKey: `${attempt}-${String(index)}`,
      chunkSize: prepared.chunkSize,
    });
    bookId ??= id;
  }
  if (bookId === null) throw new ImportFailure('no_files');

  let book;
  try {
    book = await bookorbit.bookFiles(bookId);
  } catch (error) {
    throw error instanceof BookorbitRefusedError && error.refusal.status === 404
      ? new ImportFailure('not_found', { cause: error })
      : failureOf(error);
  }
  if (!book.present || book.files.length < prepared.files.length) {
    throw new ImportFailure('not_found');
  }
  if (!playOrderMatches(prepared.files, book.files)) {
    input.log.warn(
      { bookId, files: book.files },
      'livres audio : ordre des pistes dans BookOrbit différent de celui des parties',
    );
  }
  if (prepared.canEditMetadata) {
    await bookorbit.setBookMetadata(bookId, input.metadata).catch((error: unknown) => {
      input.log.warn(
        { err: error, bookId },
        'livres audio : ASIN et série non enregistrés dans BookOrbit',
      );
    });
  }
  return bookId;
}

// ── Point d'entrée ───────────────────────────────────────────────────────────

/** Motifs propres à Hubarr (fichiers, chemins) : ni le client ni BookOrbit en cause. */
export const LOCAL_FAILURES: readonly AudiobookImportError[] = [
  'path_unmapped',
  'path_unreadable',
  'archive',
  'no_files',
];
/** Motifs du client de téléchargement. */
export const CLIENT_FAILURES: readonly AudiobookImportError[] = [
  'client_failed',
  'download_missing',
  'download_failed',
  'not_finished',
];

/** Service en cause d'un motif d'échec : le client, BookOrbit, ou aucun (motif local). */
export function failureService(code: AudiobookImportError, client: string): string | null {
  if (LOCAL_FAILURES.includes(code)) return null;
  return CLIENT_FAILURES.includes(code) ? client : 'bookorbit';
}

/**
 * Erreur d'API d'une préparation en échec : le service en cause (client,
 * BookOrbit, ou aucun pour un motif local) et le motif dans `details`, repris
 * par le journal d'activité (`importError`).
 */
function failureError(code: AudiobookImportError, client: string): ApiError {
  const details = { importError: code };
  const message = `audiobooks.import_error.${code}`;
  const service = failureService(code, client);
  if (service === null) return new ApiError(422, 'VALIDATION', { message, details });
  return new ApiError(code === 'not_configured' ? 409 : 422, 'UPSTREAM_ERROR', {
    service,
    message,
    details,
  });
}

/** Série et numéro au format de BookOrbit ; `null` sans numéro exploitable. */
function bookSeries(
  series: { name: string; sequence: string | null } | null,
): BookorbitBookMetadata['series'] {
  const index = series === null ? null : seriesIndexOf(series.sequence);
  return series === null || index === null || series.name.trim() === ''
    ? null
    : { name: series.name.trim(), index };
}

/** Motif d'import porté par une erreur de `startImport`, pour le journal d'activité. */
export function importErrorOf(error: unknown): AudiobookImportError | null {
  if (!(error instanceof ApiError)) return null;
  const details = error.extra.details;
  return typeof details === 'object' && details !== null && 'importError' in details
    ? (details.importError as AudiobookImportError)
    : null;
}

/**
 * Lance l'import du dernier téléchargement d'un livre. La préparation se fait
 * tout de suite (ses échecs lèvent une `ApiError`, motif consigné sur le
 * téléchargement) ; l'envoi continue en tâche de fond (état `importing`).
 */
export async function startImport(
  app: FastifyInstance,
  input: {
    market: string;
    asin: string;
    /** Série du suivi et numéro du tome, pour les métadonnées BookOrbit. */
    series: { name: string; sequence: string | null } | null;
    /** Titre du tome, pour la notification de l'issue. */
    title: string;
    /** Bouton d'un compte, ou surveillance des téléchargements (#541). */
    trigger: ImportTrigger;
  },
): Promise<AudiobookDownload> {
  const settings = readAudiobookSettings(app.db);
  if (!importConfigured(app)) {
    throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
      message: 'audiobooks.import_error.not_configured',
    });
  }
  const row = latestDownload(app.db, input.market, input.asin);
  if (row?.downloadId == null || row.state === 'searched') {
    throw new ApiError(404, 'NOT_FOUND', { message: 'audiobooks.import.no_download' });
  }
  if (row.state === 'imported') return toApiDownload(row);
  const key = bookKey(input.market, input.asin);
  const locks = runningOf(app);
  if (locks.has(key) || row.state === 'importing') {
    throw new ApiError(409, 'VALIDATION', { message: 'audiobooks.import.busy' });
  }
  locks.add(key);

  const bookorbit = bookorbitClient(app);
  let prepared: Prepared;
  try {
    prepared = await prepare(app, bookorbit, settings, row);
  } catch (error) {
    locks.delete(key);
    const failure = failureOf(error);
    app.log.warn(
      { err: failure.cause ?? failure, release: row.release },
      `livres audio : import impossible (${failure.code})`,
    );
    updateDownload(app.db, row.id, { importError: failure.code });
    throw failureError(failure.code, row.client);
  }

  const started = updateDownload(app.db, row.id, { state: 'importing', importError: null }) ?? row;
  void sendBook(bookorbit, prepared, {
    downloadId: row.id,
    metadata: { audibleId: input.asin, series: bookSeries(input.series) },
    log: app.log,
  })
    .then(
      (bookId) => {
        updateDownload(app.db, row.id, {
          state: 'imported',
          bookorbitBookId: bookId,
          importedFiles: prepared.files.length,
          importError: null,
        });
        app.log.info(
          { bookId, files: prepared.files.length, release: row.release },
          'livres audio : livre importé dans BookOrbit',
        );
        return { ok: true as const, files: prepared.files.length, bookId };
      },
      (error: unknown) => {
        const failure = failureOf(error);
        app.log.warn(
          { err: failure.cause ?? failure, release: row.release },
          `livres audio : import en échec (${failure.code})`,
        );
        updateDownload(app.db, row.id, { state: 'completed', importError: failure.code });
        return {
          ok: false as const,
          code: failure.code,
          service: failureService(failure.code, row.client),
        };
      },
    )
    .then((outcome) =>
      reportImport(app, {
        trigger: input.trigger,
        downloadId: row.id,
        asin: input.asin,
        title: input.title,
        outcome,
      }),
    )
    .catch((error: unknown) => {
      app.log.warn({ err: error }, "livres audio : issue de l'import non notifiée");
    })
    .finally(() => {
      locks.delete(key);
    });
  return toApiDownload(started);
}
