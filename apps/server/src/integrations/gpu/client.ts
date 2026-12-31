// SPDX-License-Identifier: AGPL-3.0-or-later
// Client de l'API REST v1 de gpu-dashboard (Vikunja #308), sur
// `integrations/http` : dernier relevé des cartes (`/api/v1/gpus`) et version
// (`/api/v1/version`), avec la clé en en-tête `X-Api-Key`.

import type { GpuError } from '@hubarr/shared';
import { isUpstreamError, type HttpClient } from '../http';
import { normalizeSnapshot, type GpuSnapshot } from './normalize';

export const GPU_DEFAULT_TIMEOUT_MS = 6_000;

/** Échec de lecture classé pour la page (motif affiché). */
export class GpuReadError extends Error {
  override readonly name = 'GpuReadError';
  constructor(
    readonly reason: GpuError,
    options?: { cause?: unknown },
  ) {
    super(`gpu-dashboard : ${reason}`, options);
  }
}

export function gpuErrorOf(error: unknown): GpuError {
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
      return 'protocol';
    }
    default:
      return 'protocol';
  }
}

export class GpuDashboardClient {
  constructor(private readonly http: HttpClient) {}

  async #get(path: string): Promise<unknown> {
    try {
      return await this.http.get(path);
    } catch (error) {
      throw new GpuReadError(gpuErrorOf(error), { cause: error });
    }
  }

  /** Dernier relevé de chaque carte ; lève une `GpuReadError` classée. */
  async snapshot(): Promise<GpuSnapshot> {
    const snapshot = normalizeSnapshot(await this.#get('/api/v1/gpus'));
    if (snapshot === null) throw new GpuReadError('protocol');
    return snapshot;
  }

  /** Version de gpu-dashboard ; lève une `GpuReadError` classée. */
  async version(): Promise<string | null> {
    const raw = await this.#get('/api/v1/version');
    const version =
      typeof raw === 'object' && raw !== null ? (raw as { version?: unknown }).version : undefined;
    return typeof version === 'string' && version !== '' ? version : null;
  }
}
