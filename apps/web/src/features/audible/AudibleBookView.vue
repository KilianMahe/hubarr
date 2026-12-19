<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un tome d'un suivi Audible (#532, `/audible/:id/livres/:asin`),
// composée comme celle d'un film ou d'un livre Chaptarr (DESIGN.md §4 bis) :
// bandeau (couverture carrée, état et date, titre, auteurs, série et tome,
// chiffres clés : narrateurs, durée, langue, éditeur, version ; état du
// dernier téléchargement de la chaîne « Livres audio », #531), rangée
// d'actions (Rechercher et Recherche interactive comme un film de Radarr,
// #628 ; Importer dans BookOrbit #511, Audible, Chaptarr ; sur mobile, la
// barre d'actions fixe), puis le résumé. Le tome vient de la liste des suivis du compte ; la
// fiche du catalogue (`GET /api/audible/:id/livres/:asin`) le complète : si
// Audible ne répond pas, la page garde le tome et le signale.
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
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailFacts from '../../components/ds/DetailFacts.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import DetailState from '../../components/ds/DetailState.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import {
  msAdd,
  msCheckCircle,
  msError,
  msEventUpcoming,
  msManageSearch,
  msOpenInNew,
  msSearch,
  msUpload,
  msWarning,
} from '../../components/symbols';
import BookAddDialog from '../books/BookAddDialog.vue';
import { formatBookDuration } from '../books/books';
import AudiobookDownloadChip from './AudiobookDownloadChip.vue';
import AudiobookVersionsDialog from './AudiobookVersionsDialog.vue';
import { useBookSearches } from './audiobook-search';
import {
  BOOK_STATE_COLORS,
  BOOK_STATUS_COLORS,
  autoSearchHint,
  bookStatus,
  audibleImageUrl,
  audibleLanguageLabel,
  chaptarrTerm,
  importable,
  marketLabel,
  useAudibleBookDetails,
  useAudibleFollows,
  useAudiobookImport,
} from './audible-api';

const { t, locale } = useI18n();
const format = useFormat();
const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();
const follows = useAudibleFollows();

const id = computed(() => Number(route.params.id) || 0);
const asin = computed(() => (typeof route.params.asin === 'string' ? route.params.asin : ''));
const data = computed(() => follows.data.value);
const follow = computed(() => data.value?.follows.find((item) => item.id === id.value) ?? null);
const book = computed<AudibleBook | null>(
  () => follow.value?.books.find((item) => item.asin === asin.value) ?? null,
);
const chaptarr = computed(() => data.value?.chaptarr ?? false);
const audiobooks = computed(() => data.value?.audiobooks ?? false);
const notFound = computed(() => data.value !== undefined && book.value === null);
/** Recherche automatique du tome (#512) : en recherche, ou dernier essai et prochain. */
const autoHint = computed(() => (book.value === null ? null : autoSearchHint(t, book.value)));

const details = useAudibleBookDetails(
  () => (book.value === null ? 0 : id.value),
  () => asin.value,
);
const info = computed(() => details.data.value ?? null);

const title = computed(() => {
  const current = book.value;
  if (current === null) return '';
  return current.subtitle === null ? current.title : `${current.title} — ${current.subtitle}`;
});
const poster = computed(() => audibleImageUrl(book.value?.image ?? null));

const followTo = computed(() => ({ name: 'audible-follow', params: { id: String(id.value) } }));
const parent = computed(() =>
  follow.value === null ? null : { label: follow.value.title, to: followTo.value },
);

/** État du bandeau : état du tome, date de sortie en sous-titre. */
const state = computed(() => {
  const current = book.value;
  if (current === null) return null;
  return {
    color: BOOK_STATE_COLORS[current.state],
    icon: current.state === 'released' ? msCheckCircle : msEventUpcoming,
    title: t(`audible.book.state.${current.state}`),
    subtitle:
      current.state !== 'unknown' && current.releaseDate !== null
        ? (format.date(current.releaseDate) ?? '')
        : '',
  };
});

/** Auteurs : ceux du catalogue, sinon ceux du suivi. */
const authors = computed(() => {
  const fromCatalog = info.value?.authors ?? '';
  return fromCatalog === '' ? (follow.value?.authors ?? '') : fromCatalog;
});

const facts = computed(() => {
  const value = info.value;
  if (value === null) return [];
  return [
    { key: 'narrators', label: t('audible.page.narrators'), value: value.narrators },
    {
      key: 'runtime',
      label: t('audible.page.runtime'),
      value: value.runtimeMinutes === null ? null : formatBookDuration(value.runtimeMinutes),
    },
    {
      key: 'language',
      label: t('audible.page.language'),
      value: value.language === null ? null : audibleLanguageLabel(value.language, locale.value),
    },
    { key: 'publisher', label: t('audible.page.publisher'), value: value.publisher },
    {
      key: 'format',
      label: t('audible.page.format'),
      value: value.format === null ? null : t(`audible.page.formats.${value.format}`),
    },
  ].filter((fact): fact is { key: string; label: string; value: string } => !!fact.value);
});

/**
 * Retour à la page d'où vient la fiche (suivi, onglets « À venir » et
 * « Sorties », Calendrier) ; ouverte directement (lien, notification) : la
 * fiche du suivi.
 */
function goBack(): void {
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string') router.back();
  else void router.push(followTo.value);
}

function openAudible(): void {
  if (book.value !== null) window.open(book.value.url, '_blank', 'noopener');
}

/**
 * Recherches du tome disponible (chaîne « Livres audio », #510, #628) :
 * interactive (versions), et automatique si le compte peut envoyer au client.
 */
const searchable = computed(() => audiobooks.value && book.value?.state === 'released');
const canAutoSearch = computed(() => searchable.value && (data.value?.audiobooksDownload ?? false));
const searches = useBookSearches(() => follow.value?.id ?? 0);
const versionsOpen = searches.interactiveOpen;
const autoSearching = computed(() =>
  book.value === null ? false : searches.searching(book.value.asin),
);
function autoSearch(): void {
  if (book.value !== null) searches.autoSearch(book.value);
}

/** « Importer dans BookOrbit » (#511) : dernier téléchargement en cours ou fini. */
const canImport = computed(() => importable(data.value, book.value));
const notify = useNotifyStore();
const importer = useAudiobookImport();
function startImport(): void {
  if (book.value === null) return;
  importer.mutate(
    { followId: id.value, asin: book.value.asin },
    {
      onSuccess: () => {
        notify.success('audiobooks.import.started');
      },
      onError: (error) => {
        notifyError(notify, error, t, 'audiobooks.import_error.upload_failed');
      },
    },
  );
}

// Chaptarr : fiche du livre, ou boîte d'ajout en livre audio, recherche préremplie.
const chaptarrId = computed(() =>
  chaptarr.value && book.value !== null ? book.value.chaptarrId : undefined,
);
const addOpen = ref(false);
function showBook(target: number | null): void {
  if (target === null) return;
  void router.push({ name: 'chaptarr-book', params: { id: String(target) } });
}
function chaptarrAction(): void {
  if (chaptarrId.value === undefined) return;
  if (chaptarrId.value === null) addOpen.value = true;
  else showBook(chaptarrId.value);
}

// Mobile : barre d'actions fixe ; action principale « Rechercher » (sinon
// « Recherche interactive ») s'il y a lieu, sinon « Ouvrir sur Audible ».
useActionBar(() => {
  if (!smAndDown.value || book.value === null) return null;
  const open: ActionBarItem = {
    icon: msOpenInNew,
    label: t('audible.action.open'),
    testId: 'audible-book-open',
    onClick: openAudible,
  };
  const auto: ActionBarItem = {
    icon: msSearch,
    label: t('audiobooks.action.search'),
    testId: 'audible-book-search',
    loading: autoSearching.value,
    onClick: autoSearch,
  };
  const interactive: ActionBarItem = {
    icon: msManageSearch,
    label: t('audiobooks.action.interactive'),
    testId: 'audible-book-interactive',
    onClick: () => (versionsOpen.value = true),
  };
  const items: ActionBarItem[] = searchable.value ? [open] : [];
  if (canAutoSearch.value) items.unshift(interactive);
  if (canImport.value)
    items.unshift({
      icon: msUpload,
      label: t('audiobooks.action.import'),
      testId: 'audible-book-import',
      onClick: startImport,
    });
  if (chaptarrId.value !== undefined)
    items.push({
      icon: chaptarrId.value === null ? msAdd : msCheckCircle,
      label: t(
        chaptarrId.value === null ? 'audible.action.add_chaptarr' : 'audible.book.in_chaptarr',
      ),
      testId: 'audible-book-chaptarr',
      onClick: chaptarrAction,
    });
  return {
    primary: canAutoSearch.value ? auto : searchable.value ? interactive : open,
    items,
  };
});
</script>

<template>
  <div class="detail-page" data-test="audible-book-detail">
    <ServiceDownBanner service="audible" />
    <DetailLayout
      :title="title"
      :poster="poster"
      square
      title-test="audible-book-title"
      back-test="audible-book-back"
      tone="book"
      service="audible"
      :parent="parent"
      @back="goBack"
    >
      <template v-if="state" #status>
        <DetailState
          :color="state.color"
          :icon="state.icon"
          :title="state.title"
          :subtitle="state.subtitle"
          data-test="audible-book-page-state"
        />
      </template>
      <template v-if="book && follow" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft" data-test="audible-book-meta">
          <span v-if="authors">{{ authors }}</span>
          <router-link
            v-if="follow.kind === 'series'"
            :to="followTo"
            class="detail-link"
            data-test="audible-book-series"
            >{{ follow.title }}</router-link
          >
          <span v-if="book.sequence !== null" class="num">{{
            t('audible.book.sequence', { sequence: book.sequence })
          }}</span>
          <span>{{ marketLabel(follow.market) }}</span>
          <span
            :class="`text-${BOOK_STATUS_COLORS[bookStatus(book)]}`"
            data-test="audible-book-page-status"
            >{{ t(`audible.book.status.${bookStatus(book)}`) }}</span
          >
        </MetaLine>
        <div v-if="autoHint" class="detail-meta detail-soft" data-test="audible-book-auto-search">
          {{ autoHint }}
        </div>
        <div v-if="book.download && bookStatus(book) !== 'unmonitored'" class="mb-3">
          <AudiobookDownloadChip :download="book.download" :follow-id="id" :asin="book.asin" />
        </div>
        <DetailFacts :facts="facts" />
      </template>
      <!-- Actions (grand écran ; sur mobile, la barre d'actions fixe). -->
      <template v-if="book" #actions>
        <v-btn
          v-if="canAutoSearch"
          :prepend-icon="msSearch"
          color="primary"
          variant="flat"
          :loading="autoSearching"
          data-test="audible-book-search"
          @click="autoSearch"
          >{{ t('audiobooks.action.search') }}</v-btn
        >
        <v-btn
          v-if="searchable"
          :prepend-icon="msManageSearch"
          :color="canAutoSearch ? undefined : 'primary'"
          :variant="canAutoSearch ? 'outlined' : 'flat'"
          data-test="audible-book-interactive"
          @click="versionsOpen = true"
          >{{ t('audiobooks.action.interactive') }}</v-btn
        >
        <v-btn
          v-if="canImport"
          :prepend-icon="msUpload"
          variant="outlined"
          :loading="importer.isPending.value"
          data-test="audible-book-import"
          @click="startImport"
          >{{ t('audiobooks.action.import') }}</v-btn
        >
        <v-btn
          :href="book.url"
          target="_blank"
          rel="noopener"
          :prepend-icon="msOpenInNew"
          :variant="searchable ? 'outlined' : 'flat'"
          :color="searchable ? undefined : 'primary'"
          data-test="audible-book-open"
          >{{ t('audible.action.open') }}</v-btn
        >
        <v-btn
          v-if="chaptarrId !== undefined"
          :prepend-icon="chaptarrId === null ? msAdd : msCheckCircle"
          variant="outlined"
          data-test="audible-book-chaptarr"
          @click="chaptarrAction"
          >{{
            t(chaptarrId === null ? 'audible.action.add_chaptarr' : 'audible.book.in_chaptarr')
          }}</v-btn
        >
      </template>

      <EmptyState
        v-if="notFound"
        :icon="msError"
        :title="t('audible.error.book_not_found')"
        data-test="audible-book-not-found"
      >
        <v-btn v-if="follow" variant="tonal" :to="followTo">{{ follow.title }}</v-btn>
        <v-btn v-else variant="tonal" :to="{ name: 'audible' }">{{ t('audible.title') }}</v-btn>
      </EmptyState>
      <EmptyState
        v-else-if="follows.isError.value && !book"
        :icon="msWarning"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="follows.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!book" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <div v-else class="detail-page__cards">
        <v-alert
          v-if="details.isError.value"
          data-test="audible-book-details-error"
          type="warning"
          variant="tonal"
          density="compact"
          class="detail-page__wide"
          >{{ t('audible.page.details_error') }}</v-alert
        >
        <DetailCard
          :title="t('audible.page.summary')"
          class="detail-page__wide"
          data-test="audible-book-summary"
        >
          <div v-if="details.isPending.value && !details.isError.value" class="pa-2">
            <v-skeleton-loader type="paragraph" />
          </div>
          <p v-else-if="info?.summary" class="text-body-medium detail-overview audible-summary">
            {{ info.summary }}
          </p>
          <EmptyState v-else inline :title="t('audible.page.no_summary')" />
        </DetailCard>
      </div>
    </DetailLayout>

    <AudiobookVersionsDialog
      v-if="follow && searchable"
      v-model="versionsOpen"
      :follow-id="follow.id"
      :book="book"
    />
    <BookAddDialog
      v-if="follow && book && chaptarrId === null"
      v-model="addOpen"
      :initial-term="chaptarrTerm(book, follow.authors)"
      initial-media-type="audiobook"
      @show="showBook"
    />
  </div>
</template>

<style scoped>
/* Résumé en texte brut : les paragraphes d'Audible restent séparés. */
.audible-summary {
  white-space: pre-line;
}
</style>
