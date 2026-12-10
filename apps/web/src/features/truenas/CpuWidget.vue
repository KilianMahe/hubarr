<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Widget processeur : modèle, anneau de l'utilisation moyenne, cœurs et
// threads, utilisation la plus haute (et combien de threads l'atteignent),
// cœur le plus chaud ; histogramme par thread (utilisation) et par cœur
// (température), sur une même échelle de 0 à 100. Partagé avec la page Hôte
// (ticket #397), qui ajoute la charge moyenne par l'emplacement `facts`.
import type { TrueNasOverview } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import RingGauge from '../../components/RingGauge.vue';
import { meterTone, peak } from './truenas-api';

const props = defineProps<{
  cpu: Pick<TrueNasOverview['cpu'], 'usage' | 'threads' | 'temperatures'>;
  system: Pick<NonNullable<TrueNasOverview['system']>, 'model' | 'cores' | 'physicalCores'> | null;
  /** Seuil d'alerte du processeur (%). */
  threshold: number;
}>();
const { t } = useI18n();

const highest = computed(() => peak(props.cpu.threads));
const hottest = computed(() => peak(props.cpu.temperatures));

const bars = computed(() => {
  const length = Math.max(props.cpu.threads.length, props.cpu.temperatures.length);
  return Array.from({ length }, (_, i) => ({
    index: i + 1,
    usage: props.cpu.threads[i] ?? null,
    temperature: props.cpu.temperatures[i] ?? null,
  }));
});
const chartLabel = computed(() =>
  bars.value
    .map((bar) =>
      t('truenas.cpu.bar', {
        index: bar.index,
        usage: bar.usage === null ? '—' : Math.round(bar.usage),
        temperature: bar.temperature === null ? '—' : Math.round(bar.temperature),
      }),
    )
    .join(', '),
);
</script>

<template>
  <v-card class="widget" data-test="truenas-cpu">
    <h2 class="widget__title">{{ t('truenas.cpu.title') }}</h2>
    <p v-if="system?.model" class="widget__subtitle text-muted text-truncate">
      {{ system.model }}
    </p>
    <div class="cpu__top">
      <RingGauge
        :value="cpu.usage"
        :label="t('truenas.cpu.average')"
        :caption="t('truenas.cpu.average')"
        :tone="meterTone(cpu.usage, Math.max(50, threshold - 10), threshold)"
      />
      <dl class="cpu__facts text-body-small">
        <dt class="text-muted">{{ t('truenas.cpu.cores') }}</dt>
        <dd class="num">{{ system?.physicalCores ?? '—' }}</dd>
        <dt class="text-muted">{{ t('truenas.cpu.threads') }}</dt>
        <dd class="num">{{ system?.cores ?? cpu.threads.length }}</dd>
        <dt class="text-muted">{{ t('truenas.cpu.highest') }}</dt>
        <dd class="num" data-test="cpu-highest">
          {{
            highest === null
              ? '—'
              : t('truenas.cpu.highest_value', { value: highest.value, count: highest.count })
          }}
        </dd>
        <dt class="text-muted">{{ t('truenas.cpu.hottest') }}</dt>
        <dd class="num" data-test="cpu-hottest">
          {{
            hottest === null
              ? '—'
              : t('truenas.cpu.hottest_value', { value: hottest.value, count: hottest.count })
          }}
        </dd>
        <slot name="facts" />
      </dl>
    </div>
    <div v-if="bars.length > 0" class="cpu__chart">
      <div class="cpu__bars" role="img" :aria-label="chartLabel" data-test="cpu-bars">
        <div v-for="bar in bars" :key="bar.index" class="cpu__group">
          <span class="cpu__pair">
            <span
              class="cpu__bar cpu__bar--usage"
              :style="{ height: `${Math.min(100, bar.usage ?? 0)}%` }"
            />
            <span
              class="cpu__bar cpu__bar--temp"
              :style="{ height: `${Math.min(100, bar.temperature ?? 0)}%` }"
            />
          </span>
          <span class="cpu__index num" aria-hidden="true">{{ bar.index }}</span>
        </div>
      </div>
      <div class="cpu__legend text-body-small" aria-hidden="true">
        <span><span class="cpu__key cpu__bar--usage" />{{ t('truenas.cpu.usage_legend') }}</span>
        <span><span class="cpu__key cpu__bar--temp" />{{ t('truenas.cpu.temp_legend') }}</span>
      </div>
    </div>
  </v-card>
</template>

<style scoped>
.cpu__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
}
.cpu__facts {
  display: grid;
  flex: 1 1 160px;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px 12px;
  margin: 0;
}
.cpu__facts dd {
  margin: 0;
}
.cpu__chart {
  margin-top: 16px;
}
.cpu__bars {
  display: flex;
  gap: 4px;
  height: 90px;
  padding-bottom: 16px;
  border-bottom: 1px solid rgb(var(--v-theme-divider));
}
.cpu__group {
  position: relative;
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}
.cpu__pair {
  display: flex;
  flex: 1;
  align-items: flex-end;
  gap: 2px;
  width: 100%;
  justify-content: center;
}
.cpu__bar {
  width: 40%;
  max-width: 10px;
  min-height: 1px;
  border-radius: 3px 3px 0 0;
}
/* Barres du graphique (design/cinema/DESIGN.md §5) : utilisation mise en
   avant en `primary`, température en `bar2`. */
.cpu__bar--usage {
  background: rgb(var(--v-theme-primary));
}
.cpu__bar--temp {
  background: rgb(var(--v-theme-bar-2));
}
.cpu__index {
  position: absolute;
  bottom: -16px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-micro);
}
.cpu__legend {
  display: flex;
  gap: 16px;
  margin-top: 6px;
}
.cpu__key {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-inline-end: 6px;
  border-radius: 2px;
  vertical-align: middle;
}
</style>
