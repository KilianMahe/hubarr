// SPDX-License-Identifier: AGPL-3.0-or-later
// Titres demandés à Seerr et pas encore disponibles (plan des écarts D2/D1) :
// la découverte les marque « Demandé ». Une lecture partagée d'une minute
// (`seerr.requested`), invalidée par toute action sur Seerr depuis Hubarr ;
// Seerr absent ou en panne : aucun titre marqué, sans erreur.

import type { FastifyInstance } from 'fastify';
import { SeerrClient, asRow, asRows, requestDisplayStatus } from '../../integrations/seerr/client';
import type { AccessScope } from '../users/access-scope';
import { apiKeyServiceClient } from '../services/clients';
import type { LibraryIndex } from '../media/library';

export const REQUESTED_KEY = 'seerr.requested';
const REQUESTED_TTL_MS = 60_000;
/** Demandes lues (les plus récentes) : au-delà, les plus anciennes ne sont pas marquées. */
const REQUESTED_TAKE = 500;
/** Statuts encore « en route » : en attente, approuvée, en cours. */
const OPEN = new Set(['pending', 'approved', 'processing']);

/** Clés `movie_<tmdbId>` / `tv_<tmdbId>` des demandes ouvertes. */
export function requestedKeys(data: unknown): Set<string> {
  const keys = new Set<string>();
  for (const request of asRows(asRow(data).results)) {
    if (!OPEN.has(requestDisplayStatus(request))) continue;
    const media = asRow(request.media);
    const type = media.mediaType === 'movie' || media.mediaType === 'tv' ? media.mediaType : null;
    const id = typeof media.tmdbId === 'number' ? media.tmdbId : null;
    if (type !== null && id !== null && id > 0) keys.add(`${type}_${id}`);
  }
  return keys;
}

export function requestedTitles(app: FastifyInstance): Promise<Set<string>> {
  return app.live.shared(REQUESTED_KEY, REQUESTED_TTL_MS, async () => {
    try {
      const seerr = new SeerrClient(apiKeyServiceClient(app, 'seerr'));
      return requestedKeys(await seerr.requests(REQUESTED_TAKE, 0, 'all', null));
    } catch {
      return new Set<string>();
    }
  });
}

/** Index de bibliothèque complété des titres demandés, si le compte lit Seerr. */
export async function withRequested(
  app: FastifyInstance,
  index: LibraryIndex,
  scope: AccessScope,
): Promise<LibraryIndex> {
  if (!scope.configured('seerr')) return index;
  return { ...index, requested: await requestedTitles(app) };
}
