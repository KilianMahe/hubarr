<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Mises à jour disponibles (lot 9.2, admins) : services dont le sondeur de
// fond (lot 3) signale une version plus récente, avec la version installée,
// la nouvelle et, pour une release GitHub, ses notes de version.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { msOpenInNew } from '../../../components/symbols';
import { useMonitoring } from '../../monitoring/monitoring-api';
import { pendingUpdates } from '../dashboard-api';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const query = useMonitoring();
const updates = computed(() => pendingUpdates(query.data.value?.services ?? []));
</script>

<template>
  <DashCard
    :title="t('dashboard.updates.title')"
    :to="{ name: 'monitoring' }"
    :link-label="t('dashboard.status.cta')"
    :loading="query.isPending.value"
    data-test="card-updates"
  >
    <p
      v-if="query.data.value && updates.length === 0"
      class="dash-card__empty text-body-medium text-muted"
      data-test="updates-none"
    >
      {{ t('dashboard.updates.none') }}
    </p>
    <ul v-else class="updates-list">
      <li v-for="service in updates" :key="service.key" data-test="update-row">
        <span class="text-body-medium text-truncate flex-grow-1">{{ service.name }}</span>
        <span class="text-body-small text-muted mono">
          {{ service.version ?? '?' }} → {{ service.update?.version }}
        </span>
        <v-btn
          v-if="service.update?.url"
          :href="service.update.url"
          target="_blank"
          rel="noopener noreferrer"
          :icon="msOpenInNew"
          :aria-label="t('dashboard.updates.notes', { service: service.name })"
          :title="t('dashboard.updates.notes', { service: service.name })"
          variant="text"
          size="small"
        />
      </li>
    </ul>
  </DashCard>
</template>

<style scoped>
.updates-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.updates-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
}
</style>
