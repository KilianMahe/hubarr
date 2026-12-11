// SPDX-License-Identifier: AGPL-3.0-or-later
// Données supplémentaires du bloc « À traiter » de l'accueil (plan des écarts,
// lot B1) : films et épisodes manquants surveillés par instance
// (`wanted/missing`, une page d'un élément : seul `totalRecords` sert) et
// indexeurs Prowlarr actifs en erreur (`indexerstatus` ; un indexeur désactivé
// n'est plus à traiter, comme la colonne « Santé » de la page Prowlarr).
// Lectures partagées 5 min, relues aussitôt après une action sur Prowlarr
// (`sharedKeysFor`), filtrées ensuite par compte ; une source injoignable est
// ignorée. S'y ajoutent les téléchargements bloqués (lot 4, `modules/stalled`).
// Le bloc ne propose que ce que le compte peut traiter (#413) : manquants des
// instances qu'il peut modifier, indexeurs s'il peut modifier Prowlarr,
// téléchargements bloqués sur lesquels il a au moins une action.

import type { DashboardAttention } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { listEnabledInstances } from '../instances/instances';
import { prowlarrClient } from '../prowlarr/common';
import { radarrClient, sonarrClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import type { AccessScope } from '../users/access-scope';

export const ATTENTION_TTL_MS = 5 * 60_000;

const total = (page: unknown): number | null => {
  const value = (page as { totalRecords?: unknown } | null)?.totalRecords;
  return typeof value === 'number' ? value : null;
};

async function load(app: FastifyInstance): Promise<DashboardAttention> {
  const missing = await Promise.all(
    (['radarr', 'sonarr'] as const).flatMap((service) =>
      listEnabledInstances(app.db, service).map(async (row) => {
        try {
          const page =
            service === 'radarr'
              ? await radarrClient(app, row).missing(1, 1)
              : await sonarrClient(app, row).missing(1, 1);
          return { service, slug: row.slug, name: row.name, count: total(page) };
        } catch {
          return { service, slug: row.slug, name: row.name, count: null };
        }
      }),
    ),
  );
  let indexers: DashboardAttention['indexers'] = null;
  if (isServiceConfigured(app.db, 'prowlarr')) {
    try {
      const client = prowlarrClient(app);
      const [statuses, list] = await Promise.all([client.indexerStatuses(), client.rawIndexers()]);
      const names = new Map(
        list
          .filter((indexer) => indexer.enable === true)
          .map((indexer) => [indexer.id, indexer.name ?? '']),
      );
      const failing = statuses
        .map((status) => names.get(status.indexerId ?? -1) ?? '')
        .filter((name) => name !== '');
      indexers = { failing: failing.length, names: failing.slice(0, 3) };
    } catch {
      indexers = null;
    }
  }
  return {
    stalled: [],
    missing: missing.filter(
      (row): row is typeof row & { count: number } => row.count !== null && row.count > 0,
    ),
    indexers,
  };
}

/** Données « À traiter » du compte : ce qu'il peut traiter (droit d'écriture). */
export async function dashboardAttention(
  app: FastifyInstance,
  scope: AccessScope,
): Promise<DashboardAttention> {
  const data = await app.live.shared('dashboard.attention', ATTENTION_TTL_MS, () => load(app));
  return {
    missing: data.missing.filter((row) => scope.can(row.service, row.slug, 'write')),
    indexers: scope.can('prowlarr', null, 'write') ? data.indexers : null,
    // Lu à chaque requête : état tenu par le sondeur des téléchargements bloqués.
    stalled: app.stalled
      .list(scope)
      .filter((row) => row.actions.retry || row.actions.remove || row.actions.ignore),
  };
}
