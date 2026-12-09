// SPDX-License-Identifier: AGPL-3.0-or-later
// Thème unique de Hubarr, « Cinéma » (design/cinema/DESIGN.md §2) : une
// variante sombre (par défaut) et une variante claire, au choix de chaque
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
  /** Navigation latérale : fond des cartes, bordée à droite. */
  sidebar: string;
  /** Cartes, tableaux, panneaux. */
  surface: string;
  /** Zones creuses : champs de recherche, badge neutre, éléments en retrait. */
  surfaceAlt: string;
  /** Élément de navigation actif, ligne sélectionnée. */
  surfaceActive: string;
  /** Fond des contrôles secondaires (boutons, champs, selects), toujours bordés. */
  control: string;
  /** Bordures : couleur et opacité (`--v-border-color`, `--v-border-opacity`), opaques. */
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
  /** Placeholders, texte désactivé : le gris le plus clair admis pour du texte. */
  textFaint: string;
  /** Accent, et texte posé dessus. */
  primary: string;
  onPrimary: string;
  /** Fond teinté de l'accent (badges, avatar, onglet actif) et son texte. */
  accentSoft: string;
  onAccentSoft: string;
  /** Texte d'accent sur une surface (liens). */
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
  /** États neutres (en pause, non suivi, désactivé), et le fond de leur badge. */
  neutral: string;
  neutralSoft: string;
  /** Rails des barres de progression et des jauges. */
  track: string;
  /** Barres des graphiques. */
  bar: string;
  /**
   * Barre mise en avant, pointillé du mode édition : repère décoratif
   * (≈ 2,1:1), exempt du seuil de contraste.
   */
  bar2: string;
  /** Onglet, puce et segmenté actifs : couleurs inversées de `text` / `background`. */
  pill: string;
  onPill: string;
  /** Ombre des éléments flottants (dock, fenêtres) : couleur et opacité. */
  shadow: string;
  shadowOpacity: number;
}

export const DARK_PALETTE: ThemePalette = {
  dark: true,
  background: '#0d0f13',
  sidebar: '#171a21',
  surface: '#171a21',
  surfaceAlt: '#0d0f13',
  surfaceActive: '#222b52',
  control: '#171a21',
  border: '#262a33',
  borderOpacity: 1,
  divider: '#262a33',
  text: '#f2f4f8',
  textSubtle: '#a3abba',
  textMuted: '#a3abba',
  textFaint: '#8a92a3',
  primary: '#7c97ff',
  onPrimary: '#0b1020',
  accentSoft: '#222b52',
  onAccentSoft: '#b9c6ff',
  link: '#b9c6ff',
  success: '#52d6a0',
  successSoft: '#0f3325',
  warning: '#ffc46b',
  warningSoft: '#3a2a12',
  error: '#ff9a9a',
  errorSoft: '#3a1a1d',
  info: '#b9c6ff',
  infoSoft: '#222b52',
  neutral: '#a3abba',
  neutralSoft: '#0d0f13',
  track: '#2a3263',
  bar: '#2c3766',
  bar2: '#4a5da8',
  pill: '#f2f4f8',
  onPill: '#0d0f13',
  shadow: '#000000',
  shadowOpacity: 0.55,
};

/**
 * Variante claire. Seul écart au handoff : `textFaint` (`#6b7280` n'y fait que
 * 4,40:1 sur le fond), foncé en `#646b78`.
 */
export const LIGHT_PALETTE: ThemePalette = {
  dark: false,
  background: '#f3f4f7',
  sidebar: '#ffffff',
  surface: '#ffffff',
  surfaceAlt: '#f3f4f7',
  surfaceActive: '#e6ebff',
  control: '#ffffff',
  border: '#e3e6ec',
  borderOpacity: 1,
  divider: '#e3e6ec',
  text: '#101319',
  textSubtle: '#5b6270',
  textMuted: '#5b6270',
  textFaint: '#646b78',
  primary: '#2b50f0',
  onPrimary: '#ffffff',
  accentSoft: '#e6ebff',
  onAccentSoft: '#1f3bc4',
  link: '#2b50f0',
  success: '#097350',
  successSoft: '#ddf5ea',
  warning: '#9a5200',
  warningSoft: '#fff1dc',
  error: '#b42318',
  errorSoft: '#fde7e7',
  info: '#1f3bc4',
  infoSoft: '#e6ebff',
  neutral: '#5b6270',
  neutralSoft: '#f3f4f7',
  track: '#e6ebff',
  bar: '#c9d3ff',
  bar2: '#9db0ff',
  pill: '#101319',
  onPill: '#ffffff',
  shadow: '#101319',
  shadowOpacity: 0.14,
};

/**
 * Mode choisi par l'utilisateur (gardé dans le navigateur) : une variante
 * forcée, ou `auto` qui suit le réglage du système (`prefers-color-scheme`).
 */
export const THEME_MODES = ['dark', 'light', 'auto'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export const DEFAULT_THEME_MODE: ThemeMode = 'dark';

/** Variante affichée, une fois le mode `auto` résolu. */
export type ThemeVariant = Exclude<ThemeMode, 'auto'>;

/** Variante affichée pour un mode, selon la préférence du système. */
export function resolveThemeMode(mode: ThemeMode, systemPrefersDark: boolean): ThemeVariant {
  if (mode !== 'auto') return mode;
  return systemPrefersDark ? 'dark' : 'light';
}

/**
 * Clé `localStorage` du mode. Reprise telle quelle dans
 * `apps/web/public/theme-init.js`, qui ne peut rien importer.
 */
export const THEME_MODE_STORAGE_KEY = 'hubarr.theme-mode';

export function paletteFor(variant: ThemeVariant): ThemePalette {
  return variant === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
}
