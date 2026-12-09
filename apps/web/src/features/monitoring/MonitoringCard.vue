<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un service ou d'une instance (page Monitoring) : repère et nom,
// statut (point + libellé), latence actuelle, version installée et badge de
// mise à jour (lien vers les notes de version GitHub), disponibilité sur
// 24 h / 7 j / 30 j (jauges `role="meter"`), frise de la période choisie ; bouton « Latence » qui
// ouvre la courbe de la période.
import type { MonitoredService, MonitoringBucket } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { relativeTime } from '../../app/format';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import { msArrowUpward, msOpenInNew, msSpeed } from '../../components/symbols';
import AvailabilityStrip from './AvailabilityStrip.vue';
import { formatUptime, statusColor, statusKey } from './monitoring-api';

const props = defineProps<{
  service: MonitoredService;
  buckets: MonitoringBucket[] | undefined;
  start: string | undefined;
  bucketMinutes: number | undefined;
  rangeLabel: string;
  now: number;
}>();
defineEmits<{ latency: [] }>();
const { t, locale } = useI18n();

const uptimes = computed(() => [
  { key: 'day', label: t('monitoring.uptime.day'), value: props.service.uptime.day },
  { key: 'week', label: t('monitoring.uptime.week'), value: props.service.uptime.week },
  { key: 'month', label: t('monitoring.uptime.month'), value: props.service.uptime.month },
]);
const down = computed(() =>
  props.service.downSince === null
    ? null
    : t('monitoring.down_since', {
        since: relativeTime(Date.parse(props.service.downSince), props.now, locale.value),
      }),
);
const update = computed(() => props.service.update);
/** Attributs de jauge (`role="meter"`) d'une disponibilité, aucun sans échantillon. */
function uptimeMeter(period: string, value: number | null) {
  if (value === null) return {};
  return {
    role: 'meter',
    'aria-label': t('monitoring.uptime.meter', { period }),
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': Math.floor(value * 10_000) / 100,
    'aria-valuetext': formatUptime(value, locale.value),
  };
}
</script>

<template>
  <v-card class="monitor-card" :data-monitor="service.key">
    <div class="monitor-card__head">
      <ServiceDot :service="service.service" />
      <h3 class="monitor-card__name text-truncate">{{ service.name }}</h3>
      <StatusDot
        class="text-body-small ms-auto"
        :color="statusColor(service.status)"
        :label="t(statusKey(service.status))"
        data-test="monitor-status"
      />
    </div>

    <dl class="monitor-card__facts text-body-small">
      <div>
        <dt class="text-muted">{{ t('monitoring.latency') }}</dt>
        <dd class="num" data-test="monitor-latency">
          {{
            service.latencyMs === null ? '—' : t('monitoring.latency_ms', { ms: service.latencyMs })
          }}
        </dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('monitoring.version') }}</dt>
        <dd class="num text-truncate" data-test="monitor-version">{{ service.version ?? '—' }}</dd>
      </div>
    </dl>

    <div v-if="update" class="monitor-card__update text-body-small" data-test="monitor-update">
      <v-icon :icon="msArrowUpward" size="16" color="primary" />
      <span>{{ t('monitoring.update.available', { version: update.version }) }}</span>
      <a
        v-if="update.url"
        :href="update.url"
        target="_blank"
        rel="noopener"
        class="monitor-card__notes"
        >{{ t('monitoring.update.notes') }}<v-icon :icon="msOpenInNew" size="14" class="ms-1"
      /></a>
    </div>

    <div class="monitor-card__uptime" data-test="monitor-uptime">
      <!-- Jauge accessible (schéma « meter » de Base UI) : valeur annoncée, pas une progression. -->
      <div
        v-for="item in uptimes"
        :key="item.key"
        class="monitor-card__uptime-item"
        v-bind="uptimeMeter(item.label, item.value)"
      >
        <span class="text-label-small text-muted">{{ item.label }}</span>
        <span class="num text-body-medium">{{ formatUptime(item.value, locale) }}</span>
        <span class="monitor-card__gauge" aria-hidden="true">
          <span
            v-if="item.value !== null"
            class="monitor-card__gauge-fill"
            :style="{ width: `${Math.max(0, Math.min(1, item.value)) * 100}%` }"
          />
        </span>
      </div>
    </div>

    <AvailabilityStrip
      v-if="buckets && start && bucketMinutes"
      :buckets="buckets"
      :start="start"
      :bucket-minutes="bucketMinutes"
      :name="t('monitoring.strip.label', { service: service.name, range: rangeLabel })"
    />
    <p v-else class="text-body-small text-muted mb-0">{{ t('monitoring.strip.empty') }}</p>

    <div class="monitor-card__foot">
      <span v-if="down" class="text-body-small text-error" data-test="monitor-down">{{
        down
      }}</span>
      <v-btn
        class="ms-auto"
        size="small"
        variant="text"
        :prepend-icon="msSpeed"
        :disabled="!buckets"
        data-test="monitor-latency-open"
        @click="$emit('latency')"
        >{{ t('monitoring.latency') }}</v-btn
      >
    </div>
  </v-card>
</template>

<style scoped>
.monitor-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}
.monitor-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
/* Nom du service : Sora 16 600, comme les titres des cartes de l'Accueil. */
.monitor-card__name {
  margin: 0;
  min-width: 0;
  font-family: var(--hb-font-heading);
  font-size: 16px;
  font-weight: 600;
}
.monitor-card__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}
.monitor-card__facts dd {
  margin: 0;
}
.monitor-card__update {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.monitor-card__notes {
  display: inline-flex;
  align-items: center;
}
.monitor-card__uptime {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.monitor-card__uptime-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
/* Jauge de disponibilité : rail `track`, remplissage `primary` (§5). */
.monitor-card__gauge {
  display: block;
  height: 4px;
  margin-top: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: rgb(var(--v-theme-track));
}
.monitor-card__gauge-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: rgb(var(--v-theme-primary));
}
.monitor-card__foot {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
}
</style>
