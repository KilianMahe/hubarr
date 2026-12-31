// SPDX-License-Identifier: AGPL-3.0-or-later
// Accueil en widgets (lot 9 des évolutions 1.5 ; grille « Cinéma » du lot 6,
// design/cinema/DESIGN.md §4) : disposition enregistrée par compte.
// - Grand écran : 12 colonnes, rangées de 150 px (écart 16) ; chaque widget y
//   occupe une largeur (colonnes) et une hauteur (rangées) dans les bornes de
//   son gabarit.
// - Mobile : 2 colonnes, rangées de 140 px (écart 12) ; chaque widget a sa
//   taille mobile, S (1 × 1), M (2 × 1) ou L (2 × 2), parmi celles que son
//   gabarit permet.
// Les widgets se rangent dans l'ordre de la liste (flux dense : un trou se
// comble par le widget suivant qui y tient).
//
// La disposition est versionnée (`version`). La version 1 (rangées de 32 px,
// une colonne sur mobile) est convertie à la lecture : hauteur ramenée aux
// rangées de 150 px, taille mobile par défaut ; elle est réécrite en version 2
// au prochain enregistrement. Une autre version ou une disposition illisible
// revient à la disposition par défaut. Un widget retiré dont un autre a repris
// le rôle (`HOME_WIDGET_ALIASES`) est lu comme ce dernier.

import { z } from 'zod';
import { DASHBOARD_SECTIONS, type DashboardSection } from '../constants/display';

/** Colonnes de la grille sur grand écran. */
export const HOME_GRID_COLUMNS = 12;
/** Hauteur maximale d'un widget, en rangées. */
export const HOME_GRID_MAX_ROWS = 6;
/** Version du format de disposition enregistré. */
export const HOME_LAYOUT_VERSION = 2;
/** Colonnes de la grille sur mobile. */
export const HOME_MOBILE_COLUMNS = 2;

/** Tailles mobiles d'un widget. */
export const HOME_MOBILE_SIZES = ['s', 'm', 'l'] as const;
export type HomeMobileSize = (typeof HOME_MOBILE_SIZES)[number];
/** Cases occupées sur la grille mobile par chaque taille. */
export const HOME_MOBILE_SPANS: Record<HomeMobileSize, { w: number; h: number }> = {
  s: { w: 1, h: 1 },
  m: { w: 2, h: 1 },
  l: { w: 2, h: 2 },
};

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
  'truenas_disk_io',
  'watch_stats',
  'my_requests',
  'search',
  'throughput',
  'notifications',
  'shortcuts',
  // Recommandations personnelles (lot 31).
  'recommended',
  // Prévision du stockage (lot 38, admins).
  'storage_forecast',
  // Place récupérable (ticket #377, admins).
  'reclaimable',
  // Bilan de la semaine (ticket #378).
  'weekly_digest',
  // Sous-titres manquants (ticket #379, Bazarr).
  'subtitles',
  // Statistiques des indexeurs (ticket #383, Prowlarr, admins).
  'indexer_stats',
  // Charge du serveur (ticket #382, TrueNAS, lectures, téléchargements, admins).
  'server_load',
  // Suivi des demandes (ticket #380, Seerr et Radarr ou Sonarr).
  'request_tracking',
  // Livres récents et lecture en cours (#507, BookOrbit).
  'bookorbit_recent',
  'bookorbit_reading',
  // Statistiques de lecture (#527, BookOrbit).
  'bookorbit_stats',
  // Livres audio récents et écoute en cours (#617, Audiobookshelf).
  'audiobookshelf_recent',
  'audiobookshelf_listening',
  // Statistiques d'écoute (#619, Audiobookshelf).
  'audiobookshelf_stats',
  // Carte graphique (Vikunja #308, gpu-dashboard, admins).
  'gpu',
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

/**
 * Widgets retirés et celui qui les remplace dans une disposition enregistrée :
 * les lectures en cours d'Emby et de Jellyfin sont dans « Activité média en
 * cours » (#603).
 */
export const HOME_WIDGET_ALIASES: Readonly<Record<string, HomeWidgetId>> = {
  emby: 'plex',
  jellyfin: 'plex',
};

/** Identifiant de widget lu d'une disposition : actuel, ou remplaçant d'un widget retiré. */
function homeWidgetOf(value: unknown): HomeWidgetId | null {
  if (isHomeWidget(value)) return value;
  return typeof value === 'string' && Object.hasOwn(HOME_WIDGET_ALIASES, value)
    ? (HOME_WIDGET_ALIASES[value] ?? null)
    : null;
}

/**
 * Widgets réservés aux admins (ticket #396) : source unique de la règle. Le
 * serveur les retire de la disposition d'un autre compte (lecture et
 * enregistrement), le front ne les rend ni ne les propose ; les routes qui
 * les alimentent sont elles-mêmes réservées aux admins (`/api/monitoring…`,
 * widgets `notifications` et `reclaimable`) ou gardées par service.
 */
export const HOME_ADMIN_WIDGETS = [
  'updates',
  'notifications',
  'storage_forecast',
  'reclaimable',
  'indexer_stats',
  'server_load',
  'gpu',
] as const satisfies readonly HomeWidgetId[];

export function isHomeAdminWidget(id: HomeWidgetId): boolean {
  return (HOME_ADMIN_WIDGETS as readonly HomeWidgetId[]).includes(id);
}

/** Disposition sans les widgets que le rôle du compte ne permet pas. */
export function homeLayoutForRole(layout: HomeLayout, admin: boolean): HomeLayout {
  if (admin) return layout;
  return { ...layout, widgets: layout.widgets.filter((item) => !isHomeAdminWidget(item.id)) };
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
  /** Tailles mobiles permises et taille mobile par défaut. */
  m: { allowed: readonly HomeMobileSize[]; default: HomeMobileSize };
}

// Tailles mobiles : S réservé aux widgets compacts ; L par défaut pour les
// listes et graphiques, M pour les rangées d'affiches (décision du 06/12/2026).
const COMPACT = { allowed: ['s', 'm', 'l'], default: 's' } as const;
const LIST = { allowed: ['m', 'l'], default: 'l' } as const;
const ROW = { allowed: ['m', 'l'], default: 'm' } as const;
// Liste avec un rendu S (tickets #587 et #588) : L par défaut, comme les listes.
const LIST_S = { allowed: ['s', 'm', 'l'], default: 'l' } as const;

const size = (
  w: [number, number, number],
  h: [number, number, number],
  m: HomeWidgetSize['m'] = LIST,
): HomeWidgetSize => ({
  w: { min: w[0], max: w[1], default: w[2] },
  h: { min: h[0], max: h[1], default: h[2] },
  m,
});

/**
 * Gabarit de chaque widget : bornes et taille par défaut ([min, max, défaut]),
 * en colonnes sur 12 et en rangées de 150 px, puis tailles mobiles.
 */
export const HOME_WIDGET_SIZES: Record<HomeWidgetId, HomeWidgetSize> = {
  stats: size([6, 12, 12], [1, 2, 1], { allowed: ['s', 'm', 'l'], default: 'm' }),
  attention: size([4, 12, 6], [1, 5, 2]),
  queue: size([3, 12, 6], [1, 5, 2], COMPACT),
  upcoming: size([6, 12, 12], [2, 3, 2], ROW),
  trending: size([4, 12, 6], [2, 3, 2], ROW),
  downloads: size([4, 12, 6], [2, 4, 2]),
  requests: size([3, 12, 6], [1, 5, 1], COMPACT),
  plex: size([4, 12, 6], [1, 5, 2], LIST_S),
  health: size([3, 12, 6], [1, 5, 2]),
  disks: size([3, 12, 6], [1, 5, 2]),
  transmission: size([4, 12, 6], [1, 5, 1], COMPACT),
  watchlist: size([6, 12, 12], [2, 3, 2], ROW),
  recent: size([6, 12, 12], [2, 3, 2], ROW),
  // Rangée d'affiches comme les tendances (#430).
  today: size([4, 12, 6], [2, 3, 2], ROW),
  resume: size([4, 12, 6], [1, 4, 2], ROW),
  status: size([3, 12, 6], [1, 5, 2]),
  updates: size([3, 12, 4], [1, 5, 2]),
  truenas: size([3, 12, 12], [1, 4, 2], COMPACT),
  truenas_network: size([3, 12, 6], [1, 4, 2], LIST_S),
  truenas_disk_io: size([3, 12, 6], [1, 4, 2], LIST_S),
  watch_stats: size([4, 12, 6], [1, 4, 2]),
  my_requests: size([4, 12, 6], [1, 5, 2]),
  search: size([3, 12, 6], [1, 1, 1], { allowed: ['s', 'm'], default: 'm' }),
  throughput: size([3, 12, 6], [1, 4, 1], COMPACT),
  notifications: size([4, 12, 6], [1, 5, 2]),
  shortcuts: size([3, 12, 6], [1, 4, 1]),
  recommended: size([4, 12, 12], [2, 3, 2], ROW),
  storage_forecast: size([3, 12, 6], [1, 5, 2], LIST_S),
  reclaimable: size([3, 12, 4], [1, 5, 2], COMPACT),
  weekly_digest: size([3, 12, 6], [1, 4, 2], COMPACT),
  subtitles: size([3, 12, 4], [1, 5, 2], COMPACT),
  indexer_stats: size([3, 12, 6], [1, 5, 2], COMPACT),
  server_load: size([3, 12, 6], [1, 4, 2], COMPACT),
  request_tracking: size([3, 12, 6], [1, 5, 2], COMPACT),
  // Rangées de couvertures, comme les sorties du jour et « Reprendre ».
  bookorbit_recent: size([4, 12, 6], [2, 3, 2], ROW),
  bookorbit_reading: size([4, 12, 6], [1, 4, 2], ROW),
  // Comme « Statistiques de visionnage » : histogramme seul sur une rangée.
  bookorbit_stats: size([4, 12, 6], [1, 4, 2]),
  // Mêmes tailles que les rangées de BookOrbit.
  audiobookshelf_recent: size([4, 12, 6], [2, 3, 2], ROW),
  audiobookshelf_listening: size([4, 12, 6], [1, 4, 2], ROW),
  // Comme les statistiques de lecture de BookOrbit.
  audiobookshelf_stats: size([4, 12, 6], [1, 4, 2]),
  gpu: size([3, 12, 6], [1, 4, 2], COMPACT),
};

const homeWidgetSchema = z.enum(HOME_WIDGETS);

export const homeLayoutItemSchema = z.object({
  id: homeWidgetSchema,
  w: z.number().int().min(1).max(HOME_GRID_COLUMNS),
  h: z.number().int().min(1).max(HOME_GRID_MAX_ROWS),
  /** Taille sur mobile. */
  m: z.enum(HOME_MOBILE_SIZES),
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

/** Taille mobile permise pour le widget (sinon sa taille mobile par défaut). */
export function clampMobileSize(id: HomeWidgetId, m: unknown): HomeMobileSize {
  const spec = HOME_WIDGET_SIZES[id].m;
  return spec.allowed.includes(m as HomeMobileSize) ? (m as HomeMobileSize) : spec.default;
}

/** Widget à sa taille par défaut. */
export function defaultWidget(id: HomeWidgetId): HomeLayoutItem {
  const spec = HOME_WIDGET_SIZES[id];
  return { id, w: spec.w.default, h: spec.h.default, m: spec.m.default };
}

/**
 * Hauteur de la version 1 (rangées de 32 px, écart de 20 : 52 × h − 20 px)
 * en rangées de 150 px (écart de 16 : 166 × h − 16 px), au plus près.
 */
export function convertV1Height(h: number): number {
  return Math.max(1, Math.round((52 * h - 4) / 166));
}

/**
 * Disposition lue telle quelle (base, requête) : widgets retirés remplacés
 * (`HOME_WIDGET_ALIASES`), widgets inconnus ou en double ignorés, tailles
 * ramenées dans les bornes, version 1 convertie.
 * `null` si elle est illisible ou d'une autre version.
 */
export function normalizeHomeLayout(raw: unknown): HomeLayout | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { version, widgets } = raw as { version?: unknown; widgets?: unknown };
  if ((version !== 1 && version !== HOME_LAYOUT_VERSION) || !Array.isArray(widgets)) return null;
  const v1 = version === 1;
  const seen = new Set<HomeWidgetId>();
  const out: HomeLayoutItem[] = [];
  for (const entry of widgets as unknown[]) {
    if (typeof entry !== 'object' || entry === null) continue;
    const raw = entry as { id?: unknown; w?: unknown; h?: unknown; m?: unknown };
    const { w, h, m } = raw;
    const id = homeWidgetOf(raw.id);
    if (id === null || seen.has(id)) continue;
    seen.add(id);
    const fallback = defaultWidget(id);
    const height = typeof h === 'number' && Number.isFinite(h) ? h : null;
    out.push({
      id,
      ...clampWidgetSize(
        id,
        typeof w === 'number' && Number.isFinite(w) ? w : fallback.w,
        height === null ? fallback.h : v1 ? convertV1Height(height) : height,
      ),
      m: v1 ? fallback.m : clampMobileSize(id, m),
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
