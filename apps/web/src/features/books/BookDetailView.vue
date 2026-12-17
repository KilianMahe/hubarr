<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un livre Chaptarr (lot 36, `/livres/:id`) : bandeau (couverture,
// état, type de média, auteur, date, série, pages ou durée, narrateur),
// actions (rechercher, suivi, supprimer, « Suivre sur Audible » #461),
// résumé, puis fichiers présents (chemin, qualité, taille). Le fil d'Ariane
// passe par la fiche de l'auteur. Puce « Dans BookOrbit » (#528) : le livre
// retrouvé dans BookOrbit, avec sa progression, mène à sa fiche ; lue
// seulement si BookOrbit est configuré et lisible par le compte.
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { historyState } from '../../app/router/history-state';
import { useDisplay } from 'vuetify';
import { pageReadOnly, vWrite } from '../../app/access';
import { ApiError } from '../../app/api/client';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import { useActionBar } from '../../app/service-chrome';
import { useNotifyStore } from '../../app/stores/notify';
import BulkDeleteDialog from '../../components/BulkDeleteDialog.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ImportFollowButton from '../../components/ImportFollowButton.vue';
import { importFollowAction, readOnlyBar, useImportFollow } from '../profile/import-follows';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import DetailState from '../../components/ds/DetailState.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msBookmark,
  msBookmarkFill,
  msCheckCircle,
  msDelete,
  msDescription,
  msError,
  msHeadphones,
  msSearch,
} from '../../components/symbols';
import AudibleBookMatchDialog from '../audible/AudibleBookMatchDialog.vue';
import { useAudibleActions } from '../audible/audible-api';
import { audibleChaptarrAction, useAudibleChaptarr } from '../audible/audible-chaptarr';
import { bookImageUrl, booksApi, booksKeys } from './books-api';
import { BOOK_STATE_COLORS, bookState, bookorbitChip, formatBookDuration } from './books';
import MediaTypeChip from './MediaTypeChip.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const notify = useNotifyStore();
const format = useFormat();
const { smAndDown } = useDisplay();
const session = useSessionStore();

const id = computed(() => Number(route.params.id) || 0);
const now = Date.now();

const detail = useQuery({
  queryKey: computed(() => booksKeys.book(id.value)),
  queryFn: ({ signal }) => booksApi.book(id.value, signal),
  enabled: computed(() => id.value > 0),
  retry: false,
});
const book = computed(() => detail.data.value?.book);
const author = computed(() => detail.data.value?.author);
const files = computed(() => detail.data.value?.files ?? []);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => book.value?.title ?? '');

// « Dans BookOrbit » (#528) : rien n'est demandé sans accès à BookOrbit.
const bookorbitReadable = computed(
  () => isConfigured(session.services, 'bookorbit') && session.can('bookorbit', null, 'read'),
);
const bookorbitQuery = useQuery({
  queryKey: computed(() => booksKeys.bookorbit(id.value)),
  queryFn: ({ signal }) => booksApi.bookorbit(id.value, signal),
  enabled: computed(() => bookorbitReadable.value && book.value !== undefined),
  retry: false,
  staleTime: 5 * 60_000,
});
const inBookorbit = computed(() =>
  bookorbitReadable.value ? (bookorbitQuery.data.value?.match ?? null) : null,
);
const bookorbitLabel = computed(() => {
  if (inBookorbit.value === null) return '';
  const chip = bookorbitChip(inBookorbit.value);
  return t(chip.key, { progress: chip.progress ?? 0 });
});
// « Me notifier des sorties » (#458) : import de ce livre.
const importFollow = useImportFollow(() =>
  book.value ? { kind: 'book', slug: null, itemId: book.value.id, title: title.value } : null,
);
// « Suivre sur Audible » (#461) : livre ou série ; « Ne plus suivre » si déjà suivi.
const audible = useAudibleChaptarr('book', book);
const { unfollow } = useAudibleActions();
const audibleTitles = computed(() => audible.linked.value.map((follow) => follow.title).join(', '));
async function audibleUnfollow(): Promise<void> {
  const titles = audibleTitles.value;
  try {
    for (const follow of audible.linked.value) await unfollow.mutateAsync(follow.id);
    notify.success('audible.flash.unfollowed', { title: titles });
  } catch (error) {
    notifyError(notify, error, t, 'audible.error.failed');
  }
}
const cover = computed(() =>
  book.value ? bookImageUrl('book', book.value.id, book.value.cover, 500) : null,
);
const state = computed(() => (book.value ? bookState(book.value, now) : 'missing'));
const authorTo = computed(() =>
  author.value ? { name: 'chaptarr-author', params: { id: String(author.value.id) } } : null,
);
const parent = computed(() =>
  author.value && authorTo.value ? { label: author.value.name, to: authorTo.value } : null,
);
const meta = computed(() => {
  const current = book.value;
  if (!current) return [];
  return [
    current.releaseDate === null ? null : format.date(current.releaseDate),
    current.seriesTitle,
    current.mediaType === 'audiobook'
      ? formatBookDuration(current.durationMinutes)
      : current.pageCount > 0
        ? t('books.book.pages', { count: current.pageCount })
        : null,
    current.narrator ? t('books.book.narrator', { name: current.narrator }) : null,
    current.sizeOnDisk > 0 ? format.bytes(current.sizeOnDisk) : null,
  ].filter((part): part is string => part !== null && part !== '');
});

function goBack(): void {
  const target = router.resolve(authorTo.value ?? { name: 'chaptarr' });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  const library = router.resolve({ name: 'chaptarr' });
  if (typeof back === 'string' && (back === target.fullPath || back.startsWith(library.path)))
    router.back();
  else void router.push(target);
}

// ── Actions ─────────────────────────────────────────────────────────────────

const busy = reactive({ monitor: false, search: false, deleting: false });

async function toggleMonitor(): Promise<void> {
  if (!book.value) return;
  busy.monitor = true;
  try {
    await booksApi.monitorBook(id.value, !book.value.monitored);
    await queryClient.invalidateQueries({ queryKey: booksKeys.all() });
  } catch (error) {
    notifyError(notify, error, t, 'books.errors.action');
  } finally {
    busy.monitor = false;
  }
}

async function search(): Promise<void> {
  busy.search = true;
  try {
    await booksApi.searchBook(id.value);
    notify.info('books.actions.book_search_started', { title: title.value });
  } catch (error) {
    notifyError(notify, error, t, 'books.errors.action');
  } finally {
    busy.search = false;
  }
}

const deleteOpen = ref(false);
async function confirmDelete(deleteFiles: boolean, addImportExclusion: boolean): Promise<void> {
  busy.deleting = true;
  try {
    await booksApi.deleteBook(id.value, { deleteFiles, addImportExclusion });
    notify.success('books.actions.deleted', { name: title.value });
    deleteOpen.value = false;
    queryClient.removeQueries({ queryKey: booksKeys.book(id.value) });
    await queryClient.invalidateQueries({ queryKey: booksKeys.all() });
    void router.push(authorTo.value ?? { name: 'chaptarr' });
  } catch (error) {
    notifyError(notify, error, t, 'books.errors.action');
  } finally {
    busy.deleting = false;
  }
}

useActionBar(() =>
  smAndDown.value && book.value && pageReadOnly.value
    ? readOnlyBar([...audibleChaptarrAction(audible, t), ...importFollowAction(importFollow, t)])
    : smAndDown.value && book.value
      ? {
          primary: {
            icon: msSearch,
            label: t('books.actions.search'),
            testId: 'book-search',
            loading: busy.search,
            onClick: () => void search(),
          },
          items: [
            {
              icon: book.value.monitored ? msBookmarkFill : msBookmark,
              label: t(book.value.monitored ? 'books.actions.unmonitor' : 'books.actions.monitor'),
              testId: 'book-monitor',
              loading: busy.monitor,
              pressed: book.value.monitored,
              onClick: () => void toggleMonitor(),
            },
          ],
          more: [
            ...audibleChaptarrAction(audible, t),
            ...importFollowAction(importFollow, t),
            {
              icon: msDelete,
              label: t('books.actions.delete'),
              testId: 'book-delete',
              color: 'error',
              onClick: () => (deleteOpen.value = true),
            },
          ],
        }
      : null,
);
</script>

<template>
  <div class="detail-page" data-test="book-detail">
    <ServiceDownBanner service="chaptarr" />
    <DetailLayout
      :title="title"
      :poster="cover"
      title-test="book-title"
      back-test="book-back"
      tone="book"
      service="chaptarr"
      :parent="parent"
      @back="goBack"
    >
      <template v-if="book" #status>
        <DetailState
          :color="BOOK_STATE_COLORS[state]"
          :icon="state === 'downloaded' ? msCheckCircle : msError"
          :title="t(`books.state.${state}`)"
          :subtitle="book.monitored ? t('books.book.monitored') : t('books.book.unmonitored')"
        />
      </template>
      <template v-if="book" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft">
          <MediaTypeChip v-if="book.mediaType" :media-type="book.mediaType" />
          <router-link
            v-if="inBookorbit"
            :to="{ name: 'bookorbit-book', params: { id: String(inBookorbit.id) } }"
            class="book-bookorbit"
            :title="t('books.book.bookorbit.open', { method: inBookorbit.method })"
            :data-method="inBookorbit.method"
            data-test="book-bookorbit"
          >
            <StatusChip :label="bookorbitLabel" color="success" :icon="msCheckCircle" />
          </router-link>
          <router-link
            v-if="author && authorTo"
            :to="authorTo"
            class="detail-link"
            data-test="book-author"
            >{{ author.name }}</router-link
          >
          <span v-for="part in meta" :key="part" class="num">{{ part }}</span>
          <span v-if="book.disambiguation">{{ book.disambiguation }}</span>
          <span v-for="genre in book.genres" :key="genre">{{ genre }}</span>
        </MetaLine>
      </template>
      <template v-if="book" #actions>
        <v-btn
          v-write
          :prepend-icon="msSearch"
          color="primary"
          variant="flat"
          :loading="busy.search"
          data-test="book-search"
          @click="search"
          >{{ t('books.actions.search') }}</v-btn
        >
        <v-btn
          v-write
          :prepend-icon="book.monitored ? msBookmarkFill : msBookmark"
          variant="outlined"
          :aria-pressed="book.monitored"
          :loading="busy.monitor"
          data-test="book-monitor"
          @click="toggleMonitor"
          >{{ t(book.monitored ? 'books.actions.unmonitor' : 'books.actions.monitor') }}</v-btn
        >
        <v-btn
          v-if="audible.ready.value"
          :prepend-icon="msHeadphones"
          variant="outlined"
          :color="audible.linked.value.length > 0 ? 'primary' : undefined"
          :loading="unfollow.isPending.value"
          data-test="audible-chaptarr"
          @click="audible.trigger()"
          >{{ t(audible.labelKey.value) }}</v-btn
        >
        <v-btn
          v-write
          :icon="msDelete"
          variant="outlined"
          color="error"
          :aria-label="t('books.actions.delete')"
          :title="t('books.actions.delete')"
          data-test="book-delete"
          @click="deleteOpen = true"
        />
        <ImportFollowButton :follow="importFollow" />
      </template>

      <EmptyState v-if="notFound" :icon="msError" :title="t('books.errors.book_not_found')" />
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
          v-if="book.overview"
          :title="t('books.book.overview')"
          class="detail-page__wide"
        >
          <p class="text-body-medium detail-overview detail-overview--clamped">
            {{ book.overview }}
          </p>
        </DetailCard>
        <DetailCard
          :title="t('books.book.files')"
          :icon="msDescription"
          class="detail-page__wide"
          data-test="book-files"
        >
          <EmptyState v-if="files.length === 0" inline :title="t('books.book.no_files')" />
          <ul v-else class="hb-list-card hb-list-card--flush">
            <li
              v-for="file in files"
              :key="file.id"
              class="hb-list-card__row hb-list-card__row--stacked"
              data-test="book-file"
            >
              <code class="book-file__path">{{ file.path ?? '—' }}</code>
              <MetaLine>
                <span v-if="file.quality">{{ file.quality }}</span>
                <span class="num">{{ format.bytes(file.size) }}</span>
                <span v-if="file.narrator">{{ file.narrator }}</span>
                <span v-if="file.dateAdded" class="num">{{ format.date(file.dateAdded) }}</span>
              </MetaLine>
            </li>
          </ul>
        </DetailCard>
      </div>
    </DetailLayout>

    <BulkDeleteDialog
      v-model="deleteOpen"
      :titles="[title]"
      :loading="busy.deleting"
      i18n-prefix="books.delete"
      @confirm="confirmDelete"
    />
    <template v-if="audible.ready.value && book">
      <AudibleBookMatchDialog v-model="audible.dialog.value" :book-id="book.id" :title="title" />
      <ConfirmDialog
        v-model="audible.confirm.value"
        :message="t('audible.chaptarr.unfollow_confirm', { titles: audibleTitles })"
        :confirm-label="t('audible.action.unfollow')"
        danger
        @confirm="audibleUnfollow"
      />
    </template>
  </div>
</template>

<style scoped>
.book-bookorbit {
  display: inline-flex;
  border-radius: var(--hb-radius-badge);
  text-decoration: none;
}
.book-file__path {
  font-family: var(--hb-font-mono);
  font-size: var(--hb-text-secondary);
  overflow-wrap: anywhere;
}
</style>
