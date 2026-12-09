<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Badge de sous-titres d'un film ou d'une série (`media/_subtitle_badge.html.twig`) :
// « … » tant que l'index se charge, « Manquant n » (film : ouvre la
// recherche ; série : mène aux épisodes dans Bazarr), « Sous-titres » si
// complet ; rien si Bazarr ne suit pas l'élément.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import StatusChip from '../../components/ds/StatusChip.vue';
import type { SubtitleBadgeStatus } from './bazarr-api';

const props = defineProps<{ kind: 'movie' | 'series'; id: number; status: SubtitleBadgeStatus }>();
const emit = defineEmits<{ search: [] }>();
const { t } = useI18n();
const missingTitle = computed(() =>
  props.status !== null && props.status !== 'pending'
    ? t(props.kind === 'movie' ? 'bazarr.badge.missing_count' : 'bazarr.badge.missing_episodes', {
        count: props.status.count,
      })
    : '',
);
</script>

<template>
  <!-- Badge clair d'affiche (`StatusChip overlay`, design/cinema/DESIGN.md §5),
       dans un bouton ou un lien quand il ouvre quelque chose. -->
  <StatusChip
    v-if="status === 'pending'"
    overlay
    label="…"
    :title="t('bazarr.badge.pending')"
    data-test="subtitle-badge"
  />
  <template v-else-if="status !== null && status.state === 'missing'">
    <button
      v-if="kind === 'movie'"
      type="button"
      class="subtitle-badge"
      :title="missingTitle"
      data-test="subtitle-badge"
      @click.stop="emit('search')"
    >
      <StatusChip overlay color="warning" :label="`${t('bazarr.badge.missing')} ${status.count}`" />
    </button>
    <router-link
      v-else
      class="subtitle-badge"
      :to="{ name: 'bazarr-series-detail', params: { seriesId: id } }"
      :title="missingTitle"
      data-test="subtitle-badge"
      @click.stop
      ><StatusChip overlay color="warning" :label="`${t('bazarr.badge.missing')} ${status.count}`"
    /></router-link>
  </template>
  <StatusChip
    v-else-if="status !== null && status.state === 'complete'"
    overlay
    color="success"
    :label="t('bazarr.badge.subs')"
    :title="t('bazarr.badge.complete')"
    data-test="subtitle-badge"
  />
</template>

<style scoped>
.subtitle-badge {
  display: inline-flex;
  padding: 0;
  border: 0;
  border-radius: var(--hb-radius-badge);
  background: none;
  text-decoration: none;
  cursor: pointer;
}
.subtitle-badge:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
</style>
