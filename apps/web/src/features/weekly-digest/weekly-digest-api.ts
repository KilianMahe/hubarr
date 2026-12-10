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

/** Ajout de la semaine, avec sa section (rangée d'affiches du widget de l'accueil). */
export interface DigestAddition {
  section: WeeklyDigestSection;
  item: WeeklyDigestItem;
}

/** Chiffres du widget « Bilan de la semaine » de l'accueil (ticket #378). */
export interface DigestSummary {
  /** Sections lisibles par le compte, dans l'ordre de la page. */
  sections: WeeklyDigestSection[];
  /** Ajouts de la semaine, toutes sections lisibles. */
  additions: number;
  /** Temps de visionnage (secondes) ; `null` sans source ou source sans réponse. */
  watchSeconds: number | null;
  /** Ajouts de toutes les sections, du plus récent au plus ancien. */
  recent: DigestAddition[];
}

export function digestSummary(digest: WeeklyDigest): DigestSummary {
  const sections = visibleSections(digest);
  const watched = digest.watched;
  return {
    sections,
    additions: sections.reduce((sum, section) => sum + digest.additions[section].total, 0),
    watchSeconds:
      watched?.summary.available === true
        ? Math.round(watched.summary.totals.watchTimeMs / 1000)
        : null,
    recent: sections
      .flatMap((section) => digest.additions[section].items.map((item) => ({ section, item })))
      .sort((a, b) => Date.parse(b.item.importedAt) - Date.parse(a.item.importedAt)),
  };
}
