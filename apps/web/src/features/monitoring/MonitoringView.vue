<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Monitoring (admins) : sondes de fond de chaque service et de chaque
// instance configurés. En-tête (actualiser, réglages), quatre indicateurs
// (services en ligne, disponibilité moyenne sur 24 h, latence moyenne, mises
// à jour disponibles), choix de la période (24 h, 7 j, 30 j) puis une carte
// par service avec sa frise de disponibilité ; la latence de la période
// s'ouvre dans une fenêtre. Puis la section Stockage (lot 38) : une carte par
// volume mesuré, avec sa saturation estimée.
import { MONITORING_RANGES, type MonitoredService, type MonitoringRange } from '@hubarr/shared';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { apiErrorText } from '../../app/api/error-text';
import { relativeTime } from '../../app/format';
import { SETTINGS_SERVICES_LOCATION } from '../../app/service-admin';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import StatTile from '../../components/ds/StatTile.vue';
import { msMonitorHeart, msRefresh, msTune } from '../../components/symbols';
import LatencyDialog from './LatencyDialog.vue';
import MonitoringCard from './MonitoringCard.vue';
import StorageCard from './StorageCard.vue';
import {
  formatUptime,
  useMonitoring,
  useMonitoringHistory,
  useMonitoringRefresh,
  useStorageForecast,
} from './monitoring-api';

const { t, locale } = useI18n();
const { smAndDown } = useDisplay();
const notify = useNotifyStore();
// Horloge des temps relatifs (« il y a 2 min »), avancée toutes les 30 s.
const now = ref(Date.now());
let clock: number | undefined;
onMounted(() => {
  clock = window.setInterval(() => {
    now.value = Date.now();
  }, 30_000);
});
onBeforeUnmount(() => {
  window.clearInterval(clock);
});

const range = ref<MonitoringRange>('24h');
const monitoring = useMonitoring();
const historyQuery = useMonitoringHistory(range);
const refresh = useMonitoringRefresh();
const storage = useStorageForecast();
const latencyOf = ref<MonitoredService | null>(null);
const latencyOpen = computed({
  get: () => latencyOf.value !== null,
  set: (value: boolean) => {
    if (!value) latencyOf.value = null;
  },
});

const services = computed(() => monitoring.data.value?.services ?? []);
const rangeLabel = computed(() => t(`monitoring.range.${range.value}`));
const rangeOptions = computed(() =>
  MONITORING_RANGES.map((value) => ({
    value,
    label: t(`monitoring.range.${value}`),
    dataTest: `monitoring-range-${value}`,
  })),
);

const probed = computed(() => services.value.filter((row) => row.status !== null));
const online = computed(
  () =>
    probed.value.filter(
      (row) => row.status === 'up' || row.status === 'slow' || row.status === 'very_slow',
    ).length,
);
const average = (values: number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
const uptimeDay = computed(() =>
  average(
    services.value.map((row) => row.uptime.day).filter((value): value is number => value !== null),
  ),
);
const latency = computed(() => {
  const value = average(
    services.value.map((row) => row.latencyMs).filter((ms): ms is number => ms !== null),
  );
  return value === null ? null : Math.round(value);
});
const updates = computed(() => services.value.filter((row) => row.update !== null).length);

const subtitle = computed(() => {
  const checked = services.value
    .map((row) => (row.checkedAt === null ? 0 : Date.parse(row.checkedAt)))
    .reduce((max, at) => Math.max(max, at), 0);
  return checked === 0
    ? t('monitoring.subtitle_pending')
    : t('monitoring.subtitle', {
        when: relativeTime(checked, Math.max(now.value, checked), locale.value),
      });
});

async function runRefresh(): Promise<void> {
  try {
    await refresh.mutateAsync();
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
</script>

<template>
  <v-container fluid class="monitoring py-4" data-test="monitoring-view">
    <PageHeader :title="t('monitoring.title')" :subtitle="smAndDown ? null : subtitle">
      <v-btn
        :icon="smAndDown"
        :prepend-icon="smAndDown ? undefined : msRefresh"
        variant="tonal"
        :loading="refresh.isPending.value"
        :aria-label="t('common.action.refresh')"
        data-test="monitoring-refresh"
        @click="runRefresh"
      >
        <v-icon v-if="smAndDown" :icon="msRefresh" />
        <template v-else>{{ t('common.action.refresh') }}</template>
      </v-btn>
      <v-btn
        :icon="msTune"
        variant="text"
        :to="{ name: 'settings-monitoring' }"
        :aria-label="t('monitoring.settings.title')"
        :title="t('monitoring.settings.title')"
        data-test="monitoring-settings"
      />
    </PageHeader>

    <v-progress-linear v-if="monitoring.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="monitoring.isError.value"
      :title="t('error.generic.title')"
      :text="apiErrorText(monitoring.error.value, t, 'error.generic.message')"
    >
      <v-btn variant="tonal" @click="monitoring.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <EmptyState
      v-else-if="services.length === 0"
      :icon="msMonitorHeart"
      :title="t('monitoring.empty.title')"
      :text="t('monitoring.empty.text')"
    >
      <v-btn :to="SETTINGS_SERVICES_LOCATION" color="primary" variant="flat">{{
        t('monitoring.empty.action')
      }}</v-btn>
    </EmptyState>
    <template v-else>
      <div class="monitoring__stats" data-test="monitoring-stats">
        <StatTile
          :label="t('monitoring.stats.online')"
          :value="`${online}/${probed.length}`"
          :color="online < probed.length ? 'error' : 'success'"
        />
        <StatTile :label="t('monitoring.stats.uptime')" :value="formatUptime(uptimeDay, locale)" />
        <StatTile
          :label="t('monitoring.stats.latency')"
          :value="latency === null ? '—' : latency"
          :unit="latency === null ? undefined : 'ms'"
        />
        <StatTile
          :label="t('monitoring.stats.updates')"
          :value="updates"
          :color="updates > 0 ? 'primary' : undefined"
        />
      </div>

      <div class="monitoring__toolbar">
        <h2 class="text-title-medium">{{ t('monitoring.services') }}</h2>
        <SegmentedControl
          v-model="range"
          :options="rangeOptions"
          :aria-label="t('monitoring.range.label')"
          :block="smAndDown"
        />
      </div>

      <div class="monitoring__grid">
        <MonitoringCard
          v-for="service in services"
          :key="service.key"
          :service="service"
          :buckets="historyQuery.data.value?.series[service.key]"
          :start="historyQuery.data.value?.start"
          :bucket-minutes="historyQuery.data.value?.bucketMinutes"
          :range-label="rangeLabel"
          :now="now"
          @latency="latencyOf = service"
        />
      </div>

      <section
        v-if="storage.data.value"
        class="monitoring__storage"
        aria-labelledby="monitoring-storage-title"
        data-test="monitoring-storage"
      >
        <div class="monitoring__toolbar">
          <div>
            <h2 id="monitoring-storage-title" class="text-title-medium">
              {{ t('monitoring.storage.title') }}
            </h2>
            <p class="text-body-small text-muted mb-0">{{ t('monitoring.storage.subtitle') }}</p>
          </div>
        </div>
        <p
          v-if="storage.data.value.volumes.length === 0"
          class="text-body-medium text-muted"
          data-test="storage-empty"
        >
          {{ t('monitoring.storage.empty') }}
        </p>
        <div v-else class="monitoring__grid">
          <StorageCard
            v-for="volume in storage.data.value.volumes"
            :key="volume.key"
            :volume="volume"
            :start="storage.data.value.start"
            :alert-days="storage.data.value.alertDays"
          />
        </div>
      </section>
    </template>

    <LatencyDialog
      v-if="latencyOf && historyQuery.data.value"
      v-model="latencyOpen"
      :name="latencyOf.name"
      :range-label="rangeLabel"
      :buckets="historyQuery.data.value.series[latencyOf.key] ?? []"
      :start="historyQuery.data.value.start"
      :bucket-minutes="historyQuery.data.value.bucketMinutes"
    />
  </v-container>
</template>

<style scoped>
.monitoring__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}
.monitoring__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.monitoring__toolbar h2 {
  margin: 0;
}
.monitoring__storage {
  margin-top: 32px;
}
.monitoring__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}
@media (max-width: 959px) {
  .monitoring__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .monitoring__toolbar {
    flex-direction: column;
    align-items: stretch;
  }
  .monitoring__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
