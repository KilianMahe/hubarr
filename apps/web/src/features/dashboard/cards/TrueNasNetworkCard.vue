<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Réseau TrueNAS (lot 9.2) : l'interface principale avec le design de la page
// TrueNAS — nom et état du lien, adresse en grand, débits entrant et sortant,
// courbe de la dernière heure qui prend la hauteur du widget. Interface
// principale : la première non masquée dont le lien est actif, sinon la
// première non masquée. Même lecture que la page (relue toutes les 10 s).
// Case trop basse : la courbe, puis les débits, sont masqués (`v-fit`).
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import StatusDot from '../../../components/ds/StatusDot.vue';
import NetworkInterfaceDetails from '../../truenas/NetworkInterfaceDetails.vue';
import { useTrueNasOverview } from '../../truenas/truenas-api';
import { primaryInterface } from '../dashboard-api';
import { vFit } from '../../../app/fit';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const query = useTrueNasOverview();
const data = computed(() => query.data.value);
const iface = computed(() => primaryInterface(data.value?.interfaces ?? []));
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
    <template #append>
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
