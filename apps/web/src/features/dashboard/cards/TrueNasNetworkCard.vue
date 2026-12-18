<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Réseau TrueNAS (lot 9.2) : l'interface principale avec le design de la page
// TrueNAS — nom et état du lien, adresse en grand, débits entrant et sortant,
// courbe de la dernière heure qui prend la hauteur du widget. Interface
// principale : la première non masquée dont le lien est actif, sinon la
// première non masquée. Même lecture que la page (relue toutes les 10 s).
// Case trop basse : la courbe, puis les débits, sont masqués (`v-fit`).
// Case compacte (une rangée sur PC, S sur mobile, ticket #588) : les seuls
// débits entrant et sortant, puis l'état du lien, sans adresse ni courbe.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import StatusDot from '../../../components/ds/StatusDot.vue';
import NetworkInterfaceDetails from '../../truenas/NetworkInterfaceDetails.vue';
import { useTrueNasOverview } from '../../truenas/truenas-api';
import { primaryInterface } from '../dashboard-api';
import { vFit } from '../../../app/fit';
import { isCompact, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const format = useFormat();
const query = useTrueNasOverview();
const data = computed(() => query.data.value);
const iface = computed(() => primaryInterface(data.value?.interfaces ?? []));
const size = useWidgetSize();
const compact = computed(() => isCompact(size.value));

/** Valeur et unité d'un débit (« 12,4 » et « Mo/s ») ; « — » sans relevé. */
function rateParts(value: number | null): { value: string; unit: string } {
  if (value === null) return { value: '—', unit: '' };
  const text = format.speed(value);
  const cut = text.lastIndexOf(' ');
  return cut < 0
    ? { value: text, unit: '' }
    : { value: text.slice(0, cut), unit: text.slice(cut + 1) };
}
const rates = computed(() =>
  iface.value
    ? [
        { key: 'in', arrow: '↓', label: t('truenas.network.in'), ...rateParts(iface.value.inRate) },
        {
          key: 'out',
          arrow: '↑',
          label: t('truenas.network.out'),
          ...rateParts(iface.value.outRate),
        },
      ]
    : [],
);
</script>

<template>
  <DashCard
    :title="
      iface
        ? t('dashboard.truenas_network.title_iface', { name: iface.name })
        : t('dashboard.truenas_network.title')
    "
    :to="{ name: 'truenas' }"
    :link-label="t('dashboard.truenas.cta')"
    :loading="query.isPending.value"
    data-test="card-truenas-network"
  >
    <template v-if="!compact" #append>
      <StatusDot
        v-if="iface && iface.linkUp !== null"
        class="text-body-small"
        :color="iface.linkUp ? 'success' : 'error'"
        :label="iface.linkUp ? t('truenas.network.up') : t('truenas.network.down')"
      />
    </template>
    <p v-if="data && data.error !== null" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.truenas.unreachable') }}
    </p>
    <p v-else-if="data && !iface" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.truenas_network.none') }}
    </p>
    <div
      v-else-if="iface && compact"
      class="network-tile"
      :data-interface="iface.name"
      data-test="truenas-network-tile"
    >
      <p
        v-for="rate in rates"
        :key="rate.key"
        class="network-tile__rate"
        :data-test="`truenas-network-tile-${rate.key}`"
      >
        <span class="network-tile__arrow" :title="rate.label" aria-hidden="true">{{
          rate.arrow
        }}</span>
        <span class="d-sr-only">{{ rate.label }}</span>
        <span class="hb-figure num">{{ rate.value }}</span>
        <span class="network-tile__unit">{{ rate.unit }}</span>
      </p>
      <StatusDot
        v-if="iface.linkUp !== null"
        class="text-body-small"
        :color="iface.linkUp ? 'success' : 'error'"
        :label="iface.linkUp ? t('truenas.network.up') : t('truenas.network.down')"
      />
    </div>
    <NetworkInterfaceDetails
      v-else-if="iface"
      v-fit
      :iface="iface"
      fill
      :data-interface="iface.name"
      data-test="truenas-network"
    />
  </DashCard>
</template>

<style scoped>
/* Case compacte : les deux débits l'un sous l'autre, posés en bas de la case
   comme les autres chiffres compacts. */
.network-tile {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  margin-top: auto;
}
.network-tile__rate {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin: 0;
  white-space: nowrap;
}
.network-tile__arrow,
.network-tile__unit {
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
  font-weight: 600;
}
</style>
