<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Grille des widgets de l'accueil (lot 9, design/refonte/DESIGN.md §4) :
// 12 colonnes et rangées de hauteur fixe sur grand écran, flux dense (un trou
// se comble par le widget suivant qui y tient) ; une colonne à la hauteur du
// contenu sur mobile.
//
// Mode édition : chaque widget porte une barre (poignée, nom, taille,
// retrait) et, sur grand écran, une poignée de redimensionnement ; son contenu
// reste visible mais inerte.
// - Déplacer : glisser la poignée (souris ou doigt) : le widget suit le
//   pointeur, un emplacement réservé montre où il sera déposé et les autres
//   s'écartent ; la disposition change au relâchement, Échap annule. Au
//   clavier : Espace ou Entrée saisit le widget, les flèches le déplacent,
//   Espace ou Entrée le dépose, Échap annule. Sur mobile, boutons
//   Monter/Descendre en plus.
// - Redimensionner : glisser la poignée du coin (la taille suit les cases), ou
//   au clavier sur cette poignée : flèches gauche/droite pour la largeur,
//   haut/bas pour la hauteur.
// Chaque changement est annoncé (région `aria-live`).
import { HOME_GRID_COLUMNS, type HomeLayoutItem, type HomeWidgetId } from '@hubarr/shared';
import { computed, nextTick, onBeforeUnmount, ref, type ComponentPublicInstance } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  msArrowDownward,
  msArrowUpward,
  msClose,
  msDragIndicator,
  msOpenInFull,
} from '../../components/symbols';
import { moveItem } from '../../app/sortable';
import {
  HOME_GRID_GAP,
  HOME_ROW_HEIGHT,
  displaySpan,
  edgeScroll,
  gridTargetIndex,
  moveBy,
  removeAt,
  resizeTo,
  sizeFromDrag,
} from './home-grid';
import { HOME_WIDGET_DEFS } from './home-widgets';

const props = defineProps<{
  widgets: HomeLayoutItem[];
  editing: boolean;
  /** 1 sur mobile (ordre seul), 12 sinon. */
  columns: number;
  /** Largeur minimale affichée (écran moyen). */
  minSpan: number;
}>();
const emit = defineEmits<{ 'update:widgets': [widgets: HomeLayoutItem[]] }>();
defineSlots<{ default(props: { id: HomeWidgetId }): unknown }>();

const { t } = useI18n();
// La grille est rendue par `TransitionGroup` : déplacements animés pendant le
// glisser-déposer seulement ; ni entrée ni sortie animées (`css: false`), sans
// quoi l'emplacement réservé occuperait encore sa case une ou deux images
// après le relâchement et repousserait les widgets.
const group = ref<ComponentPublicInstance | null>(null);
const grid = computed(() => (group.value?.$el as HTMLElement | undefined) ?? null);
const single = computed(() => props.columns < HOME_GRID_COLUMNS);

const nameOf = (id: HomeWidgetId) => t(HOME_WIDGET_DEFS[id].labelKey);
const indexOf = (id: HomeWidgetId) => props.widgets.findIndex((item) => item.id === id);

// ── Annonces ────────────────────────────────────────────────────────────────
const announcement = ref('');
function announce(key: string, id: HomeWidgetId, extra: Record<string, number> = {}): void {
  const index = indexOf(id);
  announcement.value = t(`dashboard.layout.announce.${key}`, {
    name: nameOf(id),
    position: index + 1,
    total: props.widgets.length,
    ...extra,
  });
}

function update(next: HomeLayoutItem[]): void {
  emit('update:widgets', next);
}

/** Remet le focus sur un élément du widget `id` après que la grille l'a déplacé. */
async function refocus(id: HomeWidgetId, part: 'handle' | 'resize'): Promise<void> {
  await nextTick();
  grid.value?.querySelector<HTMLElement>(`[data-widget="${id}"] [data-part="${part}"]`)?.focus();
}

// ── Déplacement au clavier ──────────────────────────────────────────────────
const grabbed = ref<{ id: HomeWidgetId; snapshot: HomeLayoutItem[] } | null>(null);

function onHandleKey(id: HomeWidgetId, event: KeyboardEvent): void {
  const held = grabbed.value?.id === id;
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    if (held) {
      grabbed.value = null;
      announce('dropped', id);
    } else {
      grabbed.value = { id, snapshot: props.widgets.map((item) => ({ ...item })) };
      announce('grabbed', id);
    }
    return;
  }
  if (!held) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    update(grabbed.value?.snapshot ?? props.widgets);
    grabbed.value = null;
    void refocus(id, 'handle').then(() => {
      announce('cancelled', id);
    });
    return;
  }
  const delta = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
  if (delta === undefined) return;
  event.preventDefault();
  update(moveBy(props.widgets, indexOf(id), delta));
  void refocus(id, 'handle').then(() => {
    announce('moved', id);
  });
}

/**
 * Le focus part vers un autre élément : le widget saisi reste à sa nouvelle
 * place. Sans élément d'arrivée, c'est la grille qui a déplacé la poignée (elle
 * reprend aussitôt le focus) : le widget reste saisi.
 */
function onHandleBlur(id: HomeWidgetId, event: FocusEvent): void {
  if (grabbed.value?.id === id && event.relatedTarget instanceof Element) grabbed.value = null;
}

function step(id: HomeWidgetId, delta: -1 | 1): void {
  update(moveBy(props.widgets, indexOf(id), delta));
  void nextTick(() => {
    announce('moved', id);
  });
}

function remove(id: HomeWidgetId): void {
  const index = indexOf(id);
  const name = nameOf(id);
  const next = removeAt(props.widgets, index);
  update(next);
  announcement.value = t('dashboard.layout.announce.removed', { name });
  // Le focus passe au widget suivant (ou précédent).
  const neighbour = next[Math.min(index, next.length - 1)];
  if (neighbour !== undefined) void refocus(neighbour.id, 'handle');
}

// ── Redimensionnement au clavier ────────────────────────────────────────────
function onResizeKey(id: HomeWidgetId, event: KeyboardEvent): void {
  const delta = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }[event.key];
  if (delta === undefined) return;
  event.preventDefault();
  const index = indexOf(id);
  const item = props.widgets[index];
  if (item === undefined) return;
  const next = resizeTo(props.widgets, index, item.w + (delta[0] ?? 0), item.h + (delta[1] ?? 0));
  update(next);
  const size = next[index] ?? item;
  announcement.value = t('dashboard.layout.announce.resized', {
    name: nameOf(id),
    w: size.w,
    h: size.h,
  });
}

// ── Glisser-déposer (souris ou doigt) ───────────────────────────────────────
// Les écouteurs sont posés sur la fenêtre pendant le geste : la grille déplace
// les cellules en direct, ce qui ferait perdre la capture du pointeur.
const dragging = ref<HomeWidgetId | null>(null);
let stopGesture: (() => void) | null = null;

function gesture(onMove: (event: PointerEvent) => void, onEnd: () => void): void {
  const end = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    stopGesture = null;
    onEnd();
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  stopGesture = end;
}
onBeforeUnmount(() => stopGesture?.());

/**
 * Glisser-déposer : le widget saisi suit le pointeur (copie flottante à sa
 * taille, là où il a été saisi) ; un emplacement réservé, à sa taille, montre
 * où il sera déposé et les autres widgets s'écartent (animés). La disposition
 * ne change qu'au relâchement ; Échap annule. Près du haut ou du bas de
 * l'écran, la page défile.
 */
// Seule la place visée est réactive : la position du widget flottant est
// appliquée directement à son élément, sans redessiner la grille (ni relancer
// les animations) à chaque mouvement du pointeur.
const drag = ref<{
  id: HomeWidgetId;
  /** Place visée dans la liste (emplacement réservé). */
  target: number;
  width: number;
  height: number;
} | null>(null);
/** Dernière position du pointeur et point de saisie dans le widget. */
const pointer = { x: 0, y: 0, offsetX: 0, offsetY: 0 };
function placeFloating(): void {
  const el = grid.value?.querySelector<HTMLElement>('[data-floating]');
  if (!el) return;
  el.style.left = `${pointer.x - pointer.offsetX}px`;
  el.style.top = `${pointer.y - pointer.offsetY}px`;
}

/** Ordre affiché : pendant le geste, le widget saisi est à la place visée. */
const shown = computed(() => {
  const current = drag.value;
  if (current === null) return props.widgets;
  return moveItem(props.widgets, indexOf(current.id), current.target);
});

/** Cases de la grille dans l'ordre affiché (emplacement réservé compris). */
function boxes(): DOMRect[] {
  return [...(grid.value?.querySelectorAll<HTMLElement>('[data-cell]') ?? [])].map((el) =>
    el.getBoundingClientRect(),
  );
}

/** Cases à afficher : l'emplacement réservé précède le widget saisi (flottant). */
const cells = computed(() =>
  shown.value.flatMap((item) =>
    drag.value?.id === item.id
      ? [
          { kind: 'placeholder' as const, item },
          { kind: 'widget' as const, item },
        ]
      : [{ kind: 'widget' as const, item }],
  ),
);
type Cell = (typeof cells.value)[number];

/** Classe, style et attributs d'une cellule de la grille. */
function cellAttrs(cell: Cell): Record<string, unknown> {
  const { id } = cell.item;
  const current = drag.value;
  if (cell.kind === 'placeholder') {
    return {
      class: 'home-placeholder',
      // Sur mobile, la hauteur du widget saisi ; sinon, ses cases.
      style: single.value ? { height: `${current?.height ?? 0}px` } : cellStyle(cell.item),
      'data-cell': '',
      'aria-hidden': 'true',
      'data-test': 'home-grid-placeholder',
    };
  }
  const floating = current !== null && current.id === id;
  return {
    class: [
      'home-widget',
      {
        'home-widget--dragging': dragging.value === id,
        'home-widget--floating': floating,
        'home-widget--grabbed': grabbed.value?.id === id,
      },
    ],
    style:
      current !== null && floating
        ? {
            width: `${current.width}px`,
            height: `${current.height}px`,
            // Position au dernier rendu ; ensuite suivie par `placeFloating`.
            left: `${pointer.x - pointer.offsetX}px`,
            top: `${pointer.y - pointer.offsetY}px`,
          }
        : cellStyle(cell.item),
    'data-widget': id,
    'data-cell': floating ? undefined : '',
    'data-floating': floating ? '' : undefined,
    'data-test': `home-widget-${id}`,
  };
}

function startDrag(id: HomeWidgetId, event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const cell = grid.value?.querySelector<HTMLElement>(`[data-widget="${id}"]`);
  if (!cell) return;
  event.preventDefault();
  const rect = cell.getBoundingClientRect();
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.offsetX = event.clientX - rect.left;
  pointer.offsetY = event.clientY - rect.top;
  drag.value = { id, target: indexOf(id), width: rect.width, height: rect.height };
  dragging.value = id;
  void nextTick(placeFloating);
  // Après un déplacement de l'emplacement, le même voisin n'est plus visé tant
  // que le pointeur ne l'a pas quitté (deux widgets de tailles différentes
  // échangeraient sinon leurs places sans fin sous le pointeur).
  let lastTarget: HomeWidgetId | null = null;
  const retarget = () => {
    const current = drag.value;
    if (current === null) return;
    const to = gridTargetIndex(boxes(), current.target, pointer.x, pointer.y);
    const under = shown.value[to]?.id ?? null;
    if (to === current.target || under === null) {
      lastTarget = null;
      return;
    }
    if (under === lastTarget) return;
    lastTarget = under;
    current.target = to;
  };
  // Défilement près des bords, image par image, tant que le pointeur y reste.
  let frame = 0;
  const scroll = () => {
    const current = drag.value;
    if (current === null) return;
    const delta = edgeScroll(pointer.y, window.innerHeight);
    if (delta !== 0) {
      window.scrollBy(0, delta);
      retarget();
    }
    frame = requestAnimationFrame(scroll);
  };
  frame = requestAnimationFrame(scroll);
  let cancelled = false;
  const onKey = (key: KeyboardEvent) => {
    if (key.key !== 'Escape') return;
    key.preventDefault();
    cancelled = true;
    stopGesture?.();
  };
  window.addEventListener('keydown', onKey);
  gesture(
    (move) => {
      pointer.x = move.clientX;
      pointer.y = move.clientY;
      placeFloating();
      retarget();
    },
    () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKey);
      const current = drag.value;
      drag.value = null;
      dragging.value = null;
      if (current === null) return;
      if (cancelled) {
        announce('cancelled', id);
        return;
      }
      const from = indexOf(id);
      if (current.target !== from) update(moveItem(props.widgets, from, current.target));
      void nextTick(() => {
        announce('dropped', id);
      });
    },
  );
}

function startResize(id: HomeWidgetId, event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  const item = props.widgets[indexOf(id)];
  const width = grid.value?.getBoundingClientRect().width ?? 0;
  if (item === undefined || width === 0) return;
  const columnWidth = (width - HOME_GRID_GAP * (props.columns - 1)) / props.columns;
  const start = { w: item.w, h: item.h, x: event.clientX, y: event.clientY };
  dragging.value = id;
  gesture(
    (move) => {
      const size = sizeFromDrag(start, move.clientX - start.x, move.clientY - start.y, columnWidth);
      const index = indexOf(id);
      const current = props.widgets[index];
      const next = resizeTo(props.widgets, index, size.w, size.h);
      const after = next[index];
      if (current === undefined || after === undefined) return;
      if (after.w !== current.w || after.h !== current.h) update(next);
    },
    () => {
      dragging.value = null;
      const size = props.widgets[indexOf(id)];
      if (size !== undefined)
        announcement.value = t('dashboard.layout.announce.resized', {
          name: nameOf(id),
          w: size.w,
          h: size.h,
        });
    },
  );
}

const gridStyle = computed(() =>
  single.value
    ? undefined
    : {
        gridTemplateColumns: `repeat(${props.columns}, minmax(0, 1fr))`,
        gridAutoRows: `${HOME_ROW_HEIGHT}px`,
      },
);
function cellStyle(item: HomeLayoutItem) {
  if (single.value) return undefined;
  return {
    gridColumn: `span ${displaySpan(item.w, props.columns, props.minSpan)}`,
    gridRow: `span ${item.h}`,
  };
}
</script>

<template>
  <TransitionGroup
    ref="group"
    tag="div"
    name="home-widget"
    :move-class="drag === null ? 'home-widget-still' : 'home-widget-move'"
    :css="false"
    class="home-grid"
    :class="{
      'home-grid--single': single,
      'home-grid--editing': editing,
      'home-grid--dragging': drag !== null,
    }"
    :style="gridStyle"
    data-test="home-grid"
  >
    <!-- Une cellule par widget ; pendant un geste, l'emplacement réservé (là
         où le widget saisi sera déposé) précède le widget saisi, flottant. -->
    <div
      v-for="cell in cells"
      :key="cell.kind === 'placeholder' ? '__placeholder' : cell.item.id"
      v-bind="cellAttrs(cell)"
    >
      <template v-if="cell.kind === 'placeholder'">{{ nameOf(cell.item.id) }}</template>
      <template v-else>
        <div
          v-if="editing"
          class="home-widget__bar"
          role="group"
          :aria-label="nameOf(cell.item.id)"
        >
          <button
            type="button"
            class="home-widget__handle"
            data-part="handle"
            :aria-label="t('dashboard.layout.move', { name: nameOf(cell.item.id) })"
            :aria-pressed="grabbed?.id === cell.item.id"
            aria-describedby="home-grid-move-hint"
            :data-test="`home-widget-handle-${cell.item.id}`"
            @keydown="onHandleKey(cell.item.id, $event)"
            @blur="onHandleBlur(cell.item.id, $event)"
            @pointerdown="startDrag(cell.item.id, $event)"
          >
            <v-icon :icon="msDragIndicator" size="20" />
          </button>
          <span class="home-widget__name">{{ nameOf(cell.item.id) }}</span>
          <span v-if="!single" class="home-widget__size mono" data-test="home-widget-size">{{
            t('dashboard.layout.size', { w: cell.item.w, h: cell.item.h })
          }}</span>
          <v-spacer />
          <template v-if="single">
            <v-btn
              :icon="msArrowUpward"
              size="small"
              variant="text"
              :disabled="indexOf(cell.item.id) === 0"
              :aria-label="t('dashboard.layout.move_up', { name: nameOf(cell.item.id) })"
              :data-test="`home-widget-up-${cell.item.id}`"
              @click="step(cell.item.id, -1)"
            />
            <v-btn
              :icon="msArrowDownward"
              size="small"
              variant="text"
              :disabled="indexOf(cell.item.id) === widgets.length - 1"
              :aria-label="t('dashboard.layout.move_down', { name: nameOf(cell.item.id) })"
              :data-test="`home-widget-down-${cell.item.id}`"
              @click="step(cell.item.id, 1)"
            />
          </template>
          <v-btn
            :icon="msClose"
            size="small"
            variant="text"
            :aria-label="t('dashboard.layout.remove', { name: nameOf(cell.item.id) })"
            :title="t('dashboard.layout.remove', { name: nameOf(cell.item.id) })"
            :data-test="`home-widget-remove-${cell.item.id}`"
            @click="remove(cell.item.id)"
          />
        </div>
        <div
          class="home-widget__body"
          :inert="editing || undefined"
          :data-empty="t('dashboard.layout.no_content')"
        >
          <slot :id="cell.item.id" />
        </div>
        <button
          v-if="editing && !single"
          type="button"
          class="home-widget__resize"
          data-part="resize"
          :aria-label="t('dashboard.layout.resize', { name: nameOf(cell.item.id) })"
          aria-describedby="home-grid-resize-hint"
          :data-test="`home-widget-resize-${cell.item.id}`"
          @keydown="onResizeKey(cell.item.id, $event)"
          @pointerdown="startResize(cell.item.id, $event)"
        >
          <v-icon :icon="msOpenInFull" size="16" />
        </button>
      </template>
    </div>
  </TransitionGroup>
  <template v-if="editing">
    <p id="home-grid-move-hint" class="d-sr-only">{{ t('dashboard.layout.move_hint') }}</p>
    <p id="home-grid-resize-hint" class="d-sr-only">{{ t('dashboard.layout.resize_hint') }}</p>
  </template>
  <div class="d-sr-only" aria-live="polite" data-test="home-grid-live">{{ announcement }}</div>
</template>

<style scoped>
.home-grid {
  display: grid;
  grid-auto-flow: row dense;
  gap: 20px;
}
.home-grid--single {
  grid-template-columns: minmax(0, 1fr);
}
.home-widget {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
/* Un widget qui n'a rien à montrer se masque (hors mode édition). */
.home-grid:not(.home-grid--editing) .home-widget:has(> .home-widget__body:empty) {
  display: none;
}
.home-widget__body {
  flex: 1 1 auto;
  min-height: 0;
}
/* Grand écran : le widget prend toute la hauteur de sa case (sur mobile, il
   garde la hauteur de son contenu). */
.home-grid:not(.home-grid--single) .home-widget__body {
  display: flex;
  flex-direction: column;
  overflow: auto;
  scrollbar-width: thin;
}
.home-grid:not(.home-grid--single) .home-widget__body > :deep(*) {
  flex: 1 1 auto;
  min-height: 0;
}
/* Rangées d'affiches (tendances, ajouts, liste de suivi, reprendre) : les
   affiches suivent la hauteur de la case au lieu de déborder (largeur tirée de
   la hauteur de la rangée : image 2:3 plus deux lignes de texte, 52 px). */
.home-grid:not(.home-grid--single) .home-widget__body :deep(.media-row) {
  display: flex;
  flex-direction: column;
  margin-bottom: 0;
}
.home-grid:not(.home-grid--single) .home-widget__body :deep(.media-row .scroll-row) {
  flex: 1 1 auto;
  min-height: 0;
}
.home-grid:not(.home-grid--single) .home-widget__body :deep(.media-row .scroll-row__track) {
  height: 100%;
  container-type: size;
}
.home-grid:not(.home-grid--single)
  .home-widget__body
  :deep(.media-row .scroll-row__track > .v-card) {
  width: clamp(96px, calc((100cqh - 56px) * 2 / 3), 220px) !important;
}
.home-grid--editing .home-widget {
  outline: 1px dashed rgba(var(--v-theme-primary), 0.6);
  outline-offset: 4px;
  border-radius: 16px;
}
.home-grid--editing .home-widget__body {
  opacity: 0.55;
  overflow: hidden;
  pointer-events: none;
}
.home-grid--single.home-grid--editing .home-widget__body {
  max-height: 160px;
}
/* Mode édition : un widget sans contenu pour l'instant le dit. */
.home-grid--editing .home-widget__body:empty::before {
  content: attr(data-empty);
  display: block;
  padding: 16px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.875rem;
}
.home-widget--dragging,
.home-widget--grabbed {
  outline: 2px solid rgb(var(--v-theme-primary));
  z-index: 2;
}
.home-widget--dragging {
  cursor: grabbing;
}
/* Widget saisi : suit le pointeur, au-dessus de tout, avec une ombre. */
.home-widget--floating {
  position: fixed;
  z-index: 2000;
  pointer-events: none;
  border-radius: 16px;
  background: rgb(var(--v-theme-background));
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
  transform: rotate(-0.6deg);
}
/* Contenu net (pas l'opacité réduite du mode édition) : il couvre l'emplacement. */
.home-grid--editing .home-widget--floating .home-widget__body {
  opacity: 1;
}
/* Pendant le geste, toute la page montre la main fermée. */
.home-grid--dragging,
.home-grid--dragging * {
  cursor: grabbing;
}
/* Emplacement réservé : à la taille du widget saisi, là où il sera déposé. */
.home-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  overflow: hidden;
  border: 2px dashed rgb(var(--v-theme-primary));
  border-radius: 16px;
  background: rgba(var(--v-theme-primary), 0.08);
  color: rgb(var(--v-theme-primary));
  font-size: 0.875rem;
  font-weight: 600;
}
/* Pendant le geste seulement, les autres widgets glissent vers leur nouvelle
   place. Au relâchement, tout est déjà en place : aucune animation (elle
   repartirait de positions mesurées pendant le geste, d'où des sauts). */
@media (prefers-reduced-motion: no-preference) {
  .home-widget-move,
  .home-placeholder.home-widget-move {
    transition: transform 180ms ease;
  }
}
.home-widget__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 4px 0 0;
  margin-bottom: 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}
.home-widget__handle,
.home-widget__resize {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  color: rgb(var(--v-theme-on-surface));
  /* Le doigt déplace le widget au lieu de faire défiler la page. */
  touch-action: none;
}
.home-widget__handle {
  width: 44px;
  height: 44px;
  cursor: grab;
}
.home-widget__handle[aria-pressed='true'] {
  background: rgba(var(--v-theme-primary), 0.16);
  color: rgb(var(--v-theme-primary));
}
.home-widget__name {
  overflow: hidden;
  font-size: 0.875rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.home-widget__size {
  font-size: 0.75rem;
  color: rgb(var(--v-theme-muted));
}
.home-widget__resize {
  position: absolute;
  right: 4px;
  bottom: 4px;
  width: 32px;
  height: 32px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
  cursor: nwse-resize;
  transform: rotate(90deg);
}
.home-widget__handle:focus-visible,
.home-widget__resize:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
</style>
