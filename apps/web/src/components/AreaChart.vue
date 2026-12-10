<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Courbe d'aire (SVG, sans bibliothèque) : une série de valeurs dans le temps
// (latence du monitoring…). Une valeur `null` (pas de mesure) coupe la courbe
// au lieu de la faire tomber à zéro. Même échelle graduée (`niceScale`), même
// infobulle et même comportement que les graphiques en barres (`useBarHover` :
// survol, clic ou appui, flèches au clavier, Échap) : la tranche active est
// marquée par un trait vertical et un point. Le SVG s'étire à la largeur de la
// carte ; étiquettes et point sont en HTML pour ne pas être déformés.
// `secondary` ajoute une seconde série (trait orange, sans aplat : débit
// sortant face au débit entrant), nommée avec la première dans `seriesNames`
// (légende et infobulle) ; `tertiary` une troisième (trait pointillé neutre :
// total des deux autres, par exemple).
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { niceScale, useBarHover } from '../app/chart-hover';
import ChartTooltip from './ChartTooltip.vue';

const props = withDefaults(
  defineProps<{
    values: (number | null)[];
    /** Étiquette de chaque point (axe et infobulle). */
    labels: string[];
    /** Nom accessible du graphique. */
    name: string;
    height?: number;
    format?: (value: number) => string;
    /** Texte de l'infobulle pour un point sans mesure. */
    emptyText?: string;
    /** Seconde série, même échelle. */
    secondary?: (number | null)[] | undefined;
    /** Troisième série, même échelle. */
    tertiary?: (number | null)[] | undefined;
    /** Noms des séries (légende, infobulle) : deux, ou trois avec `tertiary`. */
    seriesNames?: [string, string] | [string, string, string] | undefined;
  }>(),
  {
    height: 200,
    format: (value: number) => String(value),
    emptyText: '—',
    secondary: undefined,
    tertiary: undefined,
    seriesNames: undefined,
  },
);

const WIDTH = 600;
const count = computed(() => props.values.length);
const step = computed(() => WIDTH / Math.max(1, count.value));
const scale = computed(() =>
  niceScale(
    Math.max(
      0,
      ...[...props.values, ...(props.secondary ?? []), ...(props.tertiary ?? [])].filter(
        (v): v is number => v !== null,
      ),
    ),
  ),
);
const x = (i: number) => (i + 0.5) * step.value;
const y = (value: number) => props.height - (value / scale.value.max) * props.height;

/** Segments continus (entre deux valeurs `null`) : tracé et aire de chacun. */
function segmentsOf(values: readonly (number | null)[]) {
  const result: { line: string; area: string }[] = [];
  let points: [number, number][] = [];
  const flush = () => {
    if (points.length === 0) return;
    // Un point isolé devient un court palier, pour rester visible.
    const drawn: [number, number][] =
      points.length === 1 && points[0]
        ? [
            [points[0][0] - step.value / 3, points[0][1]],
            [points[0][0] + step.value / 3, points[0][1]],
          ]
        : points;
    const line = drawn.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px},${py}`).join(' ');
    const first = drawn[0];
    const last = drawn.at(-1);
    if (first && last) {
      result.push({
        line,
        area: `${line} L${last[0]},${props.height} L${first[0]},${props.height} Z`,
      });
    }
    points = [];
  };
  values.forEach((value, i) => {
    if (value === null) flush();
    else points.push([x(i), y(value)]);
  });
  flush();
  return result;
}
const segments = computed(() => segmentsOf(props.values));
const secondarySegments = computed(() =>
  props.secondary === undefined ? [] : segmentsOf(props.secondary),
);
const tertiarySegments = computed(() =>
  props.tertiary === undefined ? [] : segmentsOf(props.tertiary),
);

const ticks = computed(() =>
  scale.value.ticks.map((value) => ({
    value,
    label: props.format(value),
    bottom: (value / scale.value.max) * 100,
  })),
);

// Étiquettes de l'axe clairsemées selon la largeur réelle (comme `BarChart`).
const plot = ref<HTMLElement | null>(null);
const width = ref(WIDTH);
let observer: ResizeObserver | null = null;
onMounted(() => {
  if (plot.value === null || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(([entry]) => {
    if (entry !== undefined && entry.contentRect.width > 0) width.value = entry.contentRect.width;
  });
  observer.observe(plot.value);
});
onBeforeUnmount(() => observer?.disconnect());
const labelEvery = computed(() => {
  const longest = Math.max(3, ...props.labels.map((label) => label.length));
  const fit = Math.max(1, Math.floor(width.value / (Math.min(longest, 12) * 6.5 + 8)));
  return Math.max(1, Math.ceil(count.value / 12), Math.ceil(count.value / fit));
});
const axis = computed(() =>
  props.labels.flatMap((label, i) =>
    i % labelEvery.value === 0
      ? [{ label, key: i, span: Math.min(labelEvery.value, count.value - i) }]
      : [],
  ),
);

const hover = useBarHover(plot, () => count.value);
const active = computed(() => {
  const index = hover.active.value;
  if (index === null || index >= count.value) return null;
  const value = props.values[index] ?? null;
  return {
    index,
    value,
    second: props.secondary?.[index] ?? null,
    third: props.tertiary?.[index] ?? null,
    left: `${((index + 0.5) / Math.max(1, count.value)) * 100}%`,
    bottom: value === null ? null : `${(value / scale.value.max) * 100}%`,
  };
});
</script>

<template>
  <div class="area-chart" data-test="area-chart">
    <div class="area-chart__body">
      <div class="area-chart__yaxis" :style="{ height: `${height}px` }" aria-hidden="true">
        <!-- Repère invisible : toutes les graduations, une par ligne ; la
             colonne prend la largeur de la plus large (la police n'a pas de
             chiffres tabulaires : « 28.6 » est plus large que « 19.1 »),
             aucune ne déborde à gauche (ticket #376). -->
        <div class="area-chart__sizer">
          <div v-for="tick in ticks" :key="tick.value">{{ tick.label }}</div>
        </div>
        <span
          v-for="tick in ticks"
          :key="tick.value"
          class="area-chart__tick"
          :style="{ bottom: `${tick.bottom}%` }"
          >{{ tick.label }}</span
        >
      </div>
      <div ref="plot" class="area-chart__plot">
        <!-- Zone du tracé seule : le point se place en % de sa hauteur. -->
        <div class="area-chart__canvas">
          <svg
            :viewBox="`0 0 ${WIDTH} ${height}`"
            width="100%"
            :height="height"
            preserveAspectRatio="none"
            role="img"
            tabindex="0"
            :aria-label="name"
            class="area-chart__svg"
            data-test="area-chart-svg"
            v-on="hover.listeners"
          >
            <line
              v-for="tick in ticks"
              :key="tick.value"
              x1="0"
              :x2="WIDTH"
              :y1="height - (tick.bottom / 100) * height"
              :y2="height - (tick.bottom / 100) * height"
              class="area-chart__grid"
            />
            <g v-for="(segment, i) in segments" :key="i">
              <path :d="segment.area" class="area-chart__area" />
              <path :d="segment.line" class="area-chart__line" />
            </g>
            <path
              v-for="(segment, i) in secondarySegments"
              :key="`s${i}`"
              :d="segment.line"
              class="area-chart__line area-chart__line--secondary"
            />
            <path
              v-for="(segment, i) in tertiarySegments"
              :key="`t${i}`"
              :d="segment.line"
              class="area-chart__line area-chart__line--tertiary"
            />
            <line
              v-if="active"
              :x1="x(active.index)"
              :x2="x(active.index)"
              y1="0"
              :y2="height"
              class="area-chart__cursor"
            />
          </svg>
          <span
            v-if="active && active.bottom !== null"
            class="area-chart__point"
            :style="{ left: active.left, bottom: active.bottom }"
            aria-hidden="true"
          />
        </div>
        <ChartTooltip v-if="active" :index="active.index" :count="count">
          <div class="font-weight-medium mb-1">{{ labels[active.index] }}</div>
          <!-- Espace hors du nom : en fin d'élément, Vue le supprimerait. -->
          <div class="num" data-test="area-chart-tip-value">
            <span v-if="seriesNames" class="area-chart__tip-name">{{ seriesNames[0] }}</span>
            {{ active.value === null ? emptyText : format(active.value) }}
          </div>
          <div v-if="secondary" class="num" data-test="area-chart-tip-secondary">
            <span v-if="seriesNames" class="area-chart__tip-name">{{ seriesNames[1] }}</span>
            {{ active.second === null ? emptyText : format(active.second) }}
          </div>
          <div v-if="tertiary" class="num" data-test="area-chart-tip-tertiary">
            <span v-if="seriesNames?.[2]" class="area-chart__tip-name">{{ seriesNames[2] }}</span>
            {{ active.third === null ? emptyText : format(active.third) }}
          </div>
        </ChartTooltip>
        <div
          class="area-chart__axis"
          :style="{ gridTemplateColumns: `repeat(${Math.max(1, count)}, minmax(0, 1fr))` }"
          aria-hidden="true"
        >
          <span
            v-for="item in axis"
            :key="item.key"
            class="area-chart__label"
            :style="{ gridColumn: `span ${item.span}` }"
            >{{ item.label }}</span
          >
        </div>
      </div>
    </div>
    <div v-if="secondary && seriesNames" class="area-chart__legend text-body-small">
      <span><span class="area-chart__key" aria-hidden="true" />{{ seriesNames[0] }}</span>
      <span
        ><span class="area-chart__key area-chart__key--secondary" aria-hidden="true" />{{
          seriesNames[1]
        }}</span
      >
      <span v-if="tertiary && seriesNames[2]"
        ><span class="area-chart__key area-chart__key--tertiary" aria-hidden="true" />{{
          seriesNames[2]
        }}</span
      >
    </div>
  </div>
</template>

<style scoped>
.area-chart__body {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 6px;
}
.area-chart__yaxis {
  position: relative;
  min-width: 18px;
  font-size: 11px;
  line-height: 1;
  opacity: 0.7;
}
/* Repère invisible : donne à la colonne la largeur de la plus large graduation. */
.area-chart__sizer {
  display: block;
  height: 0;
  overflow: hidden;
  visibility: hidden;
  white-space: nowrap;
}
.area-chart__tick {
  position: absolute;
  right: 0;
  transform: translateY(50%);
  white-space: nowrap;
}
.area-chart__tick:first-of-type {
  transform: none;
}
.area-chart__tick:last-of-type {
  transform: translateY(100%);
}
.area-chart__plot {
  position: relative;
  min-width: 0;
}
.area-chart__canvas {
  position: relative;
}
.area-chart__svg {
  display: block;
  cursor: crosshair;
  outline: none;
}
.area-chart__svg:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
  border-radius: 4px;
}
.area-chart__grid {
  stroke: rgba(var(--v-border-color), var(--v-border-opacity));
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
/* Aplat léger de l'accent, sans dégradé (DESIGN.md §2). */
.area-chart__area {
  fill: rgba(var(--v-theme-primary), 0.18);
}
.area-chart__line {
  fill: none;
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
  vector-effect: non-scaling-stroke;
}
.area-chart__line--secondary {
  stroke: rgb(var(--v-theme-warning));
}
.area-chart__line--tertiary {
  stroke: rgba(var(--v-theme-on-surface), 0.6);
  stroke-dasharray: 5 3;
}
.area-chart__tip-name {
  font-family: inherit;
  opacity: 0.7;
}
.area-chart__legend {
  display: flex;
  gap: 16px;
  margin-top: 6px;
}
.area-chart__key {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-inline-end: 6px;
  border-radius: 2px;
  vertical-align: middle;
  background: rgb(var(--v-theme-primary));
}
.area-chart__key--secondary {
  background: rgb(var(--v-theme-warning));
}
.area-chart__key--tertiary {
  background: repeating-linear-gradient(
    90deg,
    rgba(var(--v-theme-on-surface), 0.6) 0 4px,
    transparent 4px 6px
  );
}
.area-chart__cursor {
  stroke: rgba(var(--v-theme-on-surface), 0.35);
  stroke-width: 1;
  stroke-dasharray: 3 3;
  vector-effect: non-scaling-stroke;
}
.area-chart__point {
  position: absolute;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  margin-bottom: -5px;
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  pointer-events: none;
}
.area-chart__axis {
  display: grid;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.2;
  opacity: 0.7;
}
.area-chart__label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-align: center;
  padding-inline: 1px;
}
</style>
