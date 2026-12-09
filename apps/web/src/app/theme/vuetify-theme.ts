// SPDX-License-Identifier: AGPL-3.0-or-later
// Traduction du thème unique (`@hubarr/shared`, `theme/palette`) en thèmes
// Vuetify : `hubarrDark` et `hubarrLight`, la bascule passe de l'un à l'autre.
// Chaque définition est fusionnée par Vuetify sur son thème de base (`dark`
// ou `light`) : les couleurs absentes (secondary…) gardent celles du framework.

import {
  DARK_PALETTE,
  LIGHT_PALETTE,
  PLEX_SIGN_IN_BUTTON,
  type ThemePalette,
  type ThemeVariant,
} from '@hubarr/shared';
import type { ThemeDefinition } from 'vuetify';

export const THEME_NAMES = { dark: 'hubarrDark', light: 'hubarrLight' } as const;
export type HubarrThemeName = (typeof THEME_NAMES)[keyof typeof THEME_NAMES];

export type Definition = Required<Pick<ThemeDefinition, 'dark'>> & {
  colors: Record<string, string>;
  variables: Record<string, string | number>;
};

/**
 * Couleurs et variables Vuetify d'une palette. Vuetify en tire les classes
 * `bg-*` et `text-*` : `bg-surface-alt`, `bg-sidebar`, `text-subtle`,
 * `text-muted`, `text-faint`, `bg-accent-soft`, `bg-warning-soft`…
 *
 * Rôles Cinéma (design/cinema/DESIGN.md §2) : `track` (rails des jauges),
 * `bar` et `bar-2` (graphiques), `pill`/`on-pill` (onglet, puce et segmenté
 * actifs), `neutral-soft` ; l'ombre des éléments flottants passe par les
 * variables `shadow-color` (reprise par les élévations de Vuetify) et
 * `shadow-floating-opacity` (`--hb-shadow-floating`).
 *
 * Les couleurs `service*` sont celles de l'ancienne teinte par service : elles
 * reprennent l'accent, unique désormais, le temps que les écrans passent à
 * `primary` au fil de la refonte.
 */
export function definitionFor(palette: ThemePalette): Definition {
  const colors: Record<string, string> = {
    background: palette.background,
    'on-background': palette.text,
    surface: palette.surface,
    'on-surface': palette.text,
    'surface-alt': palette.surfaceAlt,
    'surface-active': palette.surfaceActive,
    sidebar: palette.sidebar,
    control: palette.control,
    divider: palette.divider,
    subtle: palette.textSubtle,
    muted: palette.textMuted,
    faint: palette.textFaint,
    primary: palette.primary,
    'on-primary': palette.onPrimary,
    'accent-soft': palette.accentSoft,
    'on-accent-soft': palette.onAccentSoft,
    link: palette.link,
    success: palette.success,
    'success-soft': palette.successSoft,
    warning: palette.warning,
    'warning-soft': palette.warningSoft,
    error: palette.error,
    'error-soft': palette.errorSoft,
    info: palette.info,
    'info-soft': palette.infoSoft,
    neutral: palette.neutral,
    'neutral-soft': palette.neutralSoft,
    track: palette.track,
    bar: palette.bar,
    'bar-2': palette.bar2,
    pill: palette.pill,
    'on-pill': palette.onPill,
    service: palette.primary,
    'on-service': palette.onPrimary,
    'service-text': palette.primary,
    'service-container': palette.accentSoft,
    'on-service-container': palette.onAccentSoft,
    // Boutons de connexion à Plex : couleur de l'application officielle.
    plex: PLEX_SIGN_IN_BUTTON.background,
    'on-plex': PLEX_SIGN_IN_BUTTON.text,
  };
  const variables: Record<string, string | number> = {
    'border-color': palette.border,
    'border-opacity': palette.borderOpacity,
    'shadow-color': palette.shadow,
    'shadow-floating-opacity': palette.shadowOpacity,
  };
  return { dark: palette.dark, colors, variables };
}

/** Thèmes Vuetify de Hubarr, à passer à `createVuetify`. */
export function themeDefinitions(): Record<HubarrThemeName, Definition> {
  return {
    [THEME_NAMES.dark]: definitionFor(DARK_PALETTE),
    [THEME_NAMES.light]: definitionFor(LIGHT_PALETTE),
  };
}

export function themeName(variant: ThemeVariant): HubarrThemeName {
  return THEME_NAMES[variant];
}
