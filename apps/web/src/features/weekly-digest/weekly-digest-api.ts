// SPDX-License-Identifier: AGPL-3.0-or-later
// Résumé de la semaine (lot 39) : lecture de `/api/resume-semaine` et cible du
// clic sur un titre (aperçu rapide d'un film ou d'une série, fiche d'un album
// ou d'un livre).

import {
  WEEKLY_DIGEST_SECTIONS,
  weeklyDigestSchema,
  type DashboardRef,
  type WeeklyDigest,
  type WeeklyDigestItem,
  type WeeklyDigestSection,
} from '@hubarr/shared';
import type { RouteLocationRaw } from 'vue-router';
import { api } from '../../app/api/client';

export const WEEKLY_DIGEST_URL = '/api/resume-semaine';
export const WEEKLY_DIGEST_KEY = ['weekly-digest'] as const;

export function weeklyDigestApi(signal?: AbortSignal): Promise<WeeklyDigest> {
  return api.get(WEEKLY_DIGEST_URL, weeklyDigestSchema, signal);
}

/** Clic sur un titre : aperçu rapide (films, séries) ou fiche (albums, livres). */
export type DigestTarget =
  { kind: 'quick-look'; ref: DashboardRef } | { kind: 'route'; to: RouteLocationRaw };

export function digestTarget(section: WeeklyDigestSection, item: WeeklyDigestItem): DigestTarget {
  if ((section === 'movies' || section === 'episodes') && item.slug !== null) {
    return {
      kind: 'quick-look',
      ref: {
        kind: 'library',
        type: section === 'movies' ? 'movie' : 'series',
        slug: item.slug,
        id: item.id,
      },
    };
  }
  if (section === 'albums' && item.slug !== null) {
    return {
      kind: 'route',
      to: { name: 'lidarr-album', params: { slug: item.slug, id: String(item.id) } },
    };
  }
  return { kind: 'route', to: { name: 'chaptarr-book', params: { id: String(item.id) } } };
}

/** Sections montrées : services lisibles par le compte, dans l'ordre de la page. */
export function visibleSections(digest: WeeklyDigest): WeeklyDigestSection[] {
  return WEEKLY_DIGEST_SECTIONS.filter((section) => digest.additions[section].available);
}
