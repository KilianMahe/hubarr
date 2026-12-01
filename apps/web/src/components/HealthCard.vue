<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte Services du bas de la barre latérale (design/refonte/DESIGN.md §3) :
// nombre de services qui répondent, une barre d'un segment par service ou
// instance configuré (vert : répond, rouge : injoignable), message du premier
// incident. Un clic ouvre le détail par service ; un admin y trouve les liens
// vers la page Monitoring et vers Réglages > Services. En `compact` (barre repliée en rail), seuls le
// compte et une barre (verte, rouge au premier incident) restent visibles.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { healthRows, useServicesHealth } from '../app/health';
import { SETTINGS_SERVICES_LOCATION } from '../app/service-admin';
import { useSessionStore } from '../app/stores/session';
import StatusDot from './ds/StatusDot.vue';

defineProps<{ compact?: boolean }>();
const { t } = useI18n();
const session = useSessionStore();
const health = useServicesHealth();

const rows = computed(() => (health.data.value ? healthRows(health.data.value) : []));
const ok = computed(() => rows.value.filter((row) => row.state).length);
const incident = computed(() => rows.value.find((row) => !row.state) ?? null);
const message = computed(() => {
  if (health.data.value === undefined) return t('topbar.health.loading');
  if (rows.value.length === 0) return t('topbar.health.summary_no_service');
  return incident.value
    ? t('sidebar.health.incident', { name: incident.value.name })
    : t('sidebar.health.all_ok');
});
const label = computed(() =>
  rows.value.length > 0
    ? `${t('sidebar.health.title')} · ${t('sidebar.health.count', { ok: ok.value, total: rows.value.length })} · ${message.value}`
    : `${t('sidebar.health.title')} · ${message.value}`,
);
</script>

<template>
  <v-menu :location="compact ? 'end bottom' : 'top start'" :close-on-content-click="false">
    <template #activator="{ props }">
      <button
        v-if="compact"
        v-bind="props"
        type="button"
        class="health-card health-card--compact"
        :aria-label="label"
        :title="label"
        data-test="health-card"
      >
        <span class="mono text-muted" data-test="health-card-count">{{
          rows.length > 0 ? `${ok}/${rows.length}` : '–'
        }}</span>
        <span
          class="health-card__pill"
          :class="incident ? 'bg-error' : rows.length > 0 ? 'bg-success' : 'bg-surface-alt'"
          aria-hidden="true"
        />
      </button>
      <button
        v-else
        v-bind="props"
        type="button"
        class="health-card"
        :aria-label="label"
        data-test="health-card"
      >
        <span class="health-card__head">
          <span class="health-card__title">{{ t('sidebar.health.title') }}</span>
          <span v-if="rows.length > 0" class="mono text-muted" data-test="health-card-count"
            >{{ ok }}/{{ rows.length }}</span
          >
        </span>
        <span v-if="rows.length > 0" class="health-card__bar" aria-hidden="true">
          <span
            v-for="row in rows"
            :key="row.key"
            class="health-card__segment"
            :class="row.state ? 'bg-success' : 'bg-error'"
          />
        </span>
        <span
          class="health-card__message"
          :class="incident ? 'text-error' : 'text-muted'"
          data-test="health-card-message"
          >{{ message }}</span
        >
      </button>
    </template>
    <v-card min-width="260" max-width="320">
      <v-card-title class="text-title-medium pb-0">{{ t('topbar.health.title') }}</v-card-title>
      <v-list density="compact">
        <v-list-item v-for="row in rows" :key="row.key" :data-health-row="row.key">
          <v-list-item-title class="d-flex align-center justify-space-between ga-3">
            <span class="text-truncate">{{ row.name }}</span>
            <StatusDot
              class="text-body-small text-muted"
              :color="row.state ? 'success' : 'error'"
              :label="row.state ? t('topbar.health.status.ok') : t('topbar.health.status.down')"
            />
          </v-list-item-title>
        </v-list-item>
      </v-list>
      <v-card-actions v-if="session.isAdmin">
        <v-btn
          :to="{ name: 'monitoring' }"
          variant="text"
          color="primary"
          data-test="health-card-monitoring"
          >{{ t('sidebar.health.monitoring') }}</v-btn
        >
        <v-btn
          :to="SETTINGS_SERVICES_LOCATION"
          variant="text"
          color="primary"
          data-test="health-card-manage"
          >{{ t('sidebar.health.manage') }}</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-menu>
</template>

<style scoped>
.health-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  padding: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.health-card:hover {
  background: rgb(var(--v-theme-surface-alt));
}
.health-card:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.health-card--compact {
  align-items: stretch;
  gap: 6px;
  width: 44px;
  padding: 8px 6px;
  font-size: 0.6875rem;
  text-align: center;
}
.health-card__pill {
  flex: 0 0 4px;
  border-radius: 2px;
}
.health-card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  font-size: 0.8125rem;
}
.health-card__title {
  font-weight: 600;
}
.health-card__bar {
  display: flex;
  gap: 2px;
  height: 4px;
}
.health-card__segment {
  flex: 1 1 0;
  border-radius: 2px;
}
.health-card__message {
  overflow: hidden;
  font-size: 0.75rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
