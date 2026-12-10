// SPDX-License-Identifier: AGPL-3.0-or-later
// Client de l'API REST v5 de Glances (ticket #398), sur `integrations/http`.
//
// Les plugins sont lus un à un (`/api/5/all` pèse plusieurs centaines de Ko
// avec la liste des processus). La version (`/api/5/version`) ouvre chaque
// lecture : son échec dit pourquoi Glances est illisible (injoignable,
// identifiants refusés, API v5 absente) ; un autre plugin en échec (désactivé
// dans Glances) reste simplement vide. Authentification facultative en Basic
// (`glances -w --password`, utilisateur `glances` par défaut).

import { GLANCES_API_VERSION, type GlancesError } from '@hubarr/shared';
import { isUpstreamError, type HttpClient } from '../http';

export const GLANCES_DEFAULT_TIMEOUT_MS = 6_000;
/** Utilisateur de Glances quand seul le mot de passe est saisi. */
export const GLANCES_DEFAULT_USER = 'glances';
export const GLANCES_API_BASE = `/api/${String(GLANCES_API_VERSION)}`;

/** Plugins relus à chaque aperçu. */
export const GLANCES_LIVE_PLUGINS = [
  'uptime',
  'quicklook',
  'cpu',
  'load',
  'mem',
  'memswap',
  'fs',
  'diskio',
  'network',
  'sensors',
  'gpu',
  'containers',
] as const;
/** Plugins qui ne changent pas (système, cœurs), relus au plus toutes les 10 min. */
export const GLANCES_STATIC_PLUGINS = ['system', 'core'] as const;

/**
 * Plugins lus à la demande, onglet ouvert : `processlist` (plusieurs centaines
 * de Ko, un processus par entrée), `processcount`, `alert` (200 derniers
 * changements de niveau gardés par Glances).
 */
export type GlancesOnDemandPlugin = 'processlist' | 'processcount' | 'alert';

export type GlancesPlugin =
  | (typeof GLANCES_LIVE_PLUGINS)[number]
  | (typeof GLANCES_STATIC_PLUGINS)[number]
  | GlancesOnDemandPlugin
  | 'version';

/** Échec de lecture classé pour la page (motif affiché). */
export class GlancesReadError extends Error {
  override readonly name = 'GlancesReadError';
  constructor(
    readonly reason: GlancesError,
    options?: { cause?: unknown },
  ) {
    super(`Glances : ${reason}`, options);
  }
}

/** Motif d'un échec de `/api/5/version`. */
export function glancesErrorOf(error: unknown): GlancesError {
  if (!isUpstreamError(error)) return 'protocol';
  switch (error.kind) {
    case 'timeout':
      return 'timeout';
    case 'network':
    case 'circuit_open':
    case 'blocked':
    case 'not_configured':
      return 'network';
    case 'http': {
      const status = error.info.status;
      if (status === 401 || status === 403) return 'auth';
      // Glances 4 et antérieurs ne servent que `/api/4` (ou `/api/3`).
      if (status === 404) return 'version';
      return 'protocol';
    }
    default:
      return 'protocol';
  }
}

export class GlancesClient {
  constructor(private readonly http: HttpClient) {}

  /** Un plugin (`/api/5/<plugin>`) ; lève une `UpstreamError`. */
  async plugin(name: GlancesPlugin): Promise<unknown> {
    return this.http.get(`${GLANCES_API_BASE}/${name}`);
  }

  /** Un plugin indispensable à la réponse ; lève une `GlancesReadError` classée. */
  async required(name: GlancesPlugin): Promise<unknown> {
    try {
      return await this.plugin(name);
    } catch (error) {
      throw new GlancesReadError(glancesErrorOf(error), { cause: error });
    }
  }

  /** Version de Glances ; lève une `GlancesReadError` classée. */
  async version(): Promise<unknown> {
    return this.required('version');
  }

  /** Plugins lus en parallèle ; un plugin en échec vaut `undefined`. */
  async plugins<T extends GlancesPlugin>(
    names: readonly T[],
  ): Promise<Partial<Record<T, unknown>>> {
    const results = await Promise.allSettled(names.map((name) => this.plugin(name)));
    const out: Partial<Record<T, unknown>> = {};
    names.forEach((name, index) => {
      const result = results[index];
      if (result?.status === 'fulfilled') out[name] = result.value;
    });
    return out;
  }
}
