<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un livre audio d'Audiobookshelf (#618, `/livres/audiobookshelf/:id`),
// composée comme la fiche d'un livre BookOrbit (design/cinema/DESIGN.md
// §4 bis) : bandeau (couverture proxifiée, carrée selon la bibliothèque, état
// d'écoute et avancement, auteurs vers leur fiche, séries vers la leur,
// année, durée, narrateurs), résumé, écoute (avancement, position, dates),
// chapitres et informations (bibliothèque, formats, fichiers, taille,
// éditeur, langue, ISBN, ASIN, genres, étiquettes, ajout). Lecture seule :
// aucun chemin ni lien vers Audiobookshelf. Le fil d'Ariane passe par la
// première série.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '../../app/api/client';
import { useFormat } from '../../app/format';
import { historyState } from '../../app/router/history-state';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import DetailState from '../../components/ds/DetailState.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import ProgressRow from '../../components/ds/ProgressRow.vue';
import {
  msCheckCircle,
  msError,
  msHeadphones,
  msFormatListBulleted,
} from '../../components/symbols';
import { formatBookDuration } from '../books/books';
import { audiobookshelfCover, useAudiobookshelfBook } from './audiobookshelf-api';
import {
  audiobookshelfAuthorRoute,
  audiobookshelfSeriesRoute,
  clockTime,
  listenStatusChip,
} from './library';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const format = useFormat();

const id = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const detail = useAudiobookshelfBook(id);
const book = computed(() => detail.data.value);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => book.value?.title ?? '');
const cover = computed(() => (book.value ? audiobookshelfCover(book.value) : null));
const firstSeries = computed(() => book.value?.series[0] ?? null);
const parent = computed(() =>
  firstSeries.value
    ? { label: firstSeries.value.name, to: audiobookshelfSeriesRoute(firstSeries.value.id) }
    : null,
);
const duration = computed(() =>
  book.value ? formatBookDuration(Math.round(book.value.durationSeconds / 60)) : null,
);

const state = computed(() => {
  const current = book.value;
  if (!current) return null;
  const chip = listenStatusChip(current.status);
  return {
    color: chip?.color ?? 'neutral',
    icon: current.status === 'finished' ? msCheckCircle : msHeadphones,
    title: t(`books.audiobookshelf.status.${current.status}`),
    subtitle:
      current.status === 'in_progress' && current.progress !== null
        ? `${String(Math.round(current.progress))} %`
        : null,
  };
});

const meta = computed(() => {
  const current = book.value;
  if (!current) return [];
  return [
    current.publishedYear === null ? null : String(current.publishedYear),
    duration.value,
    current.narrators.length > 0
      ? t('books.book.narrator', { name: current.narrators.join(', ') })
      : null,
  ].filter((part): part is string => part !== null && part !== '');
});

const listeningFacts = computed(() => {
  const current = book.value;
  if (!current) return [];
  return [
    [
      'books.audiobookshelf.book.position',
      current.currentTime === null || current.status !== 'in_progress'
        ? null
        : `${clockTime(current.currentTime)} / ${clockTime(current.durationSeconds)}`,
    ],
    [
      'books.audiobookshelf.book.started',
      current.startedAt === null ? null : format.date(current.startedAt),
    ],
    [
      'books.audiobookshelf.book.finished',
      current.finishedAt === null ? null : format.date(current.finishedAt),
    ],
    [
      'books.audiobookshelf.book.last_listened',
      current.listenedAt === null ? null : format.date(current.listenedAt),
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
      current.audioFiles > 0
        ? t('books.bookorbit.book.files_count', { count: current.audioFiles })
        : null,
    ],
    ['books.bookorbit.book.size', current.sizeBytes > 0 ? format.bytes(current.sizeBytes) : null],
    ['books.bookorbit.book.publisher', current.publisher],
    ['books.bookorbit.book.language', current.language],
    ['books.bookorbit.book.isbn', current.isbn],
    ['books.audiobookshelf.book.asin', current.asin],
    ['books.bookorbit.book.genres', current.genres.length > 0 ? current.genres.join(', ') : null],
    ['books.bookorbit.book.tags', current.tags.length > 0 ? current.tags.join(', ') : null],
    [
      'books.audiobookshelf.book.edition',
      [
        current.abridged ? t('books.audiobookshelf.book.abridged') : null,
        current.explicit ? t('books.audiobookshelf.book.explicit') : null,
      ]
        .filter(Boolean)
        .join(', ') || null,
    ],
    ['books.bookorbit.book.added', current.addedAt === null ? null : format.date(current.addedAt)],
  ].filter((row): row is [string, string] => row[1] !== null && row[1] !== '');
});

function goBack(): void {
  const target = router.resolve(
    firstSeries.value
      ? audiobookshelfSeriesRoute(firstSeries.value.id)
      : { name: 'audiobookshelf' },
  );
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  const library = router.resolve({ name: 'audiobookshelf' });
  if (typeof back === 'string' && (back === target.fullPath || back.startsWith(library.path)))
    router.back();
  else void router.push(target);
}
</script>

<template>
  <div class="detail-page" data-test="audiobookshelf-book-detail">
    <ServiceDownBanner service="audiobookshelf" />
    <DetailLayout
      :title="title"
      :poster="cover"
      :square="book?.squareCover ?? true"
      title-test="audiobookshelf-book-title"
      back-test="audiobookshelf-book-back"
      tone="book"
      service="audiobookshelf"
      :parent="parent"
      @back="goBack"
    >
      <template v-if="state" #status>
        <DetailState
          :color="state.color"
          :icon="state.icon"
          :title="state.title"
          v-bind="state.subtitle === null ? {} : { subtitle: state.subtitle }"
          data-test="audiobookshelf-book-state"
        />
      </template>
      <template v-if="book" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft">
          <router-link
            v-for="author in book.authors"
            :key="author.id"
            :to="audiobookshelfAuthorRoute(author.id)"
            class="detail-link"
            data-test="audiobookshelf-book-author"
            >{{ author.name }}</router-link
          >
          <router-link
            v-for="series in book.series"
            :key="series.id"
            :to="audiobookshelfSeriesRoute(series.id)"
            class="detail-link"
            data-test="audiobookshelf-book-series"
            >{{
              series.sequence === null
                ? series.name
                : t('books.bookorbit.book.series_index', {
                    name: series.name,
                    index: series.sequence,
                  })
            }}</router-link
          >
          <span v-for="part in meta" :key="part" class="num">{{ part }}</span>
        </MetaLine>
        <p v-if="book.subtitle" class="text-body-medium detail-soft mt-1">{{ book.subtitle }}</p>
      </template>

      <EmptyState
        v-if="notFound"
        :icon="msError"
        :title="t('books.audiobookshelf.errors.book_not_found')"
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
            class="text-body-medium detail-overview detail-overview--clamped abs-description"
            data-test="audiobookshelf-book-description"
          >
            {{ book.description }}
          </p>
        </DetailCard>
        <DetailCard
          :title="t('books.audiobookshelf.book.listening')"
          data-test="audiobookshelf-book-listening"
        >
          <ProgressRow
            v-if="book.progress !== null"
            :value="book.progress"
            :color="book.status === 'finished' ? 'success' : 'primary'"
            class="mb-3"
          />
          <dl v-if="listeningFacts.length > 0" class="hb-facts pb-0">
            <template v-for="[key, value] in listeningFacts" :key="key">
              <dt>{{ t(key) }}</dt>
              <dd class="num">{{ value }}</dd>
            </template>
          </dl>
          <EmptyState
            v-else-if="book.progress === null"
            inline
            :title="t('books.audiobookshelf.book.not_started')"
          />
        </DetailCard>
        <DetailCard :title="t('books.bookorbit.book.info')" data-test="audiobookshelf-book-info">
          <dl class="hb-facts pb-0">
            <template v-for="[key, value] in infoFacts" :key="key">
              <dt>{{ t(key) }}</dt>
              <dd>{{ value }}</dd>
            </template>
          </dl>
        </DetailCard>
        <DetailCard
          v-if="book.chapters.length > 0"
          :title="t('books.audiobookshelf.book.chapters', { count: book.chapters.length })"
          :icon="msFormatListBulleted"
          class="detail-page__wide"
          data-test="audiobookshelf-book-chapters"
        >
          <ol class="abs-chapters">
            <li
              v-for="(chapter, index) in book.chapters"
              :key="index"
              class="abs-chapters__row"
              data-test="audiobookshelf-chapter"
            >
              <span class="abs-chapters__title">{{
                chapter.title || t('books.audiobookshelf.book.chapter', { number: index + 1 })
              }}</span>
              <span class="num text-muted">{{ clockTime(chapter.start) }}</span>
            </li>
          </ol>
        </DetailCard>
      </div>
    </DetailLayout>
  </div>
</template>

<style scoped>
/* Paragraphes du résumé (texte brut d'Audiobookshelf). */
.abs-description {
  white-space: pre-line;
}
.abs-chapters {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 420px;
  overflow-y: auto;
}
.abs-chapters__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.abs-chapters__row:last-child {
  border-bottom: 0;
}
.abs-chapters__title {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
