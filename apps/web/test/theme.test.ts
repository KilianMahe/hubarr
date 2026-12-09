// SPDX-License-Identifier: AGPL-3.0-or-later
// Thème Vuetify, bascule clair/sombre, mode Auto et script du premier rendu.
import { DARK_PALETTE, LIGHT_PALETTE, THEME_MODE_STORAGE_KEY } from '@hubarr/shared';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, type Component } from 'vue';
import { VBtn, VCard, VSelect, VTextField } from 'vuetify/components';
import themeInitSource from '../public/theme-init.js?raw';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import { readThemeMode, syncDocument, writeThemeMode } from '../src/app/theme/mode';
import {
  THEME_NAMES,
  definitionFor,
  themeDefinitions,
  themeName,
} from '../src/app/theme/vuetify-theme';

/** `Storage` en mémoire, éventuellement défaillant (navigation privée). */
function memoryStorage(initial: Record<string, string> = {}, failing = false): Storage {
  const data = new Map(Object.entries(initial));
  const guard = () => {
    if (failing) throw new DOMException('refusé', 'SecurityError');
  };
  return {
    get length() {
      return data.size;
    },
    clear: () => {
      data.clear();
    },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => (guard(), data.get(key) ?? null),
    setItem: (key, value) => {
      guard();
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

/** `matchMedia` simulé : préférence claire du système, modifiable en direct. */
function fakeSystem(light: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const state = { light };
  const win = {
    matchMedia: (query: string) =>
      ({
        get matches() {
          return query.includes('light') ? state.light : !state.light;
        },
        addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
          listeners.add(listener);
        },
      }) as unknown as MediaQueryList,
  };
  return {
    win,
    change(next: boolean) {
      state.light = next;
      for (const listener of listeners) listener({ matches: next });
    },
  };
}

beforeEach(() => {
  document.documentElement.removeAttribute('data-theme-mode');
  document.head.querySelector('meta[name="theme-color"]')?.remove();
});

afterEach(() => {
  document.documentElement.removeAttribute('data-theme-mode');
});

describe('traduction en thème Vuetify', () => {
  it('reporte fonds, textes, accent, états et bordures', () => {
    const { dark, colors, variables } = definitionFor(DARK_PALETTE);
    expect(dark).toBe(true);
    expect(colors).toMatchObject({
      background: '#0d0f13',
      'on-background': '#f2f4f8',
      surface: '#171a21',
      'on-surface': '#f2f4f8',
      'surface-alt': '#0d0f13',
      'surface-active': '#222b52',
      sidebar: '#171a21',
      control: '#171a21',
      subtle: '#a3abba',
      muted: '#a3abba',
      faint: '#8a92a3',
      primary: '#7c97ff',
      'on-primary': '#0b1020',
      'accent-soft': '#222b52',
      warning: '#ffc46b',
      'warning-soft': '#3a2a12',
      info: '#b9c6ff',
      neutral: '#a3abba',
      'neutral-soft': '#0d0f13',
      track: '#2a3263',
      bar: '#2c3766',
      'bar-2': '#4a5da8',
      pill: '#f2f4f8',
      'on-pill': '#0d0f13',
    });
    expect(colors).not.toHaveProperty('topbar');
    expect(variables).toEqual({
      'border-color': '#262a33',
      'border-opacity': 1,
      'shadow-color': '#000000',
      'shadow-floating-opacity': 0.55,
    });
  });

  it('plus de teinte par service : les couleurs `service*` reprennent l’accent', () => {
    for (const palette of [DARK_PALETTE, LIGHT_PALETTE]) {
      const { colors } = definitionFor(palette);
      expect(colors.service).toBe(palette.primary);
      expect(colors['on-service']).toBe(palette.onPrimary);
      expect(colors['service-text']).toBe(palette.primary);
      expect(colors['service-container']).toBe(palette.accentSoft);
      expect(colors['on-service-container']).toBe(palette.onAccentSoft);
    }
  });

  it('deux thèmes, un par variante', () => {
    const definitions = themeDefinitions();
    expect(definitions[THEME_NAMES.dark].dark).toBe(true);
    expect(definitions[THEME_NAMES.light].dark).toBe(false);
    expect(definitions[THEME_NAMES.light].colors.background).toBe('#f3f4f7');
    expect(themeName('dark')).toBe(THEME_NAMES.dark);
    expect(themeName('light')).toBe(THEME_NAMES.light);
  });
});

describe('variante enregistrée', () => {
  it('sombre par défaut, valeur inconnue ignorée, stockage défaillant toléré', () => {
    expect(readThemeMode(memoryStorage())).toBe('dark');
    expect(readThemeMode(memoryStorage({ [THEME_MODE_STORAGE_KEY]: 'light' }))).toBe('light');
    expect(readThemeMode(memoryStorage({ [THEME_MODE_STORAGE_KEY]: 'auto' }))).toBe('auto');
    expect(readThemeMode(memoryStorage({ [THEME_MODE_STORAGE_KEY]: 'sepia' }))).toBe('dark');
    expect(readThemeMode(memoryStorage({}, true))).toBe('dark');
    expect(() => {
      writeThemeMode('light', memoryStorage({}, true));
    }).not.toThrow();
  });

  it('se reporte sur <html> et sur la balise theme-color', () => {
    syncDocument('light', LIGHT_PALETTE);
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    expect(meta?.content).toBe(LIGHT_PALETTE.background);
  });
});

describe('contrôleur de thème', () => {
  it('sombre par défaut ; bascule entre les variantes et la mémorise', () => {
    const storage = memoryStorage();
    const { theme } = createHubarrVuetify({ storage });
    expect(theme.dark.value).toBe(true);
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('dark');
    expect(document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content).toBe(
      DARK_PALETTE.background,
    );

    theme.toggle();
    expect(theme.mode.value).toBe('light');
    expect(theme.dark.value).toBe(false);
    expect(storage.getItem(THEME_MODE_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('light');
    expect(document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content).toBe(
      LIGHT_PALETTE.background,
    );
  });

  it('mode Auto : suit la préférence du système, en direct', () => {
    const storage = memoryStorage({ [THEME_MODE_STORAGE_KEY]: 'auto' });
    const system = fakeSystem(true);
    const { theme } = createHubarrVuetify({ storage, window: system.win });
    expect(theme.mode.value).toBe('auto');
    expect(theme.variant.value).toBe('light');
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('light');

    system.change(false);
    expect(theme.mode.value).toBe('auto');
    expect(theme.dark.value).toBe(true);
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('dark');

    // La bascule force la variante opposée à celle affichée.
    theme.toggle();
    expect(theme.mode.value).toBe('light');
    expect(storage.getItem(THEME_MODE_STORAGE_KEY)).toBe('light');
    system.change(false);
    expect(theme.variant.value).toBe('light');
  });

  it('reprend la variante enregistrée au démarrage', () => {
    const storage = memoryStorage({ [THEME_MODE_STORAGE_KEY]: 'light' });
    const { theme } = createHubarrVuetify({ storage });
    expect(theme.dark.value).toBe(false);
  });
});

describe('theme-init.js (avant le premier rendu)', () => {
  const source = themeInitSource;
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- script public, exécuté tel que le navigateur le ferait
  const run = new Function(source) as () => void;

  afterEach(() => {
    localStorage.clear();
  });

  it('utilise la même clé de stockage que la SPA', () => {
    expect(source).toContain(`'${THEME_MODE_STORAGE_KEY}'`);
  });

  it('résout le mode Auto d’après la préférence du système', () => {
    localStorage.setItem(THEME_MODE_STORAGE_KEY, 'auto');
    const spy = vi.spyOn(window, 'matchMedia');
    try {
      spy.mockImplementation(fakeSystem(true).win.matchMedia);
      run();
      expect(document.documentElement.getAttribute('data-theme-mode')).toBe('light');
      spy.mockImplementation(fakeSystem(false).win.matchMedia);
      run();
      expect(document.documentElement.getAttribute('data-theme-mode')).toBe('dark');
    } finally {
      spy.mockRestore();
    }
  });

  it('pose la variante enregistrée et ignore une valeur inconnue', () => {
    localStorage.setItem(THEME_MODE_STORAGE_KEY, 'light');
    run();
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('light');

    document.documentElement.removeAttribute('data-theme-mode');
    localStorage.setItem(THEME_MODE_STORAGE_KEY, '"><script>');
    run();
    expect(document.documentElement.hasAttribute('data-theme-mode')).toBe(false);
  });
});

describe('defaults des composants (DESIGN.md §6)', () => {
  const global = { plugins: [createHubarrVuetify({ storage: memoryStorage() }).plugin] };

  it('boutons pleins, cartes sans ombre avec bordure', () => {
    const button = mount(() => h(VBtn, null, () => 'OK'), { global });
    expect(button.classes()).toContain('v-btn--variant-flat');
    const card = mount(() => h(VCard, null, () => 'Carte'), { global });
    expect(card.classes()).toEqual(expect.arrayContaining(['v-card--flat', 'v-card--border']));
  });

  it('champs de formulaire à contour, compacts', () => {
    // Type explicite : l'union des deux composants génériques n'est pas toujours
    // inférée de la même façon par la vérification incrémentale.
    const components: Component[] = [VTextField, VSelect];
    for (const component of components) {
      const field = mount(() => h(component, { label: 'Champ' }), { global });
      expect(field.classes()).toContain('v-input--density-compact');
      expect(field.find('.v-field').classes()).toContain('v-field--variant-outlined');
    }
  });

  it('une prop explicite l’emporte sur le défaut', () => {
    const button = mount(() => h(VBtn, { variant: 'text' }, () => 'OK'), { global });
    expect(button.classes()).toContain('v-btn--variant-text');
  });
});
