// SPDX-License-Identifier: AGPL-3.0-or-later
// Thème unique « Salle de contrôle » : valeurs du brief (design/refonte),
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
  paletteFor,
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
  it('reprend les valeurs du brief (variante sombre)', () => {
    expect(DARK_PALETTE).toMatchObject({
      dark: true,
      background: '#0b0c0e',
      sidebar: '#0e0f12',
      surface: '#131417',
      surfaceAlt: '#1a1b20',
      surfaceActive: '#1e1f29',
      control: '#26282e',
      text: '#ecedef',
      textMuted: '#9a9da5',
      primary: '#8b8cf8',
      onPrimary: '#0b0c0e',
      warning: '#f5b544',
      info: '#60a5fa',
    });
  });

  it('sombre par défaut ; chaque variante a son drapeau', () => {
    expect(DEFAULT_THEME_MODE).toBe('dark');
    expect(paletteFor('dark')).toBe(DARK_PALETTE);
    expect(paletteFor('light')).toBe(LIGHT_PALETTE);
    expect(LIGHT_PALETTE.dark).toBe(false);
  });

  it('des couleurs #rrggbb en minuscules et des opacités entre 0 et 1', () => {
    for (const palette of [DARK_PALETTE, LIGHT_PALETTE]) {
      for (const [role, value] of colors(palette)) expect(value, role).toMatch(HEX);
      for (const value of [palette.borderOpacity, palette.topbarOpacity]) {
        expect(value).toBeGreaterThan(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each([
    ['sombre', DARK_PALETTE],
    ['clair', LIGHT_PALETTE],
  ])('%s : texte et états à 4,5:1 sur le fond, les cartes et les menus', (_, palette) => {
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
  ])('%s : accent lisible, texte posé sur l’accent et sur son fond teinté', (_, palette) => {
    expect(contrastRatio(palette.primary, palette.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.onPrimary, palette.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.onAccentSoft, palette.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.text, palette.surfaceActive)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['sombre', DARK_PALETTE],
    ['clair', LIGHT_PALETTE],
  ])('%s : chaque état reste lisible sur son fond teinté', (_, palette) => {
    for (const role of STATE_ROLES) {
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
