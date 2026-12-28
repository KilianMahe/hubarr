<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Recherche interactive depuis la page des manquants : releases d'un épisode ou
// d'une saison dans une fenêtre, avec le bilan du dernier téléchargement.
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import SeriesReleaseSearch from './SeriesReleaseSearch.vue';
import { releaseTargetTitle, type ReleaseTarget } from './series-detail';

const props = defineProps<{
  slug: string;
  seriesTitle: string;
  target: ReleaseTarget | null;
}>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();

const title = computed(() =>
  props.target === null ? '' : `${props.seriesTitle} · ${releaseTargetTitle(t, props.target)}`,
);
const result = ref<{ type: 'success' | 'error'; text: string } | null>(null);
watch([open, () => props.target], () => {
  result.value = null;
});
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="title"
    :max-width="1280"
    data-test="missing-releases-dialog"
  >
    <template v-if="open && target">
      <v-alert
        v-if="result"
        :type="result.type"
        variant="tonal"
        density="compact"
        class="mb-3"
        data-test="missing-releases-result"
        >{{ result.text }}</v-alert
      >
      <SeriesReleaseSearch
        :slug="slug"
        :target="target"
        @result="(type, text) => (result = { type, text })"
      />
    </template>
    <template #actions>
      <v-btn variant="text" data-test="missing-releases-close" @click="open = false">{{
        t('media.series.detail.close')
      }}</v-btn>
    </template>
  </ResponsiveDialog>
</template>
