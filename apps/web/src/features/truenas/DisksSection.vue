<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Détail de chaque disque de TrueNAS : nom et type (HDD avec sa vitesse de
// rotation, SSD), modèle, numéro de série, taille, pool, température (point
// orange puis rouge au-delà des seuils du type de disque, valeur écrite),
// état dans son pool et erreurs. Tableau défilant sur grand écran, une carte
// par disque sur mobile. `canClear` (admin, API d'effacement configurée,
// #456) : un disque en erreur propose « Effacer les erreurs » (`clear`).
import type { TrueNasDiskDetail } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import StatusDot from '../../components/ds/StatusDot.vue';
import { msRestartAlt } from '../../components/symbols';
import { diskTemperatureTone, diskTone } from './truenas-api';

const props = withDefaults(
  defineProps<{ disks: TrueNasDiskDetail[]; canClear?: boolean; clearing?: boolean }>(),
  { canClear: false, clearing: false },
);
const emit = defineEmits<{ clear: [disk: TrueNasDiskDetail] }>();
const clearable = (disk: TrueNasDiskDetail) =>
  props.canClear && disk.pool !== null && (disk.errors ?? 0) > 0;
const i18n = useI18n();
const { t } = i18n;
const { smAndDown } = useDisplay();
const format = useFormat();

function typeText(disk: TrueNasDiskDetail): string {
  if (disk.type === null) return '—';
  return disk.rotationRate !== null && disk.rotationRate > 0
    ? t('truenas.disk.hdd_rpm', { type: disk.type, rpm: disk.rotationRate })
    : disk.type;
}
function statusText(status: string): string {
  const key = `truenas.pool.status.${status.toLowerCase()}`;
  return i18n.te(key) ? t(key) : status;
}
const temperatureText = (disk: TrueNasDiskDetail) =>
  disk.temperature === null ? '—' : `${String(Math.round(disk.temperature))} °C`;
</script>

<template>
  <section :aria-label="t('truenas.disks')" data-test="truenas-disks">
    <div v-if="smAndDown" class="disks-cards">
      <v-card v-for="disk in disks" :key="disk.name" class="disk-card" :data-disk="disk.name">
        <div class="disk-card__head">
          <span class="num text-title-small">{{ disk.name }}</span>
          <span class="text-body-small text-muted">{{ typeText(disk) }}</span>
          <StatusDot
            v-if="disk.status"
            class="text-body-small ms-auto"
            :color="diskTone(disk.status, disk.errors ?? 0)"
            :label="statusText(disk.status)"
          />
        </div>
        <dl class="disk-card__facts text-body-small">
          <dt class="text-muted">{{ t('truenas.disk.model') }}</dt>
          <dd>{{ disk.model ?? '—' }}</dd>
          <dt class="text-muted">{{ t('truenas.disk.serial') }}</dt>
          <dd class="num">{{ disk.serial ?? '—' }}</dd>
          <dt class="text-muted">{{ t('truenas.disk.size') }}</dt>
          <dd class="num">{{ disk.size === null ? '—' : format.bytes(disk.size) }}</dd>
          <dt class="text-muted">{{ t('truenas.disk.pool') }}</dt>
          <dd class="num">{{ disk.pool ?? t('truenas.disk.no_pool') }}</dd>
          <dt class="text-muted">{{ t('truenas.disk.temperature') }}</dt>
          <dd class="num">
            <span
              class="disk-dot"
              :style="{ background: `rgb(var(--v-theme-${diskTemperatureTone(disk)}))` }"
              aria-hidden="true"
            />{{ temperatureText(disk) }}
          </dd>
          <template v-if="disk.errors">
            <dt class="text-muted">{{ t('truenas.disk.errors') }}</dt>
            <dd class="text-warning">{{ t('truenas.pool.errors', { count: disk.errors }) }}</dd>
          </template>
        </dl>
        <v-btn
          v-if="clearable(disk)"
          class="mt-3"
          block
          variant="outlined"
          :prepend-icon="msRestartAlt"
          :disabled="clearing"
          data-test="truenas-disk-clear"
          @click="emit('clear', disk)"
          >{{ t('truenas.clear.action') }}</v-btn
        >
      </v-card>
    </div>
    <v-card v-else class="hb-table-card">
      <v-table>
        <thead>
          <tr>
            <th>{{ t('truenas.disk.name') }}</th>
            <th>{{ t('truenas.disk.model') }}</th>
            <th>{{ t('truenas.disk.serial') }}</th>
            <th class="text-end">{{ t('truenas.disk.size') }}</th>
            <th>{{ t('truenas.disk.pool') }}</th>
            <th class="text-end">{{ t('truenas.disk.temperature') }}</th>
            <th>{{ t('truenas.disk.state') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="disk in disks" :key="disk.name" :data-disk="disk.name">
            <td>
              <span class="num">{{ disk.name }}</span>
              <span class="text-body-small text-muted ms-2">{{ typeText(disk) }}</span>
            </td>
            <td>{{ disk.model ?? '—' }}</td>
            <td class="num">{{ disk.serial ?? '—' }}</td>
            <td class="num text-end">{{ disk.size === null ? '—' : format.bytes(disk.size) }}</td>
            <td class="num">{{ disk.pool ?? '—' }}</td>
            <td class="num text-end" data-test="disk-temperature">
              <span
                class="disk-dot"
                :style="{ background: `rgb(var(--v-theme-${diskTemperatureTone(disk)}))` }"
                aria-hidden="true"
              />{{ temperatureText(disk) }}
            </td>
            <td>
              <span class="d-inline-flex align-center ga-2">
                <StatusDot
                  v-if="disk.status"
                  class="text-body-small"
                  :color="diskTone(disk.status, disk.errors ?? 0)"
                  :label="statusText(disk.status)"
                />
                <span v-else class="text-body-small text-muted">{{
                  t('truenas.disk.no_pool')
                }}</span>
                <span v-if="disk.errors" class="text-body-small text-warning">{{
                  t('truenas.pool.errors', { count: disk.errors })
                }}</span>
                <v-btn
                  v-if="clearable(disk)"
                  :icon="msRestartAlt"
                  size="small"
                  variant="text"
                  density="comfortable"
                  :disabled="clearing"
                  :aria-label="t('truenas.clear.action_disk', { disk: disk.name })"
                  :title="t('truenas.clear.action_disk', { disk: disk.name })"
                  data-test="truenas-disk-clear"
                  @click="emit('clear', disk)"
                />
              </span>
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card>
  </section>
</template>

<style scoped>
.disks-cards {
  display: grid;
  gap: 12px;
}
.disk-card {
  padding: 16px;
}
.disk-card__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}
.disk-card__facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 12px;
  margin: 0;
}
.disk-card__facts dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.disk-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-inline-end: 6px;
  border-radius: 50%;
  vertical-align: middle;
}
</style>
