<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Volumes montés dans le conteneur de Hubarr (`/data` d'abord), un par
// système de fichiers : part utilisée, colorée à l'approche du seuil.
import type { HostFilesystem } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import { filesystemPercent, filesystemTone } from './host-api';

defineProps<{ filesystems: HostFilesystem[]; threshold: number }>();
const { t } = useI18n();
const format = useFormat();
</script>

<template>
  <v-card class="widget" data-test="host-volumes">
    <h2 class="widget__title">{{ t('host.volumes.title') }}</h2>
    <p v-if="filesystems.length === 0" class="text-body-small text-muted mb-0">
      {{ t('host.volumes.empty') }}
    </p>
    <ul v-else class="volumes">
      <li v-for="fs in filesystems" :key="fs.mount" :data-volume="fs.mount">
        <div class="volumes__head">
          <span class="num text-truncate">{{ fs.mount }}</span>
          <span class="text-body-small text-muted">{{ fs.type }}</span>
        </div>
        <ProgressRow
          :value="filesystemPercent(fs)"
          :color="filesystemTone(filesystemPercent(fs), threshold)"
        >
          <span class="num">{{
            t('host.used_of', { used: format.bytes(fs.used), total: format.bytes(fs.total) })
          }}</span>
          <span class="num">{{ t('host.volumes.free', { free: format.bytes(fs.free) }) }}</span>
        </ProgressRow>
      </li>
    </ul>
  </v-card>
</template>

<style scoped>
.volumes {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.volumes__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  margin-bottom: 4px;
}
</style>
