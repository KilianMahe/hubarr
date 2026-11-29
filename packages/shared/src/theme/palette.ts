// SPDX-License-Identifier: AGPL-3.0-or-later
// Thème unique de Hubarr, « Salle de contrôle » (design/refonte/DESIGN.md §2) :
// une variante sombre (par défaut) et une variante claire, au choix de chaque
// navigateur. Pas de préréglage ni d'accent configurable : ces valeurs sont
// les seules, partagées par le serveur (`/api/theme.css`, premier rendu) et
// le front (thèmes Vuetify).
//
// Toutes les couleurs de texte atteignent 4,5:1 sur le fond et sur les cartes
// de leur variante (WCAG AA) ; un test du paquet le vérifie.

/** Palette d'une variante. Couleurs `#rrggbb` en minuscules. */
export interface ThemePalette {
  dark: boolean;
  /** Fond de la page. */
  background: string;
  /** Navigation latérale, cases hors mois du calendrier. */
  sidebar: string;
  /** Cartes, tableaux, panneaux. */
  surface: string;
  /** Menus, éléments en retrait, lignes d'événement. */
  surfaceAlt: string;
  /** Élément de navigation actif, ligne sélectionnée. */
  surfaceActive: string;
  /** Segment actif d'un groupe de boutons, bordure des contrôles. */
  control: string;
  /** Barre du haut, rendue avec `topbarOpacity` (flou d'arrière-plan visible). */
  topbar: string;
  topbarOpacity: number;
  /** Bordures : voile et opacité (`--v-border-color`, `--v-border-opacity`). */
  border: string;
  borderOpacity: number;
  /** Séparateurs internes des listes et tableaux. */
  divider: string;
  /** Texte principal. */
  text: string;
  /** Liens de navigation inactifs, valeurs de tableau. */
  textSubtle: string;
  /** Libellés, méta-données. */
  textMuted: string;
  /** Compteurs, en-têtes de section : le gris le plus clair admis pour du texte. */
  textFaint: string;
  /** Accent, et texte posé dessus. */
  primary: string;
  onPrimary: string;
  /** Fond teinté de l'accent (badges, avatar, onglet actif de la barre basse) et son texte. */
  accentSoft: string;
  onAccentSoft: string;
  /** Liens. */
  link: string;
  /** États, chacun avec son fond teinté. */
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  error: string;
  errorSoft: string;
  info: string;
  infoSoft: string;
  /** États neutres (en pause, non suivi, désactivé) : barres et repères, pas du texte. */
  neutral: string;
}

export const DARK_PALETTE: ThemePalette = {
  dark: true,
  background: '#0b0c0e',
  sidebar: '#0e0f12',
  surface: '#131417',
  surfaceAlt: '#1a1b20',
  surfaceActive: '#1e1f29',
  control: '#26282e',
  // Plus de barre du haut globale à terme (étape 3) : même fond que la page.
  topbar: '#0b0c0e',
  topbarOpacity: 0.92,
  // Blanc à 9 % sur le fond : #22242a.
  border: '#ffffff',
  borderOpacity: 0.09,
  divider: '#1c1e22',
  text: '#ecedef',
  textSubtle: '#b6b9c0',
  textMuted: '#9a9da5',
  textFaint: '#8e929b',
  primary: '#8b8cf8',
  onPrimary: '#0b0c0e',
  accentSoft: '#2a2b45',
  onAccentSoft: '#c9cafb',
  link: '#b4b5fb',
  success: '#4ade80',
  successSoft: '#15281c',
  warning: '#f5b544',
  warningSoft: '#2a2418',
  error: '#f87171',
  errorSoft: '#2b1a1c',
  info: '#60a5fa',
  infoSoft: '#16213a',
  neutral: '#5b5e66',
};

/**
 * Variante claire : dérivée des mêmes rôles (DESIGN.md §6, valeurs de départ
 * du brief), l'accent foncé pour le contraste sur fond blanc.
 */
export const LIGHT_PALETTE: ThemePalette = {
  dark: false,
  background: '#f6f7f9',
  sidebar: '#fbfbfc',
  surface: '#ffffff',
  surfaceAlt: '#f0f1f4',
  surfaceActive: '#ebebfb',
  control: '#e4e6ea',
  topbar: '#f6f7f9',
  topbarOpacity: 0.92,
  // Noir à 8 % sur le fond : #e4e6ea.
  border: '#000000',
  borderOpacity: 0.08,
  divider: '#eceef1',
  text: '#15171a',
  textSubtle: '#3d4148',
  textMuted: '#5c616b',
  textFaint: '#666a73',
  primary: '#5b5ce0',
  onPrimary: '#ffffff',
  accentSoft: '#e8e8fc',
  onAccentSoft: '#3e3fb8',
  link: '#4b4cd0',
  success: '#137a3a',
  successSoft: '#e7f6ec',
  warning: '#a34a08',
  warningSoft: '#fbf1e2',
  error: '#c81e1e',
  errorSoft: '#fce9e9',
  info: '#1d4ed8',
  infoSoft: '#e6effd',
  neutral: '#a0a4ac',
};

/** Variante choisie par l'utilisateur (gardée dans le navigateur). */
export const THEME_MODES = ['dark', 'light'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export const DEFAULT_THEME_MODE: ThemeMode = 'dark';

/**
 * Clé `localStorage` de la variante. Reprise telle quelle dans
 * `apps/web/public/theme-init.js`, qui ne peut rien importer.
 */
export const THEME_MODE_STORAGE_KEY = 'hubarr.theme-mode';

export function paletteFor(mode: ThemeMode): ThemePalette {
  return mode === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
}
