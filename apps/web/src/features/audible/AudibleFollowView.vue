<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un suivi Audible en page (#532, `/audible/:id`), composée comme la
// fiche d'une série (design/cinema/DESIGN.md §4 bis) : bandeau (couverture
// carrée, état : tomes sortis sur tomes connus ou état du livre, titre,
// auteurs, marché, prochain tome, dernier relevé), rangée d'actions
// (Vérifier, Audible, recherches et Chaptarr pour un livre suivi seul, Ne
// plus suivre ; sur mobile, la barre d'actions fixe), puis la liste des tomes. Le suivi est lu
// dans la liste du compte (`GET /api/audible`, relue toutes les 5 min).
// Suivi par tome (#533), comme une série de Sonarr : « Surveiller » dans la
// rangée d'actions (état repris dans les métadonnées), « Surveiller les
// nouveaux tomes » en tête de la liste d'une série, signet de chaque tome.
import type { AudibleBook } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { historyState } from '../../app/router/history-state';
import { useActionBar, type ActionBarItem } from '../../app/service-chrome';
import { useNotifyStore } from '../../app/stores/notify';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import DetailState from '../../components/ds/DetailState.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import {
  msAdd,
  msBookmark,
  msBookmarkFill,
  msCheckCircle,
  msDelete,
  msError,
  msEventUpcoming,
  msHeadphones,
  msManageSearch,
  msOpenInNew,
  msSearch,
  msSync,
  msWarning,
} from '../../components/symbols';
import BookAddDialog from '../books/BookAddDialog.vue';
import AudibleBookList from './AudibleBookList.vue';
import AudiobookVersionsDialog from './AudiobookVersionsDialog.vue';
import { useBookSearches } from './audiobook-search';
import {
  audibleImageUrl,
  chaptarrTerm,
  followColor,
  followMonitored,
  hasSearchable,
  marketLabel,
  nextBook,
  releasedCount,
  useAudibleActions,
  useAudibleFollows,
} from './audible-api';

const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();
const follows = useAudibleFollows();
const { check, unfollow, monitor, monitorBooks, searchMissing } = useAudibleActions();

const id = computed(() => Number(route.params.id) || 0);
const data = computed(() => follows.data.value);
const follow = computed(() => data.value?.follows.find((item) => item.id === id.value) ?? null);
const chaptarr = computed(() => data.value?.chaptarr ?? false);
const audiobooks = computed(() => data.value?.audiobooks ?? false);
const notFound = computed(() => data.value !== undefined && follow.value === null);

const title = computed(() => follow.value?.title ?? '');
const poster = computed(() => audibleImageUrl(follow.value?.image ?? null));

/** État du bandeau : échec du relevé, sinon tomes sortis (série) ou état du livre. */
const state = computed(() => {
  const current = follow.value;
  if (current === null) return null;
  if (current.lastError !== null)
    return { color: 'error', icon: msError, title: t('audible.follow.error_short') };
  const color = followColor(current);
  const icon = current.nextAsin === null ? msCheckCircle : msEventUpcoming;
  const book = current.books[0];
  if (current.kind === 'book' && book !== undefined)
    return { color, icon, title: t(`audible.book.state.${book.state}`) };
  return { color, icon, title: t('audible.follow.released', releasedCount(current)) };
});

/** Prochain tome annoncé, en entier. */
const nextLine = computed(() => {
  const book = follow.value === null ? null : nextBook(follow.value);
  if (book?.releaseDate == null) return t('audible.follow.no_next');
  return t('audible.follow.next', {
    sequence: book.sequence ?? 'none',
    title: book.title,
    date: format.date(book.releaseDate),
  });
});

const checkedLine = computed(() => {
  const at = follow.value?.lastCheckedAt ?? null;
  return at === null
    ? t('audible.follow.never')
    : t('audible.follow.checked', { date: format.dateTime(at) });
});

/** Livre suivi seul : son tome porte le bouton Chaptarr de la rangée d'actions. */
const soleBook = computed(() =>
  follow.value?.kind === 'book' && chaptarr.value ? (follow.value.books[0] ?? null) : null,
);

function goBack(): void {
  const list = router.resolve({ name: 'audible' });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(list.path)) router.back();
  else void router.push(list);
}

function verify(): void {
  if (follow.value === null) return;
  check.mutate(follow.value.id, {
    onSuccess: () => {
      notify.success('audible.flash.checked');
    },
    onError: (error) => {
      notifyError(notify, error, t, 'audible.error.failed');
    },
  });
}

// Suivi par tome (#533).
const monitored = computed(() => follow.value !== null && followMonitored(follow.value));
const monitorBusy = computed(() => monitor.isPending.value || monitorBooks.isPending.value);
function onMonitorError(error: unknown): void {
  notifyError(notify, error, t, 'audible.error.failed');
}
function toggleMonitor(): void {
  if (follow.value === null) return;
  monitor.mutate({ id: follow.value.id, monitored: !monitored.value }, { onError: onMonitorError });
}
function setMonitorNew(value: boolean | null): void {
  if (follow.value === null) return;
  monitor.mutate({ id: follow.value.id, monitorNew: value === true }, { onError: onMonitorError });
}
function monitorTomes(asins: string[], value: boolean): void {
  if (follow.value === null) return;
  monitorBooks.mutate(
    { id: follow.value.id, asins, monitored: value },
    { onError: onMonitorError },
  );
}

// « Chercher les manquants » (#512) : tomes suivis, sortis et absents, cherchés aussitôt.
const canSearchMissing = computed(
  () =>
    (data.value?.audiobooksDownload ?? false) &&
    follow.value !== null &&
    monitored.value &&
    hasSearchable(follow.value),
);
function searchMissingBooks(): void {
  if (follow.value === null) return;
  searchMissing.mutate(follow.value.id, {
    onSuccess: ({ queued }) => {
      notify.success('audiobooks.auto_search.queued', { count: queued });
    },
    onError: (error) => {
      notifyError(notify, error, t, 'audible.error.failed');
    },
  });
}

const confirmRemove = ref(false);
function remove(): void {
  if (follow.value === null) return;
  const removed = follow.value.title;
  unfollow.mutate(follow.value.id, {
    onSuccess: () => {
      notify.success('audible.flash.unfollowed', { title: removed });
      void router.replace({ name: 'audible' });
    },
    onError: (error) => {
      notifyError(notify, error, t, 'audible.error.failed');
    },
  });
}

function openAudible(): void {
  if (follow.value !== null) window.open(follow.value.url, '_blank', 'noopener');
}

// Chaptarr : fiche du livre, ou boîte d'ajout en livre audio, recherche préremplie.
const adding = ref<AudibleBook | null>(null);
const addOpen = ref(false);
function addToChaptarr(book: AudibleBook): void {
  adding.value = book;
  addOpen.value = true;
}
function showBook(chaptarrId: number | null): void {
  if (chaptarrId === null) return;
  void router.push({ name: 'chaptarr-book', params: { id: String(chaptarrId) } });
}
function chaptarrAction(book: AudibleBook): void {
  if (book.chaptarrId != null) showBook(book.chaptarrId);
  else addToChaptarr(book);
}

// Recherches d'un tome disponible (chaîne « Livres audio », #510, #628) :
// automatique (envoi de la meilleure version) et interactive (versions).
const searches = useBookSearches(() => follow.value?.id ?? 0);
const { interactiveBook, interactiveOpen } = searches;
const canDownload = computed(() => data.value?.audiobooksDownload ?? false);
/** Livre suivi seul et disponible : ses recherches dans la rangée d'actions. */
const soleSearchable = computed(() =>
  audiobooks.value && soleBook.value?.state === 'released' ? soleBook.value : null,
);

// Mobile : barre d'actions fixe, « Vérifier » en action principale.
useActionBar(() => {
  if (!smAndDown.value || follow.value === null) return null;
  const items: ActionBarItem[] = [
    {
      icon: monitored.value ? msBookmarkFill : msBookmark,
      label: t(monitored.value ? 'audible.monitor.unmonitor' : 'audible.monitor.monitor'),
      testId: 'audible-follow-monitor',
      loading: monitor.isPending.value,
      pressed: monitored.value,
      onClick: toggleMonitor,
    },
    {
      icon: msOpenInNew,
      label: t('audible.action.open'),
      testId: 'audible-open',
      onClick: openAudible,
    },
  ];
  const sole = soleSearchable.value;
  if (sole !== null) {
    if (canDownload.value)
      items.push({
        icon: msSearch,
        label: t('audiobooks.action.search'),
        testId: 'audible-follow-search',
        loading: searches.searching(sole.asin),
        onClick: () => {
          searches.autoSearch(sole);
        },
      });
    items.push({
      icon: msManageSearch,
      label: t('audiobooks.action.interactive'),
      testId: 'audible-follow-interactive',
      onClick: () => {
        searches.interactive(sole);
      },
    });
  }
  if (canSearchMissing.value)
    items.push({
      icon: msSearch,
      label: t('audiobooks.auto_search.search_missing'),
      testId: 'audible-search-missing',
      loading: searchMissing.isPending.value,
      onClick: searchMissingBooks,
    });
  const book = soleBook.value;
  if (book?.chaptarrId !== undefined)
    items.push({
      icon: book.chaptarrId === null ? msAdd : msCheckCircle,
      label: t(
        book.chaptarrId === null ? 'audible.action.add_chaptarr' : 'audible.book.in_chaptarr',
      ),
      testId: 'audible-follow-chaptarr',
      onClick: () => {
        chaptarrAction(book);
      },
    });
  items.push({
    icon: msDelete,
    label: t('audible.action.unfollow'),
    testId: 'audible-unfollow',
    color: 'error',
    onClick: () => (confirmRemove.value = true),
  });
  return {
    primary: {
      icon: msSync,
      label: t('audible.action.check'),
      testId: 'audible-check',
      loading: check.isPending.value,
      onClick: verify,
    },
    items,
  };
});
</script>

<template>
  <div class="detail-page" data-test="audible-follow-detail">
    <ServiceDownBanner service="audible" />
    <DetailLayout
      :title="title"
      :poster="poster"
      square
      title-test="audible-follow-title"
      back-test="audible-follow-back"
      tone="book"
      service="audible"
      @back="goBack"
    >
      <template v-if="state" #status>
        <DetailState
          :color="state.color"
          :icon="state.icon"
          :title="state.title"
          data-test="audible-follow-state"
        />
      </template>
      <template v-if="follow" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft" data-test="audible-follow-meta">
          <span>{{ t(`audible.kind.${follow.kind}`) }}</span>
          <span v-if="follow.authors">{{ follow.authors }}</span>
          <span>{{ marketLabel(follow.market) }}</span>
          <span data-test="audible-follow-monitored">{{
            t(monitored ? 'audible.monitor.on' : 'audible.monitor.off')
          }}</span>
          <span v-if="follow.kind === 'series'" class="num">{{
            t('audible.follow.books', { count: follow.books.length })
          }}</span>
        </MetaLine>
        <!-- Lignes longues (titre du prochain tome) : hors de MetaLine, qui
             couperait le début d'un élément plus large que la ligne. -->
        <div class="detail-meta detail-soft audible-follow__lines">
          <span data-test="audible-follow-next">{{ nextLine }}</span>
          <span class="num">{{ checkedLine }}</span>
        </div>
      </template>
      <!-- Actions (grand écran ; sur mobile, la barre d'actions fixe). -->
      <template v-if="follow" #actions>
        <v-btn
          :prepend-icon="msSync"
          color="primary"
          variant="flat"
          :loading="check.isPending.value"
          data-test="audible-check"
          @click="verify"
          >{{ t('audible.action.check') }}</v-btn
        >
        <v-btn
          :href="follow.url"
          target="_blank"
          rel="noopener"
          :prepend-icon="msOpenInNew"
          variant="outlined"
          data-test="audible-open"
          >{{ t('audible.action.open') }}</v-btn
        >
        <v-btn
          :prepend-icon="monitored ? msBookmarkFill : msBookmark"
          variant="outlined"
          :aria-pressed="monitored"
          :loading="monitor.isPending.value"
          data-test="audible-follow-monitor"
          @click="toggleMonitor"
          >{{ t(monitored ? 'audible.monitor.unmonitor' : 'audible.monitor.monitor') }}</v-btn
        >
        <template v-if="soleSearchable">
          <v-btn
            v-if="canDownload"
            :prepend-icon="msSearch"
            variant="outlined"
            :loading="searches.searching(soleSearchable.asin)"
            data-test="audible-follow-search"
            @click="searches.autoSearch(soleSearchable)"
            >{{ t('audiobooks.action.search') }}</v-btn
          >
          <v-btn
            :prepend-icon="msManageSearch"
            variant="outlined"
            data-test="audible-follow-interactive"
            @click="searches.interactive(soleSearchable)"
            >{{ t('audiobooks.action.interactive') }}</v-btn
          >
        </template>
        <v-btn
          v-if="canSearchMissing"
          :prepend-icon="msSearch"
          variant="outlined"
          :title="t('audiobooks.auto_search.search_missing_hint')"
          :loading="searchMissing.isPending.value"
          data-test="audible-search-missing"
          @click="searchMissingBooks"
          >{{ t('audiobooks.auto_search.search_missing') }}</v-btn
        >
        <template v-if="soleBook && soleBook.chaptarrId !== undefined">
          <v-btn
            :prepend-icon="soleBook.chaptarrId === null ? msAdd : msCheckCircle"
            variant="outlined"
            data-test="audible-follow-chaptarr"
            @click="chaptarrAction(soleBook)"
            >{{
              t(
                soleBook.chaptarrId === null
                  ? 'audible.action.add_chaptarr'
                  : 'audible.book.in_chaptarr',
              )
            }}</v-btn
          >
        </template>
        <v-btn
          :prepend-icon="msDelete"
          color="error"
          variant="outlined"
          data-test="audible-unfollow"
          @click="confirmRemove = true"
          >{{ t('audible.action.unfollow') }}</v-btn
        >
      </template>

      <EmptyState
        v-if="notFound"
        :icon="msError"
        :title="t('audible.error.follow_not_found')"
        data-test="audible-follow-not-found"
      >
        <v-btn variant="tonal" :to="{ name: 'audible' }">{{ t('audible.title') }}</v-btn>
      </EmptyState>
      <EmptyState
        v-else-if="follows.isError.value && !follow"
        :icon="msWarning"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="follows.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!follow" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <div v-else class="detail-page__cards">
        <v-alert
          v-if="follow.lastError"
          data-test="audible-follow-error"
          type="error"
          variant="tonal"
          density="compact"
          class="detail-page__wide"
          >{{ t(`audible.error.${follow.lastError}`) }}</v-alert
        >
        <DetailCard
          :title="t('audible.detail.books')"
          :icon="msHeadphones"
          class="detail-page__wide"
          data-test="audible-follow-books"
        >
          <template v-if="follow.kind === 'series'" #actions>
            <v-switch
              :model-value="follow.monitorNew !== false"
              :label="t('audible.monitor.new')"
              :disabled="!monitored || monitorBusy"
              color="primary"
              density="compact"
              hide-details
              inset
              data-test="audible-follow-monitor-new"
              @update:model-value="setMonitorNew"
            />
          </template>
          <AudibleBookList
            :follow-id="follow.id"
            :books="follow.books"
            :chaptarr="chaptarr"
            :audiobooks="audiobooks"
            :can-download="canDownload"
            :searching="searches.searching"
            :follow-monitored="monitored"
            :monitor-busy="monitorBusy"
            @monitor="monitorTomes"
            @search="searches.autoSearch"
            @interactive="searches.interactive"
            @add-chaptarr="addToChaptarr"
            @show-chaptarr="showBook"
          />
        </DetailCard>
      </div>
    </DetailLayout>

    <ConfirmDialog
      v-if="follow"
      v-model="confirmRemove"
      :message="t('audible.unfollow_confirm', { title: follow.title })"
      :confirm-label="t('audible.action.unfollow')"
      danger
      @confirm="remove"
    />
    <AudiobookVersionsDialog
      v-if="follow && audiobooks"
      v-model="interactiveOpen"
      :follow-id="follow.id"
      :book="interactiveBook"
    />
    <BookAddDialog
      v-if="follow && chaptarr"
      v-model="addOpen"
      :initial-term="adding ? chaptarrTerm(adding, follow.authors) : ''"
      initial-media-type="audiobook"
      @show="showBook"
    />
  </div>
</template>

<style scoped>
.audible-follow__lines {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
</style>
