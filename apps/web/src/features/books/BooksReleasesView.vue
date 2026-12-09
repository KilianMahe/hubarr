<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Sorties » de Chaptarr (lot 36, `/livres/sorties`) : livres suivis
// sortis ces 14 derniers jours ou attendus dans les 90 prochains, en deux
// sections (« À venir » puis « Récentes ») ; couverture, auteur, type de
// média, date, état. Une ligne ouvre la fiche du livre. Sections en en-têtes
// de sous-page et listes en carte Cinéma (design/cinema/DESIGN.md §4 bis).
import { BOOK_RELEASES_FUTURE_DAYS, BOOK_RELEASES_PAST_DAYS, type Book } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useFormat } from '../../app/format';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import { msEventUpcoming, msMenuBook, msWarning } from '../../components/symbols';
import ChaptarrNav from './ChaptarrNav.vue';
import MediaTypeChip from './MediaTypeChip.vue';
import { bookImageUrl, booksApi, booksKeys } from './books-api';
import { BOOK_STATE_COLORS, bookState } from './books';

const { t } = useI18n();
const format = useFormat();
const now = Date.now();
// Mobile : l'état passe sous l'auteur, pour laisser la largeur au titre.
const router = useRouter();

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
  <v-container fluid class="hb-page" data-test="chaptarr-releases-page">
    <ServiceDownBanner service="chaptarr" />
    <ChaptarrNav />
    <v-progress-linear v-if="releases.isPending.value" indeterminate color="primary" />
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
      class="mb-6"
      :data-test="`books-releases-${section.key}`"
    >
      <SubPageHead :title="section.title" :count="section.books.length" />
      <!-- Liste en carte (design/cinema/DESIGN.md §4 bis) : couverture, titre
           et état, puis type, auteur et date. -->
      <ul class="hb-list-card">
        <li
          v-for="book in section.books"
          :key="book.id"
          class="hb-list-card__row hb-list-card__row--clickable"
          data-test="books-release"
          @click="router.push(bookTo(book))"
        >
          <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
            <v-img
              v-if="book.cover"
              :src="bookImageUrl('book', book.id, book.cover, 250) ?? ''"
              cover
            />
            <v-icon v-else :icon="msMenuBook" size="22" />
          </span>
          <div class="hb-list-card__main">
            <div class="hb-list-card__line">
              <span class="hb-list-card__title">
                <RouterLink :to="bookTo(book)" class="hb-list-card__link" @click.stop>{{
                  book.title
                }}</RouterLink>
              </span>
              <StatusChip
                :label="t(`books.state.${bookState(book, now)}`)"
                :color="BOOK_STATE_COLORS[bookState(book, now)]"
              />
            </div>
            <div class="hb-list-card__line hb-list-card__line--wrap mt-1">
              <MediaTypeChip v-if="book.mediaType" :media-type="book.mediaType" />
              <span v-if="book.authorName">{{ book.authorName }}</span>
              <span v-if="book.releaseDate" class="num">{{ format.date(book.releaseDate) }}</span>
            </div>
          </div>
        </li>
      </ul>
    </section>
  </v-container>
</template>
