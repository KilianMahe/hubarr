// SPDX-License-Identifier: AGPL-3.0-or-later
// Vuetify 4 avec le thème de Hubarr. Les composants sont importés à la demande
// par `vite-plugin-vuetify` ; les styles (`vuetify/styles`) sont chargés par
// `main.ts`, pas ici, pour que les tests puissent créer l'instance sans CSS.

import type { Plugin } from 'vue';
import { createVuetify } from 'vuetify';
import { VAutocomplete, VSelect, VTextField } from 'vuetify/components';
import {
  THEME_CONTROLLER,
  createThemeController,
  type ThemeController,
  type ThemeControllerOptions,
} from '../theme/controller';
import { themeDefinitions, themeName } from '../theme/vuetify-theme';
import { readThemeMode } from '../theme/mode';
import { symbolAliases } from '../../components/symbols';
import { materialSymbols } from './material-symbols';

export interface HubarrVuetify {
  plugin: Plugin;
  theme: ThemeController;
}

/** Défauts communs des champs de filtre (V13). */
export const FILTER_FIELD_DEFAULTS = { rounded: 'pill', hideDetails: true } as const;

/**
 * Champs de formulaire (design/refonte/DESIGN.md §6) : contour, 40 px de haut
 * (44 px sur mobile, `design-system.css`), rayon 10 px.
 */
export const FORM_FIELD_DEFAULTS = { variant: 'outlined', density: 'compact' } as const;

/**
 * Défauts des composants (DESIGN.md §6) : boutons pleins sans ombre, cartes
 * sans ombre avec bordure 1 px. Les rayons et les hauteurs, que les props de
 * Vuetify ne savent pas donner en pixels, sont dans `design-system.css`.
 */
export const COMPONENT_DEFAULTS = {
  VBtn: { variant: 'flat' },
  VCard: { flat: true, border: true },
  VTextField: FORM_FIELD_DEFAULTS,
  VTextarea: FORM_FIELD_DEFAULTS,
  VSelect: FORM_FIELD_DEFAULTS,
  VAutocomplete: FORM_FIELD_DEFAULTS,
  VCombobox: FORM_FIELD_DEFAULTS,
  VFileInput: FORM_FIELD_DEFAULTS,
} as const;

export function createHubarrVuetify(options: ThemeControllerOptions = {}): HubarrVuetify {
  const vuetify = createVuetify({
    // Icônes Material Symbols (Rounded) en SVG, tracés importés un à un depuis
    // `components/symbols.ts` : pas de police d'icônes. Les icônes internes de
    // Vuetify (cases à cocher, tri…) suivent le même style.
    icons: { defaultSet: 'ms', aliases: symbolAliases, sets: { ms: materialSymbols } },
    // Champs de recherche, de filtre et de tri (P5c.2, V13) : arrondis en pilule,
    // sans message d'aide. Les champs de formulaire gardent `v-text-field`/`v-select`.
    aliases: {
      VFilterField: VTextField,
      VFilterSelect: VSelect,
      VFilterAutocomplete: VAutocomplete,
    },
    defaults: {
      ...COMPONENT_DEFAULTS,
      VFilterField: FILTER_FIELD_DEFAULTS,
      VFilterSelect: FILTER_FIELD_DEFAULTS,
      VFilterAutocomplete: FILTER_FIELD_DEFAULTS,
    },
    theme: {
      // Thème unique, variante choisie dans le navigateur (le contrôleur bascule).
      defaultTheme: themeName(readThemeMode(options.storage)),
      themes: themeDefinitions(),
    },
  });
  const theme = createThemeController(vuetify.theme, options);
  return {
    theme,
    plugin: {
      install(app) {
        app.use(vuetify);
        app.provide(THEME_CONTROLLER, theme);
      },
    },
  };
}
