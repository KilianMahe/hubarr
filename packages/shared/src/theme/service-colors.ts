// SPDX-License-Identifier: AGPL-3.0-or-later
// Couleurs de repère des services (design/cinema/DESIGN.md §1.7 et §2) : un
// carré 8 × 8 devant le nom d'un service ou d'une instance, le logo d'un
// service, l'icône de l'en-tête d'une page d'instance. Jamais en fond de
// bouton, de barre ou de page : l'accent de l'interface est unique.
//
// Variante sombre : teintes du brief ; variante claire : mêmes teintes,
// foncées pour rester visibles sur fond blanc (3:1, WCAG 1.4.11 ; test du paquet).

import type { ServiceId } from '../constants/services';

/**
 * Bouton « Se connecter avec Plex » (et « Se connecter à Plex ») : seule
 * exception à la règle ci-dessus, à la demande de l'utilisateur. Comme les
 * boutons de connexion d'un tiers, il reprend la couleur de l'application
 * officielle de Plex (jaune #e5a00d, texte noir), identique dans les deux
 * variantes du thème.
 */
export const PLEX_SIGN_IN_BUTTON = { background: '#e5a00d', text: '#000000' } as const;

export const SERVICE_COLORS: Record<ServiceId, { dark: string; light: string }> = {
  radarr: { dark: '#f5c518', light: '#a16207' },
  sonarr: { dark: '#3fc1f0', light: '#0369a1' },
  lidarr: { dark: '#4ade80', light: '#15803d' },
  chaptarr: { dark: '#f472b6', light: '#be185d' },
  prowlarr: { dark: '#fb923c', light: '#c2410c' },
  bazarr: { dark: '#a3e635', light: '#4d7c0f' },
  qbittorrent: { dark: '#3fd4c1', light: '#0f766e' },
  transmission: { dark: '#f87171', light: '#b91c1c' },
  deluge: { dark: '#60a5fa', light: '#1d4ed8' },
  sabnzbd: { dark: '#f5c518', light: '#a16207' },
  nzbget: { dark: '#4ade80', light: '#15803d' },
  gluetun: { dark: '#94a3b8', light: '#475569' },
  tautulli: { dark: '#f59e0b', light: '#b45309' },
  tracearr: { dark: '#e879f9', light: '#a21caf' },
  emby: { dark: '#4ade80', light: '#15803d' },
  jellyfin: { dark: '#818cf8', light: '#4338ca' },
  plex: { dark: '#e5a00d', light: '#a16207' },
  bookorbit: { dark: '#a78bfa', light: '#6d28d9' },
  audiobookshelf: { dark: '#d6b38a', light: '#92400e' },
  seerr: { dark: '#c084fc', light: '#7e22ce' },
  tmdb: { dark: '#22d3ee', light: '#0e7490' },
  truenas: { dark: '#38bdf8', light: '#0369a1' },
  glances: { dark: '#34d399', light: '#047857' },
  gpu: { dark: '#a3e635', light: '#4d7c0f' },
  audible: { dark: '#fb923c', light: '#c2410c' },
};

/** Couleur de repère d'un service dans la variante affichée. */
export function serviceColor(service: ServiceId, dark: boolean): string {
  return SERVICE_COLORS[service][dark ? 'dark' : 'light'];
}

/**
 * Couleurs de repère des instances suivantes d'un même service (Radarr 4K,
 * Sonarr Anime… ; DESIGN.md §2) : la première instance garde la couleur du
 * service, les autres prennent ces teintes dans l'ordre, en boucle.
 */
export const INSTANCE_COLORS: readonly { dark: string; light: string }[] = [
  { dark: '#f59e0b', light: '#b45309' },
  { dark: '#a78bfa', light: '#6d28d9' },
  { dark: '#f472b6', light: '#be185d' },
  { dark: '#34d399', light: '#047857' },
  { dark: '#fb7185', light: '#be123c' },
];

/**
 * Palette des couleurs de repère qu'un admin peut choisir pour une instance
 * (Réglages) : teintes lisibles en sombre et en clair, jamais de couleur libre.
 */
export const INSTANCE_COLOR_IDS = [
  'yellow',
  'amber',
  'orange',
  'red',
  'pink',
  'violet',
  'indigo',
  'sky',
  'teal',
  'green',
] as const;
export type InstanceColorId = (typeof INSTANCE_COLOR_IDS)[number];
export const INSTANCE_PALETTE: Record<InstanceColorId, { dark: string; light: string }> = {
  yellow: { dark: '#facc15', light: '#a16207' },
  amber: { dark: '#f59e0b', light: '#b45309' },
  orange: { dark: '#fb923c', light: '#c2410c' },
  red: { dark: '#f87171', light: '#b91c1c' },
  pink: { dark: '#f472b6', light: '#be185d' },
  violet: { dark: '#a78bfa', light: '#6d28d9' },
  indigo: { dark: '#818cf8', light: '#4338ca' },
  sky: { dark: '#38bdf8', light: '#0369a1' },
  teal: { dark: '#2dd4bf', light: '#0f766e' },
  green: { dark: '#4ade80', light: '#15803d' },
};

export function isInstanceColorId(value: unknown): value is InstanceColorId {
  return typeof value === 'string' && (INSTANCE_COLOR_IDS as readonly string[]).includes(value);
}

/**
 * Couleur de repère de la `index`-ième instance d'un service : la teinte
 * choisie dans les réglages (`chosen`), sinon la couleur par défaut.
 */
export function instanceColor(
  service: ServiceId,
  index: number,
  dark: boolean,
  chosen?: string | null,
): string {
  if (isInstanceColorId(chosen)) return INSTANCE_PALETTE[chosen][dark ? 'dark' : 'light'];
  if (index <= 0) return serviceColor(service, dark);
  const color = INSTANCE_COLORS[(index - 1) % INSTANCE_COLORS.length] ?? SERVICE_COLORS[service];
  return color[dark ? 'dark' : 'light'];
}
