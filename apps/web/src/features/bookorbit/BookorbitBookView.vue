<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un livre BookOrbit (#508, `/livres/bookorbit/:id`), composée comme la
// fiche d'un livre Chaptarr (design/cinema/DESIGN.md §4 bis) : bandeau
// (couverture proxifiée, état de lecture et avancement, type, auteurs vers
// leur fiche, série vers la sienne, année, durée ou pages, narrateurs),
// résumé, lecture (avancement, dates) et informations (bibliothèque,
// formats, taille, éditeur, langue, ISBN, ajout), livres proches suggérés par
// Découvrir (Vikunja #298). Lecture seule : aucun
// chemin ni lien vers BookOrbit. Le fil d'Ariane passe par la série.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '../../app/api/client';
import { useFormat } from '../../app/format';
import { languageNameFromCode } from '../../app/language-names';
import { historyState } from '../../app/router/history-state';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import DetailState from '../../components/ds/DetailState.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import { msBookmark, msCheckCircle, msError } from '../../components/symbols';
import MediaTypeChip from '../books/MediaTypeChip.vue';
import BookorbitBookSuggestions from './BookorbitBookSuggestions.vue';
import { bookorbitCover, useBookorbitBook } from './bookorbit-api';
import {
  bookorbitAuthorRoute,
  bookorbitDuration,
  bookorbitSeriesRoute,
  readStatusChip,
} from './library';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const format = useFormat();

const id = computed(() => Number(route.params.id) || 0);
const detail = useBookorbitBook(id);
const book = computed(() => detail.data.value);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => book.value?.title ?? '');
const cover = computed(() => (book.value ? bookorbitCover(book.value) : null));
const seriesTo = computed(() =>
  book.value?.series ? bookorbitSeriesRoute(book.value.series.id) : null,
);
const parent = computed(() =>
  book.value?.series && seriesTo.value
    ? { label: book.value.series.name, to: seriesTo.value }
    : null,
);

/** Avancement arrondi (« 42 % »), `null` sans progression. */
const percent = computed(() =>
  book.value?.progress == null ? null : `${String(Math.round(book.value.progress))} %`,
);
const state = computed(() => {
  const current = book.value;
  if (!current) return null;
  const chip = readStatusChip(current.readStatus);
  const finished = current.readStatus === 'read' || current.readStatus === 'skimmed';
  return {
    color: chip?.color ?? 'neutral',
    icon: finished ? msCheckCircle : msBookmark,
    title: t(`books.bookorbit.status.${chip?.status ?? 'unread'}`),
    subtitle: percent.value,
  };
});

const meta = computed(() => {
  const current = book.value;
  if (!current) return [];
  return [
    current.publishedYear === null ? null : String(current.publishedYear),
    current.kind === 'audiobook'
      ? bookorbitDuration(current.durationSeconds)
      : current.pageCount !== null && current.pageCount > 0
        ? t('books.book.pages', { count: current.pageCount })
        : null,
    current.narrators.length > 0
      ? t('books.book.narrator', { name: current.narrators.join(', ') })
      : null,
  ].filter((part): part is string => part !== null && part !== '');
});

const readingFacts = computed(() => {
  const current = book.value;
  if (!current) return [];
  return [
    [
      'books.bookorbit.book.started',
      current.startedAt === null ? null : format.date(current.startedAt),
    ],
    [
      'books.bookorbit.book.finished',
      current.finishedAt === null ? null : format.date(current.finishedAt),
    ],
  ].filter((row): row is [string, string] => row[1] !== null);
});

const infoFacts = computed(() => {
  const current = book.value;
  if (!current) return [];
  return [
    ['books.bookorbit.book.library', current.libraryName],
    [
      'books.bookorbit.book.formats',
      current.formats.map((value) => value.toUpperCase()).join(', '),
    ],
    [
      'books.bookorbit.book.files',
      current.fileCount > 0
        ? t('books.bookorbit.book.files_count', { count: current.fileCount })
        : null,
    ],
    ['books.bookorbit.book.size', current.sizeBytes > 0 ? format.bytes(current.sizeBytes) : null],
    ['books.bookorbit.book.publisher', current.publisher],
    [
      'books.bookorbit.book.language',
      current.language === null
        ? null
        : (languageNameFromCode(current.language, locale.value) ?? current.language),
    ],
    ['books.bookorbit.book.isbn', current.isbn],
    ['books.bookorbit.book.genres', current.genres.length > 0 ? current.genres.join(', ') : null],
    ['books.bookorbit.book.tags', current.tags.length > 0 ? current.tags.join(', ') : null],
    ['books.bookorbit.book.added', current.addedAt === null ? null : format.date(current.addedAt)],
  ].filter((row): row is [string, string] => row[1] !== null && row[1] !== '');
});

function goBack(): void {
  const target = router.resolve(seriesTo.value ?? { name: 'bookorbit' });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  const library = router.resolve({ name: 'bookorbit' });
  if (typeof back === 'string' && (back === target.fullPath || back.startsWith(library.path)))
    router.back();
  else void router.push(target);
}
</script>

<template>
  <div class="detail-page" data-test="bookorbit-book-detail">
    <ServiceDownBanner service="bookorbit" />
    <DetailLayout
      :title="title"
      :poster="cover"
      :square="book?.squareCover ?? false"
      title-test="bookorbit-book-title"
      back-test="bookorbit-book-back"
      tone="book"
      service="bookorbit"
      :parent="parent"
      @back="goBack"
    >
      <template v-if="state" #status>
        <DetailState
          :color="state.color"
          :icon="state.icon"
          :title="state.title"
          v-bind="state.subtitle === null ? {} : { subtitle: state.subtitle }"
          data-test="bookorbit-book-state"
        />
      </template>
      <template v-if="book" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft">
          <MediaTypeChip :media-type="book.kind" />
          <router-link
            v-for="author in book.authors"
            :key="author.id"
            :to="bookorbitAuthorRoute(author.id)"
            class="detail-link"
            data-test="bookorbit-book-author"
            >{{ author.name }}</router-link
          >
          <router-link
            v-if="book.series && seriesTo"
            :to="seriesTo"
            class="detail-link"
            data-test="bookorbit-book-series"
            >{{
              book.series.index === null
                ? book.series.name
                : t('books.bookorbit.book.series_index', {
                    name: book.series.name,
                    index: book.series.index,
                  })
            }}</router-link
          >
          <span v-for="part in meta" :key="part" class="num">{{ part }}</span>
        </MetaLine>
      </template>

      <EmptyState
        v-if="notFound"
        :icon="msError"
        :title="t('books.bookorbit.errors.book_not_found')"
      />
      <EmptyState
        v-else-if="detail.isError.value && !book"
        :icon="msError"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="detail.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!book" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <div v-else class="detail-page__cards">
        <DetailCard
          v-if="book.description"
          :title="t('books.book.overview')"
          class="detail-page__wide"
        >
          <p
            class="text-body-medium detail-overview detail-overview--clamped bookorbit-description"
            data-test="bookorbit-book-description"
          >
            {{ book.description }}
          </p>
        </DetailCard>
        <DetailCard :title="t('books.bookorbit.book.reading')" data-test="bookorbit-book-reading">
          <ProgressRow
            v-if="book.progress !== null"
            :value="book.progress"
            color="primary"
            class="mb-3"
          />
          <dl v-if="readingFacts.length > 0" class="hb-facts pb-0">
            <template v-for="[key, value] in readingFacts" :key="key">
              <dt>{{ t(key) }}</dt>
              <dd class="num">{{ value }}</dd>
            </template>
          </dl>
          <EmptyState
            v-else-if="book.progress === null"
            inline
            :title="t('books.bookorbit.book.not_started')"
          />
        </DetailCard>
        <DetailCard :title="t('books.bookorbit.book.info')" data-test="bookorbit-book-info">
          <dl class="hb-facts pb-0">
            <template v-for="[key, value] in infoFacts" :key="key">
              <dt>{{ t(key) }}</dt>
              <dd>{{ value }}</dd>
            </template>
          </dl>
        </DetailCard>
        <BookorbitBookSuggestions :book-id="book.id" class="detail-page__wide" />
      </div>
    </DetailLayout>
  </div>
</template>

<style scoped>
/* Paragraphes du résumé (texte brut issu du HTML de BookOrbit). */
.bookorbit-description {
  white-space: pre-line;
}
</style>
