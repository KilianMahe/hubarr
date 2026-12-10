<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Statut des services (lot 9.2) : une ligne par service surveillé que le
// compte peut lire (relevés du sondeur de fond, lot 3) avec sa pastille et sa
// disponibilité sur 24 h ; lien vers la page Monitoring pour les admins.
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRefreshInterval } from '../../../app/live';
import StatusDot from '../../../components/ds/StatusDot.vue';
import { useSessionStore } from '../../../app/stores/session';
import {
  MONITORING_REFRESH_MS,
  formatUptime,
  statusColor,
  statusKey,
} from '../../monitoring/monitoring-api';
import { dashboardApi } from '../dashboard-api';
import { vFit } from '../../../app/fit';
import DashCard from './DashCard.vue';

const { t, locale } = useI18n();
const session = useSessionStore();
const query = useQuery({
  queryKey: ['dashboard', 'status'],
  queryFn: ({ signal }) => dashboardApi.status(signal),
  refetchInterval: useRefreshInterval('monitoring', MONITORING_REFRESH_MS),
  retry: false,
});
const services = computed(() => query.data.value?.services ?? []);
const upCount = computed(() => services.value.filter((s) => s.status === 'up').length);
</script>

<template>
  <DashCard
    :title="t('dashboard.status.title')"
    :to="session.isAdmin ? { name: 'monitoring' } : undefined"
    :link-label="t('dashboard.status.cta')"
    :loading="query.isPending.value"
    data-test="card-status"
  >
    <p
      v-if="query.data.value && services.length === 0"
      class="dash-card__empty text-body-medium text-muted"
    >
      {{ t('dashboard.status.empty') }}
    </p>
    <template v-else-if="services.length > 0">
      <p class="text-body-medium mb-2" data-test="status-summary">
        {{ t('dashboard.health.summary', { up: upCount, total: services.length }) }}
      </p>
      <ul v-fit.floor class="status-list">
        <li v-for="service in services" :key="service.key" data-test="status-row">
          <StatusDot
            :label="service.name"
            :color="statusColor(service.status)"
            :title="t(statusKey(service.status))"
            class="text-body-medium flex-grow-1"
          />
          <span class="d-sr-only">{{ t(statusKey(service.status)) }}</span>
          <span class="text-body-small text-muted num" :title="t('dashboard.status.uptime_day')">{{
            formatUptime(service.uptimeDay, locale)
          }}</span>
        </li>
      </ul>
    </template>
  </DashCard>
</template>

<style scoped>
.status-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.status-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 32px;
}
</style>
