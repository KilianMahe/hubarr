<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Températures exposées par l'hôte (`/sys/class/hwmon`, à défaut les zones
// thermiques) : libellé, valeur, point coloré selon les seuils du capteur
// (à défaut, le seuil des notifications).
import type { HostSensor } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { temperatureTone } from './host-api';

defineProps<{ sensors: HostSensor[]; threshold: number }>();
const { t } = useI18n();
</script>

<template>
  <v-card class="widget" data-test="host-sensors">
    <h2 class="widget__title">{{ t('host.sensors.title') }}</h2>
    <ul class="sensors">
      <li v-for="sensor in sensors" :key="sensor.label" :data-sensor="sensor.label">
        <span class="sensors__label text-body-small">{{ sensor.label }}</span>
        <span class="num text-no-wrap">
          <span
            class="sensors__dot"
            :style="{
              background: `rgb(var(--v-theme-${temperatureTone(sensor.value, sensor, threshold)}))`,
            }"
            aria-hidden="true"
          />{{ t('host.sensors.value', { value: sensor.value }) }}
        </span>
      </li>
    </ul>
  </v-card>
</template>

<style scoped>
.sensors {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.sensors li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}
.sensors__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sensors__dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-inline-end: 6px;
  border-radius: 50%;
}
</style>
