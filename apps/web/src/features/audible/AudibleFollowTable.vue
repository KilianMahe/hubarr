<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Vue tableau de la bibliothèque Audible (#532), comme celle des Séries :
// couverture, titre, type, auteurs, tomes sortis (barre et compte), prochain
// tome, état ; mode sélection de la modification en masse (#544).
import type { AudibleFollow } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import StatusChip from '../../components/ds/StatusChip.vue';
import { audibleImageUrl, releasedCount } from './audible-api';
import { followNext, followProgress, followStatus } from './library';

withDefaults(
  defineProps<{
    follows: AudibleFollow[];
    selectMode?: boolean;
    selected?: ReadonlySet<number>;
  }>(),
  { selectMode: false, selected: () => new Set<number>() },
);
const emit = defineEmits<{
  open: [id: number];
  select: [id: number, event: MouseEvent | KeyboardEvent];
}>();
const { t } = useI18n();
const format = useFormat();
</script>

<template>
  <v-card variant="flat" border>
    <v-table density="compact" class="audible-table" hover>
      <thead>
        <tr>
          <th v-if="selectMode" class="audible-table__check-col" />
          <th class="audible-table__thumb-col" />
          <th>{{ t('audible.table.title') }}</th>
          <th>{{ t('audible.table.kind') }}</th>
          <th>{{ t('audible.table.authors') }}</th>
          <th class="audible-table__progress-col">{{ t('audible.table.books') }}</th>
          <th>{{ t('audible.table.next') }}</th>
          <th>{{ t('audible.table.state') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="follow in follows"
          :key="follow.id"
          class="audible-table__row"
          :class="{ 'audible-table__row--selected': selectMode && selected.has(follow.id) }"
          data-test="audible-follow"
          @click="selectMode ? emit('select', follow.id, $event) : emit('open', follow.id)"
        >
          <td v-if="selectMode">
            <v-checkbox-btn
              :model-value="selected.has(follow.id)"
              color="service"
              :aria-label="follow.title"
              @click.stop="emit('select', follow.id, $event)"
            />
          </td>
          <td>
            <img
              v-if="follow.image"
              :src="audibleImageUrl(follow.image) ?? undefined"
              alt=""
              loading="lazy"
              class="audible-table__cover"
            />
            <div v-else class="audible-table__cover" />
          </td>
          <td class="font-weight-medium">
            <span v-if="selectMode">{{ follow.title }}</span>
            <a
              v-else
              href="#"
              class="audible-table__link"
              @click.prevent.stop="emit('open', follow.id)"
              >{{ follow.title }}</a
            >
          </td>
          <td class="text-muted">{{ t(`audible.kind.${follow.kind}`) }}</td>
          <td class="text-muted">{{ follow.authors || '—' }}</td>
          <td>
            <div class="audible-table__books">
              <div
                v-if="followProgress(follow) !== null"
                class="audible-table__progress"
                :title="followStatus(t, follow).title"
              >
                <div
                  class="audible-table__progress-fill"
                  :class="`bg-${followStatus(t, follow).color}`"
                  :style="{ width: `${followProgress(follow)}%` }"
                />
              </div>
              <span class="num"
                >{{ releasedCount(follow).released }}/{{ releasedCount(follow).total }}</span
              >
            </div>
          </td>
          <td class="text-muted">{{ followNext(t, format.date, follow) ?? '—' }}</td>
          <td>
            <StatusChip
              :label="followStatus(t, follow).label"
              :color="followStatus(t, follow).color"
              :title="followStatus(t, follow).title"
            />
          </td>
        </tr>
      </tbody>
    </v-table>
  </v-card>
</template>

<style scoped>
.audible-table__check-col {
  width: 40px;
}
.audible-table__row--selected {
  background: rgba(var(--v-theme-service), 0.12);
}
.audible-table__thumb-col {
  width: 52px;
}
.audible-table__progress-col {
  width: 160px;
}
.audible-table__row {
  cursor: pointer;
}
.audible-table__cover {
  display: block;
  width: 36px;
  height: 36px;
  object-fit: cover;
  border-radius: 6px;
  background: rgb(var(--v-theme-surface-alt));
}
.audible-table__link {
  color: inherit;
  text-decoration: none;
}
.audible-table__link:hover,
.audible-table__link:focus-visible {
  text-decoration: underline;
}
.audible-table__books {
  display: flex;
  align-items: center;
  gap: 8px;
}
.audible-table__progress {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.12);
}
.audible-table__progress-fill {
  height: 100%;
}
</style>
