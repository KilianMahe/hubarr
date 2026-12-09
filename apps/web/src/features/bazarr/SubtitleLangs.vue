<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Pastilles des langues de sous-titres d'un film ou d'un épisode (Bazarr) :
// présentes en badge vert coché, manquantes en badge orange barré (jamais
// la couleur seule, design/cinema/DESIGN.md §7) ; « HI » (malentendants)
// et « F » (forcés) suivent le code de langue. Partagé par la fiche film et
// les lignes d'épisode de la fiche série.
import type { BazarrLang, BazarrLangs } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msCheck, msClose } from '../../components/symbols';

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
    <StatusChip
      v-for="lang in langs.present"
      :key="`p-${label(lang)}`"
      :label="label(lang)"
      color="success"
      :icon="msCheck"
      :title="titleOf(lang)"
      data-test="subtitle-lang-present"
    />
    <StatusChip
      v-for="lang in langs.missing"
      :key="`m-${label(lang)}`"
      :label="label(lang)"
      color="warning"
      :icon="msClose"
      :title="titleOf(lang)"
      data-test="subtitle-lang-missing"
    />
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
