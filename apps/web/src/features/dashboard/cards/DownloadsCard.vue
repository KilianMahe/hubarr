<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Téléchargés par jour sur 30 jours (lot 13, admins) : total et moyenne,
// graphique en barres SVG (une barre par jour ; infobulle au survol, au clic
// ou à l'appui : date, volume, nombre de téléchargements et détail par
// client), clients qui n'ont pas répondu. Calculé d'après les éléments encore présents dans les
// clients : rien n'est stocké. Le graphique prend la hauteur que laisse la
// case (60 px au moins) ; la note finale cède la première faute de place.
import { SERVICE_SETTINGS } from '@hubarr/shared';
import { msBarChart } from '../../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import { useBarHover } from '../../../app/chart-hover';
import ChartTooltip from '../../../components/ChartTooltip.vue';
import { dashboardApi, downloadBars, longDay, shortDay } from '../dashboard-api';
import DashCard from './DashCard.vue';

const { t, locale } = useI18n();
const format = useFormat();
const query = useQuery({
  queryKey: ['dashboard', 'downloads'],
  queryFn: ({ signal }) => dashboardApi.downloads(signal),
  staleTime: 300_000,
  retry: false,
});
const data = computed(() => query.data.value);
const bars = computed(() => downloadBars(data.value?.days ?? []));
const failed = computed(() =>
  (data.value?.clients ?? [])
    .filter((c) => !c.ok)
    .map((c) => SERVICE_SETTINGS[c.id].label)
    .join(', '),
);
// Grille du graphique : 10 unités par jour, barre de 8 ; hauteur 100.
const BAR_STEP = 10;
const height = (ratio: number, bytes: number) => (bytes > 0 ? Math.max(ratio * 96, 1.5) : 0);

const plot = ref<HTMLElement | null>(null);
const hover = useBarHover(plot, () => bars.value.length);
const activeBar = computed(() =>
  hover.active.value === null ? undefined : bars.value[hover.active.value],
);
</script>

<template>
  <DashCard
    v-if="data?.available !== false"
    :title="t('dashboard.downloads.title')"
    :icon="msBarChart"
    :loading="query.isFetching.value && !data"
    data-test="card-downloads"
  >
    <template v-if="data">
      <div class="d-flex flex-wrap ga-6 mb-3">
        <div>
          <div class="text-label-medium text-muted">{{ t('dashboard.downloads.total') }}</div>
          <div class="text-title-large" data-test="downloads-total">
            {{ format.bytes(data.total) }}
          </div>
        </div>
        <div>
          <div class="text-label-medium text-muted">{{ t('dashboard.downloads.average') }}</div>
          <div class="text-title-large" data-test="downloads-average">
            {{ format.bytes(data.average) }}
          </div>
        </div>
      </div>
      <v-alert
        v-if="failed"
        type="warning"
        variant="tonal"
        density="compact"
        class="mb-3"
        data-test="downloads-failed"
        >{{ t('dashboard.downloads.failed', { clients: failed }) }}</v-alert
      >
      <div ref="plot" class="downloads-plot">
        <svg
          class="downloads-chart"
          :viewBox="`0 0 ${bars.length * BAR_STEP} 100`"
          preserveAspectRatio="none"
          role="img"
          tabindex="0"
          :aria-label="
            t('dashboard.downloads.chart_label', {
              total: format.bytes(data.total),
              days: bars.length,
            })
          "
          data-test="downloads-chart"
          v-on="hover.listeners"
        >
          <line x1="0" :x2="bars.length * BAR_STEP" y1="99.5" y2="99.5" class="downloads-axis" />
          <g
            v-for="(bar, i) in bars"
            :key="bar.day"
            class="downloads-day"
            :class="{ 'downloads-day--active': hover.active.value === i }"
          >
            <!-- Zone active sur toute la hauteur, même pour un jour vide. -->
            <rect :x="i * BAR_STEP" y="0" :width="BAR_STEP" height="100" class="downloads-hit" />
            <rect
              :x="i * BAR_STEP + 1"
              :y="100 - height(bar.ratio, bar.bytes)"
              :width="BAR_STEP - 2"
              :height="height(bar.ratio, bar.bytes)"
              rx="1"
              class="downloads-bar"
              data-test="downloads-bar"
            />
          </g>
        </svg>
        <ChartTooltip
          v-if="activeBar && hover.active.value !== null"
          :index="hover.active.value"
          :count="bars.length"
        >
          <div class="font-weight-medium text-capitalize-first">
            {{ longDay(activeBar.day, locale) }}
          </div>
          <div class="text-title-small" data-test="downloads-tip-size">
            {{ format.bytes(activeBar.bytes) }}
          </div>
          <div class="text-muted">
            {{ t('dashboard.downloads.tip_count', { count: activeBar.count }) }}
          </div>
          <div
            v-for="client in activeBar.clients"
            :key="client.id"
            class="text-muted"
            data-test="downloads-tip-client"
          >
            {{
              t('dashboard.downloads.tip_client', {
                client: SERVICE_SETTINGS[client.id].label,
                size: format.bytes(client.bytes),
                count: client.count,
              })
            }}
          </div>
        </ChartTooltip>
      </div>
      <div v-if="bars.length" class="d-flex text-body-small text-muted mt-1">
        <span>{{ shortDay(bars[0]?.day ?? '', locale) }}</span>
        <v-spacer />
        <span>{{ shortDay(bars.at(-1)?.day ?? '', locale) }}</span>
      </div>
      <p class="text-body-small text-muted mt-2 mb-0">{{ t('dashboard.downloads.hint') }}</p>
    </template>
  </DashCard>
</template>

<style scoped>
.downloads-plot {
  position: relative;
  flex: 1 1 0;
  min-height: 60px;
}
.downloads-chart {
  display: block;
  width: 100%;
  height: 100%;
  cursor: pointer;
  outline: none;
}
.downloads-chart:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
  border-radius: 4px;
}
.downloads-hit {
  fill: transparent;
}
.downloads-day--active .downloads-hit {
  fill: rgba(var(--v-theme-on-surface), 0.06);
}
.downloads-axis {
  stroke: rgba(var(--v-border-color), var(--v-border-opacity));
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.downloads-bar {
  fill: rgb(var(--v-theme-primary));
  opacity: 0.8;
}
.downloads-day--active .downloads-bar {
  opacity: 1;
}
.text-capitalize-first::first-letter {
  text-transform: uppercase;
}
</style>
