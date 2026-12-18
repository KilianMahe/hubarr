<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Activité des disques TrueNAS (#605) : débits de lecture et d'écriture
// cumulés de tous les disques du NAS, puis courbe de la dernière heure qui
// prend la hauteur du widget (lecture en aire, écriture en trait). Même
// lecture que la page TrueNAS (relue toutes les 10 s). Case trop basse : la
// courbe, puis les débits, sont masqués (`v-fit`). Case compacte (une rangée
// sur PC, S sur mobile) : les seuls débits.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { vFit } from '../../../app/fit';
import RateHistory from '../../truenas/RateHistory.vue';
import { useTrueNasOverview } from '../../truenas/truenas-api';
import { isCompact, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';
import RateTile from './RateTile.vue';

const { t } = useI18n();
const query = useTrueNasOverview();
const data = computed(() => query.data.value);
const io = computed(() => data.value?.diskIo ?? null);
const size = useWidgetSize();
const compact = computed(() => isCompact(size.value));

const rates = computed(() =>
  io.value
    ? [
        { key: 'read', arrow: '↓', label: t('truenas.disk_io.read'), value: io.value.readRate },
        { key: 'write', arrow: '↑', label: t('truenas.disk_io.write'), value: io.value.writeRate },
      ]
    : [],
);
const history = computed(() =>
  (io.value?.history ?? []).map((point) => ({
    at: point.at,
    primary: point.read,
    secondary: point.write,
  })),
);
</script>

<template>
  <DashCard
    :title="t('dashboard.truenas_disk_io.title')"
    :to="{ name: 'truenas' }"
    :link-label="t('dashboard.truenas.cta')"
    :loading="query.isPending.value"
    data-test="card-truenas-disk-io"
  >
    <p v-if="data && data.error !== null" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.truenas.unreachable') }}
    </p>
    <RateTile
      v-else-if="io && compact"
      :rates="rates"
      test-prefix="truenas-disk-io-tile"
      data-test="truenas-disk-io-tile"
    />
    <div v-else-if="io" v-fit class="disk-io" data-test="truenas-disk-io">
      <RateHistory
        :rates="rates"
        :history="history"
        :series-names="[t('truenas.disk_io.read'), t('truenas.disk_io.write')]"
        :chart-name="t('truenas.disk_io.chart')"
        test-prefix="disk-io"
        fill
      />
    </div>
  </DashCard>
</template>

<style scoped>
.disk-io {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}
</style>
