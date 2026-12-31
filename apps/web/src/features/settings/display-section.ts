// SPDX-License-Identifier: AGPL-3.0-or-later
// Section « Affichage » (design/cinema/DESIGN.md §4 Paramètres,
// `PC-Parametres-Affichage`, `B2-Parametres-Menu`) : rangement des
// préférences en cartes, groupes du menu latéral, entrée de menu de chaque
// service et aperçu du menu d'après le brouillon.

import {
  INTERNAL_FEATURES,
  SETTINGS_SERVICE_GROUPS,
  type BootstrapServices,
  type DisplayOptionKey,
  type InstanceType,
  type ServiceId,
} from '@hubarr/shared';
import { buildDrawerSections } from '../../app/drawer';

/** Contrôle d'une préférence : segmenté (choix courts), liste, interrupteur. */
export type DisplayControl = 'segmented' | 'select' | 'switch' | 'timezone';

export interface DisplayRow {
  key: DisplayOptionKey;
  control: DisplayControl;
}

/** Cartes de préférences du PC, dans l'ordre de la maquette ; le thème s'insère après la page d'accueil. */
export const DISPLAY_CARDS = [
  {
    id: 'general',
    rows: [
      { key: 'display_home_page', control: 'select' },
      { key: 'display_toasts', control: 'switch' },
    ],
  },
  {
    id: 'datetime',
    rows: [
      { key: 'display_timezone', control: 'timezone' },
      { key: 'display_date_format', control: 'select' },
      { key: 'display_time_format', control: 'segmented' },
    ],
  },
  {
    id: 'live',
    rows: [
      { key: 'display_qbit_refresh', control: 'segmented' },
      { key: 'display_transmission_refresh', control: 'segmented' },
      { key: 'display_deluge_refresh', control: 'segmented' },
      { key: 'display_activity_source', control: 'select' },
      { key: 'display_page_size', control: 'segmented' },
      { key: 'display_subtitle_badges', control: 'switch' },
    ],
  },
] as const satisfies readonly { id: string; rows: readonly DisplayRow[] }[];

/** Rafraîchissement d'un client : affiché seulement si le client est configuré. */
export const REFRESH_SERVICE: Partial<Record<DisplayOptionKey, ServiceId>> = {
  display_qbit_refresh: 'qbittorrent',
  display_transmission_refresh: 'transmission',
  display_deluge_refresh: 'deluge',
};

/** Entrée du menu latéral (ou page) que montre chaque service. */
export const MENU_ENTRY_KEY: Record<ServiceId | (typeof INTERNAL_FEATURES)[number], string> = {
  tmdb: 'sidebar.nav.discover',
  radarr: 'sidebar.nav.films',
  sonarr: 'sidebar.nav.series',
  lidarr: 'sidebar.nav.music',
  chaptarr: 'sidebar.nav.books',
  prowlarr: 'sidebar.nav.indexers',
  seerr: 'sidebar.nav.requests',
  qbittorrent: 'sidebar.nav.downloads',
  deluge: 'sidebar.nav.downloads',
  transmission: 'sidebar.nav.downloads',
  sabnzbd: 'sidebar.nav.downloads',
  nzbget: 'sidebar.nav.downloads',
  gluetun: 'sidebar.nav.downloads',
  tautulli: 'sidebar.nav.activity',
  tracearr: 'sidebar.nav.activity',
  emby: 'sidebar.nav.activity',
  jellyfin: 'sidebar.nav.activity',
  plex: 'sidebar.nav.activity',
  bazarr: 'sidebar.nav.subtitles',
  truenas: 'sidebar.nav.truenas',
  glances: 'sidebar.nav.glances',
  gpu: 'sidebar.nav.gpu',
  // BookOrbit : pages de la famille Livres (#508), widgets de l'accueil (#507).
  bookorbit: 'sidebar.nav.books',
  // Audiobookshelf (#616) : famille Livres, comme BookOrbit.
  audiobookshelf: 'sidebar.nav.books',
  audible: 'sidebar.nav.audible',
  calendar: 'sidebar.nav.calendar',
};

/**
 * Groupes du menu latéral : familles de services (`SETTINGS_SERVICE_GROUPS`),
 * puis les pages internes (Calendrier).
 */
export const SIDEBAR_GROUPS: readonly { labelKey: string; ids: readonly string[] }[] = [
  ...SETTINGS_SERVICE_GROUPS,
  { labelKey: 'admin.display.sidebar.group_pages', ids: INTERNAL_FEATURES },
];

export const SIDEBAR_IDS: readonly string[] = SIDEBAR_GROUPS.flatMap((group) => group.ids);

const INSTANCE_TYPES: readonly InstanceType[] = ['radarr', 'sonarr', 'lidarr'];

/**
 * Services du compte avec la visibilité du brouillon : un service à instances
 * reste masqué si aucune de ses instances n'est « dans le menu ».
 */
export function previewServices(
  services: BootstrapServices,
  draft: Record<string, boolean>,
): BootstrapServices {
  const sidebar: Record<string, boolean> = { ...services.sidebar };
  for (const [id, visible] of Object.entries(draft)) {
    sidebar[id] = INSTANCE_TYPES.includes(id as InstanceType)
      ? visible && services.sidebar[id] !== false
      : visible;
  }
  return { ...services, sidebar };
}

export interface MenuPreviewEntry {
  key: string;
  labelKey: string;
  label?: string | undefined;
  /** Entrée que le brouillon retire du menu (barrée dans l'aperçu). */
  hidden: boolean;
}
export interface MenuPreviewSection {
  key: string;
  titleKey: string | null;
  entries: MenuPreviewEntry[];
}

/**
 * Aperçu du menu (`buildDrawerSections`) : toutes les entrées possibles avec
 * le menu complet, celles que le brouillon retire marquées `hidden`.
 */
export function menuPreview(
  services: BootstrapServices,
  draft: Record<string, boolean>,
): MenuPreviewSection[] {
  const all = Object.fromEntries(Object.keys(draft).map((id) => [id, true]));
  const full = buildDrawerSections(previewServices(services, all), { admin: true });
  const shown = new Set(
    buildDrawerSections(previewServices(services, draft), { admin: true }).flatMap((section) =>
      section.items.map((item) => item.key),
    ),
  );
  return full.map((section) => ({
    key: section.titleKey ?? 'head',
    titleKey: section.titleKey,
    entries: section.items.map((item) => ({
      key: item.key,
      labelKey: item.labelKey ?? '',
      label: item.label,
      hidden: !shown.has(item.key),
    })),
  }));
}
