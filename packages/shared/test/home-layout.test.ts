// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  DASHBOARD_SECTIONS,
  HOME_GRID_COLUMNS,
  HOME_GRID_MAX_ROWS,
  HOME_LAYOUT_VERSION,
  HOME_WIDGETS,
  HOME_WIDGET_SIZES,
  clampMobileSize,
  clampWidgetSize,
  convertV1Height,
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

  it('taille mobile par défaut permise ; S réservé aux widgets compacts', () => {
    const compact = new Set([
      'throughput',
      'queue',
      'requests',
      'truenas',
      'transmission',
      'search',
      'stats',
      'reclaimable',
      'weekly_digest',
      'subtitles',
      'indexer_stats',
      'server_load',
      'request_tracking',
      'gpu',
      // Listes avec un rendu S, L par défaut (tickets #587 et #588).
      'plex',
      'storage_forecast',
      'truenas_network',
      'truenas_disk_io',
    ]);
    for (const id of HOME_WIDGETS) {
      const { m } = HOME_WIDGET_SIZES[id];
      expect(m.allowed, id).toContain(m.default);
      expect(m.allowed.includes('s'), id).toBe(compact.has(id));
    }
  });

  it('rangées d’affiches : deux rangées au moins (titres sous les affiches)', () => {
    for (const id of ['upcoming', 'trending', 'recent', 'watchlist', 'recommended'] as const) {
      expect(HOME_WIDGET_SIZES[id].h.min, id).toBe(2);
    }
    expect(clampWidgetSize('upcoming', 12, 1)).toEqual({ w: 12, h: 2 });
  });

  it('taille ramenée dans les bornes et arrondie', () => {
    expect(clampWidgetSize('stats', 1, 9)).toEqual({ w: 6, h: 2 });
    expect(clampWidgetSize('queue', 7.4, 4.6)).toEqual({ w: 7, h: 5 });
  });

  it('taille mobile non permise : taille par défaut', () => {
    expect(clampMobileSize('attention', 's')).toBe('l');
    expect(clampMobileSize('attention', 'm')).toBe('m');
    expect(clampMobileSize('throughput', 'x')).toBe('s');
    expect(clampMobileSize('storage_forecast', 's')).toBe('s');
    expect(clampMobileSize('plex', 'x')).toBe('l');
    expect(clampMobileSize('truenas_network', 's')).toBe('s');
    expect(clampMobileSize('truenas_disk_io', 's')).toBe('s');
  });
});

describe('conversion de la version 1', () => {
  it.each([
    [1, 1],
    [4, 1],
    [5, 2],
    [8, 2],
    [9, 3],
    [11, 3],
    [12, 4],
    [14, 4],
    [15, 5],
    [16, 5],
  ])('hauteur %i (rangées de 32 px) → %i (rangées de 150 px)', (v1, v2) => {
    expect(convertV1Height(v1)).toBe(v2);
  });

  it('convertit la disposition : hauteur bornée, taille mobile par défaut', () => {
    expect(
      normalizeHomeLayout({
        version: 1,
        widgets: [
          { id: 'attention', w: 6, h: 8 },
          { id: 'recent', w: 12, h: 6 },
          { id: 'throughput', w: 4, h: 16 },
        ],
      }),
    ).toEqual({
      version: HOME_LAYOUT_VERSION,
      widgets: [
        { id: 'attention', w: 6, h: 2, m: 'l' },
        { id: 'recent', w: 12, h: 2, m: 'm' },
        { id: 'throughput', w: 4, h: 4, m: 's' },
      ],
    });
  });
});

describe('normalizeHomeLayout', () => {
  it('ignore les widgets inconnus ou en double, complète les tailles absentes', () => {
    expect(
      normalizeHomeLayout({
        version: 2,
        widgets: [
          { id: 'queue', w: 8, m: 'l' },
          { id: 'queue', w: 4, h: 3 },
          { id: 'nope' },
          null,
          { id: 'recent', w: 12, h: 3, m: 's' },
        ],
      }),
    ).toEqual({
      version: 2,
      widgets: [
        { id: 'queue', w: 8, h: 2, m: 'l' },
        { id: 'recent', w: 12, h: 3, m: 'm' },
      ],
    });
  });

  it('Emby et Jellyfin retirés : remplacés par « Activité média en cours » (#603)', () => {
    expect(
      normalizeHomeLayout({
        version: 2,
        widgets: [
          { id: 'queue', w: 6, h: 2, m: 'l' },
          { id: 'emby', w: 8, h: 3, m: 's' },
          { id: 'jellyfin', w: 4, h: 2, m: 'm' },
        ],
      }),
    ).toEqual({
      version: 2,
      widgets: [
        { id: 'queue', w: 6, h: 2, m: 'l' },
        { id: 'plex', w: 8, h: 3, m: 's' },
      ],
    });
    // Le widget déjà présent garde sa place et sa taille.
    expect(
      normalizeHomeLayout({
        version: 2,
        widgets: [
          { id: 'plex', w: 6, h: 2, m: 'l' },
          { id: 'emby', w: 8, h: 3, m: 's' },
        ],
      })?.widgets,
    ).toEqual([{ id: 'plex', w: 6, h: 2, m: 'l' }]);
    expect(normalizeHomeLayout({ version: 2, widgets: [{ id: 'toString' }] })?.widgets).toEqual([]);
  });

  it('refuse une disposition illisible ou d’une autre version', () => {
    expect(normalizeHomeLayout(null)).toBeNull();
    expect(normalizeHomeLayout({ version: 99, widgets: [] })).toBeNull();
    expect(normalizeHomeLayout({ version: 2, widgets: 'x' })).toBeNull();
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
    expect(layout.widgets[1]).toEqual({ id: 'recent', w: 12, h: 2, m: 'm' });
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
