// SPDX-License-Identifier: AGPL-3.0-or-later
// Demandes de livres de BookOrbit (#509), relevées sur une instance 3.12 de
// test et dans son code source (`BookRequestItem`, `BookRequestViewCounts`) :
// normalisation tolérante des demandes, paramètres de la file des
// approbateurs, et lecture des refus de BookOrbit (statut, `errorCode`),
// traduits en erreurs Hubarr par le module (`modules/bookorbit/requests-routes.ts`).
//
// Couverture : `coverUrl` est une adresse de fournisseur externe saisie au
// moment de la demande ; Hubarr ne la renvoie pas et ne la télécharge pas
// (porte de SSRF). Seul le livre BookOrbit d'une demande satisfaite
// (`matchedBookId`) donne une couverture, par la miniature proxifiée.

import {
  BOOKORBIT_REQUESTS_PAGE_SIZE,
  BOOKORBIT_REQUEST_STATUSES,
  type BookorbitRequest,
  type BookorbitRequestCounts,
  type BookorbitRequestDownload,
  type BookorbitRequestStatus,
  type BookorbitRequestsQuery,
} from '@hubarr/shared';
import { invalid, isRecord, num, progressOf, text } from './normalize';

const intOrNull = (value: unknown): number | null => {
  const n = num(value);
  return n !== null && Number.isInteger(n) ? n : null;
};

export const isRequestStatus = (value: unknown): value is BookorbitRequestStatus =>
  typeof value === 'string' && (BOOKORBIT_REQUEST_STATUSES as readonly string[]).includes(value);

/** Paramètres de `GET admin/book-requests` (valeurs par défaut omises). */
export function requestsParamsOf(query: BookorbitRequestsQuery): Record<string, string | number> {
  return {
    view: query.view,
    page: query.page,
    limit: BOOKORBIT_REQUESTS_PAGE_SIZE,
    sortBy: 'createdAt',
    sortDir: query.view === 'needs_action' ? 'asc' : 'desc',
    ...(query.q === '' ? {} : { q: query.q }),
    ...(query.kind === 'all' ? {} : { mediaKind: query.kind }),
  };
}

/** Filtres des compteurs : ceux de la liste, sans la section ni la page. */
export function countsParamsOf(query: BookorbitRequestsQuery): Record<string, string> {
  return {
    ...(query.q === '' ? {} : { q: query.q }),
    ...(query.kind === 'all' ? {} : { mediaKind: query.kind }),
  };
}

function downloadOf(raw: unknown): BookorbitRequestDownload | null {
  if (!isRecord(raw)) return null;
  return {
    release: text(raw.releaseTitle) ?? '',
    status: text(raw.status) ?? 'unknown',
    progress: progressOf(raw.progressPercent) ?? 0,
    client: text(raw.downloadClientName),
    error: text(raw.errorMessage),
  };
}

/** Demande de la file ; `null` si elle est inutilisable (sans identifiant ou état inconnu). */
export function normalizeRequest(raw: unknown): BookorbitRequest | null {
  if (!isRecord(raw)) return null;
  const id = intOrNull(raw.id);
  if (id === null || !isRequestStatus(raw.status)) return null;
  const decided = raw.decidedAt === null ? null : text(raw.decidedAt);
  return {
    id,
    title: text(raw.title) ?? `#${String(id)}`,
    subtitle: text(raw.subtitle),
    authors: Array.isArray(raw.authors) ? raw.authors.flatMap((author) => text(author) ?? []) : [],
    series: text(raw.seriesName),
    seriesIndex: num(raw.seriesIndex),
    year: intOrNull(raw.publishedYear),
    language: text(raw.language),
    // Un ancien type de demande retiré par BookOrbit compte comme un ebook.
    kind: raw.mediaKind === 'audiobook' ? 'audiobook' : 'ebook',
    status: raw.status,
    requester: text(raw.requesterName) ?? text(raw.requesterUsername) ?? '?',
    note: text(raw.note),
    libraryId: intOrNull(raw.targetLibraryId),
    libraryName: text(raw.targetLibraryName),
    decidedBy: text(raw.decidedByName) ?? text(raw.decidedByUsername),
    decidedAt: decided,
    decisionNote: text(raw.decisionNote),
    bookId: intOrNull(raw.matchedBookId),
    selfServe: raw.selfServe === true,
    reason:
      text(raw.statusReason) ?? text(isRecord(raw.download) ? raw.download.errorMessage : null),
    download: downloadOf(raw.download),
    createdAt: text(raw.createdAt) ?? '',
    updatedAt: text(raw.updatedAt) ?? text(raw.createdAt) ?? '',
  };
}

/** Page `{ items, total }` de la file ; lève `invalid_response` sans liste. */
export function normalizeRequestsPage(
  raw: unknown,
  path: string,
): { items: BookorbitRequest[]; total: number } {
  if (!isRecord(raw) || !Array.isArray(raw.items)) throw invalid(path);
  const items = raw.items.flatMap((item) => normalizeRequest(item) ?? []);
  return { items, total: Math.max(intOrNull(raw.total) ?? items.length, items.length) };
}

/** Compteurs par section (`view-counts`) ; une section absente vaut 0. */
export function normalizeRequestCounts(raw: unknown, path: string): BookorbitRequestCounts {
  if (!isRecord(raw)) throw invalid(path);
  const count = (key: string) => Math.max(0, intOrNull(raw[key]) ?? 0);
  return {
    needs_action: count('needs_action'),
    in_progress: count('in_progress'),
    finished: count('finished'),
    closed: count('closed'),
  };
}

/** Réponse en erreur de BookOrbit, lue pour son statut et son `errorCode`. */
export interface BookorbitRefusal {
  status: number;
  errorCode: string | null;
  message: string | null;
}

/** Refus de BookOrbit (400, 403, 404) sur une route des demandes. */
export class BookorbitRefusedError extends Error {
  override readonly name = 'BookorbitRefusedError';

  constructor(readonly refusal: BookorbitRefusal) {
    super(refusal.message ?? `BookOrbit refused (${String(refusal.status)})`);
  }
}

export function refusalOf(status: number, body: unknown): BookorbitRefusal {
  const record = isRecord(body) ? body : {};
  const message = Array.isArray(record.message)
    ? record.message.flatMap((entry) => text(entry) ?? []).join('; ')
    : text(record.message);
  return { status, errorCode: text(record.errorCode), message: message === '' ? null : message };
}
