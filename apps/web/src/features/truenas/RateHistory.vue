<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Débits actuels et courbe de la dernière heure, partagés par les interfaces
// réseau (page TrueNAS et widget de l'accueil) et l'activité des disques
// (widget de l'accueil) : une liste « libellé : débit », puis la courbe (série
// principale en aire, seconde en trait). Deux racines, enfants directs du
// conteneur parent : `v-fit` y masque la courbe, puis les débits, quand la case
// est trop basse. `fill` : la courbe prend la hauteur restante du parent
// (colonne flex, widgets de l'accueil).
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import AreaChart from '../../components/AreaChart.vue';

export interface RateHistoryPoint {
  at: string;
  primary: number | null;
  secondary: number | null;
}

const props = defineProps<{
  /** Débits actuels (octets/s) ; `data-test` : `<testPrefix>-<key>`, courbe `<testPrefix>-chart`. */
  rates: { key: string; label: string; value: number | null }[];
  history: RateHistoryPoint[];
  /** Noms des deux séries de la courbe (légende). */
  seriesNames: [string, string];
  /** Nom accessible de la courbe. */
  chartName: string;
  testPrefix: string;
  fill?: boolean;
}>();
const { t } = useI18n();
const format = useFormat();

/** Hauteur de la courbe seule ; légende et axe ajoutent environ 44 px. */
const CHART_HEIGHT = 90;
const CHART_EXTRA = 44;
/**
 * Mode `fill` : hauteur minimale de la courbe seule. Plus basse que celle de
 * la page, pour que la courbe tienne dans le widget réseau en L sur mobile
 * (adresse, débits et courbe dans 223 px environ, ticket #607).
 */
const FILL_MIN_HEIGHT = 80;
/** Hauteur minimale de la zone de la courbe en mode `fill` (légende et axe compris). */
const fillMinHeight = `${FILL_MIN_HEIGHT + CHART_EXTRA}px`;

const rate = (value: number | null) => (value === null ? '—' : format.speed(value));
const labels = computed(() => props.history.map((point) => format.time(point.at) ?? ''));
const hasHistory = computed(() =>
  props.history.some((point) => point.primary !== null || point.secondary !== null),
);

// Mode `fill` : hauteur de la courbe tirée de la place mesurée.
const zone = ref<HTMLElement | null>(null);
const available = ref(0);
const observer =
  typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver(([entry]) => {
        if (entry) available.value = entry.contentRect.height;
      });
watch(zone, (element, previous) => {
  if (previous) observer?.unobserve(previous);
  if (element && props.fill) observer?.observe(element);
});
onBeforeUnmount(() => observer?.disconnect());
const chartHeight = computed(() =>
  props.fill ? Math.max(FILL_MIN_HEIGHT, Math.floor(available.value - CHART_EXTRA)) : CHART_HEIGHT,
);
</script>

<template>
  <dl class="rate-history__rates text-body-small">
    <template v-for="item in rates" :key="item.key">
      <dt class="text-muted">{{ item.label }}</dt>
      <dd class="num" :data-test="`${testPrefix}-${item.key}`">{{ rate(item.value) }}</dd>
    </template>
  </dl>
  <div
    ref="zone"
    class="rate-history__chart"
    :class="{ 'rate-history__chart--fill': fill }"
    :data-test="`${testPrefix}-chart`"
  >
    <AreaChart
      v-if="hasHistory"
      :values="history.map((point) => point.primary)"
      :secondary="history.map((point) => point.secondary)"
      :series-names="seriesNames"
      :labels="labels"
      :height="chartHeight"
      :format="rate"
      :name="chartName"
    />
    <p v-else class="text-body-small text-muted mb-0">{{ t('truenas.network.collecting') }}</p>
  </div>
</template>

<style scoped>
.rate-history__rates {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 2px 12px;
  margin: 0 0 12px;
}
.rate-history__rates dd {
  margin: 0;
}
/* Base nulle : la place mesurée ne dépend pas de la hauteur de la courbe. */
.rate-history__chart--fill {
  flex: 1 1 0;
  /* Courbe minimale (légende et axe compris) : en deçà, `v-fit` la masque
     plutôt que de la couper. */
  min-height: v-bind(fillMinHeight);
}
</style>
