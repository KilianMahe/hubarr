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
import { readThemeMode, systemPrefersDark, variantOf } from '../theme/mode';
import { symbolAliases } from '../../components/symbols';
import { materialSymbols } from './material-symbols';

export interface HubarrVuetify {
  plugin: Plugin;
  theme: ThemeController;
}

/**
 * Champs de recherche et de filtre (design/cinema/DESIGN.md §5) : pilule de
 * 48 px (`design-system.css`), sans message d'aide.
 */
export const FILTER_FIELD_DEFAULTS = {
  rounded: 'pill',
  hideDetails: true,
  density: 'compact',
} as const;

/**
 * Champs de formulaire (design/cinema/DESIGN.md §5) : contour, rayon 14 px,
 * 48 px de haut sur PC et 52 px sur mobile (`design-system.css`).
 */
export const FORM_FIELD_DEFAULTS = { variant: 'outlined', density: 'compact' } as const;

/**
 * Défauts des composants (design/cinema/DESIGN.md §5 et §6) : boutons pleins
 * sans ombre, cartes bordées sans ombre, interrupteur `inset` à l'accent,
 * cases à l'accent, barres de progression sur le rail `track`, onglets
 * soulignés à l'accent. Les rayons et les hauteurs, que les props de Vuetify
 * ne savent pas donner en pixels, sont dans `design-system.css`.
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
  VSwitch: { inset: true, color: 'primary', flat: true },
  VCheckbox: { color: 'primary' },
  VCheckboxBtn: { color: 'primary' },
  // Rail `track` dans `design-system.css` (barres actives seulement : les
  // chargeurs internes des champs et des cartes restent invisibles au repos).
  VProgressLinear: { color: 'primary', height: 8, rounded: true },
  VTabs: { sliderColor: 'primary' },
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
      defaultTheme: themeName(
        variantOf(readThemeMode(options.storage), systemPrefersDark(options.window)),
      ),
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
