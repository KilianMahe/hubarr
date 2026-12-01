// SPDX-License-Identifier: AGPL-3.0-or-later
// Grille de l'accueil (lot 9) : logique pure (ordre, tailles, catalogue,
// fusion avec les widgets masqués, case visée par le pointeur).

import type { HomeLayoutItem, HomeWidgetId } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  addWidget,
  catalog,
  displaySpan,
  edgeScroll,
  gridTargetIndex,
  mergeShown,
  moveBy,
  previewScale,
  removeAt,
  resizeTo,
  sameLayout,
  sizeFromDrag,
  widgetPixelSize,
} from '../src/features/dashboard/home-grid';

const item = (id: HomeWidgetId, w = 6, h = 4): HomeLayoutItem => ({ id, w, h });
const ids = (list: HomeLayoutItem[]) => list.map((i) => i.id);

describe('grille de l’accueil', () => {
  it('déplacement d’une place, bornes respectées', () => {
    const list = [item('stats'), item('queue'), item('disks')];
    expect(ids(moveBy(list, 2, -1))).toEqual(['stats', 'disks', 'queue']);
    expect(ids(moveBy(list, 0, -1))).toEqual(['stats', 'queue', 'disks']);
    expect(ids(moveBy(list, 2, 1))).toEqual(['stats', 'queue', 'disks']);
  });

  it('redimensionnement dans les bornes du gabarit', () => {
    const list = [item('stats', 12, 2), item('disks')];
    expect(resizeTo(list, 0, 2, 9)[0]).toEqual({ id: 'stats', w: 6, h: 5 });
    expect(resizeTo(list, 1, 3, 3)[1]).toEqual({ id: 'disks', w: 3, h: 3 });
  });

  it('ajout (une fois, à la taille par défaut), retrait, catalogue', () => {
    const list = [item('stats')];
    expect(addWidget(list, 'upcoming')).toEqual([item('stats'), { id: 'upcoming', w: 12, h: 4 }]);
    expect(addWidget(list, 'stats')).toEqual(list);
    expect(removeAt([item('stats'), item('queue')], 0)).toEqual([item('queue')]);
    const offered = catalog(list, (id) => id !== 'emby');
    expect(offered).not.toContain('stats');
    expect(offered).not.toContain('emby');
    expect(offered).toContain('queue');
  });

  it('les widgets masqués gardent leur place, les ajouts vont à la fin', () => {
    const full = [item('stats'), item('emby'), item('queue'), item('disks')];
    const shown = (id: HomeWidgetId) => id !== 'emby';
    const next = [item('disks'), item('stats', 8), item('health')];
    expect(mergeShown(full, shown, next)).toEqual([
      item('disks'),
      item('emby'),
      item('stats', 8),
      item('health'),
    ]);
    // Retrait : la dernière place affichée disparaît.
    expect(ids(mergeShown(full, shown, [item('queue'), item('disks')]))).toEqual([
      'queue',
      'emby',
      'disks',
    ]);
  });

  it('même disposition : ordre et tailles', () => {
    expect(sameLayout([item('stats')], [item('stats')])).toBe(true);
    expect(sameLayout([item('stats')], [item('stats', 8)])).toBe(false);
    expect(sameLayout([item('stats')], [])).toBe(false);
  });

  it('largeur affichée : une colonne, demi-largeur minimale sur écran moyen', () => {
    expect(displaySpan(4, 1, 1)).toBe(1);
    expect(displaySpan(4, 12, 6)).toBe(6);
    expect(displaySpan(8, 12, 6)).toBe(8);
    expect(displaySpan(4, 12, 1)).toBe(4);
  });

  it('case visée : widget sous le pointeur, fin sous la grille, sinon place actuelle', () => {
    const boxes = [
      { left: 0, top: 0, width: 100, height: 100 },
      { left: 120, top: 0, width: 100, height: 100 },
    ];
    expect(gridTargetIndex(boxes, 0, 150, 50)).toBe(1);
    expect(gridTargetIndex(boxes, 1, 50, 50)).toBe(0);
    expect(gridTargetIndex(boxes, 1, 110, 50)).toBe(1);
    // Sous le dernier widget : la fin ; à droite de la grille : place actuelle.
    expect(gridTargetIndex(boxes, 0, 50, 500)).toBe(1);
    expect(gridTargetIndex(boxes, 0, 500, 50)).toBe(0);
    expect(gridTargetIndex([], 0, 50, 500)).toBe(0);
  });

  it('défilement près des bords de l’écran, nul au milieu', () => {
    expect(edgeScroll(400, 800)).toBe(0);
    expect(edgeScroll(0, 800)).toBe(-18);
    expect(edgeScroll(36, 800)).toBe(-9);
    expect(edgeScroll(800, 800)).toBe(18);
    expect(edgeScroll(764, 800)).toBe(9);
  });

  it('taille visée par la poignée : cases parcourues, arrondies', () => {
    // Colonnes de 60 px + 20 px d'écart ; rangées de 32 px + 20 px.
    expect(sizeFromDrag({ w: 6, h: 4 }, 85, 110, 60)).toEqual({ w: 7, h: 6 });
    expect(sizeFromDrag({ w: 6, h: 4 }, -30, -20, 60)).toEqual({ w: 6, h: 4 });
  });
});

describe('aperçu de la fenêtre d’ajout', () => {
  it('taille en pixels : colonnes et rangées, écarts compris', () => {
    // Grille de 1180 px : colonnes de 80 px, écarts de 20 px.
    expect(widgetPixelSize(12, 4)).toEqual({ width: 1180, height: 188 });
    expect(widgetPixelSize(6, 1)).toEqual({ width: 580, height: 32 });
  });

  it('échelle : tient dans le cadre, jamais agrandi', () => {
    expect(previewScale({ width: 1180, height: 188 }, { width: 590, height: 400 })).toBe(0.5);
    expect(previewScale({ width: 400, height: 800 }, { width: 600, height: 400 })).toBe(0.5);
    expect(previewScale({ width: 300, height: 100 }, { width: 600, height: 400 })).toBe(1);
    expect(previewScale({ width: 300, height: 100 }, { width: 0, height: 0 })).toBe(1);
  });
});
