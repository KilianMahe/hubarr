// SPDX-License-Identifier: AGPL-3.0-or-later
// Fabrique des clients HTTP des services à clé d'API (Radarr, Sonarr, Lidarr, Prowlarr,
// Seerr, Bazarr, BookOrbit, Audiobookshelf) sur le socle `integrations/http`, et clients typés par service.
//
// Pas de cache de clients : un client à clé d'API ne garde aucun état (le
// disjoncteur vit dans `app.upstream.health`, partagé), et le reconstruire à
// chaque requête suit sans effort une modification de l'instance.

import type { FastifyInstance } from 'fastify';
import { HttpClient, UpstreamError, apiKeyHeader, bearer } from '../../integrations/http';
import { arrApiPath } from '../../integrations/arr/client';
import { RadarrClient } from '../../integrations/radarr/client';
import { ChaptarrClient } from '../../integrations/chaptarr/client';
import { BOOKORBIT_DEFAULT_TIMEOUT_MS, BookorbitClient } from '../../integrations/bookorbit/client';
import {
  AUDIOBOOKSHELF_DEFAULT_TIMEOUT_MS,
  AudiobookshelfClient,
} from '../../integrations/audiobookshelf/client';
import { LidarrClient } from '../../integrations/lidarr/client';
import { SonarrClient } from '../../integrations/sonarr/client';
import { apiKeyOf, type InstanceRow } from '../instances/instances';
import { isServiceConfigured, readServiceConfig } from './config';
import { isInstanceType } from '@hubarr/shared';

function options(app: FastifyInstance) {
  return {
    health: app.upstream.health,
    logger: app.log,
    ...(app.upstream.dispatcher ? { dispatcher: app.upstream.dispatcher } : {}),
  };
}

/**
 * Client d'une instance Radarr/Sonarr/Lidarr (disjoncteur propre à
 * l'instance). Lidarr sert en `/api/v1` les chemins communs écrits en
 * `/api/v3` (administration, lot 35b).
 */
export function arrClient(app: FastifyInstance, row: InstanceRow): HttpClient {
  return new HttpClient({
    service: isInstanceType(row.type) ? row.type : 'radarr',
    instance: row.slug,
    baseUrl: row.url,
    auth: apiKeyHeader('X-Api-Key', apiKeyOf(row) ?? ''),
    ...(row.type === 'lidarr' ? { rewritePath: (path: string) => arrApiPath(path, 'v1') } : {}),
    ...options(app),
  });
}

/** Client typé d'une instance Radarr. */
export function radarrClient(app: FastifyInstance, row: InstanceRow): RadarrClient {
  if (row.type !== 'radarr')
    throw new TypeError(`instance ${row.slug} : type ${row.type}, radarr attendu`);
  return new RadarrClient(arrClient(app, row));
}

/** Client typé d'une instance Sonarr. */
export function sonarrClient(app: FastifyInstance, row: InstanceRow): SonarrClient {
  if (row.type !== 'sonarr')
    throw new TypeError(`instance ${row.slug} : type ${row.type}, sonarr attendu`);
  return new SonarrClient(arrClient(app, row));
}

/** Client typé d'une instance Lidarr. */
export function lidarrClient(app: FastifyInstance, row: InstanceRow): LidarrClient {
  if (row.type !== 'lidarr')
    throw new TypeError(`instance ${row.slug} : type ${row.type}, lidarr attendu`);
  return new LidarrClient(arrClient(app, row));
}

/** Client typé de Chaptarr (instance unique, lot 36) ; lève `not_configured` s'il ne l'est pas. */
export function chaptarrClient(app: FastifyInstance): ChaptarrClient {
  return new ChaptarrClient(apiKeyServiceClient(app, 'chaptarr'));
}

/** Client typé de BookOrbit (#507) ; lève `not_configured` s'il ne l'est pas. */
export function bookorbitClient(app: FastifyInstance): BookorbitClient {
  return new BookorbitClient(apiKeyServiceClient(app, 'bookorbit'));
}

/**
 * Client typé d'Audiobookshelf (#616), clé en `Authorization: Bearer` : celle
 * de l'administration, ou la clé personnelle d'un compte (#619), toujours à
 * l'adresse configurée par l'admin ; lève `not_configured` s'il ne l'est pas.
 */
export function audiobookshelfClient(
  app: FastifyInstance,
  personalKey?: string,
): AudiobookshelfClient {
  if (!isServiceConfigured(app.db, 'audiobookshelf')) {
    throw new UpstreamError('not_configured', { service: 'audiobookshelf' });
  }
  const config = readServiceConfig(app.db, 'audiobookshelf');
  return new AudiobookshelfClient(
    new HttpClient({
      service: 'audiobookshelf',
      baseUrl: config.url,
      auth: bearer(personalKey ?? config.apiKey),
      timeoutMs: AUDIOBOOKSHELF_DEFAULT_TIMEOUT_MS,
      ...options(app),
    }),
  );
}

/**
 * Client de Prowlarr, de Chaptarr, de Seerr, de Bazarr ou de BookOrbit ; lève
 * `not_configured` s'il ne l'est pas.
 */
export function apiKeyServiceClient(
  app: FastifyInstance,
  service: 'prowlarr' | 'chaptarr' | 'seerr' | 'bazarr' | 'bookorbit',
): HttpClient {
  if (!isServiceConfigured(app.db, service)) {
    throw new UpstreamError('not_configured', { service });
  }
  const config = readServiceConfig(app.db, service);
  return new HttpClient({
    service,
    baseUrl: config.url,
    auth: apiKeyHeader(service === 'bazarr' ? 'X-API-KEY' : 'X-Api-Key', config.apiKey),
    // Chaptarr sert en `/api/v1` les chemins communs de l'administration *arr,
    // écrits en `/api/v3` (lot 36b) ; ses propres appels sont déjà en v1.
    ...(service === 'chaptarr' ? { rewritePath: (path: string) => arrApiPath(path, 'v1') } : {}),
    ...(service === 'bookorbit' ? { timeoutMs: BOOKORBIT_DEFAULT_TIMEOUT_MS } : {}),
    ...options(app),
  });
}
