// SPDX-License-Identifier: AGPL-3.0-or-later
// `GET /api/health` (`HealthController::health` d'origine) : santé de
// l'application, publique, utilisée par le HEALTHCHECK de l'image. 503 si la
// base ne répond pas, sans jamais exposer le détail de l'erreur.
//
// `GET /api/health/services` (`servicesHealth`) : état de chaque service et de
// chaque instance Radarr/Sonarr active, pour le menu santé, le tiroir et les
// paramètres. Utilisateur connecté requis ; limité à ce qu'il peut lire. Sondes lancées en parallèle, en
// cache 10 s (`ServiceHealthMonitor`).
//
// `GET /api/health/diagnose/:service` : diagnostic passif pour la bannière des
// pages d'un service (catégorie : injoignable, identifiants refusés, hôte
// bloqué…). L'URL du service n'est renvoyée qu'aux admins.

import {
  appHealthResponseSchema,
  HEALTH_FLAT_SERVICES,
  INSTANCE_TYPES,
  isInstanceType,
  isServiceId,
  serviceDiagnosisResponseSchema,
  servicesHealthResponseSchema,
  type InstanceType,
  type ServicesHealthResponse,
} from '@hubarr/shared';
import { sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { getInstanceBySlug, listEnabledInstances } from '../instances/instances';
import { isHealthyStatus } from './service-health';
import { diagnose, savedValues } from '../services/diagnose';
import type { AccessScope } from '../users/access-scope';

export interface HealthRoutesOptions {
  now?: () => number;
}

/** Santé des instances, par type (toutes les clés présentes). */
type InstancesHealth = Record<InstanceType, ServicesHealthResponse['instances']['radarr']>;
/**
 * État de chaque service et de chaque instance Radarr/Sonarr active (menu
 * santé, tiroir, paramètres, flux temps réel `health`).
 */
/** Latence arrondie à la milliseconde. */
const latencyOf = (ms: number | null) => (ms === null ? null : Math.round(ms));

export async function servicesHealth(
  app: FastifyInstance,
  now: () => number = Date.now,
): Promise<ServicesHealthResponse> {
  const monitor = app.serviceHealth;
  const results = await Promise.all(
    HEALTH_FLAT_SERVICES.map(
      async (service) => [service, await monitor.statusFor(service)] as const,
    ),
  );
  const flat = results.map(
    ([service, result]) => [service, isHealthyStatus(result.status)] as const,
  );
  const services: Record<string, boolean | null> = Object.fromEntries(flat);
  const latency: Record<string, number | null> = Object.fromEntries(
    results.map(([service, result]) => [service, latencyOf(result.latencyMs)]),
  );
  const instances: InstancesHealth = { radarr: [], sonarr: [], lidarr: [] };
  for (const type of INSTANCE_TYPES) {
    const rows = listEnabledInstances(app.db, type);
    instances[type] = await Promise.all(
      rows.map(async (row) => {
        const result = await monitor.statusFor(type, row.slug);
        return {
          slug: row.slug,
          name: row.name,
          state: isHealthyStatus(result.status),
          latencyMs: latencyOf(result.latencyMs),
        };
      }),
    );
    // État du service = ET de ses instances (rouge dès qu'une est injoignable).
    const states = instances[type].map((row) => row.state).filter((state) => state !== null);
    services[type] = states.length === 0 ? null : states.every(Boolean);
  }
  const all = [
    ...flat.map(([, state]) => state),
    ...INSTANCE_TYPES.flatMap((type) => instances[type].map((row) => row.state)),
  ];
  const known = all.filter((state) => state !== null);
  return {
    services,
    latency,
    instances,
    ok: known.filter(Boolean).length,
    total: known.length,
    timestamp: new Date(now()).toISOString(),
  };
}

/**
 * Santé limitée aux services et instances que le compte peut lire ; l'état
 * de Radarr/Sonarr et les compteurs sont recalculés sur ce qui reste.
 */
export function scopeHealth(
  health: ServicesHealthResponse,
  scope: AccessScope,
): ServicesHealthResponse {
  if (scope.admin) return health;
  const services: Record<string, boolean | null> = {};
  for (const [id, state] of Object.entries(health.services)) {
    if (isServiceId(id) && !isInstanceType(id) && scope.can(id, null)) services[id] = state;
  }
  const instances: InstancesHealth = { radarr: [], sonarr: [], lidarr: [] };
  for (const type of INSTANCE_TYPES) {
    instances[type] = (health.instances[type] ?? []).filter((row) => scope.can(type, row.slug));
    const states = instances[type].map((row) => row.state).filter((state) => state !== null);
    services[type] = states.length === 0 ? null : states.every(Boolean);
  }
  const known = [
    ...Object.entries(services)
      .filter(([id]) => !isInstanceType(id))
      .map(([, state]) => state),
    ...INSTANCE_TYPES.flatMap((type) => instances[type].map((row) => row.state)),
  ].filter((state) => state !== null);
  const latency =
    health.latency === undefined
      ? undefined
      : Object.fromEntries(Object.entries(health.latency).filter(([id]) => id in services));
  return {
    ...health,
    services,
    ...(latency === undefined ? {} : { latency }),
    instances,
    ok: known.filter(Boolean).length,
    total: known.length,
  };
}

export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (instance, options) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;

  app.get(
    '/api/health',
    {
      config: { access: 'public' },
      schema: { response: { 200: appHealthResponseSchema, 503: appHealthResponseSchema } },
    },
    async (request, reply) => {
      const timestamp = new Date(now()).toISOString();
      void reply.header('cache-control', 'no-store');
      try {
        app.db.get(sql`SELECT 1`);
      } catch (error) {
        request.log.error({ err: error }, 'base de données injoignable');
        return reply.code(503).send({ status: 'error', db: 'unreachable', timestamp });
      }
      return { status: 'ok', db: 'ok', timestamp } as const;
    },
  );

  app.get(
    '/api/health/services',
    { config: { access: 'user' }, schema: { response: { 200: servicesHealthResponseSchema } } },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      return scopeHealth(await servicesHealth(app, now), request.access);
    },
  );

  app.get(
    '/api/health/diagnose/:service',
    {
      config: { access: 'user' },
      schema: {
        params: z.object({ service: z.string() }),
        querystring: z.object({ instance: z.string().optional() }),
        response: { 200: serviceDiagnosisResponseSchema },
      },
    },
    async (request, reply) => {
      const { service } = request.params;
      if (!isServiceId(service)) throw new ApiError(404, 'NOT_FOUND');
      const slug = request.query.instance;
      if (!request.access.can(service, slug ?? null)) throw new ApiError(403, 'FORBIDDEN');
      const instance =
        slug !== undefined && isInstanceType(service)
          ? getInstanceBySlug(app.db, service, slug)
          : undefined;
      if (instance === null) throw new ApiError(404, 'NOT_FOUND');
      const result = await diagnose(app.db, service, null, app.upstream, instance?.slug);
      const url = savedValues(app.db, service, instance).url;
      void reply.header('cache-control', 'no-store');
      return { ...result, url: request.user?.role === 'admin' && url !== '' ? url : null };
    },
  );
};
