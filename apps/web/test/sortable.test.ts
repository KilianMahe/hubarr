// SPDX-License-Identifier: AGPL-3.0-or-later
// Glisser-déposer des listes réordonnables (souris et doigt, Pointer Events) :
// logique pure, puis la disposition par défaut déplacée par la poignée dans
// Paramètres → Affichage, et les widgets de l'accueil déplacés et
// redimensionnés au pointeur (lot 9).

import {
  defaultHomeLayout,
  type BootstrapServices,
  type DashboardPage,
  type DashboardSection,
  type SettingsResponse,
} from '@hubarr/shared';
import type { DOMWrapper, VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import { moveItem, targetIndex } from '../src/app/sortable';
import {
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  settingsOf,
  settle,
  type FakeCall,
} from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

/** Réponse du faux serveur : la disposition envoyée, pour un enregistrement cohérent. */
function echoLayout(call: FakeCall, base: SettingsResponse): { body: SettingsResponse } {
  const order = (call.body as { dashboard: { order: DashboardSection[] } }).dashboard.order;
  return { body: { ...base, dashboard: order.map((key) => ({ key, visible: true })) } };
}

describe('logique', () => {
  it('déplacement d’un élément, bornes respectées', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveItem(['a', 'b'], 0, 9)).toEqual(['b', 'a']);
    expect(moveItem(['a', 'b'], 5, 0)).toEqual(['a', 'b']);
  });

  it('place visée : milieux des autres lignes au-dessus du pointeur', () => {
    // Lignes de 40 px : milieux à 20, 60, 100, 140.
    const mids = [20, 60, 100, 140];
    expect(targetIndex(mids, 1, 50)).toBe(1);
    expect(targetIndex(mids, 1, 70)).toBe(1);
    expect(targetIndex(mids, 1, 101)).toBe(2);
    expect(targetIndex(mids, 1, 10)).toBe(0);
    expect(targetIndex(mids, 0, 500)).toBe(3);
  });
});

/** Lignes réordonnables de 40 px de haut, dans l'ordre du document. */
function stubRowGeometry(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const rows = [...document.querySelectorAll('[data-sortable-item]')];
    const i = Math.max(0, rows.indexOf(this));
    return {
      top: i * 40,
      height: 40,
      bottom: i * 40 + 40,
      left: 0,
      right: 100,
      width: 100,
      x: 0,
      y: i * 40,
      toJSON: () => ({}),
    };
  });
}

/** Glisse la poignée jusqu'à `y`, comme le ferait un doigt. */
async function drag(handle: Pick<DOMWrapper<Element>, 'trigger'>, y: number): Promise<void> {
  await handle.trigger('pointerdown', { pointerType: 'touch', pointerId: 1, clientY: 0 });
  await handle.trigger('pointermove', { pointerType: 'touch', pointerId: 1, clientY: y });
  await handle.trigger('pointerup', { pointerType: 'touch', pointerId: 1, clientY: y });
  await settle();
}

describe('mise en page du tableau de bord', () => {
  it('Paramètres → Affichage : la poignée déplace la section, ordre enregistré', async () => {
    const { calls } = fakeFetch({
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
      'GET /api/health/services': () => ({ status: 404 }),
      'POST /api/admin/settings': (call) => echoLayout(call, settingsOf()),
    });
    const { wrapper } = await mountApp(
      '/admin/settings#section-display',
      bootstrapOf({ user: ADMIN }),
    );
    mounted.push(wrapper);
    await settle();
    stubRowGeometry();
    const before = wrapper
      .findAll('[data-dashboard-row]')
      .map((r) => r.attributes('data-dashboard-row'));
    // Première section glissée sous la troisième (milieu de la 3e à 100 px).
    const handle = wrapper.findAll('[data-dashboard-row] [data-test="layout-drag"]')[0];
    if (handle === undefined) throw new Error('poignée absente');
    await drag(handle, 110);
    const after = wrapper
      .findAll('[data-dashboard-row]')
      .map((r) => r.attributes('data-dashboard-row'));
    expect(after).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
    // Enregistrement immédiat, après une courte pause.
    await new Promise((resolve) => setTimeout(resolve, 450));
    await settle();
    const save = calls.find((c) => c.method === 'POST' && c.url === '/api/admin/settings');
    expect((save?.body as { dashboard: { order: string[] } }).dashboard.order.slice(0, 3)).toEqual(
      after.slice(0, 3),
    );
  });

  it('accueil en widgets (lot 9) : glisser la poignée déplace le widget, le coin le redimensionne', async () => {
    const home = defaultHomeLayout([
      { key: 'health', visible: true },
      { key: 'upcoming', visible: true },
      { key: 'recent', visible: true },
    ]);
    const page: DashboardPage = {
      home: { layout: home, default: home, custom: false },
      configured: {
        radarr: true,
        sonarr: false,
        seerr: false,
        tmdb: false,
        tautulli: false,
        transmission: false,
        tracearr: false,
        emby: false,
        jellyfin: false,
        plex: false,
        lidarr: false,
        chaptarr: false,
        bazarr: false,
        prowlarr: false,
        resume: false,
        truenas: false,
        gluetun: false,
        downloads: false,
      },
      watchlist: [],
    };
    const services: BootstrapServices = {
      states: { radarr: { configured: true, disabled: false } },
      instances: {
        radarr: [{ slug: 'films', name: 'Films', enabled: true, isDefault: true }],
        sonarr: [],
      },
      sidebar: {},
    };
    const { calls } = fakeFetch({
      'GET /api/health/services': () => ({ status: 404 }),
      'GET /api/tableau-de-bord': () => ({ body: page }),
      'POST /api/tableau-de-bord/disposition': () => ({ body: { ok: true } }),
    });
    const { wrapper } = await mountApp('/tableau-de-bord', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="layout-edit"]').trigger('click');
    await settle();
    stubWidgetGeometry();
    const shown = () =>
      wrapper.findAll('[data-widget]').map((el) => el.attributes('data-widget') ?? '');
    expect(shown()).toEqual(['attention', 'health', 'upcoming', 'recent']);

    // Le dernier widget glissé sur le premier prend sa place.
    await wrapper
      .get('[data-test="home-widget-handle-recent"]')
      .trigger('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 450, clientY: 50 });
    await pointer('pointermove', 50, 50);
    await pointer('pointerup', 50, 50);
    expect(shown()).toEqual(['recent', 'attention', 'health', 'upcoming']);

    // Coin du widget « Santé » tiré de deux cases vers la gauche et d'une vers le bas.
    await wrapper
      .get('[data-test="home-widget-resize-health"]')
      .trigger('pointerdown', { pointerType: 'mouse', button: 0, clientX: 500, clientY: 500 });
    await pointer('pointermove', 500 - 2 * (GRID_COLUMN + 16), 500 + 166);
    await pointer('pointerup', 500 - 2 * (GRID_COLUMN + 16), 500 + 166);

    await wrapper.get('[data-test="layout-save"]').trigger('click');
    await settle();
    const save = calls.find(
      (c) => c.method === 'POST' && c.url === '/api/tableau-de-bord/disposition',
    );
    const widgets = (save?.body as DashboardPage['home']['layout']).widgets;
    expect(widgets.map((w) => w.id)).toEqual(['recent', 'attention', 'health', 'upcoming']);
    expect(widgets.find((w) => w.id === 'health')).toEqual({ id: 'health', w: 4, h: 3, m: 'l' });
  });
});

/** Largeur d'une colonne de la grille simulée (12 colonnes, écart de 16 px ; rangées de 150 px). */
const GRID_COLUMN = 60;

/**
 * Grille simulée : widgets de 100 × 100 px côte à côte (100 px d'écart), dans
 * l'ordre du document ; la grille fait 12 colonnes de 60 px.
 */
function stubWidgetGeometry(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const width = this.matches('[data-test="home-grid"]') ? 12 * GRID_COLUMN + 11 * 16 : 100;
    const items = [...document.querySelectorAll('[data-widget]')];
    const i = Math.max(0, items.indexOf(this));
    return {
      top: 0,
      height: 100,
      bottom: 100,
      left: i * 100,
      right: i * 100 + width,
      width,
      x: i * 100,
      y: 0,
      toJSON: () => ({}),
    };
  });
}

/** Mouvement du pointeur pendant un geste (écouté sur la fenêtre). */
async function pointer(type: 'pointermove' | 'pointerup', x: number, y: number): Promise<void> {
  window.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y }));
  await settle();
}
