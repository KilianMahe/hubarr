// SPDX-License-Identifier: AGPL-3.0-or-later
// Client du catalogue public d'Audible (#459), sur le socle `integrations/http`
// (délais, disjoncteur par marché, `UpstreamError`) : ni compte, ni clé.
//
// - `search` : recherche par mots-clés (titre, auteur, série), par pertinence ;
// - `searchAuthor` : livres d'un auteur (séries de l'auteur, #461) ;
// - `product` : fiche d'un ASIN (avec ses `relationships` pour une série) ;
// - `details` : fiche détaillée d'un tome (résumé, narrateurs, durée, langue,
//   éditeur, version ; page d'un tome, #532) ;
// - `products` : fiches par lots de 40 ASIN (limite de l'API) ;
// - `seriesBooks` : une série et ses tomes (enfants `series` des
//   `relationships`, avec leur numéro), triés par numéro ; une série sans
//   image prend la couverture du dernier tome qui en a une ;
// - `image` : couverture lue sur le CDN, servie par le proxy de Hubarr (aucune
//   URL du catalogue n'arrive au navigateur).
//
// Les réponses sont ramenées à `AudibleProduct` ; la couverture est gardée par
// son seul nom de fichier (`51abc._SL500_.jpg`).

import {
  AUDIBLE_IMAGE_FILE,
  audibleDateKnown,
  audibleSequenceKey,
  audibleWebUrl,
  type AudibleBookDetails,
  type AudibleMarket,
  type AudibleProduct,
} from '@hubarr/shared';
import { UpstreamError, type HttpClient } from '../http';

/** Le catalogue est sur Internet : délai généreux (20 s dans audible-notify). */
export const AUDIBLE_TIMEOUT_MS = 20_000;
/** ASIN au plus par appel groupé. */
export const AUDIBLE_BATCH_SIZE = 40;
export const AUDIBLE_RESPONSE_GROUPS = 'product_desc,product_attrs,media,series,contributors';
/** Résultats d'une recherche. */
export const AUDIBLE_SEARCH_LIMIT = 20;
/** Livres d'un auteur lus pour en trouver les séries (maximum de l'API). */
export const AUDIBLE_AUTHOR_LIMIT = 50;

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
const records = (value: unknown): Raw[] => (Array.isArray(value) ? value.filter(isRecord) : []);
const names = (value: unknown): string =>
  records(value)
    .map((item) => text(item.name))
    .filter((name): name is string => name !== null)
    .join(', ');

/** Nom de fichier d'une image du CDN (`…/images/I/51abc._SL500_.jpg`), sinon `null`. */
export function audibleImageFile(url: unknown): string | null {
  const value = text(url);
  if (value === null) return null;
  const segments = (value.split('?')[0] ?? '').split('/');
  const file = segments.pop() ?? '';
  // Seul `…/images/I/<fichier>` est accepté, sans segment `..`.
  if (segments.includes('..') || segments.slice(-2).join('/') !== 'images/I') return null;
  return AUDIBLE_IMAGE_FILE.test(file) ? file : null;
}

/** Fiche brute du catalogue → `AudibleProduct` (`null` sans ASIN ni titre). */
export function parseAudibleProduct(raw: Raw, market: AudibleMarket): AudibleProduct | null {
  const asin = text(raw.asin);
  const title = text(raw.title);
  if (asin === null || title === null) return null;
  const images = isRecord(raw.product_images) ? raw.product_images : {};
  return {
    asin,
    kind: raw.content_delivery_type === 'BookSeries' ? 'series' : 'book',
    title,
    subtitle: text(raw.subtitle),
    authors: names(raw.authors),
    narrators: names(raw.narrators),
    image: audibleImageFile(images['500'] ?? Object.values(images)[0]),
    releaseDate: text(raw.release_date) ?? text(raw.issue_date),
    series: records(raw.series).flatMap((item) => {
      const seriesAsin = text(item.asin);
      return seriesAsin === null
        ? []
        : [{ asin: seriesAsin, title: text(item.title), sequence: text(item.sequence) }];
    }),
    url: audibleWebUrl(market, asin),
  };
}

/**
 * Résumé HTML du catalogue (`publisher_summary`, sinon
 * `merchandising_summary`) → texte brut : paragraphes et sauts de ligne
 * gardés, balises retirées, entités courantes décodées.
 */
export function plainSummary(html: unknown): string | null {
  const value = text(html);
  if (value === null) return null;
  const ENTITIES: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: '\u00a0',
    laquo: '«',
    raquo: '»',
    lsquo: '‘',
    rsquo: '’',
    ldquo: '“',
    rdquo: '”',
    ndash: '–',
    mdash: '—',
    hellip: '…',
  };
  const plain = value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (entity, name: string) => {
      if (!name.startsWith('#')) return ENTITIES[name.toLowerCase()] ?? entity;
      const hex = name[1] === 'x' || name[1] === 'X';
      const code = hex ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
      // Point de code hors Unicode : l'entité reste telle quelle.
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : entity;
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return plain === '' ? null : plain;
}

/** Fiche brute d'un tome → `AudibleBookDetails` (#532). */
export function parseAudibleDetails(raw: Raw, product: AudibleProduct): AudibleBookDetails {
  const runtime = raw.runtime_length_min;
  const format = text(raw.format_type)?.toLowerCase();
  return {
    asin: product.asin,
    summary: plainSummary(raw.publisher_summary) ?? plainSummary(raw.merchandising_summary),
    authors: product.authors,
    narrators: product.narrators,
    runtimeMinutes:
      typeof runtime === 'number' && Number.isInteger(runtime) && runtime > 0 ? runtime : null,
    language: text(raw.language)?.toLowerCase() ?? null,
    publisher: text(raw.publisher_name),
    format: format === 'unabridged' || format === 'abridged' ? format : null,
    series: product.series,
  };
}

export interface AudibleSeriesBook extends AudibleProduct {
  sequence: string | null;
}

export interface AudibleImage {
  contentType: string;
  body: Uint8Array;
}

export interface AudibleClientOptions {
  /** Client HTTP de l'API d'un marché. */
  api: (market: AudibleMarket) => HttpClient;
  /** Client HTTP du CDN des couvertures. */
  images: () => HttpClient;
}

export class AudibleClient {
  readonly #api: (market: AudibleMarket) => HttpClient;
  readonly #images: () => HttpClient;

  constructor(options: AudibleClientOptions) {
    this.#api = options.api;
    this.#images = options.images;
  }

  #get(
    market: AudibleMarket,
    path: string,
    query: Record<string, string | number>,
    signal?: AbortSignal,
  ) {
    return this.#api(market).get(`/1.0${path}`, query, {
      timeoutMs: AUDIBLE_TIMEOUT_MS,
      ...(signal === undefined ? {} : { signal }),
    });
  }

  /** `signal` : abandon par l'appelant (recherche annulée, #624). */
  async search(
    market: AudibleMarket,
    keywords: string,
    signal?: AbortSignal,
  ): Promise<AudibleProduct[]> {
    const data = await this.#get(
      market,
      '/catalog/products',
      {
        keywords,
        num_results: AUDIBLE_SEARCH_LIMIT,
        response_groups: AUDIBLE_RESPONSE_GROUPS,
        products_sort_by: 'Relevance',
      },
      signal,
    );
    return records(isRecord(data) ? data.products : null).flatMap(
      (raw) => parseAudibleProduct(raw, market) ?? [],
    );
  }

  /** Livres d'un auteur (paramètre `author` du catalogue), par pertinence (#461). */
  async searchAuthor(market: AudibleMarket, author: string): Promise<AudibleProduct[]> {
    const data = await this.#get(market, '/catalog/products', {
      author,
      num_results: AUDIBLE_AUTHOR_LIMIT,
      response_groups: AUDIBLE_RESPONSE_GROUPS,
      products_sort_by: 'Relevance',
    });
    return records(isRecord(data) ? data.products : null).flatMap(
      (raw) => parseAudibleProduct(raw, market) ?? [],
    );
  }

  /** Fiche d'un ASIN ; absent du marché : `UpstreamError` 404. */
  async product(
    market: AudibleMarket,
    asin: string,
    withRelationships = false,
    signal?: AbortSignal,
  ): Promise<{ product: AudibleProduct; raw: Raw }> {
    const data = await this.#get(
      market,
      `/catalog/products/${encodeURIComponent(asin)}`,
      { response_groups: AUDIBLE_RESPONSE_GROUPS + (withRelationships ? ',relationships' : '') },
      signal,
    );
    const raw = isRecord(data) && isRecord(data.product) ? data.product : {};
    const product = parseAudibleProduct(raw, market);
    if (product === null) {
      throw new UpstreamError('http', {
        service: 'audible',
        status: 404,
        path: `/1.0/catalog/products/${asin}`,
        message: 'product not found',
      });
    }
    return { product, raw };
  }

  /** Fiche détaillée d'un tome (#532) ; absent du marché : `UpstreamError` 404. */
  async details(market: AudibleMarket, asin: string): Promise<AudibleBookDetails> {
    const { product, raw } = await this.product(market, asin);
    return parseAudibleDetails(raw, product);
  }

  async products(market: AudibleMarket, asins: readonly string[]): Promise<AudibleProduct[]> {
    const out: AudibleProduct[] = [];
    for (let start = 0; start < asins.length; start += AUDIBLE_BATCH_SIZE) {
      const data = await this.#get(market, '/catalog/products', {
        asins: asins.slice(start, start + AUDIBLE_BATCH_SIZE).join(','),
        response_groups: AUDIBLE_RESPONSE_GROUPS,
      });
      out.push(
        ...records(isRecord(data) ? data.products : null).flatMap(
          (raw) => parseAudibleProduct(raw, market) ?? [],
        ),
      );
    }
    return out;
  }

  /** Série et ses tomes, triés par numéro. */
  async seriesBooks(
    market: AudibleMarket,
    asin: string,
  ): Promise<{ series: AudibleProduct; books: AudibleSeriesBook[] }> {
    const { product: series, raw } = await this.product(market, asin, true);
    const sequences = new Map<string, string | null>();
    for (const relation of records(raw.relationships)) {
      const child = text(relation.asin);
      if (
        child !== null &&
        relation.relationship_type === 'series' &&
        relation.relationship_to_product === 'child'
      ) {
        sequences.set(child, text(relation.sequence) ?? text(relation.sort));
      }
    }
    const books = (await this.products(market, [...sequences.keys()]))
      .map((book) => ({ ...book, sequence: sequences.get(book.asin) ?? null }))
      .sort((a, b) => audibleSequenceKey(a.sequence) - audibleSequenceKey(b.sequence));
    // Les séries n'ont pas d'image : couverture du dernier tome qui en a une
    // (les tomes annoncés en avance n'en ont souvent pas encore), en écartant
    // les fiches à date fictive.
    const latest = [...books]
      .reverse()
      .find((book) => book.image && audibleDateKnown(book.releaseDate));
    const image = series.image ?? latest?.image ?? null;
    return { series: { ...series, image }, books };
  }

  /** Couverture du CDN ; `null` si elle n'existe pas. */
  async image(file: string): Promise<AudibleImage | null> {
    try {
      const response = await this.#images().request<Uint8Array>({
        path: `/images/I/${encodeURIComponent(file)}`,
        responseType: 'bytes',
        timeoutMs: AUDIBLE_TIMEOUT_MS,
      });
      const type = response.headers['content-type'];
      const contentType = (Array.isArray(type) ? type[0] : type) ?? 'image/jpeg';
      if (!contentType.startsWith('image/')) return null;
      return { contentType, body: response.data };
    } catch (error) {
      if (error instanceof UpstreamError && error.kind === 'http' && error.info.status === 404) {
        return null;
      }
      throw error;
    }
  }
}
