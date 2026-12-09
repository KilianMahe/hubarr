// SPDX-License-Identifier: AGPL-3.0-or-later
// Pilotage du thème à l'exécution : mode clair, sombre ou auto, propre à chaque
// navigateur, et bascule. En mode auto, la variante suit en direct la
// préférence du système (`prefers-color-scheme`). Le thème lui-même est
// unique. Fourni à l'appli par le plugin Vuetify (`useHubarrTheme()`).

import { paletteFor, resolveThemeMode, type ThemeMode, type ThemeVariant } from '@hubarr/shared';
import {
  computed,
  inject,
  readonly,
  ref,
  type ComputedRef,
  type InjectionKey,
  type Ref,
} from 'vue';
import type { ThemeInstance } from 'vuetify';
import {
  PREFERS_LIGHT_QUERY,
  readThemeMode,
  syncDocument,
  systemPrefersDark,
  writeThemeMode,
} from './mode';
import { themeName } from './vuetify-theme';

export interface ThemeController {
  /** Mode choisi (`auto` compris). */
  readonly mode: Readonly<Ref<ThemeMode>>;
  /** Variante affichée (le mode auto résolu). */
  readonly variant: ComputedRef<ThemeVariant>;
  /** Variante sombre affichée. */
  readonly dark: ComputedRef<boolean>;
  setMode(mode: ThemeMode): void;
  /** Bascule clair/sombre : force la variante opposée à celle affichée. */
  toggle(): void;
}

export const THEME_CONTROLLER: InjectionKey<ThemeController> = Symbol('hubarr-theme');

export interface ThemeControllerOptions {
  storage?: Storage;
  document?: Document;
  /** Source de `matchMedia` (préférence du système), `window` par défaut. */
  window?: Partial<Pick<Window, 'matchMedia'>>;
}

export function createThemeController(
  vuetifyTheme: ThemeInstance,
  options: ThemeControllerOptions = {},
): ThemeController {
  const win: Partial<Pick<Window, 'matchMedia'>> = options.window ?? globalThis.window;
  const mode = ref<ThemeMode>(readThemeMode(options.storage));
  const prefersDark = ref(systemPrefersDark(win));
  const variant = computed(() => resolveThemeMode(mode.value, prefersDark.value));

  function sync(): void {
    // Sans transition (option `transition` désactivée) : la promesse est déjà résolue.
    void vuetifyTheme.change(themeName(variant.value));
    syncDocument(variant.value, paletteFor(variant.value), options.document);
  }

  // Préférence du système suivie pendant toute la vie de l'appli (contrôleur
  // unique) : seul le mode auto en dépend.
  if (typeof win.matchMedia === 'function') {
    win.matchMedia(PREFERS_LIGHT_QUERY).addEventListener('change', (event) => {
      prefersDark.value = !event.matches;
      if (mode.value === 'auto') sync();
    });
  }

  const controller: ThemeController = {
    mode: readonly(mode),
    variant,
    dark: computed(() => paletteFor(variant.value).dark),
    setMode(next) {
      mode.value = next;
      writeThemeMode(next, options.storage);
      sync();
    },
    toggle() {
      controller.setMode(variant.value === 'dark' ? 'light' : 'dark');
    },
  };
  sync();
  return controller;
}

export function useHubarrTheme(): ThemeController {
  const controller = inject(THEME_CONTROLLER);
  if (!controller) throw new Error('useHubarrTheme() exige le plugin Vuetify de Hubarr');
  return controller;
}
