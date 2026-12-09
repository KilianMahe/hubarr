<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Champs « Langue manquante » et « Manque » (#324), placés dans la grille des
// filtres de Films et de Séries (deux éléments racine). Sans langue choisie,
// le choix des pistes est désactivé.
import type { MissingTrack } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { missingLanguageItems, missingTrackItems } from '../app/missing-language';

defineProps<{ missingLang: string; missingTrack: MissingTrack }>();
const emit = defineEmits<{
  change: [patch: { missingLang?: string; missingTrack?: MissingTrack }];
}>();
const { t, locale } = useI18n();

const languages = computed(() => missingLanguageItems(t, locale.value));
const tracks = computed(() => missingTrackItems(t));
const fieldProps = { density: 'compact', variant: 'outlined', hideDetails: true } as const;
</script>

<template>
  <v-filter-select
    v-bind="fieldProps"
    :model-value="missingLang"
    :items="languages"
    :label="t('media.library.missing_language.label')"
    data-test="filter-missing-lang"
    @update:model-value="(value: string) => emit('change', { missingLang: value })"
  />
  <v-filter-select
    v-bind="fieldProps"
    :model-value="missingTrack"
    :items="tracks"
    :label="t('media.library.missing_language.track_label')"
    :disabled="missingLang === ''"
    data-test="filter-missing-track"
    @update:model-value="(value: MissingTrack) => emit('change', { missingTrack: value })"
  />
</template>
