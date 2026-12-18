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
import StatusDot from '../../../components/ds/StatusDot.vue';
import NetworkInterfaceDetails from '../../truenas/NetworkInterfaceDetails.vue';
import { useTrueNasOverview } from '../../truenas/truenas-api';
import { primaryInterface } from '../dashboard-api';
import { vFit } from '../../../app/fit';
import { isCompact, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';
import RateTile from './RateTile.vue';

const { t } = useI18n();
const query = useTrueNasOverview();
const data = computed(() => query.data.value);
const iface = computed(() => primaryInterface(data.value?.interfaces ?? []));
const size = useWidgetSize();
const compact = computed(() => isCompact(size.value));

const rates = computed(() =>
  iface.value
    ? [
        { key: 'in', arrow: '↓', label: t('truenas.network.in'), value: iface.value.inRate },
        { key: 'out', arrow: '↑', label: t('truenas.network.out'), value: iface.value.outRate },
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
    <RateTile
      v-else-if="iface && compact"
      :rates="rates"
      test-prefix="truenas-network-tile"
      :data-interface="iface.name"
      data-test="truenas-network-tile"
    >
      <StatusDot
        v-if="iface.linkUp !== null"
        class="text-body-small"
        :color="iface.linkUp ? 'success' : 'error'"
        :label="iface.linkUp ? t('truenas.network.up') : t('truenas.network.down')"
      />
    </RateTile>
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
