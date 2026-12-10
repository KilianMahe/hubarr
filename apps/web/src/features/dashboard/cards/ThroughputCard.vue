<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Débit en direct (lot 9.3) : débits descendant et montant cumulés des
// clients de téléchargement lisibles par le compte, courbe des 5 dernières
// minutes (relevés gardés en mémoire de l'onglet), détail par client et état
// du VPN Gluetun (IP publique, lieu, port transféré). Relu toutes les 10 s.
// Case d'une rangée (design/cinema/DESIGN.md §4, `useWidgetSize` ; S et M sur
// mobile) : histogramme des 7 derniers relevés descendants et débit
// descendant total en Sora 22, suivi du débit montant sauf en S sur mobile
// (ticket #376) ; le détail (clients, VPN, courbe) revient dès
// que la case grandit, autant qu'elle en contient (`v-fit`).
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import { serviceLabel } from '../../../app/services';
import { useSessionStore } from '../../../app/stores/session';
import AreaChart from '../../../components/AreaChart.vue';
import ServiceDot from '../../../components/ds/ServiceDot.vue';
import SpeedIndicator from '../../../components/ds/SpeedIndicator.vue';
import StatusDot from '../../../components/ds/StatusDot.vue';
import {
  pushSample,
  throughputTotals,
  vpnConnected,
  type ThroughputSample,
} from '../dashboard-api';
import MiniBars from '../../../components/ds/MiniBars.vue';
import { vFit } from '../../../app/fit';
import { useThroughputQuery } from '../live-widgets';
import { isMobileSmall, isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const format = useFormat();
const session = useSessionStore();
const query = useThroughputQuery();
const data = computed(() => query.data.value);
const totals = computed(() => throughputTotals(data.value?.clients ?? []));

// Courbe : un point par relevé reçu (la courbe repart à zéro au rechargement).
const history = ref<ThroughputSample[]>([]);
watch(
  () => query.dataUpdatedAt.value,
  (at) => {
    if (!data.value || data.value.clients.length === 0 || at === 0) return;
    history.value = pushSample(history.value, { at, ...totals.value });
  },
  { immediate: true },
);
const size = useWidgetSize();
const compact = computed(() => isOneRow(size.value));
/** Rendu compact assez large (tout sauf S sur mobile) : le débit montant suit. */
const showUp = computed(() => compact.value && !isMobileSmall(size.value));
const MINI_BARS = 7;
const recent = computed(() => history.value.slice(-MINI_BARS).map((point) => point.down));
/** Valeur et unité du débit descendant (« 21,8 » et « Mo/s »). */
const downParts = computed(() => {
  const text = format.speed(totals.value.down);
  const cut = text.lastIndexOf(' ');
  return cut < 0
    ? { value: text, unit: '' }
    : { value: text.slice(0, cut), unit: text.slice(cut + 1) };
});
const rate = (value: number | null) => (value === null ? '—' : format.speed(value));
const labels = computed(() => history.value.map((point) => format.time(point.at, true) ?? ''));

// Courbe à la hauteur restante du widget (90 px au moins, légende et axe en plus).
const CHART_MIN = 90;
const CHART_EXTRA = 44;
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
  if (element) observer?.observe(element);
});
onBeforeUnmount(() => observer?.disconnect());
const chartHeight = computed(() => Math.max(CHART_MIN, Math.floor(available.value - CHART_EXTRA)));

const vpn = computed(() => data.value?.vpn ?? null);
const vpnUp = computed(() => (vpn.value ? vpnConnected(vpn.value) : false));
const vpnFacts = computed(() => {
  const v = vpn.value;
  if (!v) return '';
  const place = [v.city, v.country].filter((part) => part).join(', ');
  return [
    v.publicIp,
    place || null,
    v.forwardedPort === null ? null : t('dashboard.throughput.vpn_port', { port: v.forwardedPort }),
  ]
    .filter((part) => part)
    .join(' · ');
});
</script>

<template>
  <DashCard
    :title="t('dashboard.throughput.title')"
    :to="session.isAdmin ? { name: 'downloads' } : undefined"
    :link-label="t('dashboard.throughput.cta')"
    :loading="query.isPending.value"
    data-test="card-throughput"
  >
    <p
      v-if="data && data.clients.length === 0 && !vpn"
      class="dash-card__empty text-body-medium text-muted"
    >
      {{ t('dashboard.throughput.none') }}
    </p>
    <div
      v-else-if="data && compact && data.clients.length > 0"
      class="throughput-mini"
      data-test="throughput-mini"
    >
      <MiniBars
        v-if="recent.length > 1"
        class="throughput-mini__bars"
        :values="recent"
        :label="t('dashboard.throughput.chart')"
      />
      <p class="throughput-mini__value ma-0" data-test="throughput-total">
        <span class="hb-figure num">{{ downParts.value }}</span>
        <span class="throughput-mini__unit">{{ downParts.unit }}</span>
        <span v-if="showUp" class="throughput-mini__up num" data-test="throughput-up"
          >↑ {{ format.speed(totals.up) }}</span
        >
      </p>
    </div>
    <div v-else-if="data" v-fit class="throughput">
      <template v-if="data.clients.length > 0">
        <div class="throughput__totals">
          <SpeedIndicator
            :down="totals.down"
            :up="totals.up"
            large
            class="num"
            data-test="throughput-total"
          />
          <span class="text-body-small text-muted">{{
            t('dashboard.throughput.active', { count: totals.active })
          }}</span>
        </div>
        <div ref="zone" class="throughput__chart">
          <AreaChart
            v-if="history.length > 1"
            :values="history.map((point) => point.down)"
            :secondary="history.map((point) => point.up)"
            :series-names="[t('dashboard.throughput.down'), t('dashboard.throughput.up')]"
            :labels="labels"
            :height="chartHeight"
            :format="rate"
            :name="t('dashboard.throughput.chart')"
          />
          <p v-else class="text-body-small text-muted mb-0">
            {{ t('dashboard.throughput.collecting') }}
          </p>
        </div>
        <ul v-fit.floor class="throughput__clients">
          <li
            v-for="client in data.clients"
            :key="client.id"
            :data-client="client.id"
            data-test="throughput-client"
          >
            <ServiceDot :service="client.id" />
            <span class="text-body-medium text-truncate flex-grow-1">{{
              serviceLabel(client.id)
            }}</span>
            <span v-if="!client.ok" class="text-body-small text-error">{{
              t('dashboard.throughput.unreachable')
            }}</span>
            <SpeedIndicator
              v-else
              :down="client.down"
              :up="client.id === 'sabnzbd' || client.id === 'nzbget' ? null : client.up"
              class="text-body-small num"
            />
          </li>
        </ul>
      </template>
      <section v-if="vpn" class="throughput__vpn" data-test="throughput-vpn">
        <div class="throughput__vpn-head">
          <h3 class="text-body-medium font-weight-medium ma-0">
            {{ t('dashboard.throughput.vpn') }}
          </h3>
          <StatusDot
            class="text-body-small"
            :color="vpnUp ? 'success' : 'error'"
            :label="vpnUp ? t('dashboard.throughput.vpn_up') : t('dashboard.throughput.vpn_down')"
            data-test="throughput-vpn-state"
          />
        </div>
        <p class="text-body-small text-muted num ma-0 mt-1" data-test="throughput-vpn-facts">
          {{ vpnFacts || '—' }}
        </p>
      </section>
    </div>
  </DashCard>
</template>

<style scoped>
/* Case compacte : barres de 34 px puis la valeur, en bas de la carte. */
.throughput-mini {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: flex-end;
  gap: 6px;
}
.throughput-mini__bars {
  height: 34px;
}
.throughput-mini__unit {
  margin-left: 4px;
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
.throughput-mini__up {
  margin-left: 12px;
  color: rgb(var(--v-theme-success));
  font-size: 13px;
  font-weight: 600;
}
.throughput {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}
/* Base nulle : la place mesurée ne dépend pas de la hauteur de la courbe ;
   sur mobile (hauteur libre), la courbe garde sa hauteur minimale. */
.throughput__chart {
  flex: 1 1 0;
  min-height: 134px;
}
.throughput__totals {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 12px;
}
.throughput__clients {
  list-style: none;
  margin: 0;
  padding: 0;
}
.throughput__clients li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 32px;
}
.throughput__vpn {
  padding-top: 12px;
  border-top: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.throughput__vpn-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
</style>
