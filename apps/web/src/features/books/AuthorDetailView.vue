<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un auteur Chaptarr (lot 36, `/livres/auteurs/:id`) : bandeau
// (portrait, livres présents, statut, genres, liens), actions (rechercher les
// livres suivis, suivi par format — livres et livres audio —, actualiser,
// supprimer), biographie, puis livres de l'auteur du plus récent au plus
// ancien : couverture, année, type de média, état, suivi et recherche par
// livre. Un livre ouvre sa fiche.
import type { Book, BookMediaType } from '@hubarr/shared';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { pageReadOnly, vWrite } from '../../app/access';
import { ApiError } from '../../app/api/client';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useActionBar } from '../../app/service-chrome';
import { useNotifyStore } from '../../app/stores/notify';
import BulkDeleteDialog from '../../components/BulkDeleteDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import DetailState from '../../components/ds/DetailState.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import {
  msBookmark,
  msBookmarkFill,
  msCheckCircle,
  msDelete,
  msError,
  msHeadphones,
  msMenuBook,
  msOpenInNew,
  msRefresh,
  msSearch,
} from '../../components/symbols';
import { bookImageUrl, booksApi, booksKeys } from './books-api';
import { BOOK_STATE_COLORS, bookState, yearOf } from './books';
import MediaTypeChip from './MediaTypeChip.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const notify = useNotifyStore();
const format = useFormat();
const { smAndDown } = useDisplay();

const id = computed(() => Number(route.params.id) || 0);
const now = Date.now();

const detail = useQuery({
  queryKey: computed(() => booksKeys.author(id.value)),
  queryFn: ({ signal }) => booksApi.author(id.value, signal),
  enabled: computed(() => id.value > 0),
  retry: false,
});
const author = computed(() => detail.data.value?.author);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);
/** Livres du plus récent au plus ancien (sans date en dernier). */
const books = computed(() => {
  const time = (book: Book) => (book.releaseDate === null ? 0 : Date.parse(book.releaseDate));
  return [...(detail.data.value?.books ?? [])].sort(
    (a, b) => time(b) - time(a) || a.title.localeCompare(b.title),
  );
});

const title = computed(() => author.value?.name ?? '');
const poster = computed(() =>
  author.value ? bookImageUrl('author', author.value.id, author.value.poster, 500) : null,
);
const complete = computed(
  () => author.value !== undefined && author.value.bookFileCount >= author.value.bookCount,
);
const meta = computed(() => {
  const current = author.value;
  if (!current) return [];
  return [
    current.status === null
      ? null
      : t(`books.author.status.${current.status === 'ended' ? 'ended' : 'continuing'}`),
    t('books.library.books_count', { count: current.bookCount }),
    current.sizeOnDisk > 0 ? format.bytes(current.sizeOnDisk) : null,
  ].filter((part): part is string => part !== null && part !== '');
});

/** Formats configurés pour l'auteur, avec leur suivi. */
const formats = computed(() => {
  const current = author.value;
  if (!current) return [];
  return (
    [
      { mediaType: 'ebook', monitored: current.ebookMonitored, icon: msMenuBook },
      { mediaType: 'audiobook', monitored: current.audiobookMonitored, icon: msHeadphones },
    ] as const
  ).flatMap((item) => (item.monitored === null ? [] : [{ ...item, monitored: item.monitored }]));
});

function goBack(): void {
  const authors = router.resolve({ name: 'chaptarr-authors' });
  const library = router.resolve({ name: 'chaptarr' });
  const back = (router.options.history.state as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(library.path)) router.back();
  else void router.push(authors);
}

function bookTo(book: Book) {
  return { name: 'chaptarr-book', params: { id: String(book.id) } };
}

// ── Actions ─────────────────────────────────────────────────────────────────

const busy = reactive({ search: false, refresh: false, deleting: false });
const formatBusy = reactive(new Set<BookMediaType>());
const bookBusy = reactive(new Set<number>());

async function reload(): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: booksKeys.all() });
}

async function run(key: 'search' | 'refresh', action: () => Promise<void>): Promise<void> {
  busy[key] = true;
  try {
    await action();
  } catch (error) {
    notifyError(notify, error, t, 'books.errors.action');
  } finally {
    busy[key] = false;
  }
}

const search = () =>
  run('search', async () => {
    await booksApi.searchAuthor(id.value);
    notify.info('books.actions.search_started');
  });
const refresh = () =>
  run('refresh', async () => {
    await booksApi.refreshAuthor(id.value);
    notify.info('books.actions.refresh_started');
  });

async function toggleFormat(mediaType: BookMediaType, monitored: boolean): Promise<void> {
  formatBusy.add(mediaType);
  try {
    await booksApi.monitorAuthor(id.value, mediaType, !monitored);
    await reload();
  } catch (error) {
    notifyError(notify, error, t, 'books.errors.action');
  } finally {
    formatBusy.delete(mediaType);
  }
}

async function bookAction(book: Book, kind: 'monitor' | 'search'): Promise<void> {
  bookBusy.add(book.id);
  try {
    if (kind === 'monitor') {
      await booksApi.monitorBook(book.id, !book.monitored);
      await reload();
    } else {
      await booksApi.searchBook(book.id);
      notify.info('books.actions.book_search_started', { title: book.title });
    }
  } catch (error) {
    notifyError(notify, error, t, 'books.errors.action');
  } finally {
    bookBusy.delete(book.id);
  }
}

const deleteOpen = ref(false);
async function confirmDelete(deleteFiles: boolean, addImportExclusion: boolean): Promise<void> {
  busy.deleting = true;
  try {
    await booksApi.deleteAuthor(id.value, { deleteFiles, addImportExclusion });
    notify.success('books.actions.deleted', { name: title.value });
    deleteOpen.value = false;
    queryClient.removeQueries({ queryKey: booksKeys.author(id.value) });
    await reload();
    void router.push({ name: 'chaptarr-authors' });
  } catch (error) {
    notifyError(notify, error, t, 'books.errors.action');
  } finally {
    busy.deleting = false;
  }
}

const formatLabel = (mediaType: BookMediaType, monitored: boolean) =>
  t(monitored ? 'books.author.unmonitor_format' : 'books.author.monitor_format', {
    format: mediaType,
  });

// Barre d'actions fixe (mobile).
useActionBar(() =>
  smAndDown.value && author.value && !pageReadOnly.value
    ? {
        primary: {
          icon: msSearch,
          label: t('books.actions.search_monitored'),
          testId: 'author-search',
          loading: busy.search,
          onClick: () => void search(),
        },
        items: formats.value.map((item) => ({
          icon: item.icon,
          label: formatLabel(item.mediaType, item.monitored),
          testId: `author-monitor-${item.mediaType}`,
          loading: formatBusy.has(item.mediaType),
          pressed: item.monitored,
          onClick: () => void toggleFormat(item.mediaType, item.monitored),
        })),
        more: [
          {
            icon: msRefresh,
            label: t('books.actions.refresh'),
            testId: 'author-refresh',
            onClick: () => void refresh(),
          },
          {
            icon: msDelete,
            label: t('books.actions.delete_author'),
            testId: 'author-delete',
            color: 'error',
            onClick: () => (deleteOpen.value = true),
          },
        ],
      }
    : null,
);
</script>

<template>
  <div class="detail-page" data-test="author-detail">
    <ServiceDownBanner service="chaptarr" />
    <DetailLayout
      :title="title"
      :poster="poster"
      title-test="author-title"
      back-test="author-back"
      tone="book"
      service="chaptarr"
      @back="goBack"
    >
      <template v-if="author" #status>
        <DetailState
          :color="complete ? 'success' : 'error'"
          :icon="complete ? msCheckCircle : msError"
          :title="
            t('books.author.files_count', { files: author.bookFileCount, total: author.bookCount })
          "
          :subtitle="t(complete ? 'books.author.complete' : 'books.author.incomplete')"
        />
      </template>
      <template v-if="author" #meta>
        <div class="d-flex flex-wrap align-center ga-3 text-body-medium detail-soft my-2">
          <span v-for="part in meta" :key="part">{{ part }}</span>
          <span v-if="author.disambiguation" class="text-muted">{{ author.disambiguation }}</span>
        </div>
        <div class="d-flex flex-wrap ga-1 mb-2" data-test="author-formats">
          <v-chip
            v-for="item in formats"
            :key="item.mediaType"
            size="small"
            label
            :variant="item.monitored ? 'tonal' : 'outlined'"
            :color="item.monitored ? 'success' : undefined"
            :prepend-icon="item.icon"
            :data-test="`author-format-${item.mediaType}`"
            >{{ t(`books.media.${item.mediaType}`) }} ·
            {{ t(item.monitored ? 'books.book.monitored' : 'books.book.unmonitored') }}</v-chip
          >
        </div>
        <div v-if="author.genres.length > 0" class="d-flex flex-wrap ga-1 mb-2">
          <v-chip v-for="genre in author.genres" :key="genre" size="x-small" variant="tonal">{{
            genre
          }}</v-chip>
        </div>
        <div v-if="author.links.length > 0" class="d-flex flex-wrap ga-2" data-test="author-links">
          <a
            v-for="link in author.links"
            :key="link.url"
            :href="link.url"
            target="_blank"
            rel="noopener noreferrer"
            class="detail-link text-body-small d-inline-flex align-center ga-1"
            >{{ link.name }}<v-icon :icon="msOpenInNew" size="12"
          /></a>
        </div>
      </template>
      <template v-if="author" #actions>
        <v-btn
          v-write
          :prepend-icon="msSearch"
          color="primary"
          variant="flat"
          :loading="busy.search"
          data-test="author-search"
          @click="search"
          >{{ t('books.actions.search_monitored') }}</v-btn
        >
        <v-btn
          v-for="item in formats"
          :key="item.mediaType"
          v-write
          :prepend-icon="item.monitored ? msBookmarkFill : msBookmark"
          variant="outlined"
          :aria-pressed="item.monitored"
          :loading="formatBusy.has(item.mediaType)"
          :data-test="`author-monitor-${item.mediaType}`"
          @click="toggleFormat(item.mediaType, item.monitored)"
          >{{ formatLabel(item.mediaType, item.monitored) }}</v-btn
        >
        <v-btn
          v-write
          :icon="msRefresh"
          variant="outlined"
          :loading="busy.refresh"
          :aria-label="t('books.actions.refresh')"
          :title="t('books.actions.refresh')"
          data-test="author-refresh"
          @click="refresh"
        />
        <v-btn
          v-write
          :icon="msDelete"
          variant="outlined"
          color="error"
          :aria-label="t('books.actions.delete_author')"
          :title="t('books.actions.delete_author')"
          data-test="author-delete"
          @click="deleteOpen = true"
        />
      </template>

      <EmptyState v-if="notFound" :icon="msError" :title="t('books.errors.author_not_found')" />
      <EmptyState
        v-else-if="detail.isError.value && !author"
        :icon="msError"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="detail.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!author" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="service" />
      </div>
      <div v-else class="detail-page__cards">
        <DetailCard
          v-if="author.overview"
          :title="t('books.author.biography')"
          class="detail-page__wide"
        >
          <p class="text-body-medium detail-overview detail-overview--clamped">
            {{ author.overview }}
          </p>
        </DetailCard>
        <DetailCard
          :title="t('books.author.books')"
          :icon="msMenuBook"
          class="detail-page__wide"
          data-test="author-books"
        >
          <EmptyState v-if="books.length === 0" inline :title="t('books.author.no_books')" />
          <v-list v-else class="py-0 bg-transparent" lines="two">
            <v-list-item
              v-for="book in books"
              :key="book.id"
              :to="bookTo(book)"
              class="px-1"
              data-test="author-book-row"
            >
              <template #prepend>
                <v-avatar rounded="sm" size="48" color="surface-alt" class="me-3">
                  <v-img
                    v-if="book.cover"
                    :src="bookImageUrl('book', book.id, book.cover, 250) ?? ''"
                    cover
                  />
                  <v-icon v-else :icon="msMenuBook" />
                </v-avatar>
              </template>
              <v-list-item-title class="font-weight-medium">{{ book.title }}</v-list-item-title>
              <v-list-item-subtitle class="d-flex flex-wrap align-center ga-2">
                <span v-if="yearOf(book.releaseDate)" class="mono">{{
                  yearOf(book.releaseDate)
                }}</span>
                <MediaTypeChip v-if="book.mediaType" :media-type="book.mediaType" />
                <StatusDot
                  :label="t(`books.state.${bookState(book, now)}`)"
                  :color="BOOK_STATE_COLORS[bookState(book, now)]"
                />
                <span v-if="book.seriesTitle" class="text-truncate">{{ book.seriesTitle }}</span>
              </v-list-item-subtitle>
              <template #append>
                <div class="d-flex align-center" @click.prevent.stop>
                  <v-btn
                    v-write
                    :icon="msSearch"
                    size="small"
                    variant="text"
                    :disabled="bookBusy.has(book.id)"
                    :aria-label="t('books.actions.search')"
                    :title="t('books.actions.search')"
                    data-test="author-book-search"
                    @click="bookAction(book, 'search')"
                  />
                  <v-btn
                    v-write
                    :icon="book.monitored ? msBookmarkFill : msBookmark"
                    size="small"
                    variant="text"
                    :aria-pressed="book.monitored"
                    :disabled="bookBusy.has(book.id)"
                    :aria-label="
                      t(book.monitored ? 'books.actions.unmonitor' : 'books.actions.monitor')
                    "
                    :title="t(book.monitored ? 'books.actions.unmonitor' : 'books.actions.monitor')"
                    data-test="author-book-monitor"
                    @click="bookAction(book, 'monitor')"
                  />
                </div>
              </template>
            </v-list-item>
          </v-list>
        </DetailCard>
      </div>
    </DetailLayout>

    <BulkDeleteDialog
      v-model="deleteOpen"
      :titles="[title]"
      :loading="busy.deleting"
      i18n-prefix="books.delete_author"
      @confirm="confirmDelete"
    />
  </div>
</template>
