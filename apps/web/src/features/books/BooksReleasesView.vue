<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Sorties » de Chaptarr (lot 36, `/livres/sorties`) : livres suivis
// sortis ces 14 derniers jours ou attendus dans les 90 prochains, en deux
// sections (« À venir » puis « Récentes ») ; couverture, auteur, type de
// média, date, état. Une ligne ouvre la fiche du livre.
import { BOOK_RELEASES_FUTURE_DAYS, BOOK_RELEASES_PAST_DAYS, type Book } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import { msEventUpcoming, msMenuBook, msWarning } from '../../components/symbols';
import ChaptarrNav from './ChaptarrNav.vue';
import MediaTypeChip from './MediaTypeChip.vue';
import { bookImageUrl, booksApi, booksKeys } from './books-api';
import { BOOK_STATE_COLORS, bookState } from './books';

const { t } = useI18n();
const format = useFormat();
const now = Date.now();
// Mobile : l'état passe sous l'auteur, pour laisser la largeur au titre.
const { smAndDown } = useDisplay();

const releases = useQuery({
  queryKey: booksKeys.releases(),
  queryFn: ({ signal }) => booksApi.releases(signal),
  staleTime: 60_000,
  retry: false,
});

const sections = computed(() => {
  const items = releases.data.value?.items ?? [];
  const time = (book: Book) => (book.releaseDate === null ? 0 : Date.parse(book.releaseDate));
  const upcoming = items.filter((book) => time(book) > now).sort((a, b) => time(a) - time(b));
  const recent = items.filter((book) => time(book) <= now).sort((a, b) => time(b) - time(a));
  return [
    { key: 'upcoming', title: t('books.releases.upcoming'), books: upcoming },
    { key: 'recent', title: t('books.releases.recent'), books: recent },
  ].filter((section) => section.books.length > 0);
});

function bookTo(book: Book) {
  return { name: 'chaptarr-book', params: { id: String(book.id) } };
}
</script>

<template>
  <v-container fluid data-test="chaptarr-releases-page">
    <ServiceDownBanner service="chaptarr" />
    <ChaptarrNav />
    <v-progress-linear v-if="releases.isPending.value" indeterminate color="service" />
    <EmptyState
      v-else-if="releases.isError.value"
      :icon="msWarning"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="releases.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <EmptyState
      v-else-if="sections.length === 0"
      :icon="msEventUpcoming"
      :title="
        t('books.releases.empty', {
          past: BOOK_RELEASES_PAST_DAYS,
          future: BOOK_RELEASES_FUTURE_DAYS,
        })
      "
    />
    <section
      v-for="section in sections"
      :key="section.key"
      class="mb-4"
      :data-test="`books-releases-${section.key}`"
    >
      <h2 class="text-title-medium mb-2">{{ section.title }}</h2>
      <v-card variant="flat" border>
        <v-list :lines="smAndDown ? 'three' : 'two'" class="py-0">
          <v-list-item
            v-for="book in section.books"
            :key="book.id"
            :to="bookTo(book)"
            data-test="books-release"
          >
            <template #prepend>
              <v-avatar rounded="sm" size="44" color="surface-alt" class="me-3">
                <v-img
                  v-if="book.cover"
                  :src="bookImageUrl('book', book.id, book.cover, 250) ?? ''"
                  cover
                />
                <v-icon v-else :icon="msMenuBook" />
              </v-avatar>
            </template>
            <v-list-item-title class="font-weight-medium">{{ book.title }}</v-list-item-title>
            <v-list-item-subtitle class="d-flex align-center ga-2">
              <MediaTypeChip
                v-if="book.mediaType"
                :media-type="book.mediaType"
                class="flex-shrink-0"
              />
              <span v-if="book.authorName" class="text-truncate">{{ book.authorName }}</span>
            </v-list-item-subtitle>
            <StatusDot
              v-if="smAndDown"
              class="mt-1"
              :label="t(`books.state.${bookState(book, now)}`)"
              :color="BOOK_STATE_COLORS[bookState(book, now)]"
            />
            <template #append>
              <div class="d-flex flex-column align-end ga-1">
                <span v-if="book.releaseDate" class="text-body-small text-muted">{{
                  format.date(book.releaseDate)
                }}</span>
                <StatusDot
                  v-if="!smAndDown"
                  :label="t(`books.state.${bookState(book, now)}`)"
                  :color="BOOK_STATE_COLORS[bookState(book, now)]"
                />
              </div>
            </template>
          </v-list-item>
        </v-list>
      </v-card>
    </section>
  </v-container>
</template>
