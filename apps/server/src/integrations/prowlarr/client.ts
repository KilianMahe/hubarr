// SPDX-License-Identifier: AGPL-3.0-or-later
// Client Prowlarr (API v1) : port de `Service/Media/ProwlarrClient.php`.
// P3c.1 : indexeurs (liste, statuts, statistiques, catégories, actions
// groupées, test global), santé, applications, profils d'application,
// étiquettes, historique d'un indexeur et commandes.
//
// Les ressources à schéma (indexeurs, puis applications, clients et
// notifications en P3c.3) passent par les méthodes génériques
// d'`ArrResourceClient` (liste, création, modification, suppression, test),
// comme l'administration Radarr/Sonarr ; leurs secrets sont masqués par les
// routes (`arr/secrets.ts`). Les lectures typées viennent de la spec OpenAPI
// épinglée (`tools/openapi/prowlarr.json`, Prowlarr v3.0.2).

import type {
  ProwlarrAppProfile,
  ProwlarrApplicationSummary,
  ProwlarrCategory,
  ProwlarrHealth,
  ProwlarrIndexerBulkRequest,
  ProwlarrIndexerHistory,
  ProwlarrIndexerStats,
  ProwlarrRelease,
  ProwlarrTestAll,
} from '@hubarr/shared';
import { ArrResourceClient, type ArrRecord } from '../arr/admin';
import { ARR_ACTION_TIMEOUT_MS } from '../arr/client';
import { TypedApi } from '../arr/typed-api';
import { UpstreamError, type HttpClient, type UpstreamResponse } from '../http';
import {
  normalizeApplication,
  normalizeCategory,
  normalizeHealth,
  normalizeHistory,
  normalizeRelease,
  normalizeStats,
  normalizeTestResults,
} from './normalize';
import type {
  ProwlarrCommandResource,
  ProwlarrIndexerBulkResource,
  ProwlarrIndexerResource,
  ProwlarrIndexerStatusResource,
  ProwlarrPaths,
  ProwlarrSystemResource,
  ProwlarrTagResource,
} from './types';

/** Chemin des indexeurs (ressource à schéma). */
export const PROWLARR_INDEXERS = '/api/v1/indexer';

/** Test global : Prowlarr teste chaque indexeur actif en direct (30 s comme l'original). */
export const TEST_ALL_TIMEOUT_MS = 30_000;

/** Recherche : 100 résultats au plus, 90 s (chaque indexeur est interrogé en direct). */
export const SEARCH_LIMIT = 100;
export const SEARCH_TIMEOUT_MS = 90_000;

/** Récupération d'un `.torrent` ou d'un `.nzb` par Prowlarr (il interroge l'indexeur). */
export const RELEASE_DOWNLOAD_TIMEOUT_MS = 30_000;

/** Version d'une recherche avec ses liens de téléchargement (serveur seulement, #531). */
export type ProwlarrReleaseWithLinks = ProwlarrRelease & {
  downloadUrl: string | null;
  magnetUrl: string | null;
};

/** Version récupérée : lien magnet, ou fichier `.torrent` / `.nzb`. */
export type ProwlarrDownload =
  { kind: 'magnet'; uri: string } | { kind: 'file'; content: Buffer; fileName: string | null };

function linkOf(value: string | null | undefined): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/** Chemin `/<indexerId>/download` et paramètres d'un lien de Prowlarr, sinon `null`. */
export function downloadTarget(
  downloadUrl: string,
): { path: string; query: Record<string, string> } | null {
  let url: URL;
  try {
    url = new URL(downloadUrl);
  } catch {
    return null;
  }
  const match = /\/(\d+)\/download\/?$/.exec(url.pathname);
  if (match?.[1] === undefined) return null;
  return { path: `/${match[1]}/download`, query: Object.fromEntries(url.searchParams) };
}

function isRedirect(status: number): boolean {
  return status >= 300 && status < 400;
}

function headerValue(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' && first !== '' ? first : null;
}

/** Nom du fichier annoncé (`Content-Disposition`), réduit à son dernier segment. */
function dispositionName(value: string | string[] | undefined): string | null {
  const header = headerValue(value);
  if (header === null) return null;
  const encoded = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(header)?.[1];
  let name = encoded === undefined ? /filename="?([^";]+)"?/i.exec(header)?.[1] : undefined;
  if (encoded !== undefined) {
    try {
      name = decodeURIComponent(encoded.trim().replace(/^"|"$/g, ''));
    } catch {
      name = undefined;
    }
  }
  const base = name?.split(/[\\/]/).pop()?.replace(/\0/g, '').trim();
  return base === undefined || base === '' ? null : base;
}

function asFile(response: UpstreamResponse<Uint8Array>): ProwlarrDownload {
  return {
    kind: 'file',
    content: Buffer.from(response.data),
    fileName: dispositionName(response.headers['content-disposition']),
  };
}

/** Historique d'un indexeur : 30 derniers évènements (fiche de l'original). */
export const INDEXER_HISTORY_LIMIT = 30;

export class ProwlarrClient extends ArrResourceClient {
  readonly api: TypedApi<ProwlarrPaths>;

  constructor(http: HttpClient) {
    super(http);
    this.api = new TypedApi<ProwlarrPaths>(http);
  }

  // ── Système ────────────────────────────────────────────────────────────────

  async systemStatus(): Promise<ProwlarrSystemResource | null> {
    return this.api.get('/api/v1/system/status');
  }

  async health(): Promise<ProwlarrHealth[]> {
    return ((await this.api.get('/api/v1/health')) ?? []).flatMap(
      (item) => normalizeHealth(item) ?? [],
    );
  }

  // ── Indexeurs ──────────────────────────────────────────────────────────────

  async rawIndexers(): Promise<ProwlarrIndexerResource[]> {
    return (await this.api.get('/api/v1/indexer')) ?? [];
  }

  async indexerStatuses(): Promise<ProwlarrIndexerStatusResource[]> {
    return (await this.api.get('/api/v1/indexerstatus')) ?? [];
  }

  /** Statistiques depuis `since` (date ISO), ou depuis toujours sans date. */
  async indexerStats(since?: string): Promise<ProwlarrIndexerStats> {
    return normalizeStats(
      await this.api.get(
        '/api/v1/indexerstats',
        since === undefined ? {} : { query: { startDate: since } },
      ),
    );
  }

  async defaultCategories(): Promise<ProwlarrCategory[]> {
    return ((await this.api.get('/api/v1/indexer/categories')) ?? []).flatMap(
      (item) => normalizeCategory(item) ?? [],
    );
  }

  /** Modification groupée (`PUT /indexer/bulk`) : seuls les champs présents changent. */
  async bulkUpdateIndexers(request: ProwlarrIndexerBulkRequest): Promise<void> {
    const body: ProwlarrIndexerBulkResource = { ids: [...request.ids] };
    if (request.enable !== undefined) body.enable = request.enable;
    if (request.appProfileId !== undefined) body.appProfileId = request.appProfileId;
    if (request.priority !== undefined) body.priority = request.priority;
    // Étiquettes appliquées seulement si la requête en porte (ajout par défaut).
    if (request.tags !== undefined) {
      body.tags = [...request.tags];
      body.applyTags = request.applyTags ?? 'add';
    }
    await this.api.put('/api/v1/indexer/bulk', { body, timeoutMs: ARR_ACTION_TIMEOUT_MS });
  }

  async bulkDeleteIndexers(ids: readonly number[]): Promise<void> {
    await this.removeBulk(PROWLARR_INDEXERS, ids);
  }

  /**
   * Test de tous les indexeurs actifs. Prowlarr répond 400 avec les mêmes
   * résultats quand l'un d'eux échoue : les deux réponses sont lues.
   */
  async testAllIndexers(): Promise<ProwlarrTestAll> {
    const response = await this.http.request({
      method: 'POST',
      path: `${PROWLARR_INDEXERS}/testall`,
      timeoutMs: TEST_ALL_TIMEOUT_MS,
      acceptStatus: (status) => status === 400,
    });
    const results = normalizeTestResults(response.data);
    return {
      ok: response.status < 300 && results.every((result) => result.isValid),
      results,
    };
  }

  async indexerHistory(
    indexerId: number,
    limit = INDEXER_HISTORY_LIMIT,
  ): Promise<ProwlarrIndexerHistory[]> {
    const records =
      (await this.api.get('/api/v1/history/indexer', { query: { indexerId, limit } })) ?? [];
    return records
      .flatMap((record) => normalizeHistory(record) ?? [])
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  }

  // ── Recherche ──────────────────────────────────────────────────────────────

  /**
   * Recherche sur tous les indexeurs (ou un seul) : 100 résultats au plus,
   * comme l'original ; Prowlarr interroge chaque indexeur en direct.
   */
  async search(query: string, indexerId?: number): Promise<ProwlarrRelease[]> {
    const releases =
      (await this.api.get('/api/v1/search', {
        query: {
          query,
          type: 'search',
          limit: SEARCH_LIMIT,
          ...(indexerId === undefined ? {} : { indexerIds: [indexerId] }),
        },
        timeoutMs: SEARCH_TIMEOUT_MS,
      })) ?? [];
    return releases.flatMap((release) => normalizeRelease(release) ?? []);
  }

  /**
   * Recherche restreinte à des indexeurs et à des catégories Newznab/Torznab
   * (chaîne « Livres audio », #510) : 100 résultats au plus, 90 s. Chaque
   * version garde ses liens de téléchargement (#531), à ne jamais renvoyer au
   * navigateur : ils portent la clé de Prowlarr.
   */
  async searchIn(
    query: string,
    filter: { indexerIds: readonly number[]; categories: readonly number[] },
  ): Promise<ProwlarrReleaseWithLinks[]> {
    const releases =
      (await this.api.get('/api/v1/search', {
        query: {
          query,
          type: 'search',
          limit: SEARCH_LIMIT,
          indexerIds: [...filter.indexerIds],
          categories: [...filter.categories],
        },
        timeoutMs: SEARCH_TIMEOUT_MS,
      })) ?? [];
    return releases.flatMap((raw) => {
      const release = normalizeRelease(raw);
      if (release === null) return [];
      return [
        {
          ...release,
          downloadUrl: linkOf(raw.downloadUrl),
          magnetUrl: linkOf(raw.magnetUrl),
        },
      ];
    });
  }

  /**
   * Récupère une version par son lien de téléchargement Prowlarr
   * (`…/<indexerId>/download?apikey=…&link=…`), toujours demandé à l'URL
   * configurée dans Hubarr (Prowlarr écrit l'adresse qu'il se connaît, pas
   * forcément joignable). Une redirection est suivie une fois : vers un magnet
   * (indexeur en mode « redirection »), ou vers le fichier chez l'indexeur.
   */
  async fetchRelease(downloadUrl: string): Promise<ProwlarrDownload> {
    const target = downloadTarget(downloadUrl);
    if (target === null) {
      throw new UpstreamError('invalid_response', {
        service: 'prowlarr',
        method: 'GET',
        path: '/download',
        message: 'unexpected download link',
      });
    }
    const response = await this.http.request<Uint8Array>({
      method: 'GET',
      path: target.path,
      query: target.query,
      headers: { accept: '*/*' },
      responseType: 'bytes',
      timeoutMs: RELEASE_DOWNLOAD_TIMEOUT_MS,
      acceptStatus: isRedirect,
    });
    if (!isRedirect(response.status)) return asFile(response);
    const location = headerValue(response.headers.location);
    if (location === null) {
      throw new UpstreamError('invalid_response', {
        service: 'prowlarr',
        method: 'GET',
        path: target.path,
        status: response.status,
        message: 'redirect without location',
      });
    }
    if (location.toLowerCase().startsWith('magnet:')) return { kind: 'magnet', uri: location };
    const url = new URL(location, this.http.urlFor(target.path));
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new UpstreamError('invalid_response', {
        service: 'prowlarr',
        method: 'GET',
        path: target.path,
        status: response.status,
        message: 'unsupported redirect',
      });
    }
    const external = this.http.derive({ baseUrl: url.origin, instance: 'release-download' });
    const next = await external.request<Uint8Array>({
      method: 'GET',
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      headers: { accept: '*/*' },
      responseType: 'bytes',
      timeoutMs: RELEASE_DOWNLOAD_TIMEOUT_MS,
      trackHealth: false,
      acceptStatus: isRedirect,
    });
    if (isRedirect(next.status)) {
      const magnet = headerValue(next.headers.location);
      if (magnet?.toLowerCase().startsWith('magnet:') === true)
        return { kind: 'magnet', uri: magnet };
      throw new UpstreamError('invalid_response', {
        service: 'prowlarr',
        method: 'GET',
        path: url.pathname,
        status: next.status,
        message: 'too many redirects',
      });
    }
    return asFile(next);
  }

  /** Grab d'un résultat, envoyé par Prowlarr au client de téléchargement de l'indexeur. */
  async grab(guid: string, indexerId: number): Promise<void> {
    await this.http.request({
      method: 'POST',
      path: '/api/v1/search',
      json: { guid, indexerId },
      timeoutMs: TEST_ALL_TIMEOUT_MS,
      responseType: 'none',
    });
  }

  // ── Applications, profils, étiquettes ──────────────────────────────────────

  async applications(): Promise<ProwlarrApplicationSummary[]> {
    return ((await this.api.get('/api/v1/applications')) ?? []).flatMap(
      (item) => normalizeApplication(item) ?? [],
    );
  }

  async appProfiles(): Promise<ProwlarrAppProfile[]> {
    return ((await this.api.get('/api/v1/appprofile')) ?? []).flatMap((profile) =>
      typeof profile.id === 'number'
        ? [
            {
              id: profile.id,
              name: profile.name ?? `#${profile.id}`,
              enableRss: profile.enableRss === true,
              enableAutomaticSearch: profile.enableAutomaticSearch === true,
              enableInteractiveSearch: profile.enableInteractiveSearch === true,
              minimumSeeders: profile.minimumSeeders ?? 0,
            },
          ]
        : [],
    );
  }

  async tags(): Promise<{ id: number; label: string }[]> {
    return ((await this.api.get('/api/v1/tag')) ?? []).flatMap(tagOf);
  }

  async createTag(label: string): Promise<{ id: number; label: string } | null> {
    const created = await this.api.post('/api/v1/tag', { body: { label } });
    return created === null ? null : (tagOf(created)[0] ?? null);
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  /** Lance une commande et renvoie son identifiant (`null` si Prowlarr n'en donne pas). */
  async command(name: string): Promise<number | null> {
    const created = await this.http.post<ArrRecord | null>('/api/v1/command', { name });
    return typeof created?.id === 'number' ? created.id : null;
  }

  async commandStatus(id: number): Promise<ProwlarrCommandResource | null> {
    return this.api.get('/api/v1/command/{id}', { params: { id } });
  }
}

function tagOf(tag: ProwlarrTagResource): { id: number; label: string }[] {
  return typeof tag.id === 'number' ? [{ id: tag.id, label: tag.label ?? `#${tag.id}` }] : [];
}
