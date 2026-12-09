// SPDX-License-Identifier: AGPL-3.0-or-later
// Thème unique « Cinéma » : valeurs du handoff (design/cinema/DESIGN.md §2),
// contrastes WCAG des deux variantes, couleurs de repère des services.
import { describe, expect, it } from 'vitest';
import {
  DARK_PALETTE,
  DEFAULT_THEME_MODE,
  DISPLAY_OPTION_KEYS,
  LIGHT_PALETTE,
  INSTANCE_COLORS,
  INSTANCE_PALETTE,
  SERVICE_COLORS,
  instanceColor,
  SERVICE_IDS,
  contrastRatio,
  THEME_MODES,
  paletteFor,
  resolveThemeMode,
  readableOn,
  type ThemePalette,
} from '../src';

const HEX = /^#[0-9a-f]{6}$/;

const TEXT_ROLES = ['text', 'textSubtle', 'textMuted', 'textFaint', 'link'] as const;
const STATE_ROLES = ['success', 'warning', 'error', 'info'] as const;

function colors(palette: ThemePalette): [string, string][] {
  return Object.entries(palette).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
}

describe('contraste', () => {
  it('calcule les rapports WCAG de référence', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
    // Ordre des couleurs indifférent.
    expect(contrastRatio('#000000', '#ffffff')).toBe(contrastRatio('#ffffff', '#000000'));
  });

  it('choisit le texte le plus lisible sur une couleur', () => {
    expect(readableOn('#f5c518')).toBe('#141414');
    expect(readableOn('#1d4ed8')).toBe('#ffffff');
  });
});

describe('palette', () => {
  it('reprend les valeurs du handoff (variante sombre)', () => {
    expect(DARK_PALETTE).toMatchObject({
      dark: true,
      background: '#0d0f13',
      surface: '#171a21',
      sidebar: '#171a21',
      control: '#171a21',
      surfaceAlt: '#0d0f13',
      surfaceActive: '#222b52',
      border: '#262a33',
      borderOpacity: 1,
      text: '#f2f4f8',
      textMuted: '#a3abba',
      primary: '#7c97ff',
      onPrimary: '#0b1020',
      track: '#2a3263',
      bar2: '#4a5da8',
      pill: '#f2f4f8',
      onPill: '#0d0f13',
      shadow: '#000000',
      shadowOpacity: 0.55,
    });
  });

  it('reprend les valeurs du handoff (variante claire), `textFaint` foncé', () => {
    expect(LIGHT_PALETTE).toMatchObject({
      dark: false,
      background: '#f3f4f7',
      surface: '#ffffff',
      border: '#e3e6ec',
      text: '#101319',
      textMuted: '#5b6270',
      // #6b7280 (handoff) ne fait que 4,40:1 sur le fond.
      textFaint: '#646b78',
      primary: '#2b50f0',
      success: '#097350',
      pill: '#101319',
      onPill: '#ffffff',
      shadow: '#101319',
      shadowOpacity: 0.14,
    });
  });

  it('sombre par défaut ; chaque variante a son drapeau', () => {
    expect(DEFAULT_THEME_MODE).toBe('dark');
    expect(paletteFor('dark')).toBe(DARK_PALETTE);
    expect(paletteFor('light')).toBe(LIGHT_PALETTE);
    expect(LIGHT_PALETTE.dark).toBe(false);
  });

  it('le mode Auto suit la préférence du système', () => {
    expect(THEME_MODES).toEqual(['dark', 'light', 'auto']);
    expect(resolveThemeMode('auto', true)).toBe('dark');
    expect(resolveThemeMode('auto', false)).toBe('light');
    expect(resolveThemeMode('dark', false)).toBe('dark');
    expect(resolveThemeMode('light', true)).toBe('light');
  });

  it('des couleurs #rrggbb en minuscules et des opacités dans ]0, 1]', () => {
    for (const palette of [DARK_PALETTE, LIGHT_PALETTE]) {
      for (const [role, value] of colors(palette)) expect(value, role).toMatch(HEX);
      for (const value of [palette.borderOpacity, palette.shadowOpacity]) {
        expect(value).toBeGreaterThan(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each([
    ['sombre', DARK_PALETTE],
    ['clair', LIGHT_PALETTE],
  ])('%s : texte et états à 4,5:1 sur le fond, les cartes et les zones creuses', (_, palette) => {
    for (const role of [...TEXT_ROLES, ...STATE_ROLES]) {
      for (const ground of ['background', 'surface', 'surfaceAlt'] as const) {
        const ratio = contrastRatio(palette[role], palette[ground]);
        expect(ratio, `${role} sur ${ground} : ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each([
    ['sombre', DARK_PALETTE],
    ['clair', LIGHT_PALETTE],
  ])(
    '%s : accent lisible, texte posé sur l’accent, sur son fond teinté et sur une pilule',
    (_, palette) => {
      expect(contrastRatio(palette.primary, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.onPrimary, palette.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.onAccentSoft, palette.accentSoft)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.text, palette.surfaceActive)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.onPill, palette.pill)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each([
    ['sombre', DARK_PALETTE],
    ['clair', LIGHT_PALETTE],
  ])('%s : remplissage des jauges visible à 3:1 sur leur rail (WCAG 1.4.11)', (_, palette) => {
    // `bar` et `bar2` sont des repères décoratifs des graphiques : exempts.
    expect(contrastRatio(palette.primary, palette.track)).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ['sombre', DARK_PALETTE],
    ['clair', LIGHT_PALETTE],
  ])('%s : chaque état reste lisible sur son fond teinté', (_, palette) => {
    for (const role of [...STATE_ROLES, 'neutral'] as const) {
      const ratio = contrastRatio(palette[role], palette[`${role}Soft`]);
      expect(ratio, role).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('couleurs de service', () => {
  it('une couleur par service, en sombre et en clair', () => {
    expect(Object.keys(SERVICE_COLORS).sort()).toEqual([...SERVICE_IDS].sort());
    expect(SERVICE_COLORS.radarr.dark).toBe('#f5c518');
    expect(SERVICE_COLORS.sonarr.dark).toBe('#3fc1f0');
  });

  it('repères visibles à 3:1 sur les cartes de chaque variante (WCAG 1.4.11)', () => {
    for (const [service, { dark, light }] of Object.entries(SERVICE_COLORS)) {
      expect(dark, service).toMatch(HEX);
      expect(light, service).toMatch(HEX);
      expect(contrastRatio(dark, DARK_PALETTE.surface), service).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(light, LIGHT_PALETTE.surface), service).toBeGreaterThanOrEqual(3);
    }
  });

  it('instances : la première garde la couleur du service, les suivantes tournent', () => {
    expect(instanceColor('radarr', 0, true)).toBe('#f5c518');
    expect(instanceColor('radarr', 1, true)).toBe('#f59e0b');
    expect(instanceColor('sonarr', 2, false)).toBe('#6d28d9');
    expect(instanceColor('sonarr', INSTANCE_COLORS.length + 1, true)).toBe('#f59e0b');
    for (const { dark, light } of INSTANCE_COLORS) {
      expect(contrastRatio(dark, DARK_PALETTE.surface), dark).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(light, LIGHT_PALETTE.surface), light).toBeGreaterThanOrEqual(3);
    }
  });

  it('couleur choisie : prioritaire, lisible à 3:1 ; inconnue ignorée', () => {
    expect(instanceColor('radarr', 1, true, 'sky')).toBe(INSTANCE_PALETTE.sky.dark);
    expect(instanceColor('radarr', 0, false, 'green')).toBe(INSTANCE_PALETTE.green.light);
    expect(instanceColor('radarr', 1, true, 'nope')).toBe('#f59e0b');
    expect(instanceColor('radarr', 0, true, null)).toBe('#f5c518');
    for (const [id, { dark, light }] of Object.entries(INSTANCE_PALETTE)) {
      expect(contrastRatio(dark, DARK_PALETTE.surface), id).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(light, LIGHT_PALETTE.surface), id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('préférences retirées', () => {
  it('plus de thème, d’accent ni de densité à choisir', () => {
    for (const key of ['display_theme', 'display_theme_color', 'display_ui_density']) {
      expect(DISPLAY_OPTION_KEYS).not.toContain(key);
    }
  });
});
