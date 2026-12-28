<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Repères d'une suggestion de Découvrir (Vikunja #302) : livre enregistré,
// livre déjà demandé ; `overlay` sur une couverture.
import type { BookorbitDiscoverRequestState, BookorbitSuggestion } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msBookmarkFill, msSchedule } from '../../components/symbols';

const props = defineProps<{
  suggestion: BookorbitSuggestion;
  state?: BookorbitDiscoverRequestState | undefined;
  overlay?: boolean;
}>();
const { t } = useI18n();
const requested = computed(
  () => (props.state?.ebook.status ?? props.state?.audiobook.status ?? null) !== null,
);
</script>

<template>
  <StatusChip
    v-if="requested"
    :label="t('books.bookorbit.discover.badge.requested')"
    :icon="msSchedule"
    :overlay="overlay"
    color="info"
    data-test="bookorbit-suggestion-requested"
  />
  <StatusChip
    v-if="suggestion.saved"
    :label="t('books.bookorbit.discover.badge.saved')"
    :icon="msBookmarkFill"
    :overlay="overlay"
    data-test="bookorbit-suggestion-saved"
  />
</template>
