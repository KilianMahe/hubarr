<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Disques lus par Glances (ticket #398) : débits de lecture et d'écriture de
// chaque disque entier (les partitions sont écartées par le serveur).
import type { GlancesDisk } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';

defineProps<{ disks: GlancesDisk[] }>();
const { t } = useI18n();
const format = useFormat();
const rate = (value: number | null) => (value === null ? '—' : format.speed(value));
</script>

<template>
  <v-card class="widget" data-test="glances-disks">
    <h2 class="widget__title">{{ t('glances.disks.title') }}</h2>
    <p v-if="disks.length === 0" class="text-body-small text-muted mb-0">
      {{ t('glances.disks.empty') }}
    </p>
    <ul v-else class="disks">
      <li v-for="disk in disks" :key="disk.name" :data-disk="disk.name">
        <span class="num">{{ disk.name }}</span>
        <span class="num text-body-small text-muted text-no-wrap">
          {{ t('glances.containers.read', { value: rate(disk.readRate) }) }} ·
          {{ t('glances.containers.write', { value: rate(disk.writeRate) }) }}
        </span>
      </li>
    </ul>
  </v-card>
</template>

<style scoped>
.disks {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.disks li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
</style>
