// SPDX-License-Identifier: AGPL-3.0-or-later
// Widget « Place récupérable » (ticket #377) : synthèse des derniers résultats
// du Nettoyage (lot 15) et des Fichiers orphelins (lot 16), sans nouveau
// calcul. Les totaux sont ceux des indicateurs « Taille » des deux pages
// (toutes les entrées du résultat) ; les plus gros titres viennent du
// Nettoyage seul (les orphelins n'ont ni affiche ni fiche).

import {
  DASHBOARD_RECLAIMABLE_TOP,
  type CleanupResponse,
  type DashboardReclaimable,
  type OrphanResponse,
  type ReclaimablePart,
} from '@hubarr/shared';

function part(
  response: CleanupResponse | OrphanResponse,
  items: readonly { sizeBytes: number }[],
): ReclaimablePart {
  return {
    computedAt: response.result?.computedAt ?? null,
    running: response.running,
    error: response.error,
    count: items.length,
    bytes: items.reduce((total, item) => total + item.sizeBytes, 0),
  };
}

export function dashboardReclaimable(
  cleanup: CleanupResponse,
  orphans: OrphanResponse,
): DashboardReclaimable {
  const suggestions = cleanup.result?.items ?? [];
  return {
    cleanup: part(cleanup, suggestions),
    orphans: part(orphans, orphans.result?.items ?? []),
    top: [...suggestions]
      .sort((a, b) => b.sizeBytes - a.sizeBytes)
      .slice(0, DASHBOARD_RECLAIMABLE_TOP)
      .map((item) => ({
        key: item.key,
        service: item.service,
        slug: item.slug,
        id: item.id,
        season: item.season,
        title: item.title,
        year: item.year,
        poster: item.poster,
        sizeBytes: item.sizeBytes,
        reasons: item.reasons,
      })),
  };
}
