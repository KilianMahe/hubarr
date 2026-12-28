<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Livres proches » de la fiche d'un livre BookOrbit (Vikunja #298) :
// suggestions de Découvrir à partir de ce livre, cherchées au clic puisque
// BookOrbit interroge alors les sites. Absente tant que Découvrir n'est pas
// utilisable avec la clé du compte : l'onglet Découvrir en donne la raison.
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import EmptyState from '../../components/EmptyState.vue';
import DetailCard from '../../components/ds/DetailCard.vue';
import { msExplore } from '../../components/symbols';
import BookorbitSuggestionList from './BookorbitSuggestionList.vue';
import { useDiscoverFromBook, useDiscoverStatus } from './discover';
import {
  applyMarks,
  useDiscoverMarks,
  useDiscoverRequestStates,
  useDiscoverRights,
} from './discover-actions';

const props = defineProps<{ bookId: number }>();
const { t } = useI18n();

const status = useDiscoverStatus();
const available = computed(() => status.data.value?.state === 'ready' && status.data.value.book);
const asked = ref(false);
watch(
  () => props.bookId,
  () => {
    asked.value = false;
  },
);
const query = useDiscoverFromBook(() => props.bookId, asked);
const page = computed(() => query.data.value);
const marks = useDiscoverMarks();
const suggestions = computed(() => applyMarks(page.value?.suggestions ?? [], marks.data.value));
const { canRequest } = useDiscoverRights();
const states = useDiscoverRequestStates(suggestions, canRequest);
const emptyTitle = computed(() => {
  const outcome = page.value?.outcome ?? 'ok';
  return t(`books.bookorbit.discover.outcome.${outcome === 'ok' ? 'empty' : outcome}`);
});
</script>

<template>
  <DetailCard
    v-if="available"
    :title="t('books.bookorbit.discover.similar')"
    data-test="bookorbit-book-suggestions"
  >
    <template v-if="page && suggestions.length > 0">
      <BookorbitSuggestionList :suggestions="suggestions" :states="states" hide-reason />
      <p v-if="page.partial" class="text-body-small text-muted mt-3 mb-0">
        {{ t('books.bookorbit.discover.partial') }}
      </p>
    </template>
    <EmptyState
      v-else
      inline
      :icon="msExplore"
      :title="
        query.isError.value
          ? t('books.bookorbit.discover.search_failed')
          : page
            ? emptyTitle
            : t('books.bookorbit.discover.similar_text')
      "
    >
      <v-btn
        v-if="!page || page.outcome === 'unavailable'"
        variant="tonal"
        :loading="query.isFetching.value"
        data-test="bookorbit-book-suggestions-search"
        @click="asked ? query.refetch() : (asked = true)"
        >{{
          asked && !query.isFetching.value
            ? t('common.action.retry')
            : t('books.bookorbit.discover.search')
        }}</v-btn
      >
    </EmptyState>
  </DetailCard>
</template>
