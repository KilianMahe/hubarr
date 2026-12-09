// SPDX-License-Identifier: AGPL-3.0-or-later
// Logique de la grille de l'accueil (lot 9 ; grille « Cinéma » du lot 6,
// design/cinema/DESIGN.md §4), testée hors composants : ordre, tailles (PC et
// mobile), ajout et retrait des widgets, case visée par le pointeur.
//
// La grille range les widgets dans l'ordre de la liste (flux dense) : déplacer
// un widget, c'est changer sa place dans la liste.

import {
  HOME_GRID_COLUMNS,
  HOME_MOBILE_SPANS,
  HOME_WIDGETS,
  HOME_WIDGET_SIZES,
  clampMobileSize,
  clampWidgetSize,
  defaultWidget,
  type HomeLayoutItem,
  type HomeMobileSize,
  type HomeWidgetId,
} from '@hubarr/shared';
import { moveItem } from '../../app/sortable';

/** Hauteur d'une rangée de la grille (px) et écart entre les cases, sur PC. */
export const HOME_ROW_HEIGHT = 150;
export const HOME_GRID_GAP = 16;
/** Même chose sur mobile (2 colonnes). */
export const HOME_MOBILE_ROW_HEIGHT = 140;
export const HOME_MOBILE_GRID_GAP = 12;
/** Sur un écran moyen, un widget occupe au moins la moitié de la largeur. */
export const HOME_MEDIUM_MIN_SPAN = 6;

/** `list` avec le widget `index` décalé de `delta` places (bornes comprises). */
export function moveBy(
  list: readonly HomeLayoutItem[],
  index: number,
  delta: number,
): HomeLayoutItem[] {
  const to = Math.max(0, Math.min(list.length - 1, index + delta));
  return to === index ? [...list] : moveItem(list, index, to);
}

/** `list` avec le widget `index` redimensionné, dans les bornes de son gabarit. */
export function resizeTo(
  list: readonly HomeLayoutItem[],
  index: number,
  w: number,
  h: number,
): HomeLayoutItem[] {
  return list.map((item, i) =>
    i === index ? { ...item, ...clampWidgetSize(item.id, w, h) } : item,
  );
}

/** `list` avec la taille mobile du widget `index` changée (si son gabarit la permet). */
export function resizeMobileTo(
  list: readonly HomeLayoutItem[],
  index: number,
  m: HomeMobileSize,
): HomeLayoutItem[] {
  return list.map((item, i) => (i === index ? { ...item, m: clampMobileSize(item.id, m) } : item));
}

/** Tailles mobiles permises pour le widget `id`. */
export function mobileSizes(id: HomeWidgetId): readonly HomeMobileSize[] {
  return HOME_WIDGET_SIZES[id].m.allowed;
}

/**
 * Taille mobile visée par la poignée de redimensionnement (ou les flèches) :
 * cases occupées (1 ou 2 de large, 1 ou 2 de haut) vers S, M ou L ; une
 * taille non permise garde la taille de départ.
 */
export function mobileSizeFromCells(
  id: HomeWidgetId,
  current: HomeMobileSize,
  w: number,
  h: number,
): HomeMobileSize {
  const wanted: HomeMobileSize = h >= 2 ? 'l' : w >= 2 ? 'm' : 's';
  return mobileSizes(id).includes(wanted) ? wanted : current;
}

/** `list` sans le widget `index`. */
export function removeAt(list: readonly HomeLayoutItem[], index: number): HomeLayoutItem[] {
  return list.filter((_, i) => i !== index);
}

/** `list` avec le widget `id` ajouté à la fin, à sa taille par défaut (une seule fois). */
export function addWidget(list: readonly HomeLayoutItem[], id: HomeWidgetId): HomeLayoutItem[] {
  return list.some((item) => item.id === id) ? [...list] : [...list, defaultWidget(id)];
}

/** Widgets proposés à l'ajout : utilisables par le compte et absents de la disposition. */
export function catalog(
  list: readonly HomeLayoutItem[],
  available: (id: HomeWidgetId) => boolean,
): HomeWidgetId[] {
  const placed = new Set(list.map((item) => item.id));
  return HOME_WIDGETS.filter((id) => available(id) && !placed.has(id));
}

/**
 * Remet dans la disposition complète les widgets affichés après modification :
 * un widget masqué (service absent, droit manquant) garde sa place, les
 * places des widgets affichés reçoivent la nouvelle liste dans l'ordre, et
 * les widgets ajoutés vont à la fin.
 */
export function mergeShown(
  full: readonly HomeLayoutItem[],
  shown: (id: HomeWidgetId) => boolean,
  next: readonly HomeLayoutItem[],
): HomeLayoutItem[] {
  const queue = [...next];
  const out: HomeLayoutItem[] = [];
  for (const item of full) {
    if (!shown(item.id)) out.push(item);
    else {
      const replacement = queue.shift();
      if (replacement !== undefined) out.push(replacement);
    }
  }
  return [...out, ...queue];
}

/** Même disposition (ordre et tailles). */
export function sameLayout(a: readonly HomeLayoutItem[], b: readonly HomeLayoutItem[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (item, i) =>
        item.id === b[i]?.id && item.w === b[i].w && item.h === b[i].h && item.m === b[i].m,
    )
  );
}

/**
 * Cases occupées à l'écran : sur mobile (2 colonnes), celles de la taille
 * mobile ; sinon la taille du widget, au moins `minSpan` colonnes (la moitié
 * sur écran moyen).
 */
export function displaySpan(
  item: Pick<HomeLayoutItem, 'w' | 'h' | 'm'>,
  columns: number,
  minSpan: number,
): { w: number; h: number } {
  if (columns < HOME_GRID_COLUMNS) return HOME_MOBILE_SPANS[item.m];
  return { w: Math.min(columns, Math.max(item.w, minSpan)), h: item.h };
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Place visée par le pointeur pendant le glisser-déposer, `boxes` étant les
 * cases dans l'ordre affiché (emplacement réservé compris) : celle du widget
 * sous le pointeur ; sous le dernier widget, la fin ; ailleurs (entre deux
 * widgets, hors de la grille), la place actuelle `current`.
 */
export function gridTargetIndex(
  boxes: readonly Box[],
  current: number,
  x: number,
  y: number,
): number {
  const index = boxes.findIndex(
    (box) =>
      x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height,
  );
  if (index >= 0) return index;
  const bottom = Math.max(...boxes.map((box) => box.top + box.height));
  return boxes.length > 0 && y > bottom ? boxes.length - 1 : current;
}

/** Défilement de la page quand le pointeur approche du haut ou du bas de l'écran (px par image). */
export function edgeScroll(y: number, viewport: number, zone = 72, max = 18): number {
  if (y < zone) return -Math.ceil(((zone - Math.max(y, 0)) / zone) * max);
  if (y > viewport - zone) return Math.ceil(((y - (viewport - zone)) / zone) * max);
  return 0;
}

/**
 * Taille visée par la poignée de redimensionnement : taille de départ plus le
 * nombre de cases parcourues par le pointeur (arrondi à la case la plus proche).
 */
export function sizeFromDrag(
  start: { w: number; h: number },
  dx: number,
  dy: number,
  columnWidth: number,
  grid: { row: number; gap: number } = { row: HOME_ROW_HEIGHT, gap: HOME_GRID_GAP },
): { w: number; h: number } {
  return {
    w: start.w + Math.round(dx / (columnWidth + grid.gap)),
    h: start.h + Math.round(dy / (grid.row + grid.gap)),
  };
}

/**
 * Largeur de grille de référence de l'aperçu (fenêtre d'ajout) : écran de
 * 1920 px, moins la barre latérale (288) et les marges de page (2 × 12).
 */
export const HOME_PREVIEW_GRID_WIDTH = 1608;
/** Largeur de la grille sur mobile (écran de 390 px, marges de 8 px) : référence de l'aperçu mobile. */
export const HOME_PREVIEW_MOBILE_WIDTH = 374;

/** Taille en pixels d'un widget de `w` colonnes sur `h` rangées, sur une grille large de `gridWidth`. */
export function widgetPixelSize(
  w: number,
  h: number,
  gridWidth = HOME_PREVIEW_GRID_WIDTH,
): { width: number; height: number } {
  const column = (gridWidth - HOME_GRID_GAP * 11) / 12;
  return {
    width: Math.round(w * column + (w - 1) * HOME_GRID_GAP),
    height: h * HOME_ROW_HEIGHT + (h - 1) * HOME_GRID_GAP,
  };
}

/** Taille en pixels d'un widget de taille mobile `m`, sur une grille mobile large de `gridWidth`. */
export function mobilePixelSize(
  m: HomeMobileSize,
  gridWidth = HOME_PREVIEW_MOBILE_WIDTH,
): { width: number; height: number } {
  const span = HOME_MOBILE_SPANS[m];
  const column = (gridWidth - HOME_MOBILE_GRID_GAP) / 2;
  return {
    width: Math.round(span.w * column + (span.w - 1) * HOME_MOBILE_GRID_GAP),
    height: span.h * HOME_MOBILE_ROW_HEIGHT + (span.h - 1) * HOME_MOBILE_GRID_GAP,
  };
}

/** Échelle (au plus 1) qui fait tenir un widget dans le cadre de l'aperçu. */
export function previewScale(
  size: { width: number; height: number },
  box: { width: number; height: number },
): number {
  if (box.width <= 0 || box.height <= 0) return 1;
  return Math.min(1, box.width / size.width, box.height / size.height);
}
