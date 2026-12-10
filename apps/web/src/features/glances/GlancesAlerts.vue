<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Alertes » de la page Glances : seuils dépassés tels que Glances
// les suit (processeur, charge, mémoire, volumes, capteurs…). En cours : le
// dernier changement de chaque mesure, s'il n'est pas revenu à la normale.
// Historique : les changements de niveau gardés par Glances (200 au plus),
// du plus récent au plus ancien, avec les processus les plus gourmands au
// moment de l'alerte. Relu tant que l'onglet est ouvert.
import type { GlancesAlert } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import StatusDot from '../../components/ds/StatusDot.vue';
import { alertTone, alertUnit, useGlancesAlerts } from './glances-api';

const i18n = useI18n();
const { t, n } = i18n;
const format = useFormat();

const alerts = useGlancesAlerts(true);
const data = computed(() => alerts.data.value);

function metricText(alert: GlancesAlert): string {
  const key = `glances.alerts.metric.${alert.plugin}_${alert.field}`;
  const label = i18n.te(key)
    ? t(key)
    : t('glances.alerts.metric.other', { plugin: alert.plugin, field: alert.field });
  return alert.key === null ? label : `${label} · ${alert.key}`;
}
function valueText(alert: GlancesAlert): string {
  if (alert.value === null) return '—';
  const unit = alertUnit(alert);
  const value = n(alert.value, { maximumFractionDigits: unit === null ? 2 : 1 });
  return unit === null ? value : `${value} ${unit}`;
}
const levelText = (level: GlancesAlert['level']) => t(`glances.alerts.level.${level}`);
/** Changement de niveau (« Avertissement → OK »), ou le seul niveau connu. */
const changeText = (alert: GlancesAlert) =>
  alert.previousLevel === null
    ? levelText(alert.level)
    : t('glances.alerts.change', {
        from: levelText(alert.previousLevel),
        to: levelText(alert.level),
      });
</script>

<template>
  <section class="alerts" :aria-label="t('glances.tabs.alerts')" data-test="glances-alerts">
    <v-progress-linear v-if="alerts.isPending.value" indeterminate color="primary" />
    <v-alert
      v-else-if="data?.error"
      type="warning"
      variant="tonal"
      :title="t('glances.error.title')"
      data-test="glances-alerts-error"
      >{{ t(`glances.error.${data.error}`) }}</v-alert
    >
    <template v-else-if="data">
      <h2 class="hb-section-title mb-3">{{ t('glances.alerts.active') }}</h2>
      <p
        v-if="data.active.length === 0"
        class="text-body-medium text-muted pb-4"
        data-test="glances-alerts-none"
      >
        {{ t('glances.alerts.none') }}
      </p>
      <div v-else class="alerts__active mb-6" data-test="glances-alerts-active">
        <v-card
          v-for="alert in data.active"
          :key="`${alert.plugin}:${alert.key ?? ''}:${alert.field}`"
          class="alert-card"
          :data-alert="`${alert.plugin}.${alert.field}`"
        >
          <div class="alert-card__head">
            <span class="text-title-small text-truncate">{{ metricText(alert) }}</span>
            <StatusDot
              class="text-body-small ms-auto"
              :color="alertTone(alert.level)"
              :label="levelText(alert.level)"
            />
          </div>
          <p class="text-body-small text-muted mb-0">
            <span class="num">{{ valueText(alert) }}</span> ·
            {{ t('glances.alerts.since', { at: format.dayTime(alert.at) }) }}
          </p>
          <p v-if="alert.top.length > 0" class="text-body-small text-muted mb-0 text-truncate">
            {{ t('glances.alerts.top', { names: alert.top.join(', ') }) }}
          </p>
        </v-card>
      </div>

      <h2 class="hb-section-title mb-3">{{ t('glances.alerts.history') }}</h2>
      <p
        v-if="data.events.length === 0"
        class="text-body-medium text-muted py-4"
        data-test="glances-alerts-empty"
      >
        {{ t('glances.alerts.empty') }}
      </p>
      <v-card v-else class="hb-table-card">
        <v-list lines="two" class="py-0" data-test="glances-alerts-events">
          <v-list-item
            v-for="(alert, index) in data.events"
            :key="`${alert.at}:${String(index)}`"
            :data-alert="`${alert.plugin}.${alert.field}`"
          >
            <v-list-item-title class="alerts__event-title">
              <span class="text-truncate">{{ metricText(alert) }}</span>
              <span class="num text-muted ms-auto text-no-wrap">{{ valueText(alert) }}</span>
            </v-list-item-title>
            <v-list-item-subtitle class="alerts__event-meta">
              <StatusDot :color="alertTone(alert.level)" :label="changeText(alert)" />
              <span>· {{ format.dayTime(alert.at) }}</span>
              <span v-if="alert.top.length > 0" class="text-truncate">
                · {{ t('glances.alerts.top', { names: alert.top.join(', ') }) }}
              </span>
            </v-list-item-subtitle>
          </v-list-item>
        </v-list>
      </v-card>
    </template>
  </section>
</template>

<style scoped>
.alerts__active {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.alert-card {
  padding: 16px;
}
.alert-card__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  margin-bottom: 4px;
}
.alerts__event-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
}
.alerts__event-title {
  display: flex;
  gap: 12px;
  min-width: 0;
}
@media (min-width: 960px) {
  .alerts__active {
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 16px;
  }
}
</style>
