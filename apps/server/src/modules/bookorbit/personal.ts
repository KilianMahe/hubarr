// SPDX-License-Identifier: AGPL-3.0-or-later
// Clé d'API BookOrbit personnelle (#527) : chaque compte Hubarr qui a au moins
// le niveau `personal` sur BookOrbit saisit la sienne dans son Profil, pour
// ses propres statistiques de lecture (onglet « Mon BookOrbit » d'Activité,
// widget de l'accueil). Elle est gardée sur le compte (`user.bookorbit_api_key`),
// jamais renvoyée au navigateur, et n'est envoyée qu'au BookOrbit configuré
// par l'admin (aucune URL saisie par le compte). La clé de l'administration
// reste celle des widgets, des demandes et de l'ajout de livres.

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { Db, DbExecutor } from '../../db/client';
import { users } from '../../db/schema';
import { BOOKORBIT_DEFAULT_TIMEOUT_MS, BookorbitClient } from '../../integrations/bookorbit/client';
import { HttpClient, UpstreamError, apiKeyHeader } from '../../integrations/http';
import { isServiceConfigured, readServiceConfig } from '../services/config';
import type { AccessScope } from '../users/access-scope';

/** Clé personnelle du compte, `null` s'il n'en a pas. */
export function personalBookorbitKey(db: DbExecutor, userId: number): string | null {
  const row = db
    .select({ key: users.bookorbitApiKey })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  const key = row?.key ?? null;
  return key === null || key === '' ? null : key;
}

/** Enregistre (ou retire, avec `null`) la clé personnelle du compte. */
export function savePersonalBookorbitKey(db: Db, userId: number, key: string | null): void {
  db.update(users).set({ bookorbitApiKey: key }).where(eq(users.id, userId)).run();
}

/**
 * « Mon BookOrbit » proposé au compte : BookOrbit configuré et actif, niveau
 * `personal` au moins, et clé personnelle enregistrée.
 */
export function myBookorbitAvailable(db: DbExecutor, access: AccessScope, userId: number): boolean {
  return access.configured('bookorbit', 'personal') && personalBookorbitKey(db, userId) !== null;
}

/**
 * Client de BookOrbit avec une clé personnelle, à l'adresse configurée par
 * l'admin ; lève `not_configured` si BookOrbit ne l'est pas. Le disjoncteur
 * est celui du service : seul un échec réseau l'ouvre, jamais une clé refusée.
 */
export function personalBookorbitClient(app: FastifyInstance, key: string): BookorbitClient {
  if (!isServiceConfigured(app.db, 'bookorbit')) {
    throw new UpstreamError('not_configured', { service: 'bookorbit' });
  }
  return new BookorbitClient(
    new HttpClient({
      service: 'bookorbit',
      baseUrl: readServiceConfig(app.db, 'bookorbit').url,
      auth: apiKeyHeader('X-Api-Key', key),
      timeoutMs: BOOKORBIT_DEFAULT_TIMEOUT_MS,
      health: app.upstream.health,
      logger: app.log,
      ...(app.upstream.dispatcher ? { dispatcher: app.upstream.dispatcher } : {}),
    }),
  );
}
