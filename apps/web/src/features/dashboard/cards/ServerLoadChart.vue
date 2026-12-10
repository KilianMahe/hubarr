<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Courbes superposées du widget « Charge du serveur » (ticket #382) : le
// processeur (sur 100 %), le débit des téléchargements et le réseau de
// TrueNAS (chacun face à son plus haut relevé, unités différentes), et, en
// pied, un repère par relevé où des lectures étaient en cours (hauteur selon
// leur nombre, part transcodée en orange). SVG étiré à la largeur de la
// carte et à la hauteur laissée par la légende, sans bibliothèque ; valeurs
// du moment dans la légende, résumé dans le nom accessible.
import { computed } from 'vue';
import {
  normalized,
  seriesPeak,
  type ServerLoadSample,
  type ServerLoadSeries,
} from '../server-load';

const props = defineProps<{
  samples: ServerLoadSample[];
  /** Séries affichées (sources lisibles), dans l'ordre de la légende. */
  series: ServerLoadSeries[];
  /** Repères des lectures (source de lecture lisible). */
  playback: boolean;
  /** Nom accessible : valeurs du moment. */
  name: string;
  /** Légende des repères de lecture, et son infobulle. */
  playbackLabel: string;
  playbackTitle: string;
}>();

/** Repère du SVG, étiré à la taille de son cadre. */
const WIDTH = 600;
const height = 100;
/** Bande du pied réservée aux repères de lecture (part de la hauteur). */
const STRIP = 0.22;

const step = computed(() => WIDTH / Math.max(1, props.samples.length - 1));
const x = (i: number) => (props.samples.length === 1 ? WIDTH / 2 : i * step.value);
const plotHeight = computed(() => height * (props.playback ? 1 - STRIP : 1));

function path(values: (number | null)[]): string {
  let d = '';
  let drawing = false;
  values.forEach((value, i) => {
    if (value === null) {
      drawing = false;
      return;
    }
    const y = 2 + (1 - value) * (plotHeight.value - 4);
    d += `${drawing ? 'L' : 'M'}${x(i)},${y} `;
    drawing = true;
  });
  return d.trim();
}

const lines = computed(() =>
  props.series.map((serie) => {
    const raw = props.samples.map((sample) => sample[serie.key]);
    const top = serie.key === 'cpu' ? 100 : seriesPeak(raw);
    return { key: serie.key, d: path(raw.map((value) => normalized(value, top))) };
  }),
);

const maxStreams = computed(() => Math.max(1, ...props.samples.map((s) => s.streams ?? 0)));
const marks = computed(() => {
  if (!props.playback) return [];
  const strip = height * STRIP;
  const width = Math.max(2, Math.min(12, step.value * 0.5));
  return props.samples.flatMap((sample, i) => {
    const streams = sample.streams ?? 0;
    if (streams === 0) return [];
    const h = Math.max(3, (streams / maxStreams.value) * (strip - 4));
    const transcoded = h * ((sample.transcodes ?? 0) / streams);
    const left = Math.min(WIDTH - width, Math.max(0, x(i) - width / 2));
    return [{ key: sample.at, x: left, width, h, transcoded }];
  });
});
</script>

<template>
  <figure class="load-chart ma-0" data-test="server-load-chart">
    <svg
      class="load-chart__svg"
      :viewBox="`0 0 ${WIDTH} ${height}`"
      preserveAspectRatio="none"
      role="img"
      :aria-label="name"
    >
      <line
        v-if="playback"
        class="load-chart__base"
        x1="0"
        :x2="WIDTH"
        :y1="plotHeight"
        :y2="plotHeight"
      />
      <path
        v-for="line in lines"
        :key="line.key"
        :d="line.d"
        :class="`load-chart__line load-chart__line--${line.key}`"
        :data-series="line.key"
      />
      <g v-for="mark in marks" :key="mark.key" data-test="server-load-mark">
        <rect
          class="load-chart__mark"
          :x="mark.x"
          :y="height - mark.h"
          :width="mark.width"
          :height="mark.h"
        />
        <rect
          v-if="mark.transcoded > 0"
          class="load-chart__mark load-chart__mark--transcode"
          :x="mark.x"
          :y="height - mark.transcoded"
          :width="mark.width"
          :height="mark.transcoded"
        />
      </g>
    </svg>
    <figcaption class="load-chart__legend text-body-small" aria-hidden="true">
      <span v-for="serie in series" :key="serie.key">
        <span :class="`load-chart__key load-chart__key--${serie.key}`" />{{ serie.name }}
        <span class="num font-weight-medium">{{ serie.current }}</span>
      </span>
      <span v-if="playback" :title="playbackTitle">
        <span class="load-chart__key load-chart__key--mark" />{{ playbackLabel }}
      </span>
    </figcaption>
  </figure>
</template>

<style scoped>
.load-chart {
  display: flex;
  flex-direction: column;
  gap: 6px;
  height: 100%;
  min-width: 0;
}
/* Courbes à la hauteur restante, la légende gardant la sienne. */
.load-chart__svg {
  display: block;
  flex: 1 1 0;
  width: 100%;
  min-height: 36px;
  overflow: visible;
}
.load-chart__base {
  stroke: rgba(var(--v-border-color), var(--v-border-opacity));
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.load-chart__line {
  fill: none;
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
  vector-effect: non-scaling-stroke;
}
.load-chart__line--cpu {
  stroke: rgb(var(--v-theme-primary));
}
.load-chart__line--down {
  stroke: rgb(var(--v-theme-success));
}
.load-chart__line--net {
  stroke: rgba(var(--v-theme-on-surface), 0.6);
  stroke-dasharray: 5 3;
}
.load-chart__mark {
  fill: rgb(var(--v-theme-bar-2));
}
.load-chart__mark--transcode {
  fill: rgb(var(--v-theme-warning));
}
.load-chart__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  color: rgb(var(--v-theme-muted));
}
.load-chart__legend .num {
  margin-left: 4px;
  color: rgb(var(--v-theme-on-surface));
}
.load-chart__key {
  display: inline-block;
  width: 10px;
  height: 3px;
  margin-right: 6px;
  vertical-align: middle;
  border-radius: 2px;
}
.load-chart__key--cpu {
  background: rgb(var(--v-theme-primary));
}
.load-chart__key--down {
  background: rgb(var(--v-theme-success));
}
.load-chart__key--net {
  background: rgba(var(--v-theme-on-surface), 0.6);
}
.load-chart__key--mark {
  width: 6px;
  height: 10px;
  background: linear-gradient(
    to top,
    rgb(var(--v-theme-warning)) 40%,
    rgb(var(--v-theme-bar-2)) 40%
  );
}
</style>
