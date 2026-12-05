<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Pastilles des langues de sous-titres d'un film ou d'un épisode (Bazarr) :
// présentes en vert, manquantes en orange et contour ; « HI » (malentendants)
// et « F » (forcés) suivent le code de langue. Partagé par la fiche film et
// les lignes d'épisode de la fiche série.
import type { BazarrLang, BazarrLangs } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';

defineProps<{ langs: BazarrLangs }>();
const { t } = useI18n();
const label = (lang: BazarrLang) =>
  `${lang.lang.toUpperCase()}${lang.hi ? ' HI' : ''}${lang.forced ? ' F' : ''}`;
const titleOf = (lang: BazarrLang) =>
  [lang.hi ? t('bazarr.chips.hi_title') : null, lang.forced ? t('bazarr.chips.forced_title') : null]
    .filter((part) => part !== null)
    .join(' · ') || undefined;
</script>

<template>
  <span
    class="subtitle-langs"
    role="group"
    :aria-label="
      t('bazarr.detail.languages', { present: langs.present.length, missing: langs.missing.length })
    "
    data-test="subtitle-langs"
  >
    <v-chip
      v-for="lang in langs.present"
      :key="`p-${label(lang)}`"
      size="x-small"
      color="success"
      variant="tonal"
      :title="titleOf(lang)"
      data-test="subtitle-lang-present"
      >{{ label(lang) }}</v-chip
    >
    <v-chip
      v-for="lang in langs.missing"
      :key="`m-${label(lang)}`"
      size="x-small"
      color="warning"
      variant="outlined"
      :title="titleOf(lang)"
      data-test="subtitle-lang-missing"
      >{{ label(lang) }}</v-chip
    >
  </span>
</template>

<style scoped>
.subtitle-langs {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
</style>
