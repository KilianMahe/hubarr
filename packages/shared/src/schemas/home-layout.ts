// SPDX-License-Identifier: AGPL-3.0-or-later
// Accueil en widgets (lot 9 des évolutions 1.5) : disposition enregistrée par
// compte. La grille a 12 colonnes sur grand écran ; chaque widget y occupe une
// largeur (colonnes) et une hauteur (rangées) dans les bornes de son gabarit,
// et les widgets se rangent dans l'ordre de la liste (flux dense : un trou se
// comble par le widget suivant qui y tient). Sur mobile, une seule colonne :
// seuls l'ordre et la présence comptent.
//
// La disposition est versionnée (`version`) : une version inconnue ou une
// disposition illisible revient à la disposition par défaut.

import { z } from 'zod';
import { DASHBOARD_SECTIONS, type DashboardSection } from '../constants/display';

/** Colonnes de la grille sur grand écran. */
export const HOME_GRID_COLUMNS = 12;
/** Hauteur maximale d'un widget, en rangées. */
export const HOME_GRID_MAX_ROWS = 16;
/** Version du format de disposition enregistré. */
export const HOME_LAYOUT_VERSION = 1;

/**
 * Widgets propres à l'accueil en widgets (lots 9.2 et 9.3), absents de la
 * disposition par défaut : on les ajoute depuis le catalogue.
 */
export const HOME_EXTRA_WIDGETS = [
  'today',
  'resume',
  'status',
  'updates',
  'truenas',
  'truenas_network',
  'watch_stats',
  'my_requests',
  'search',
  'throughput',
  'notifications',
  'shortcuts',
  // Lecture en cours sur Jellyfin (lot 28).
  'jellyfin',
  // Recommandations personnelles (lot 31).
  'recommended',
  // Prévision du stockage (lot 38, admins).
  'storage_forecast',
] as const;

/**
 * Widgets de l'accueil : indicateurs, « À traiter », les sections de
 * l'ancien accueil (mêmes clés que `DASHBOARD_SECTIONS`), puis les widgets
 * propres à l'accueil en widgets.
 */
export const HOME_WIDGETS = [
  'stats',
  'attention',
  ...DASHBOARD_SECTIONS,
  ...HOME_EXTRA_WIDGETS,
] as const;
export type HomeWidgetId = (typeof HOME_WIDGETS)[number];

export function isHomeWidget(value: unknown): value is HomeWidgetId {
  return typeof value === 'string' && (HOME_WIDGETS as readonly string[]).includes(value);
}

interface Span {
  min: number;
  max: number;
  default: number;
}
export interface HomeWidgetSize {
  /** Largeur en colonnes (sur 12). */
  w: Span;
  /** Hauteur en rangées. */
  h: Span;
}

const size = (w: [number, number, number], h: [number, number, number]): HomeWidgetSize => ({
  w: { min: w[0], max: w[1], default: w[2] },
  h: { min: h[0], max: h[1], default: h[2] },
});

/**
 * Gabarit de chaque widget : bornes et taille par défaut ([min, max, défaut]).
 * Hauteurs par défaut calées sur le contenu habituel de chaque carte (rangées
 * de 32 px, écart de 20 px : hauteur = 52 × h − 20 px).
 */
export const HOME_WIDGET_SIZES: Record<HomeWidgetId, HomeWidgetSize> = {
  stats: size([6, 12, 12], [2, 5, 3]),
  attention: size([4, 12, 6], [4, 16, 8]),
  queue: size([4, 12, 6], [4, 16, 6]),
  upcoming: size([6, 12, 12], [3, 10, 4]),
  trending: size([4, 12, 6], [5, 10, 6]),
  downloads: size([4, 12, 6], [5, 12, 7]),
  requests: size([4, 12, 6], [3, 16, 4]),
  plex: size([4, 12, 6], [3, 16, 5]),
  health: size([3, 12, 6], [3, 16, 5]),
  disks: size([3, 12, 6], [3, 16, 5]),
  emby: size([4, 12, 6], [3, 16, 5]),
  transmission: size([4, 12, 6], [3, 16, 4]),
  watchlist: size([6, 12, 12], [5, 10, 6]),
  recent: size([6, 12, 12], [5, 10, 6]),
  today: size([4, 12, 6], [3, 16, 5]),
  resume: size([4, 12, 6], [4, 12, 6]),
  status: size([3, 12, 6], [3, 16, 7]),
  updates: size([3, 12, 4], [3, 16, 6]),
  truenas: size([4, 12, 12], [5, 14, 8]),
  truenas_network: size([3, 12, 6], [5, 14, 7]),
  watch_stats: size([4, 12, 6], [4, 12, 7]),
  my_requests: size([4, 12, 6], [3, 16, 5]),
  search: size([3, 12, 6], [3, 3, 3]),
  throughput: size([3, 12, 6], [4, 14, 10]),
  notifications: size([4, 12, 6], [3, 16, 6]),
  shortcuts: size([3, 12, 6], [2, 12, 4]),
  jellyfin: size([4, 12, 6], [3, 16, 5]),
  recommended: size([4, 12, 12], [5, 10, 6]),
  storage_forecast: size([3, 12, 6], [3, 16, 5]),
};

const homeWidgetSchema = z.enum(HOME_WIDGETS);

export const homeLayoutItemSchema = z.object({
  id: homeWidgetSchema,
  w: z.number().int().min(1).max(HOME_GRID_COLUMNS),
  h: z.number().int().min(1).max(HOME_GRID_MAX_ROWS),
});
export type HomeLayoutItem = z.infer<typeof homeLayoutItemSchema>;

/** Widgets affichés, dans l'ordre ; un widget absent de la liste est retiré. */
export const homeLayoutSchema = z.object({
  version: z.literal(HOME_LAYOUT_VERSION),
  widgets: z.array(homeLayoutItemSchema).max(HOME_WIDGETS.length),
});
export type HomeLayout = z.infer<typeof homeLayoutSchema>;

/** Disposition de l'accueil du compte connecté, et celle qu'il retrouve en réinitialisant. */
export const homeLayoutResponseSchema = z.object({
  layout: homeLayoutSchema,
  /** Disposition par défaut (« Réinitialiser »). */
  default: homeLayoutSchema,
  /** Le compte a enregistré sa propre disposition. */
  custom: z.boolean(),
});
export type HomeLayoutResponse = z.infer<typeof homeLayoutResponseSchema>;

const clamp = (value: number, span: Span) => Math.min(span.max, Math.max(span.min, value));

/** Taille ramenée dans les bornes du gabarit du widget. */
export function clampWidgetSize(id: HomeWidgetId, w: number, h: number): { w: number; h: number } {
  const spec = HOME_WIDGET_SIZES[id];
  return { w: clamp(Math.round(w), spec.w), h: clamp(Math.round(h), spec.h) };
}

/** Widget à sa taille par défaut. */
export function defaultWidget(id: HomeWidgetId): HomeLayoutItem {
  const spec = HOME_WIDGET_SIZES[id];
  return { id, w: spec.w.default, h: spec.h.default };
}

/**
 * Disposition lue telle quelle (base, requête) : widgets inconnus ou en
 * double ignorés, tailles ramenées dans les bornes. `null` si elle est
 * illisible ou d'une autre version.
 */
export function normalizeHomeLayout(raw: unknown): HomeLayout | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { version, widgets } = raw as { version?: unknown; widgets?: unknown };
  if (version !== HOME_LAYOUT_VERSION || !Array.isArray(widgets)) return null;
  const seen = new Set<HomeWidgetId>();
  const out: HomeLayoutItem[] = [];
  for (const entry of widgets as unknown[]) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { id, w, h } = entry as { id?: unknown; w?: unknown; h?: unknown };
    if (!isHomeWidget(id) || seen.has(id)) continue;
    seen.add(id);
    const fallback = defaultWidget(id);
    out.push({
      id,
      ...clampWidgetSize(
        id,
        typeof w === 'number' && Number.isFinite(w) ? w : fallback.w,
        typeof h === 'number' && Number.isFinite(h) ? h : fallback.h,
      ),
    });
  }
  return { version: HOME_LAYOUT_VERSION, widgets: out };
}

/**
 * Disposition par défaut : « À traiter » en tête, puis les sections visibles
 * de la disposition choisie par l'admin (Réglages › Affichage), à leur taille
 * par défaut. Les indicateurs n'y sont plus (décision du 01/12/2026) : le
 * bandeau fixe de l'accueil montre déjà débit, files et lectures ; on les
 * ajoute depuis le catalogue.
 */
export function defaultHomeLayout(
  sections: readonly { key: DashboardSection; visible: boolean }[],
): HomeLayout {
  return {
    version: HOME_LAYOUT_VERSION,
    widgets: [
      defaultWidget('attention'),
      ...sections.filter((s) => s.visible).map((s) => defaultWidget(s.key)),
    ],
  };
}
