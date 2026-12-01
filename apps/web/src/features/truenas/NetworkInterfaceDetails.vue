<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Contenu d'une interface réseau TrueNAS, partagé par le widget de la page
// TrueNAS et celui de l'accueil : adresse IPv4 en grand, débits entrant et
// sortant actuels, courbe de la dernière heure (entrant en aire, sortant en
// trait). `fill` : la courbe prend la hauteur restante (widget de l'accueil).
import type { TrueNasOverview } from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import AreaChart from '../../components/AreaChart.vue';

const props = defineProps<{ iface: TrueNasOverview['interfaces'][number]; fill?: boolean }>();
const { t } = useI18n();
const format = useFormat();

/** Hauteur de la courbe seule ; légende et axe ajoutent environ 44 px. */
const CHART_HEIGHT = 90;
const CHART_EXTRA = 44;

const rate = (value: number | null) => (value === null ? '—' : format.speed(value));
const labels = computed(() => props.iface.history.map((point) => format.time(point.at) ?? ''));
const hasHistory = computed(() =>
  props.iface.history.some((point) => point.in !== null || point.out !== null),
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
  props.fill ? Math.max(CHART_HEIGHT, Math.floor(available.value - CHART_EXTRA)) : CHART_HEIGHT,
);
</script>

<template>
  <div class="network" :class="{ 'network--fill': fill }">
    <div class="network__address mono" data-test="interface-address">
      {{ iface.address ?? '—' }}
    </div>
    <dl class="network__rates text-body-small">
      <dt class="text-muted">{{ t('truenas.network.in') }}</dt>
      <dd class="mono" data-test="interface-in">{{ rate(iface.inRate) }}</dd>
      <dt class="text-muted">{{ t('truenas.network.out') }}</dt>
      <dd class="mono" data-test="interface-out">{{ rate(iface.outRate) }}</dd>
    </dl>
    <div ref="zone" class="network__chart">
      <AreaChart
        v-if="hasHistory"
        :values="iface.history.map((point) => point.in)"
        :secondary="iface.history.map((point) => point.out)"
        :series-names="[t('truenas.network.in'), t('truenas.network.out')]"
        :labels="labels"
        :height="chartHeight"
        :format="rate"
        :name="t('truenas.network.chart', { name: iface.name })"
      />
      <p v-else class="text-body-small text-muted mb-0">{{ t('truenas.network.collecting') }}</p>
    </div>
  </div>
</template>

<style scoped>
.network__address {
  margin: 4px 0 8px;
  font-size: 1.5rem;
  font-weight: 500;
}
.network__rates {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 2px 12px;
  margin: 0 0 12px;
}
.network__rates dd {
  margin: 0;
}
.network--fill {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}
/* Base nulle : la place mesurée ne dépend pas de la hauteur de la courbe. */
.network--fill .network__chart {
  flex: 1 1 0;
  /* Courbe de la page (90 px, légende et axe compris) au minimum : sur mobile,
     le widget n'a pas de hauteur imposée. */
  min-height: 134px;
}
</style>
