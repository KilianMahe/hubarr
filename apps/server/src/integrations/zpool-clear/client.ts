// SPDX-License-Identifier: AGPL-3.0-or-later
// Client de l'API d'effacement des erreurs ZFS (`zpool-clear-api`, #456), sur
// `integrations/http` : petite API posée sur le NAS par l'utilisateur, l'API
// de TrueNAS n'ayant pas d'équivalent de `zpool clear`. Token en
// `Authorization: Bearer …` sur toutes les routes sauf `/health` :
// - `GET /pools` : noms des pools (sert de test de la connexion) ;
// - `POST /clear` `{ pool, disk? }` : `zpool clear <pool> [disk]` sur l'hôte.

import { isUpstreamError, type HttpClient } from '../http';

/** Délai d'un appel : `zpool clear` répond vite, mais l'hôte peut être chargé. */
export const ZPOOL_CLEAR_TIMEOUT_MS = 15_000;

/** Motif du test de la connexion. */
export type ZpoolClearProbe = 'ok' | 'network' | 'auth' | 'unknown';

export class ZpoolClearClient {
  constructor(readonly http: HttpClient) {}

  /** Pools vus par l'API ; lève une `UpstreamError` en cas d'échec. */
  async pools(): Promise<string[]> {
    const data = await this.http.get('/pools');
    const pools =
      typeof data === 'object' && data !== null ? (data as { pools?: unknown }).pools : undefined;
    return Array.isArray(pools)
      ? pools.filter((pool): pool is string => typeof pool === 'string')
      : [];
  }

  /** `zpool clear <pool> [disk]` ; lève une `UpstreamError` en cas d'échec. */
  async clear(pool: string, disk: string | null): Promise<void> {
    await this.http.post('/clear', disk === null ? { pool } : { pool, disk });
  }
}

/** Motif d'un échec du test : injoignable, token refusé, autre. */
export function zpoolClearProbeOf(error: unknown): Exclude<ZpoolClearProbe, 'ok'> {
  if (!isUpstreamError(error)) return 'unknown';
  if (error.unreachable) return 'network';
  const status = error.info.status;
  // 401 : token invalide ; 403 : en-tête absent (FastAPI `HTTPBearer`).
  if (error.kind === 'http' && (status === 401 || status === 403)) return 'auth';
  return 'unknown';
}
