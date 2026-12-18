// SPDX-License-Identifier: AGPL-3.0-or-later
// Grille de l'accueil (lot 9 ; grille « Cinéma » du lot 6) : logique pure (ordre, tailles, catalogue,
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
  mobilePixelSize,
  mobileSizeFromCells,
  moveBy,
  previewScale,
  removeAt,
  resizeMobileTo,
  resizeTo,
  sameLayout,
  sizeFromDrag,
  widgetPixelSize,
} from '../src/features/dashboard/home-grid';

const item = (id: HomeWidgetId, w = 6, h = 2, m: HomeLayoutItem['m'] = 'l'): HomeLayoutItem => ({
  id,
  w,
  h,
  m,
});
const ids = (list: HomeLayoutItem[]) => list.map((i) => i.id);

describe('grille de l’accueil', () => {
  it('déplacement d’une place, bornes respectées', () => {
    const list = [item('stats'), item('queue'), item('disks')];
    expect(ids(moveBy(list, 2, -1))).toEqual(['stats', 'disks', 'queue']);
    expect(ids(moveBy(list, 0, -1))).toEqual(['stats', 'queue', 'disks']);
    expect(ids(moveBy(list, 2, 1))).toEqual(['stats', 'queue', 'disks']);
  });

  it('redimensionnement dans les bornes du gabarit', () => {
    const list = [item('stats', 12, 1, 'm'), item('disks')];
    expect(resizeTo(list, 0, 2, 9)[0]).toEqual({ id: 'stats', w: 6, h: 2, m: 'm' });
    expect(resizeTo(list, 1, 3, 3)[1]).toEqual({ id: 'disks', w: 3, h: 3, m: 'l' });
  });

  it('taille mobile : seulement parmi les tailles permises du widget', () => {
    const list = [item('throughput', 6, 1, 's'), item('attention')];
    expect(resizeMobileTo(list, 0, 'l')[0]?.m).toBe('l');
    // S est réservé aux widgets compacts : « À traiter » garde sa taille par défaut.
    expect(resizeMobileTo(list, 1, 's')[1]?.m).toBe('l');
  });

  it('taille mobile visée par les cases (geste ou flèches)', () => {
    expect(mobileSizeFromCells('throughput', 's', 2, 1)).toBe('m');
    expect(mobileSizeFromCells('throughput', 's', 1, 2)).toBe('l');
    expect(mobileSizeFromCells('throughput', 'l', 1, 1)).toBe('s');
    // Taille non permise : celle de départ.
    expect(mobileSizeFromCells('attention', 'm', 1, 1)).toBe('m');
  });

  it('ajout (une fois, à la taille par défaut), retrait, catalogue', () => {
    const list = [item('stats')];
    expect(addWidget(list, 'upcoming')).toEqual([
      item('stats'),
      { id: 'upcoming', w: 12, h: 2, m: 'm' },
    ]);
    expect(addWidget(list, 'stats')).toEqual(list);
    expect(removeAt([item('stats'), item('queue')], 0)).toEqual([item('queue')]);
    const offered = catalog(list, (id) => id !== 'transmission');
    expect(offered).not.toContain('stats');
    expect(offered).not.toContain('transmission');
    expect(offered).toContain('queue');
  });

  it('les widgets masqués gardent leur place, les ajouts vont à la fin', () => {
    const full = [item('stats'), item('transmission'), item('queue'), item('disks')];
    const shown = (id: HomeWidgetId) => id !== 'transmission';
    const next = [item('disks'), item('stats', 8), item('health')];
    expect(mergeShown(full, shown, next)).toEqual([
      item('disks'),
      item('transmission'),
      item('stats', 8),
      item('health'),
    ]);
    // Retrait : la dernière place affichée disparaît.
    expect(ids(mergeShown(full, shown, [item('queue'), item('disks')]))).toEqual([
      'queue',
      'transmission',
      'disks',
    ]);
  });

  it('même disposition : ordre et tailles (mobile comprise)', () => {
    expect(sameLayout([item('stats')], [item('stats')])).toBe(true);
    expect(sameLayout([item('stats')], [item('stats', 8)])).toBe(false);
    expect(sameLayout([item('stats')], [item('stats', 6, 2, 'm')])).toBe(false);
    expect(sameLayout([item('stats')], [])).toBe(false);
  });

  it('cases affichées : S/M/L sur mobile, demi-largeur minimale sur écran moyen', () => {
    expect(displaySpan(item('queue', 4, 3, 's'), 2, 1)).toEqual({ w: 1, h: 1 });
    expect(displaySpan(item('queue', 4, 3, 'm'), 2, 1)).toEqual({ w: 2, h: 1 });
    expect(displaySpan(item('queue', 4, 3, 'l'), 2, 1)).toEqual({ w: 2, h: 2 });
    expect(displaySpan(item('queue', 4, 3), 12, 6)).toEqual({ w: 6, h: 3 });
    expect(displaySpan(item('queue', 8, 3), 12, 6)).toEqual({ w: 8, h: 3 });
    expect(displaySpan(item('queue', 4, 3), 12, 1)).toEqual({ w: 4, h: 3 });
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
    // Colonnes de 60 px + 16 px d'écart ; rangées de 150 px + 16 px.
    expect(sizeFromDrag({ w: 6, h: 2 }, 80, 180, 60)).toEqual({ w: 7, h: 3 });
    expect(sizeFromDrag({ w: 6, h: 2 }, -30, -60, 60)).toEqual({ w: 6, h: 2 });
    // Mobile : rangées de 140 px + 12 px.
    expect(sizeFromDrag({ w: 1, h: 1 }, 100, 80, 181, { row: 140, gap: 12 })).toEqual({
      w: 2,
      h: 2,
    });
  });
});

describe('aperçu de la fenêtre d’ajout', () => {
  it('taille en pixels : colonnes et rangées, écarts compris', () => {
    // Grille de 1608 px : colonnes de 120 px, écarts de 16 px.
    expect(widgetPixelSize(12, 2)).toEqual({ width: 1608, height: 316 });
    expect(widgetPixelSize(6, 1)).toEqual({ width: 796, height: 150 });
  });

  it('taille en pixels sur mobile : grille de 374 px, rangées de 140 px', () => {
    expect(mobilePixelSize('s')).toEqual({ width: 181, height: 140 });
    expect(mobilePixelSize('m')).toEqual({ width: 374, height: 140 });
    expect(mobilePixelSize('l')).toEqual({ width: 374, height: 292 });
  });

  it('échelle : tient dans le cadre, jamais agrandi', () => {
    expect(previewScale({ width: 1180, height: 188 }, { width: 590, height: 400 })).toBe(0.5);
    expect(previewScale({ width: 400, height: 800 }, { width: 600, height: 400 })).toBe(0.5);
    expect(previewScale({ width: 300, height: 100 }, { width: 600, height: 400 })).toBe(1);
    expect(previewScale({ width: 300, height: 100 }, { width: 0, height: 0 })).toBe(1);
  });
});
