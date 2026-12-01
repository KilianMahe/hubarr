// SPDX-License-Identifier: AGPL-3.0-or-later
// Affichage d'une suggestion de nettoyage : libellé (titre et saison), fiche
// du film ou de la série, raisons.

import type { CleanupSuggestion } from '@hubarr/shared';
import type { RouteLocationRaw } from 'vue-router';

type Translate = (key: string, values?: Record<string, unknown>) => string;

/** « Titre » ou « Titre — Saison 2 ». */
export function cleanupItemLabel(
  item: Pick<CleanupSuggestion, 'title' | 'season'>,
  t: Translate,
): string {
  return item.season === null
    ? item.title
    : t('cleanup.item.season_of', { title: item.title, season: item.season });
}

/** Fiche du film ou de la série dans Hubarr. */
export function cleanupItemLocation(
  item: Pick<CleanupSuggestion, 'service' | 'slug' | 'id'>,
): RouteLocationRaw {
  return {
    name: item.service === 'radarr' ? 'radarr-movie' : 'sonarr-series',
    params: { slug: item.slug, id: String(item.id) },
  };
}
