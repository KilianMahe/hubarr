// SPDX-License-Identifier: AGPL-3.0-or-later
// Pilotage du thème à l'exécution : variante claire ou sombre, propre à chaque
// navigateur, et bascule. Le thème lui-même est unique. Fourni à l'appli par
// le plugin Vuetify (`useHubarrTheme()`).

import { paletteFor, type ThemeMode } from '@hubarr/shared';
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
import { readThemeMode, syncDocument, writeThemeMode } from './mode';
import { themeName } from './vuetify-theme';

export interface ThemeController {
  readonly mode: Readonly<Ref<ThemeMode>>;
  /** Variante sombre affichée. */
  readonly dark: ComputedRef<boolean>;
  setMode(mode: ThemeMode): void;
  /** Bascule clair/sombre. */
  toggle(): void;
}

export const THEME_CONTROLLER: InjectionKey<ThemeController> = Symbol('hubarr-theme');

export interface ThemeControllerOptions {
  storage?: Storage;
  document?: Document;
}

export function createThemeController(
  vuetifyTheme: ThemeInstance,
  options: ThemeControllerOptions = {},
): ThemeController {
  const mode = ref<ThemeMode>(readThemeMode(options.storage));

  function sync(): void {
    // Sans transition (option `transition` désactivée) : la promesse est déjà résolue.
    void vuetifyTheme.change(themeName(mode.value));
    syncDocument(mode.value, paletteFor(mode.value), options.document);
  }

  const controller: ThemeController = {
    mode: readonly(mode),
    dark: computed(() => paletteFor(mode.value).dark),
    setMode(next) {
      mode.value = next;
      writeThemeMode(next, options.storage);
      sync();
    },
    toggle() {
      controller.setMode(mode.value === 'dark' ? 'light' : 'dark');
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
