<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Cartes graphiques lues par Glances (ticket #398) : charge, mémoire et
// température de chacune. Affiché seulement si Glances en expose.
import type { GlancesGpu } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import { meterTone } from '../truenas/truenas-api';

defineProps<{ gpus: GlancesGpu[] }>();
const { t } = useI18n();
</script>

<template>
  <v-card class="widget" data-test="glances-gpus">
    <h2 class="widget__title">{{ t('glances.gpu.title') }}</h2>
    <ul class="gpus">
      <li v-for="gpu in gpus" :key="gpu.id" :data-gpu="gpu.id">
        <div class="gpus__head">
          <span class="text-truncate">{{ gpu.name }}</span>
          <span v-if="gpu.temperature !== null" class="num text-body-small text-muted">
            {{ t('host.sensors.value', { value: gpu.temperature }) }}
          </span>
        </div>
        <ProgressRow
          v-if="gpu.processor !== null"
          :value="gpu.processor"
          :color="meterTone(gpu.processor)"
        >
          <span>{{ t('glances.gpu.processor') }}</span>
        </ProgressRow>
        <ProgressRow
          v-if="gpu.memory !== null"
          class="mt-2"
          :value="gpu.memory"
          :color="meterTone(gpu.memory)"
        >
          <span>{{ t('glances.gpu.memory') }}</span>
        </ProgressRow>
      </li>
    </ul>
  </v-card>
</template>

<style scoped>
.gpus {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.gpus__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  margin-bottom: 4px;
}
</style>
