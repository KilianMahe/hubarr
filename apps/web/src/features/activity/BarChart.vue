<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Graphique en barres empilées (SVG, sans bibliothèque) : remplace les
// graphiques Chart.js de l'original. Une barre par catégorie, une couleur par
// série, légende, étiquettes clairsemées quand les catégories sont
// nombreuses. Le SVG s'étire à la largeur de la carte : les étiquettes des
// axes sont donc en HTML, pour ne pas être déformées (P5c.7, V8) ; l'axe des
// valeurs est gradué sur une échelle ronde (`niceScale`), avec des lignes de
// repère. Sur un écran étroit (P5d.7, V32), le nombre d'étiquettes suit la
// largeur réelle du graphique : chacune couvre les colonnes jusqu'à la
// suivante et se tronque au besoin. Infobulle de la catégorie (valeur de
// chaque série, total) au survol, au clic ou à l'appui (`useBarHover`).
import type { Chart } from '@hubarr/shared';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useTheme } from 'vuetify';
import { niceScale, useBarHover } from '../../app/chart-hover';
import ChartTooltip from '../../components/ChartTooltip.vue';
import { seriesColor, stackChart } from './activity-api';

const props = withDefaults(
  defineProps<{
    chart: Chart;
    height?: number;
    format?: (v: number) => string;
    /** Nom accessible du graphique (titre de sa carte). */
    name?: string;
    /** Libellé de la catégorie dans l'infobulle (« 00 » → « 00h »). */
    tipCategory?: (category: string) => string;
    /** Valeur dans l'infobulle, avec ce qui est compté (« 52 lectures ») ; `format` sinon. */
    tipValue?: ((v: number) => string) | undefined;
  }>(),
  {
    height: 200,
    format: (v: number) => String(v),
    name: '',
    tipCategory: (category: string) => category,
    tipValue: undefined,
  },
);
const { t } = useI18n();
const theme = useTheme();
const WIDTH = 600;
const stack = computed(() => stackChart(props.chart));
const scale = computed(() => niceScale(stack.value.max));
const step = computed(() => WIDTH / Math.max(1, props.chart.categories.length));
// Largeur réelle (ResizeObserver) ; 600 px tant qu'elle est inconnue (tests).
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
  const count = props.chart.categories.length;
  const longest = Math.max(3, ...props.chart.categories.map((category) => category.length));
  // ~6,5 px par caractère à 11 px, plafonné : les plus longues se tronquent.
  const labelPx = Math.min(longest, 12) * 6.5 + 8;
  const fit = Math.max(1, Math.floor(width.value / labelPx));
  return Math.max(1, Math.ceil(count / 12), Math.ceil(count / fit));
});
/** Étiquettes affichées : une toutes les `labelEvery` catégories, sur autant de colonnes. */
const labels = computed(() =>
  props.chart.categories.flatMap((category, i) =>
    i % labelEvery.value === 0
      ? [{ category, span: Math.min(labelEvery.value, props.chart.categories.length - i) }]
      : [],
  ),
);
const color = (index: number): string => {
  const value =
    theme.current.value.colors[seriesColor(props.chart.series[index]?.name ?? '', index)];
  return typeof value === 'string' ? value : '#888';
};

/** Graduations de l'axe des valeurs, en % de la hauteur depuis le bas. */
const ticks = computed(() =>
  scale.value.ticks.map((value) => ({
    value,
    label: props.format(value),
    bottom: (value / scale.value.max) * 100,
  })),
);

const bars = computed(() => {
  const plotHeight = props.height;
  return props.chart.categories.map((category, i) => {
    let y = plotHeight;
    const segments = props.chart.series.map((serie, s) => {
      const value = serie.data[i] ?? 0;
      const h = (value / scale.value.max) * plotHeight;
      y -= h;
      return { y, h, color: color(s) };
    });
    return { category, x: i * step.value, segments };
  });
});

const hover = useBarHover(plot, () => props.chart.categories.length);
const tipFormat = (value: number): string => (props.tipValue ?? props.format)(value);
/** Contenu de l'infobulle : catégorie, valeur de chaque série, total si empilé. */
const tip = computed(() => {
  const index = hover.active.value;
  const category = index === null ? undefined : props.chart.categories[index];
  if (index === null || category === undefined) return null;
  return {
    index,
    category,
    series: props.chart.series.map((serie, s) => ({
      name: serie.name,
      color: color(s),
      value: tipFormat(serie.data[index] ?? 0),
    })),
    total: tipFormat(stack.value.totals[index] ?? 0),
  };
});
</script>

<template>
  <div data-test="bar-chart">
    <div class="bar-chart__body">
      <div
        class="bar-chart__yaxis"
        :style="{ height: `${height}px` }"
        aria-hidden="true"
        data-test="bar-chart-yaxis"
      >
        <span
          v-for="tick in ticks"
          :key="tick.value"
          class="bar-chart__tick"
          :style="{ bottom: `${tick.bottom}%` }"
          >{{ tick.label }}</span
        >
      </div>
      <div ref="plot" class="bar-chart__plot">
        <svg
          :viewBox="`0 0 ${WIDTH} ${height}`"
          width="100%"
          :height="height"
          preserveAspectRatio="none"
          role="img"
          tabindex="0"
          :aria-label="name || undefined"
          class="bar-chart__svg"
          data-test="bar-chart-svg"
          v-on="hover.listeners"
        >
          <line
            v-for="tick in ticks"
            :key="tick.value"
            x1="0"
            :x2="WIDTH"
            :y1="height - (tick.bottom / 100) * height"
            :y2="height - (tick.bottom / 100) * height"
            class="bar-chart__grid"
          />
          <g
            v-for="(bar, i) in bars"
            :key="bar.category"
            :class="{
              'bar-chart__bar--dim': hover.active.value !== null && hover.active.value !== i,
            }"
          >
            <rect
              v-if="hover.active.value === i"
              :x="bar.x"
              y="0"
              :width="step"
              :height="height"
              class="bar-chart__highlight"
            />
            <rect
              v-for="(segment, s) in bar.segments"
              :key="s"
              :x="bar.x + step * 0.15"
              :y="segment.y"
              :width="step * 0.7"
              :height="Math.max(0, segment.h)"
              :fill="segment.color"
              rx="2"
            />
          </g>
        </svg>
        <ChartTooltip v-if="tip" :index="tip.index" :count="chart.categories.length">
          <div class="font-weight-medium mb-1">{{ tipCategory(tip.category) }}</div>
          <div
            v-for="serie in tip.series"
            :key="serie.name"
            class="d-flex align-center ga-2"
            data-test="bar-chart-tip-row"
          >
            <span
              v-if="tip.series.length > 1"
              class="legend-dot"
              :style="{ background: serie.color }"
            />
            <span v-if="tip.series.length > 1" class="flex-grow-1">{{ serie.name }}</span>
            <span class="font-weight-medium">{{ serie.value }}</span>
          </div>
          <div v-if="tip.series.length > 1" class="d-flex ga-2 mt-1 bar-chart__tip-total">
            <span class="flex-grow-1">{{ t('activity.chart.total') }}</span>
            <span class="font-weight-medium">{{ tip.total }}</span>
          </div>
        </ChartTooltip>
        <div
          class="bar-chart__axis"
          :style="{ gridTemplateColumns: `repeat(${Math.max(1, bars.length)}, minmax(0, 1fr))` }"
          aria-hidden="true"
          data-test="bar-chart-axis"
        >
          <span
            v-for="label in labels"
            :key="label.category"
            class="bar-chart__label"
            :style="{ gridColumn: `span ${label.span}` }"
            >{{ label.category }}</span
          >
        </div>
      </div>
    </div>
    <div v-if="chart.series.length > 1" class="d-flex flex-wrap ga-3 mt-1 text-caption">
      <span v-for="(serie, s) in chart.series" :key="serie.name" class="d-flex align-center ga-1">
        <span class="legend-dot" :style="{ background: color(s) }" />{{ serie.name }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.bar-chart__body {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 6px;
}
.bar-chart__yaxis {
  position: relative;
  min-width: 18px;
  font-size: 11px;
  line-height: 1;
  opacity: 0.7;
}
.bar-chart__tick {
  position: absolute;
  right: 0;
  transform: translateY(50%);
  white-space: nowrap;
}
/* Le libellé de 0 ne déborde pas sous le graphique, ni celui du plafond au-dessus. */
.bar-chart__tick:first-child {
  transform: none;
}
.bar-chart__tick:last-child {
  transform: translateY(100%);
}
.bar-chart__plot {
  position: relative;
  min-width: 0;
}
.bar-chart__svg {
  display: block;
  cursor: pointer;
  outline: none;
}
.bar-chart__svg:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
  border-radius: 4px;
}
.bar-chart__grid {
  stroke: rgba(var(--v-border-color), var(--v-border-opacity));
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.bar-chart__highlight {
  fill: rgba(var(--v-theme-on-surface), 0.06);
}
.bar-chart__bar--dim rect {
  opacity: 0.55;
}
.bar-chart__tip-total {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding-top: 4px;
}
.bar-chart__axis {
  display: grid;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.2;
  opacity: 0.7;
}
.bar-chart__label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-align: center;
  padding-inline: 1px;
}
.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;
  flex-shrink: 0;
}
</style>
