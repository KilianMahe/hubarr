<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Annonce sous le filtre « Langue manquante » (#324) : analyse des fichiers
// pas encore prête (séries), ou sous-titres externes non pris en compte
// (Bazarr absent, injoignable, ou plusieurs instances).
import type { LanguageFilterState } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{ state: LanguageFilterState | null | undefined }>();
const { t } = useI18n();

const text = computed(() => {
  if (props.state === null || props.state === undefined) return null;
  if (props.state.state === 'pending') return t('media.library.missing_language.pending');
  return props.state.externalSubtitles ? null : t('media.library.missing_language.embedded_only');
});
</script>

<template>
  <v-alert
    v-if="text !== null"
    type="info"
    variant="tonal"
    density="compact"
    class="mb-3"
    data-test="language-filter-notice"
  >
    <div class="d-flex align-center ga-2">
      <v-progress-circular v-if="state?.state === 'pending'" indeterminate size="16" width="2" />
      <span>{{ text }}</span>
    </div>
  </v-alert>
</template>
