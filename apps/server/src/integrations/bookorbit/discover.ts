// SPDX-License-Identifier: AGPL-3.0-or-later
// Découvrir de BookOrbit 3.14 (`/api/v1/discover/*`, Vikunja #298) : état
// (`status`, et avertissement accepté d'après `auth/me`) et réponses
// (`DiscoverResponse`). Lecture tolérante : suggestion illisible, site ou
// raison inconnus écartés ; les liens ne sont gardés que vers les sites
// connus, et la couverture se réduit au site et au nom de l'image.
// Actions (Vikunja #302) : corps envoyés pour enregistrer, masquer ou demander
// un livre, listes des livres enregistrés et masqués, demandes déjà faites.

import {
  BOOKORBIT_DISCOVER_OUTCOMES,
  BOOKORBIT_DISCOVER_REASONS,
  BOOKORBIT_DISCOVER_SOURCES,
  BOOKORBIT_HIDE_REASONS,
  BOOK_MEDIA_TYPES,
  bookorbitDiscoverCoverParamsSchema,
  type BookMediaType,
  type BookorbitDiscoverCover,
  type BookorbitDiscoverHidden,
  type BookorbitDiscoverMute,
  type BookorbitDiscoverOutcome,
  type BookorbitDiscoverPage,
  type BookorbitDiscoverReason,
  type BookorbitDiscoverRequested,
  type BookorbitDiscoverRequestState,
  type BookorbitDiscoverSource,
  type BookorbitDiscoverState,
  type BookorbitDiscoverStatus,
  type BookorbitDiscoverWork,
  type BookorbitRequestStanding,
  type BookorbitSuggestion,
} from '@hubarr/shared';
import { UpstreamError, type ProbeResult } from '../http';
import { invalid, isRecord, num, text } from './normalize';
import { isRequestStatus, normalizeRequest } from './requests';

/** BookOrbit se donne 12 s pour interroger les sites. */
export const BOOKORBIT_DISCOVER_TIMEOUT_MS = 20_000;

const oneOf = <T extends string>(values: readonly T[], value: unknown): T | null =>
  values.find((entry) => entry === value) ?? null;
const sourceOf = (value: unknown) => oneOf(BOOKORBIT_DISCOVER_SOURCES, value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const strings = (value: unknown) => list(value).flatMap((item) => text(item) ?? []);
const positive = (value: unknown): number | null => {
  const n = num(value);
  return n === null || Math.round(n) <= 0 ? null : Math.round(n);
};

const withState = (state: BookorbitDiscoverState): BookorbitDiscoverStatus => ({
  state,
  sources: [],
  forYou: false,
  book: false,
  canMark: false,
  canRequest: false,
});

function bodyOf(probe: ProbeResult, path: string): unknown {
  try {
    return JSON.parse(probe.body ?? '');
  } catch {
    throw invalid(path);
  }
}

/** Permission BookOrbit de demander des livres (`Permission.BookRequestAccess`). */
const BOOK_REQUEST_ACCESS = 'book_request_access';
function mayRequest(account: unknown): boolean {
  if (!isRecord(account)) return false;
  return account.isSuperuser === true || list(account.permissions).includes(BOOK_REQUEST_ACCESS);
}

/**
 * État de Discover d'après les réponses de `discover/status` (404 avant la
 * 3.14, 403 sans la permission `discover_external`) et d'`auth/me`. Droits
 * d'action accordés si la clé écrit (`canWrite`, vérifié à part).
 */
export function discoverStatusOf(
  status: ProbeResult,
  me: ProbeResult,
  path: string,
  canWrite = false,
): BookorbitDiscoverStatus {
  if (status.error !== null) throw status.error;
  if (status.status === 401) return withState('key_refused');
  if (status.status === 403) return withState('no_permission');
  if (status.status === 404) return withState('outdated');
  if (status.status !== 200) {
    throw new UpstreamError('http', {
      service: 'bookorbit',
      path,
      ...(status.status === null ? {} : { status: status.status }),
    });
  }
  const raw = bodyOf(status, path);
  if (!isRecord(raw)) throw invalid(path);
  if (raw.enabled !== true) return withState('disabled');
  if (me.error !== null) throw me.error;
  const account = bodyOf(me, 'auth/me');
  const settings = isRecord(account) && isRecord(account.settings) ? account.settings : {};
  if (settings.discoveryAcknowledged !== true) return withState('not_acknowledged');
  return {
    state: 'ready',
    sources: list(raw.sources).flatMap((source) => sourceOf(source) ?? []),
    forYou: raw.dashboard === true,
    book: raw.book === true,
    canMark: canWrite,
    canRequest: canWrite && mayRequest(account),
  };
}

/** Couverture `/api/v1/discover/covers/{source}/{image}`, `null` pour toute autre adresse. */
function coverOf(value: unknown): BookorbitDiscoverCover | null {
  const match = /^\/api\/v1\/discover\/covers\/([a-z]+)\/([^/?#]+)$/.exec(text(value) ?? '');
  if (match === null) return null;
  let image: string;
  try {
    image = decodeURIComponent(match[2] ?? '');
  } catch {
    return null;
  }
  const cover = bookorbitDiscoverCoverParamsSchema.safeParse({ source: match[1], image });
  return cover.success ? cover.data : null;
}

const SITE_HOSTS: Record<BookorbitDiscoverSource, RegExp> = {
  audible: /^www\.audible\.(?:com|co\.uk|de|fr|it|es|ca|com\.au|co\.jp|in|com\.br)$/,
  goodreads: /^www\.goodreads\.com$/,
};

function linkOf(raw: unknown): BookorbitSuggestion['links'][number][] {
  const source = isRecord(raw) ? sourceOf(raw.source) : null;
  const value = isRecord(raw) ? text(raw.url) : null;
  const id = isRecord(raw) ? text(raw.id) : null;
  if (source === null || value === null || !URL.canParse(value)) return [];
  if (id === null || !/^[A-Za-z0-9]{1,64}$/.test(id)) return [];
  const url = new URL(value);
  return url.protocol === 'https:' && SITE_HOSTS[source].test(url.host)
    ? [{ source, id, url: url.href }]
    : [];
}

function reasonOf(raw: unknown): BookorbitDiscoverReason[] {
  if (!isRecord(raw)) return [];
  const bookId = num(raw.bookId);
  const title = text(raw.title);
  const kind = oneOf(BOOKORBIT_DISCOVER_REASONS, raw.kind);
  // 0 : livre hors bibliothèque.
  return bookId !== null && Number.isInteger(bookId) && bookId > 0 && title !== null && kind
    ? [{ bookId, title, kind }]
    : [];
}

/** Note de chaque site (`ratings`), sinon celle de la couverture (`rating`, `ratingSource`). */
function ratingsOf(raw: Record<string, unknown>): BookorbitSuggestion['ratings'] {
  const entries = list(raw.ratings);
  const single = { source: raw.ratingSource, rating: raw.rating, count: raw.ratingCount };
  return (entries.length > 0 ? entries : [single]).flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const source = sourceOf(entry.source);
    const rating = num(entry.rating);
    if (source === null || rating === null || rating <= 0) return [];
    const count = num(entry.count);
    return [
      {
        source,
        rating: Math.min(5, rating),
        count: count === null || count < 0 ? null : Math.round(count),
      },
    ];
  });
}

function suggestionOf(raw: unknown): BookorbitSuggestion[] {
  if (!isRecord(raw)) return [];
  const key = text(raw.workKey);
  const title = text(raw.title);
  if (key === null || title === null) return [];
  const releaseDate = /^\d{4}-\d{2}-\d{2}/.exec(text(raw.releaseDate) ?? '')?.[0] ?? null;
  return [
    {
      key,
      title,
      authors: strings(raw.authors),
      narrators: strings(raw.narrators),
      cover: coverOf(raw.coverUrl),
      square: raw.coverShape === 'square',
      links: list(raw.links).flatMap(linkOf),
      seriesName: text(raw.seriesName),
      seriesIndex: text(raw.seriesIndex),
      description: text(raw.description),
      durationSeconds: positive(raw.durationSeconds),
      ratings: ratingsOf(raw),
      releaseDate:
        releaseDate === null || Number.isNaN(Date.parse(releaseDate)) ? null : releaseDate,
      reasons: list(raw.reasons).flatMap(reasonOf),
      saved: raw.saved === true,
    },
  ];
}

/** Page de suggestions (`DiscoverResponse`). */
export function normalizeDiscoverPage(
  raw: unknown,
  path: string,
  restarted = false,
): BookorbitDiscoverPage {
  if (!isRecord(raw) || !Array.isArray(raw.suggestions)) throw invalid(path);
  const outcome: BookorbitDiscoverOutcome = oneOf(BOOKORBIT_DISCOVER_OUTCOMES, raw.outcome) ?? 'ok';
  return {
    suggestions: raw.suggestions.flatMap(suggestionOf),
    outcome,
    partial: raw.partial === true,
    nextCursor: text(raw.nextCursor),
    retryAfterSeconds: positive(raw.retryAfterSeconds),
    restarted,
  };
}

const nextOffsetOf = (raw: Record<string, unknown>): number | null => positive(raw.nextOffset);

/** Livres enregistrés (`DiscoverySavedPage`), au format des suggestions. */
export function normalizeSavedPage(raw: unknown, path: string): BookorbitDiscoverPage {
  if (!isRecord(raw) || !Array.isArray(raw.works)) throw invalid(path);
  const next = nextOffsetOf(raw);
  const suggestions = raw.works.flatMap(suggestionOf).map((item) => ({ ...item, saved: true }));
  return {
    suggestions,
    outcome: suggestions.length > 0 ? 'ok' : 'empty',
    partial: false,
    nextCursor: next === null ? null : String(next),
    retryAfterSeconds: null,
    restarted: false,
  };
}

/** Livres masqués (`DiscoveryHiddenPage`), et auteurs et séries masqués (`null` : non lus). */
export function normalizeHidden(
  raw: unknown,
  mutes: unknown,
  path: string,
): BookorbitDiscoverHidden {
  if (!isRecord(raw) || !Array.isArray(raw.works)) throw invalid(path);
  return {
    books: raw.works.flatMap((work) =>
      suggestionOf(work).map((suggestion) => ({
        suggestion,
        reason:
          (isRecord(work) ? oneOf(BOOKORBIT_HIDE_REASONS, work.reason) : null) ??
          ('hidden' as const),
      })),
    ),
    mutes: list(mutes).flatMap((mute): BookorbitDiscoverMute[] => {
      if (!isRecord(mute)) return [];
      const kind = oneOf(['author', 'series'] as const, mute.kind);
      const name = text(mute.name);
      return kind === null || name === null ? [] : [{ kind, name }];
    }),
    nextOffset: nextOffsetOf(raw),
  };
}

/**
 * Livre au format `DiscoveryWork`. L'adresse des liens est refaite par
 * BookOrbit d'après leur identifiant, mais il l'exige dans le corps.
 */
export function workBodyOf(work: BookorbitDiscoverWork) {
  const { key, title, authors, cover, square, links, seriesName, seriesIndex } = work;
  return {
    workKey: key,
    title,
    authors,
    coverUrl:
      cover === null
        ? null
        : `/api/v1/discover/covers/${cover.source}/${encodeURIComponent(cover.image)}`,
    coverShape: square ? 'square' : 'portrait',
    links: links.map(({ source, id }) => ({
      source,
      id,
      url:
        source === 'audible'
          ? `https://www.audible.com/pd/${id}`
          : `https://www.goodreads.com/book/show/${id}`,
    })),
    ...(seriesName === null ? {} : { seriesName }),
    ...(seriesIndex === null ? {} : { seriesIndex }),
  };
}

/** Livres par question sur les demandes : 50 lignes au plus, une par type. */
export const REQUEST_LOOKUP_SIZE = 25;

const providerOf = ({ links: [link] }: BookorbitDiscoverWork) =>
  link === undefined ? {} : { providerKey: link.source, providerId: link.id };

/** Corps de `book-requests/availability` : une ligne par type de chaque livre. */
export const availabilityBodyOf = (works: readonly BookorbitDiscoverWork[]) => ({
  items: works.flatMap((work) =>
    BOOK_MEDIA_TYPES.map((mediaKind) => ({
      title: work.title.slice(0, 500),
      ...(work.authors[0] === undefined ? {} : { author: work.authors[0].slice(0, 255) }),
      mediaKind,
      ...providerOf(work),
    })),
  ),
});

/** Réponses de `book-requests/availability`, dans l'ordre des lignes envoyées. */
export function normalizeAvailability(
  raw: unknown,
  works: readonly BookorbitDiscoverWork[],
  path: string,
): BookorbitDiscoverRequestState[] {
  if (!Array.isArray(raw) || raw.length !== works.length * BOOK_MEDIA_TYPES.length)
    throw invalid(path);
  const standing = (value: unknown): BookorbitRequestStanding => {
    const entry = isRecord(value) ? value : {};
    return {
      owned: num(entry.ownedBookId) !== null,
      status: isRequestStatus(entry.existingRequestStatus) ? entry.existingRequestStatus : null,
      mine: entry.alreadySubscribed === true,
    };
  };
  return works.map(({ key }, index) => {
    const at = (kind: BookMediaType) =>
      standing(raw[index * BOOK_MEDIA_TYPES.length + BOOK_MEDIA_TYPES.indexOf(kind)]);
    return { key, ebook: at('ebook'), audiobook: at('audiobook') };
  });
}

/**
 * Corps de `POST book-requests`. Sans bibliothèque : celle par défaut de
 * BookOrbit. Sans couverture : BookOrbit n'accepte qu'une adresse publique.
 */
export function requestBodyOf(work: BookorbitDiscoverWork, mediaKind: BookMediaType) {
  const index = work.seriesIndex === null ? NaN : Number(work.seriesIndex);
  return {
    title: work.title.slice(0, 500),
    authors: work.authors.map((author) => author.slice(0, 255)),
    ...(work.seriesName === null ? {} : { seriesName: work.seriesName }),
    ...(work.seriesName !== null && Number.isInteger(index) && index >= 0
      ? { seriesIndex: index }
      : {}),
    mediaKind,
    ...providerOf(work),
  };
}

/** Demande créée ou rejointe (`BookRequestSubmitResult`). */
export function normalizeRequested(raw: unknown, path: string): BookorbitDiscoverRequested {
  const request = isRecord(raw) ? normalizeRequest(raw.request) : null;
  if (!isRecord(raw) || request === null) throw invalid(path);
  return { status: request.status, joined: raw.subscribed === true };
}
