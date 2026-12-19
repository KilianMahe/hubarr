<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Tomes d'un suivi Audible sur la fiche (#532), sur le modèle des épisodes
// d'une saison (`SeriesSeasons`) : pastille « T3 » à la couleur de l'état
// (le libellé de l'état suit, l'information ne tient pas qu'à la couleur),
// couverture, titre (lien vers la fiche du tome, `audible-book`), date ; actions du tome : recherche
// automatique et recherche interactive comme un épisode de Sonarr (chaîne
// « Livres audio », #510, #628, tome disponible) et, avec Chaptarr, badge
// « Dans Chaptarr » (lien vers la fiche) ou « Ajouter à Chaptarr ». Puce de
// l'état du dernier téléchargement de la chaîne (#531) à côté de la date.
// Suivi par tome (#533), comme les épisodes : signet « surveiller » en tête de
// ligne (Maj+clic : plage depuis le dernier tome cliqué), désactivé quand le
// suivi n'est pas surveillé ; pastille et libellé à la couleur du statut
// (présent, en téléchargement, manquant, à venir, non surveillé) ; badge
// « Dans BookOrbit » (lien vers la fiche) quand le tome y est.
import type { AudibleBook } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msAdd,
  msBookmark,
  msBookmarkFill,
  msCheckCircle,
  msHeadphones,
  msManageSearch,
  msSearch,
} from '../../components/symbols';
import { monitorRange } from '../series/series-detail';
import AudiobookDownloadChip from './AudiobookDownloadChip.vue';
import { BOOK_STATUS_COLORS, audibleImageUrl, autoSearchHint, bookStatus } from './audible-api';

const props = defineProps<{
  /** Suivi des tomes : lien vers la fiche de chacun. */
  followId: number;
  books: AudibleBook[];
  /** Chaptarr configuré et lisible : badge ou bouton d'ajout. */
  chaptarr: boolean;
  /** Chaîne « Livres audio » prête et ouverte au compte : recherche interactive. */
  audiobooks: boolean;
  /** Envoi au client ouvert au compte : recherche automatique (#628). */
  canDownload?: boolean;
  /** Recherche automatique du tome en cours. */
  searching?: (asin: string) => boolean;
  /** Suivi surveillé (#533) : sinon, le suivi des tomes est désactivé. */
  followMonitored: boolean;
  /** Changement de suivi en cours. */
  monitorBusy?: boolean;
}>();
const emit = defineEmits<{
  monitor: [asins: string[], monitored: boolean];
  search: [book: AudibleBook];
  interactive: [book: AudibleBook];
  addChaptarr: [book: AudibleBook];
  showChaptarr: [id: number];
}>();
const { t } = useI18n();
const format = useFormat();

/** Pastille : « T3 », « T2.5 » ; sans numéro, l'icône du livre audio. */
function badge(book: AudibleBook): string | null {
  return book.sequence === null ? null : t('audible.book.badge', { sequence: book.sequence });
}

/** Le tome a au moins une action (recherches, BookOrbit ou Chaptarr). */
function hasActions(book: AudibleBook): boolean {
  return (
    (props.audiobooks && book.state === 'released') ||
    book.bookorbitId != null ||
    (props.chaptarr && book.chaptarrId !== undefined)
  );
}

// Suivi par Maj+clic : plage depuis le dernier tome cliqué (ordre affiché).
const orderedAsins = computed(() => props.books.map((book) => book.asin));
let anchor: string | null = null;
function onMonitor(book: AudibleBook, event: MouseEvent): void {
  const monitored = book.monitored === false;
  const asins = event.shiftKey ? monitorRange(orderedAsins.value, anchor, book.asin) : [book.asin];
  anchor = book.asin;
  emit('monitor', asins, monitored);
}
function monitorTitle(book: AudibleBook): string {
  if (!props.followMonitored) return t('audible.monitor.disabled');
  return t(
    book.monitored === false ? 'audible.monitor.book_monitor' : 'audible.monitor.book_unmonitor',
  );
}
function statusColor(book: AudibleBook): string {
  return BOOK_STATUS_COLORS[bookStatus(book)];
}
function statusLabel(book: AudibleBook): string {
  return t(`audible.book.status.${bookStatus(book)}`);
}
/** Recherche automatique (#512) : explication au survol du statut. */
function statusHint(book: AudibleBook): string | undefined {
  return autoSearchHint(t, book) ?? undefined;
}

function bookTitle(book: AudibleBook): string {
  return book.subtitle === null ? book.title : `${book.title} — ${book.subtitle}`;
}
</script>

<template>
  <ul class="audible-books" data-test="audible-books">
    <li
      v-for="book in books"
      :key="book.asin"
      class="audible-book"
      data-test="audible-book"
      :data-state="book.state"
      :data-status="bookStatus(book)"
    >
      <v-btn
        :icon="book.monitored === false ? msBookmark : msBookmarkFill"
        :color="book.monitored === false || !followMonitored ? 'muted' : 'primary'"
        variant="text"
        class="audible-book__monitor"
        :disabled="!followMonitored || monitorBusy"
        :aria-pressed="book.monitored !== false"
        :aria-label="monitorTitle(book)"
        :title="monitorTitle(book)"
        data-test="audible-book-monitor"
        @click="onMonitor(book, $event)"
      />
      <span
        class="audible-book__badge num"
        :class="`text-${statusColor(book)}`"
        :title="statusLabel(book)"
        data-test="audible-book-badge"
      >
        <template v-if="badge(book)">{{ badge(book) }}</template>
        <v-icon v-else :icon="msHeadphones" size="16" />
      </span>
      <span class="audible-book__cover" aria-hidden="true">
        <v-img v-if="book.image" :src="audibleImageUrl(book.image) ?? ''" cover />
        <v-icon v-else :icon="msHeadphones" size="20" />
      </span>
      <div class="audible-book__main">
        <router-link
          :to="{ name: 'audible-book', params: { id: String(followId), asin: book.asin } }"
          class="audible-book__title"
          data-test="audible-book-link"
          >{{ bookTitle(book) }}</router-link
        >
        <span class="audible-book__meta">
          <span v-if="book.state !== 'unknown' && book.releaseDate" class="num">{{
            format.date(book.releaseDate)
          }}</span>
          <span v-else>{{ t('audible.book.state.unknown') }}</span>
          <span
            :class="`text-${statusColor(book)}`"
            :title="statusHint(book)"
            data-test="audible-book-status"
            >{{ statusLabel(book) }}</span
          >
          <AudiobookDownloadChip
            v-if="book.download && bookStatus(book) !== 'unmonitored'"
            :download="book.download"
            :follow-id="followId"
            :asin="book.asin"
          />
        </span>
      </div>
      <div v-if="hasActions(book)" class="audible-book__actions">
        <template v-if="audiobooks && book.state === 'released'">
          <v-btn
            v-if="canDownload"
            :icon="msSearch"
            variant="text"
            class="audible-book__action"
            :loading="searching?.(book.asin) ?? false"
            :aria-label="t('audiobooks.action.search')"
            :title="t('audiobooks.action.search')"
            data-test="audible-audiobook-search"
            @click="emit('search', book)"
          />
          <v-btn
            :icon="msManageSearch"
            variant="text"
            class="audible-book__action"
            :aria-label="t('audiobooks.action.interactive')"
            :title="t('audiobooks.action.interactive')"
            data-test="audible-audiobook-interactive"
            @click="emit('interactive', book)"
          />
        </template>
        <router-link
          v-if="book.bookorbitId != null"
          :to="{ name: 'bookorbit-book', params: { id: String(book.bookorbitId) } }"
          class="audible-book__in-bookorbit"
          data-test="audible-in-bookorbit"
        >
          <StatusChip
            :label="t('audible.book.in_bookorbit')"
            color="success"
            :icon="msCheckCircle"
          />
        </router-link>
        <template v-if="chaptarr && book.chaptarrId !== undefined">
          <button
            v-if="book.chaptarrId !== null"
            type="button"
            class="audible-book__in-chaptarr"
            data-test="audible-in-chaptarr"
            @click="emit('showChaptarr', book.chaptarrId)"
          >
            <StatusChip
              :label="t('audible.book.in_chaptarr')"
              color="success"
              :icon="msCheckCircle"
            />
          </button>
          <v-btn
            v-else
            size="small"
            variant="text"
            :prepend-icon="msAdd"
            data-test="audible-add-chaptarr"
            @click="emit('addChaptarr', book)"
            >{{ t('audible.action.add_chaptarr') }}</v-btn
          >
        </template>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.audible-books {
  margin: 0;
  padding: 0;
  list-style: none;
}
.audible-book {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 64px;
  padding: 8px 4px;
}
.audible-book + .audible-book {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* Pastille du tome, comme celle d'un épisode : fond de la couleur de l'état à 18 %. */
.audible-book__badge {
  position: relative;
  display: grid;
  flex-shrink: 0;
  place-items: center;
  min-width: 40px;
  height: 30px;
  padding: 0 6px;
  overflow: hidden;
  border-radius: 9px;
  font-size: 0.75rem;
  font-weight: 700;
}
.audible-book__badge::before {
  content: '';
  position: absolute;
  inset: 0;
  background: currentColor;
  opacity: 0.18;
}
.audible-book__cover {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 44px;
  height: 44px;
  overflow: hidden;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface-alt));
  color: rgb(var(--v-theme-muted));
}
.audible-book__cover .v-img {
  width: 100%;
  height: 100%;
}
.audible-book__main {
  flex: 1;
  min-width: 0;
}
.audible-book__title {
  display: block;
  overflow: hidden;
  color: inherit;
  font-size: 0.9375rem;
  font-weight: 700;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.audible-book__title:hover,
.audible-book__title:focus-visible {
  text-decoration: underline;
}
.audible-book__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.audible-book__actions {
  display: flex;
  flex-wrap: wrap;
  flex-shrink: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}
.audible-book__monitor {
  flex-shrink: 0;
}
/* Recherches du tome, comme celles d'un épisode (`SeriesSeasons`). */
.audible-book__action.v-btn {
  width: 40px;
  height: 44px;
  border-radius: 22px;
  color: rgb(var(--v-theme-muted));
}
.audible-book__action:hover,
.audible-book__action:focus-visible {
  color: rgb(var(--v-theme-primary));
}
.audible-book__in-bookorbit {
  display: inline-flex;
  text-decoration: none;
}
.audible-book__in-chaptarr {
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
/* Mobile : les actions passent sous le texte, alignées à droite. */
@media (max-width: 599px) {
  .audible-book {
    flex-wrap: wrap;
  }
  /* Le texte prend la place restante à côté du signet, de la pastille et de la couverture. */
  .audible-book__main {
    flex: 1 1 0;
  }
  .audible-book__actions {
    flex-basis: 100%;
  }
}
</style>
