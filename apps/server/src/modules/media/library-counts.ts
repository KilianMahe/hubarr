// SPDX-License-Identifier: AGPL-3.0-or-later
// Nombre de films/séries par instance pour le menu latéral (plan des écarts,
// lot A4). Lu dans le cache SWR des bibliothèques (`app.cache.library`, le
// même que la page de la bibliothèque) : pas d'appel en plus quand la liste
// est fraîche. Une instance injoignable vaut `null`.

import type { LibraryCounts } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { LIBRARY_TIMEOUT_MS } from '../../integrations/radarr/client';
import { listEnabledInstances } from '../instances/instances';
import { radarrClient, sonarrClient } from '../services/clients';
import type { AccessScope } from '../users/access-scope';

export async function libraryCounts(app: FastifyInstance): Promise<LibraryCounts> {
  const count = async (load: () => Promise<{ id: number | null }[]>) => {
    try {
      return (await load()).filter((item) => item.id !== null).length;
    } catch {
      return null;
    }
  };
  const [radarr, sonarr] = await Promise.all([
    Promise.all(
      listEnabledInstances(app.db, 'radarr').map(
        async (row) =>
          [
            row.slug,
            await count(() =>
              app.cache.library.movies(row.slug, () =>
                radarrClient(app, row).movies(LIBRARY_TIMEOUT_MS),
              ),
            ),
          ] as const,
      ),
    ),
    Promise.all(
      listEnabledInstances(app.db, 'sonarr').map(
        async (row) =>
          [
            row.slug,
            await count(() =>
              app.cache.library.series(row.slug, () => sonarrClient(app, row).seriesList()),
            ),
          ] as const,
      ),
    ),
  ]);
  return { radarr: Object.fromEntries(radarr), sonarr: Object.fromEntries(sonarr) };
}

/** Compteurs limités aux instances que le compte peut lire. */
export function scopeLibraryCounts(counts: LibraryCounts, scope: AccessScope): LibraryCounts {
  if (scope.admin) return counts;
  const keep = (type: 'radarr' | 'sonarr') =>
    Object.fromEntries(Object.entries(counts[type]).filter(([slug]) => scope.can(type, slug)));
  return { radarr: keep('radarr'), sonarr: keep('sonarr') };
}
