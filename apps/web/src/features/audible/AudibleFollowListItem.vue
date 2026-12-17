<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne d'un suivi Audible (vue liste de la bibliothèque, #532), comme celle
// d'une série (`SeriesListItem`) : couverture carrée, titre, type · auteurs ·
// prochain tome, puce d'état et barre des tomes sortis ; mode sélection de la
// modification en masse (#544).
import type { AudibleFollow } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { audibleImageUrl } from './audible-api';
import { followNext, followProgress, followStatus } from './library';

const props = withDefaults(
  defineProps<{ follow: AudibleFollow; selectMode?: boolean; selected?: boolean }>(),
  { selectMode: false, selected: false },
);
const emit = defineEmits<{ open: []; select: [event: MouseEvent | KeyboardEvent] }>();
const { t } = useI18n();
const format = useFormat();

const status = computed(() => followStatus(t, props.follow));
const progress = computed(() => followProgress(props.follow));
const next = computed(() => followNext(t, format.date, props.follow));
</script>

<template>
  <MediaListItem
    :title="follow.title"
    :image="audibleImageUrl(follow.image)"
    square
    :select-mode="selectMode"
    :selected="selected"
    data-test="audible-follow"
    :data-error="follow.lastError === null ? undefined : follow.lastError"
    @open="emit('open')"
    @select="emit('select', $event)"
  >
    <template #meta>
      <span>{{ t(`audible.kind.${follow.kind}`) }}</span>
      <span v-if="follow.authors">{{ follow.authors }}</span>
      <span v-if="next" class="num">{{ next }}</span>
    </template>
    <template #chips>
      <StatusChip :label="status.label" :color="status.color" :title="status.title" />
      <span v-if="progress !== null" class="audible-row__progress" :title="status.title">
        <span
          class="audible-row__progress-fill"
          :class="`bg-${status.color}`"
          :style="{ width: `${progress}%` }"
        />
      </span>
    </template>
  </MediaListItem>
</template>

<style scoped>
.audible-row__progress {
  position: relative;
  display: inline-block;
  width: 64px;
  height: 4px;
  border-radius: 2px;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.12);
}
.audible-row__progress-fill {
  position: absolute;
  inset: 0 auto 0 0;
}
</style>
