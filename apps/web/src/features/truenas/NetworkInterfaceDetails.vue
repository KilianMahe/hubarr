<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Contenu d'une interface réseau TrueNAS, partagé par le widget de la page
// TrueNAS et celui de l'accueil : adresse IPv4 en grand, puis débits entrant
// et sortant actuels et courbe de la dernière heure (`RateHistory` : entrant
// en aire, sortant en trait). `fill` : la courbe prend la hauteur restante
// (widget de l'accueil).
import type { TrueNasOverview } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import RateHistory from './RateHistory.vue';

const props = defineProps<{ iface: TrueNasOverview['interfaces'][number]; fill?: boolean }>();
const { t } = useI18n();

const rates = computed(() => [
  { key: 'in', label: t('truenas.network.in'), value: props.iface.inRate },
  { key: 'out', label: t('truenas.network.out'), value: props.iface.outRate },
]);
const history = computed(() =>
  props.iface.history.map((point) => ({ at: point.at, primary: point.in, secondary: point.out })),
);
</script>

<template>
  <div class="network" :class="{ 'network--fill': fill }">
    <div class="network__address num" data-test="interface-address">
      {{ iface.address ?? '—' }}
    </div>
    <RateHistory
      :rates="rates"
      :history="history"
      :series-names="[t('truenas.network.in'), t('truenas.network.out')]"
      :chart-name="t('truenas.network.chart', { name: iface.name })"
      test-prefix="interface"
      :fill="fill"
    />
  </div>
</template>

<style scoped>
.network__address {
  margin: 4px 0 8px;
  font-size: 1.5rem;
  font-weight: 500;
}
.network--fill {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}
</style>
