// SPDX-License-Identifier: AGPL-3.0-or-later
// Client de l'API GraphQL publique d'AniList (#608), sur le socle
// `integrations/http` (délais, disjoncteur, `UpstreamError`) : ni compte, ni clé.
//
// - `season` : séries TV d'une saison (hiver, printemps, été, automne + année),
//   par popularité, page après page (`Page`, 50 fiches par page) ;
// - `cover` : affiche lue sur le CDN, servie par le proxy de Hubarr (aucune URL
//   d'AniList n'arrive au navigateur, la CSP ne l'autorise pas).
//
// Limite de requêtes : 90 par minute, abaissée par AniList quand l'API est
// dégradée (30 par minute fin 2026). Le client lit `X-RateLimit-Remaining` et
// `X-RateLimit-Reset` : la limite atteinte, il attend la remise à zéro avant la
// requête suivante. Un 429 est rejoué une fois après `Retry-After`, s'il ne
// dépasse pas une minute (au-delà : `UpstreamError` 429).
//
// Conditions d'usage d'AniList : gratuit en usage non commercial ; interdits
// l'usage comme stockage de données et la collecte massive. Hubarr ne lit
// qu'une saison à la demande, gardée une heure en cache.

import { ANILIST_COVER_FILE } from '@hubarr/shared';
import { UpstreamError, type HttpClient } from '../http';

export const ANILIST_TIMEOUT_MS = 15_000;
export const ANILIST_PAGE_SIZE = 50;
/** Pages lues au plus pour une saison (300 séries TV : jamais atteint). */
export const ANILIST_MAX_PAGES = 6;
/**
 * Dossier des affiches sur le CDN : le champ `coverImage.large` de l'API
 * pointe vers `medium/` (environ 200 Ko) ; `large/` sert l'`extraLarge`.
 */
export const ANILIST_COVER_SIZE = 'medium';
/** Attente maximale avant de rejouer une requête refusée par la limite. */
export const ANILIST_MAX_WAIT_MS = 60_000;

export const ANILIST_SEASON_QUERY = `query ($season: MediaSeason, $seasonYear: Int, $page: Int, $perPage: Int) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { hasNextPage }
    media(season: $season, seasonYear: $seasonYear, type: ANIME, format_in: [TV], isAdult: false, sort: POPULARITY_DESC) {
      id
      format
      title { romaji english native }
      synonyms
      startDate { year month day }
      seasonYear
      episodes
      genres
      coverImage { large }
      studios(isMain: true) { nodes { name } }
      relations { edges { relationType node { id type format } } }
    }
  }
}`;

/** Fiche d'un animé, ramenée à ce dont l'import a besoin. */
export interface AnilistMedia {
  id: number;
  titleRomaji: string | null;
  titleEnglish: string | null;
  titleNative: string | null;
  synonyms: string[];
  year: number | null;
  startDate: string | null;
  episodes: number | null;
  genres: string[];
  studio: string | null;
  cover: string | null;
  /** Fiches animées dont celle-ci est la suite (relation `PREQUEL`). */
  prequels: number[];
}

export interface AnilistImage {
  contentType: string;
  body: Uint8Array;
}

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
const int = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
const records = (value: unknown): Raw[] => (Array.isArray(value) ? value.filter(isRecord) : []);
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.flatMap((item) => text(item) ?? []) : [];

/** Nom de fichier d'une affiche du CDN (`…/cover/medium/bx21-abc.jpg`), sinon `null`. */
export function anilistCoverFile(url: unknown): string | null {
  const value = text(url);
  if (value === null) return null;
  const file = (value.split('?')[0] ?? '').split('/').pop() ?? '';
  return ANILIST_COVER_FILE.test(file) ? file : null;
}

/** Date AniList (`{ year, month, day }`) → `AAAA-MM-JJ`, `AAAA-MM` ou `AAAA`. */
export function anilistDate(value: unknown): string | null {
  if (!isRecord(value)) return null;
  const year = int(value.year);
  if (year === null) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  const month = int(value.month);
  const day = int(value.day);
  if (month === null) return String(year);
  return day === null
    ? `${String(year)}-${pad(month)}`
    : `${String(year)}-${pad(month)}-${pad(day)}`;
}

/** Fiche brute → `AnilistMedia` (`null` sans id). */
export function parseAnilistMedia(raw: Raw): AnilistMedia | null {
  const id = int(raw.id);
  if (id === null) return null;
  const title = isRecord(raw.title) ? raw.title : {};
  const start = isRecord(raw.startDate) ? raw.startDate : {};
  const studios = isRecord(raw.studios) ? records(raw.studios.nodes) : [];
  const relations = isRecord(raw.relations) ? records(raw.relations.edges) : [];
  return {
    id,
    titleRomaji: text(title.romaji),
    titleEnglish: text(title.english),
    titleNative: text(title.native),
    synonyms: strings(raw.synonyms),
    year: int(raw.seasonYear) ?? int(start.year),
    startDate: anilistDate(start),
    episodes: int(raw.episodes),
    genres: strings(raw.genres),
    studio: studios.map((studio) => text(studio.name)).find((name) => name !== null) ?? null,
    cover: anilistCoverFile(isRecord(raw.coverImage) ? raw.coverImage.large : null),
    prequels: relations.flatMap((edge) => {
      const node = isRecord(edge.node) ? edge.node : {};
      const nodeId = int(node.id);
      return edge.relationType === 'PREQUEL' && node.type === 'ANIME' && nodeId !== null
        ? [nodeId]
        : [];
    }),
  };
}

const header = (headers: Record<string, string | string[] | undefined>, name: string) => {
  const value = headers[name];
  return Array.isArray(value) ? value[0] : value;
};

export interface AnilistClientOptions {
  /** Client HTTP de l'API GraphQL. */
  api: () => HttpClient;
  /** Client HTTP du CDN des affiches. */
  covers: () => HttpClient;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export class AnilistClient {
  readonly #api: () => HttpClient;
  readonly #covers: () => HttpClient;
  readonly #now: () => number;
  readonly #sleep: (ms: number) => Promise<void>;
  /** Limite atteinte : pas de requête avant cet instant (ms). */
  #blockedUntil = 0;

  constructor(options: AnilistClientOptions) {
    this.#api = options.api;
    this.#covers = options.covers;
    this.#now = options.now ?? Date.now;
    this.#sleep =
      options.sleep ??
      ((ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms).unref();
        }));
  }

  /** Attente imposée par la limite, plafonnée (au-delà : erreur 429). */
  async #waitForLimit(): Promise<void> {
    const wait = this.#blockedUntil - this.#now();
    if (wait <= 0) return;
    if (wait > ANILIST_MAX_WAIT_MS) throw this.#rateLimited();
    await this.#sleep(wait);
  }

  #rateLimited(): UpstreamError {
    return new UpstreamError('http', {
      service: 'anilist',
      method: 'POST',
      path: '/',
      status: 429,
      message: 'AniList rate limit',
    });
  }

  /** Retient la remise à zéro annoncée quand la limite est atteinte. */
  #track(headers: Record<string, string | string[] | undefined>): void {
    const remaining = Number(header(headers, 'x-ratelimit-remaining'));
    const reset = Number(header(headers, 'x-ratelimit-reset'));
    if (Number.isFinite(remaining) && remaining <= 0 && Number.isFinite(reset) && reset > 0) {
      this.#blockedUntil = Math.max(this.#blockedUntil, reset * 1000);
    }
  }

  async #query(query: string, variables: Record<string, unknown>): Promise<Raw> {
    for (let attempt = 0; ; attempt += 1) {
      await this.#waitForLimit();
      const response = await this.#api().request({
        method: 'POST',
        path: '/',
        json: { query, variables },
        timeoutMs: ANILIST_TIMEOUT_MS,
        acceptStatus: (status) => status === 429,
      });
      this.#track(response.headers);
      if (response.status === 429) {
        const retryAfter = Number(header(response.headers, 'retry-after'));
        const wait = Number.isFinite(retryAfter) && retryAfter >= 0 ? retryAfter * 1000 : 60_000;
        this.#blockedUntil = Math.max(this.#blockedUntil, this.#now() + wait);
        if (attempt > 0 || wait > ANILIST_MAX_WAIT_MS) throw this.#rateLimited();
        continue;
      }
      const data = isRecord(response.data) ? response.data : {};
      const errors = records(data.errors);
      if (errors.length > 0 || !isRecord(data.data)) {
        throw new UpstreamError('invalid_response', {
          service: 'anilist',
          method: 'POST',
          path: '/',
          status: response.status,
          message: text(errors[0]?.message) ?? 'invalid GraphQL response',
        });
      }
      return data.data;
    }
  }

  /** Séries TV d'une saison, par popularité (doublons de pages écartés). */
  async season(season: string, year: number): Promise<AnilistMedia[]> {
    const out = new Map<number, AnilistMedia>();
    for (let page = 1; page <= ANILIST_MAX_PAGES; page += 1) {
      const data = await this.#query(ANILIST_SEASON_QUERY, {
        season,
        seasonYear: year,
        page,
        perPage: ANILIST_PAGE_SIZE,
      });
      const result = isRecord(data.Page) ? data.Page : {};
      for (const raw of records(result.media)) {
        const media = parseAnilistMedia(raw);
        if (media !== null && !out.has(media.id)) out.set(media.id, media);
      }
      const info = isRecord(result.pageInfo) ? result.pageInfo : {};
      if (info.hasNextPage !== true) break;
    }
    return [...out.values()];
  }

  /** Affiche du CDN ; `null` si elle n'existe pas. */
  async cover(file: string): Promise<AnilistImage | null> {
    if (!ANILIST_COVER_FILE.test(file)) return null;
    try {
      const response = await this.#covers().request<Uint8Array>({
        path: `/${ANILIST_COVER_SIZE}/${encodeURIComponent(file)}`,
        responseType: 'bytes',
        timeoutMs: ANILIST_TIMEOUT_MS,
      });
      const type = header(response.headers, 'content-type') ?? 'image/jpeg';
      if (!type.startsWith('image/')) return null;
      return { contentType: type, body: response.data };
    } catch (error) {
      if (error instanceof UpstreamError && error.kind === 'http' && error.info.status === 404) {
        return null;
      }
      throw error;
    }
  }
}
