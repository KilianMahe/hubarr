// SPDX-License-Identifier: AGPL-3.0-or-later
// Résumé de la semaine (lot 39) : `GET /api/resume-semaine`, ouvert à tous les
// comptes, limité aux services et aux instances qu'ils peuvent lire (une
// section illisible est rendue `available: false`). Partagé cinq minutes entre
// les comptes aux mêmes droits.

import { weeklyDigestSchema } from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { buildWeeklyDigest } from './digest';

/** Fraîcheur du résumé partagé. */
export const WEEKLY_DIGEST_TTL_MS = 5 * 60_000;

export interface WeeklyDigestRoutesOptions {
  now?: () => number;
}

export const weeklyDigestRoutes: FastifyPluginAsync<WeeklyDigestRoutesOptions> = async (
  instance,
  options,
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;

  app.get(
    '/api/resume-semaine',
    { config: { access: 'user' }, schema: { response: { 200: weeklyDigestSchema } } },
    async (request) =>
      instance.live.shared(`weekly-digest${request.access.cacheKey}`, WEEKLY_DIGEST_TTL_MS, () =>
        buildWeeklyDigest(instance, request.access, now()),
      ),
  );
};
