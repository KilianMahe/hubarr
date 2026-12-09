<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Grille des widgets de l'accueil (lot 9 ; grille « Cinéma » du lot 6,
// design/cinema/DESIGN.md §4, planches `PC-Accueil-Edition` et `B2-Edit`) :
// 12 colonnes et rangées de 150 px sur grand écran, 2 colonnes et rangées de
// 140 px sur mobile (taille S, M ou L), flux dense (un trou se comble par le
// widget suivant qui y tient). Le contenu qui dépasse défile dans la carte.
//
// Mode édition : chaque widget est bordé de pointillés `bar-2` et porte trois
// poignées rondes aux coins (déplacer, retirer, redimensionner) ; son contenu
// reste net mais inerte. Un clic, un toucher ou le focus d'une poignée le
// sélectionne (bordure `primary`, `v-model:selected`) : la barre mobile agit
// sur le widget sélectionné (taille S/M/L, avant/après).
// - Déplacer : glisser la poignée (souris ou doigt) : le widget suit le
//   pointeur, un emplacement réservé montre où il sera déposé et les autres
//   s'écartent ; la disposition change au relâchement, Échap annule. Au
//   clavier : Espace ou Entrée saisit le widget, les flèches le déplacent,
//   Espace ou Entrée le dépose, Échap annule. Sans glisser (WCAG 2.5.7) :
//   boutons avant/après de la barre mobile (`step`).
// - Redimensionner : glisser la poignée du coin (la taille suit les cases,
//   affichée « colonnes × rangées » pendant le geste), ou au clavier sur cette
//   poignée : flèches gauche/droite pour la largeur, haut/bas pour la hauteur.
//   Sur mobile, le geste et les flèches choisissent S, M ou L.
// Chaque changement est annoncé (région `aria-live`).
import {
  HOME_GRID_COLUMNS,
  HOME_MOBILE_SPANS,
  type HomeLayoutItem,
  type HomeMobileSize,
  type HomeWidgetId,
} from '@hubarr/shared';
import { computed, nextTick, onBeforeUnmount, ref, type ComponentPublicInstance } from 'vue';
import { useI18n } from 'vue-i18n';
import { msDragIndicator, msOpenInFull, msRemove } from '../../components/symbols';
import { moveItem } from '../../app/sortable';
import {
  HOME_GRID_GAP,
  HOME_MOBILE_GRID_GAP,
  HOME_MOBILE_ROW_HEIGHT,
  HOME_ROW_HEIGHT,
  displaySpan,
  edgeScroll,
  gridTargetIndex,
  mobileSizeFromCells,
  moveBy,
  removeAt,
  resizeMobileTo,
  resizeTo,
  sizeFromDrag,
} from './home-grid';
import { HOME_WIDGET_DEFS } from './home-widgets';
import WidgetSizeProvider from './WidgetSizeProvider.vue';

const props = defineProps<{
  widgets: HomeLayoutItem[];
  editing: boolean;
  /** 2 sur mobile (tailles S, M, L), 12 sinon. */
  columns: number;
  /** Largeur minimale affichée (écran moyen). */
  minSpan: number;
}>();
const emit = defineEmits<{ 'update:widgets': [widgets: HomeLayoutItem[]] }>();
defineSlots<{ default(props: { id: HomeWidgetId }): unknown }>();
/** Widget sélectionné en mode édition. */
const selected = defineModel<HomeWidgetId | null>('selected', { default: null });

const { t } = useI18n();
// La grille est rendue par `TransitionGroup` : déplacements animés pendant le
// glisser-déposer seulement ; ni entrée ni sortie animées (`css: false`), sans
// quoi l'emplacement réservé occuperait encore sa case une ou deux images
// après le relâchement et repousserait les widgets.
const group = ref<ComponentPublicInstance | null>(null);
const grid = computed(() => (group.value?.$el as HTMLElement | undefined) ?? null);
const mobile = computed(() => props.columns < HOME_GRID_COLUMNS);
const rowHeight = computed(() => (mobile.value ? HOME_MOBILE_ROW_HEIGHT : HOME_ROW_HEIGHT));
const gap = computed(() => (mobile.value ? HOME_MOBILE_GRID_GAP : HOME_GRID_GAP));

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

/** Avance ou recule le widget `id` d'une place (boutons avant/après, sans glisser). */
function step(id: HomeWidgetId, delta: -1 | 1): void {
  update(moveBy(props.widgets, indexOf(id), delta));
  void nextTick(() => {
    announce('moved', id);
  });
}

/** Taille mobile S, M ou L du widget `id` (barre d'édition mobile). */
function setMobileSize(id: HomeWidgetId, m: HomeMobileSize): void {
  const index = indexOf(id);
  const next = resizeMobileTo(props.widgets, index, m);
  update(next);
  announceMobileSize(id, next[index]?.m ?? m);
}
function announceMobileSize(id: HomeWidgetId, m: HomeMobileSize): void {
  announcement.value = t('dashboard.layout.announce.resized_mobile', {
    name: nameOf(id),
    size: t(`dashboard.layout.mobile_size.${m}`),
  });
}
defineExpose({ step, setMobileSize });

function remove(id: HomeWidgetId): void {
  const index = indexOf(id);
  const name = nameOf(id);
  const next = removeAt(props.widgets, index);
  update(next);
  announcement.value = t('dashboard.layout.announce.removed', { name });
  // Le focus (et la sélection) passent au widget suivant (ou précédent).
  const neighbour = next[Math.min(index, next.length - 1)];
  selected.value = neighbour?.id ?? null;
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
  if (mobile.value) {
    const span = HOME_MOBILE_SPANS[item.m];
    const m = mobileSizeFromCells(id, item.m, span.w + (delta[0] ?? 0), span.h + (delta[1] ?? 0));
    if (m !== item.m) setMobileSize(id, m);
    return;
  }
  const next = resizeTo(props.widgets, index, item.w + (delta[0] ?? 0), item.h + (delta[1] ?? 0));
  update(next);
  announceSize(id, next[index] ?? item);
}
function announceSize(id: HomeWidgetId, size: { w: number; h: number }): void {
  announcement.value = t('dashboard.layout.announce.resized', {
    name: nameOf(id),
    w: size.w,
    h: size.h,
  });
}

/** Widget dont la taille s'affiche (geste ou focus de la poignée de redimensionnement). */
const sizing = ref<HomeWidgetId | null>(null);
function sizeLabel(item: HomeLayoutItem): string {
  return mobile.value
    ? t(`dashboard.layout.mobile_size.${item.m}`)
    : t('dashboard.layout.size', { w: item.w, h: item.h });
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
      style: cellStyle(cell.item),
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
        'home-widget--selected': props.editing && selected.value === id,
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
  selected.value = id;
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
  selected.value = id;
  const item = props.widgets[indexOf(id)];
  const width = grid.value?.getBoundingClientRect().width ?? 0;
  if (item === undefined || width === 0) return;
  const columnWidth = (width - gap.value * (props.columns - 1)) / props.columns;
  // Sur mobile, le geste part des cases de la taille S, M ou L.
  const cells = mobile.value ? HOME_MOBILE_SPANS[item.m] : item;
  const start = { w: cells.w, h: cells.h, x: event.clientX, y: event.clientY };
  dragging.value = id;
  sizing.value = id;
  gesture(
    (move) => {
      const size = sizeFromDrag(
        start,
        move.clientX - start.x,
        move.clientY - start.y,
        columnWidth,
        {
          row: rowHeight.value,
          gap: gap.value,
        },
      );
      const index = indexOf(id);
      const current = props.widgets[index];
      if (current === undefined) return;
      if (mobile.value) {
        const m = mobileSizeFromCells(id, current.m, size.w, size.h);
        if (m !== current.m) update(resizeMobileTo(props.widgets, index, m));
        return;
      }
      const next = resizeTo(props.widgets, index, size.w, size.h);
      const after = next[index];
      if (after === undefined) return;
      if (after.w !== current.w || after.h !== current.h) update(next);
    },
    () => {
      dragging.value = null;
      sizing.value = null;
      const size = props.widgets[indexOf(id)];
      if (size === undefined) return;
      if (mobile.value) announceMobileSize(id, size.m);
      else announceSize(id, size);
    },
  );
}

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${props.columns}, minmax(0, 1fr))`,
  gridAutoRows: `${rowHeight.value}px`,
  gap: `${gap.value}px`,
}));
function cellStyle(item: HomeLayoutItem) {
  const span = displaySpan(item, props.columns, props.minSpan);
  return { gridColumn: `span ${span.w}`, gridRow: `span ${span.h}` };
}

/** Sélection en mode édition : clic ou toucher sur le widget, focus d'une poignée. */
function select(id: HomeWidgetId): void {
  if (props.editing) selected.value = id;
}
function onResizeFocus(id: HomeWidgetId): void {
  select(id);
  sizing.value = id;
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
      'home-grid--mobile': mobile,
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
      @click="cell.kind === 'widget' && select(cell.item.id)"
    >
      <template v-if="cell.kind === 'placeholder'">{{ nameOf(cell.item.id) }}</template>
      <template v-else>
        <div
          class="home-widget__body"
          :inert="editing || undefined"
          :data-empty="t('dashboard.layout.no_content')"
        >
          <WidgetSizeProvider :size="{ w: cell.item.w, h: cell.item.h, m: cell.item.m, mobile }"
            ><slot :id="cell.item.id"
          /></WidgetSizeProvider>
        </div>
        <template v-if="editing">
          <!-- Poignées rondes de 28 px dans une zone de 44 px, à cheval sur les coins. -->
          <button
            type="button"
            class="home-handle home-handle--move"
            data-part="handle"
            :aria-label="t('dashboard.layout.move', { name: nameOf(cell.item.id) })"
            :aria-pressed="grabbed?.id === cell.item.id"
            aria-describedby="home-grid-move-hint"
            :data-test="`home-widget-handle-${cell.item.id}`"
            @keydown="onHandleKey(cell.item.id, $event)"
            @focus="select(cell.item.id)"
            @blur="onHandleBlur(cell.item.id, $event)"
            @pointerdown="startDrag(cell.item.id, $event)"
          >
            <span class="home-handle__dot"><v-icon :icon="msDragIndicator" size="16" /></span>
          </button>
          <button
            type="button"
            class="home-handle home-handle--remove"
            :aria-label="t('dashboard.layout.remove', { name: nameOf(cell.item.id) })"
            :title="t('dashboard.layout.remove', { name: nameOf(cell.item.id) })"
            :data-test="`home-widget-remove-${cell.item.id}`"
            @click.stop="remove(cell.item.id)"
          >
            <span class="home-handle__dot"><v-icon :icon="msRemove" size="16" /></span>
          </button>
          <button
            type="button"
            class="home-handle home-handle--resize"
            data-part="resize"
            :aria-label="t('dashboard.layout.resize', { name: nameOf(cell.item.id) })"
            aria-describedby="home-grid-resize-hint"
            :data-test="`home-widget-resize-${cell.item.id}`"
            @keydown="onResizeKey(cell.item.id, $event)"
            @focus="onResizeFocus(cell.item.id)"
            @blur="sizing = null"
            @pointerdown="startResize(cell.item.id, $event)"
          >
            <span class="home-handle__dot"><v-icon :icon="msOpenInFull" size="14" /></span>
          </button>
          <span
            v-if="sizing === cell.item.id"
            class="home-widget__size num"
            aria-hidden="true"
            data-test="home-widget-size"
            >{{ sizeLabel(cell.item) }}</span
          >
        </template>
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
}
.home-widget {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-radius: var(--hb-radius-card);
}
/* Un widget qui n'a rien à montrer se masque (hors mode édition). */
.home-grid:not(.home-grid--editing) .home-widget:has(> .home-widget__body:empty) {
  display: none;
}
/* Le widget prend toute la hauteur de sa case ; son contenu défile s'il la dépasse. */
.home-widget__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  scrollbar-width: thin;
}
.home-widget__body > :deep(*) {
  flex: 1 1 auto;
  min-height: 0;
}
/* Rangées d'affiches (tendances, ajouts, liste de suivi, reprendre) : les
   affiches suivent la hauteur de la case au lieu de déborder (largeur tirée de
   la hauteur de la rangée : image 2:3 plus deux lignes de texte, 52 px). */
.home-widget__body :deep(.media-row) {
  display: flex;
  flex-direction: column;
  margin-bottom: 0;
}
.home-widget__body :deep(.media-row .scroll-row) {
  flex: 1 1 auto;
  min-height: 0;
}
.home-widget__body :deep(.media-row .scroll-row__track) {
  height: 100%;
  container-type: size;
}
.home-widget__body :deep(.media-row .scroll-row__track > .v-card) {
  width: clamp(52px, calc((100cqh - 56px) * 2 / 3), 220px) !important;
}

/* Mode édition : bordure de 2 px pointillée `bar-2` par-dessus celle de la
   carte (calque au-dessus du contenu, la carte peindrait sinon par-dessus un
   contour) ; widget sélectionné ou saisi : 2 px pleins `primary`. */
.home-grid--editing .home-widget {
  isolation: isolate;
  cursor: pointer;
}
.home-grid--editing .home-widget::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  border: 2px dashed rgb(var(--v-theme-bar-2));
  border-radius: inherit;
  pointer-events: none;
}
.home-grid--editing .home-widget--selected,
.home-grid--editing .home-widget--dragging,
.home-grid--editing .home-widget--grabbed {
  z-index: 2;
}
.home-grid--editing .home-widget--selected::after,
.home-grid--editing .home-widget--dragging::after,
.home-grid--editing .home-widget--grabbed::after {
  border-style: solid;
  border-color: rgb(var(--v-theme-primary));
}
.home-grid--editing .home-widget__body {
  overflow: hidden;
  pointer-events: none;
}
/* Mode édition : un widget sans contenu pour l'instant le dit. */
.home-grid--editing .home-widget__body:empty::before {
  content: attr(data-empty);
  display: block;
  padding: 16px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.875rem;
}
.home-widget--dragging {
  cursor: grabbing;
}
/* Widget saisi : suit le pointeur, au-dessus de tout, avec une ombre. */
.home-widget--floating {
  position: fixed;
  z-index: 2000;
  pointer-events: none;
  background: rgb(var(--v-theme-background));
  box-shadow: var(--hb-shadow-floating);
  transform: rotate(-0.6deg);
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
  border-radius: var(--hb-radius-card);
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

/* Poignées : zone de 44 px à −8 px du coin, pastille de 28 px bordée de 2 px
   du fond de page. Déplacer et redimensionner en `primary`, retirer en
   `on-surface` (pleine, comme la planche). */
.home-handle {
  position: absolute;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--hb-touch-target);
  height: var(--hb-touch-target);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  /* Le doigt déplace ou redimensionne le widget au lieu de faire défiler la page. */
  touch-action: none;
}
.home-handle__dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 2px solid rgb(var(--v-theme-background));
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}
.home-handle--move {
  top: -8px;
  left: -8px;
  cursor: grab;
}
.home-handle--remove {
  top: -8px;
  right: -8px;
}
.home-handle--remove .home-handle__dot {
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-background));
}
.home-handle--resize {
  right: -8px;
  bottom: -8px;
  cursor: nwse-resize;
}
.home-handle--resize .v-icon {
  transform: rotate(90deg);
}
.home-handle--move[aria-pressed='true'] .home-handle__dot {
  box-shadow: 0 0 0 3px rgba(var(--v-theme-primary), 0.35);
}
.home-handle:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: -4px;
}
/* Taille pendant le redimensionnement : pilule au centre du widget. */
.home-widget__size {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 3;
  padding: 4px 12px;
  border-radius: var(--hb-radius-pill);
  background: rgb(var(--v-theme-pill));
  color: rgb(var(--v-theme-on-pill));
  font-size: 0.8125rem;
  font-weight: 700;
  pointer-events: none;
  transform: translate(-50%, -50%);
}
</style>
