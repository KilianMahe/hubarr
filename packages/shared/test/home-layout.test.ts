// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  DASHBOARD_SECTIONS,
  HOME_GRID_COLUMNS,
  HOME_GRID_MAX_ROWS,
  HOME_WIDGETS,
  HOME_WIDGET_SIZES,
  clampWidgetSize,
  defaultHomeLayout,
  isShortcutUrl,
  normalizeHomeLayout,
} from '../src';

describe('gabarits des widgets', () => {
  it('chaque widget a des bornes cohérentes, dans la grille', () => {
    for (const id of HOME_WIDGETS) {
      const { w, h } = HOME_WIDGET_SIZES[id];
      expect(w.min).toBeGreaterThanOrEqual(1);
      expect(w.max).toBeLessThanOrEqual(HOME_GRID_COLUMNS);
      expect(h.max).toBeLessThanOrEqual(HOME_GRID_MAX_ROWS);
      expect(w.default).toBeGreaterThanOrEqual(w.min);
      expect(w.default).toBeLessThanOrEqual(w.max);
      expect(h.default).toBeGreaterThanOrEqual(h.min);
      expect(h.default).toBeLessThanOrEqual(h.max);
    }
  });

  it('taille ramenée dans les bornes et arrondie', () => {
    expect(clampWidgetSize('stats', 1, 9)).toEqual({ w: 6, h: 5 });
    expect(clampWidgetSize('queue', 7.4, 4.6)).toEqual({ w: 7, h: 5 });
  });
});

describe('normalizeHomeLayout', () => {
  it('ignore les widgets inconnus ou en double, complète les tailles absentes', () => {
    expect(
      normalizeHomeLayout({
        version: 1,
        widgets: [{ id: 'queue', w: 8 }, { id: 'queue', w: 4, h: 3 }, { id: 'nope' }, null],
      }),
    ).toEqual({ version: 1, widgets: [{ id: 'queue', w: 8, h: 6 }] });
  });

  it('refuse une disposition illisible ou d’une autre version', () => {
    expect(normalizeHomeLayout(null)).toBeNull();
    expect(normalizeHomeLayout({ version: 2, widgets: [] })).toBeNull();
    expect(normalizeHomeLayout({ version: 1, widgets: 'x' })).toBeNull();
  });
});

describe('defaultHomeLayout', () => {
  it('« À traiter » en tête, puis les sections visibles (indicateurs absents)', () => {
    const layout = defaultHomeLayout([
      { key: 'recent', visible: true },
      { key: 'health', visible: false },
      { key: 'queue', visible: true },
    ]);
    expect(layout.widgets.map((w) => w.id)).toEqual(['attention', 'recent', 'queue']);
    expect(layout.widgets[1]).toEqual({ id: 'recent', w: 12, h: 6 });
  });

  it('toutes les sections de l’accueil sont des widgets', () => {
    for (const key of DASHBOARD_SECTIONS) expect(HOME_WIDGETS).toContain(key);
  });
});

describe('raccourcis', () => {
  it('page de Hubarr (chemin /…) ou adresse http(s) seulement', () => {
    for (const ok of [
      '/films',
      '/medias/films/films?q=a#x',
      'https://nas.example.com',
      'http://10.0.0.2:8080/',
    ])
      expect(isShortcutUrl(ok), ok).toBe(true);
    for (const ko of [
      '',
      'films',
      '//evil.example.com',
      '/\\evil',
      'javascript:alert(1)',
      'ftp://x',
      '/a b',
    ])
      expect(isShortcutUrl(ko), ko).toBe(false);
  });
});
