<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Détail d'un suivi Audible (#459) : tomes triés par numéro (couverture,
// numéro, titre, état disponible / annoncé / date inconnue, date), lien vers
// Audible ; avec Chaptarr, badge « Dans Chaptarr » (lien vers la fiche) ou
// bouton « Ajouter à Chaptarr » qui ouvre la boîte d'ajout existante, en
// livre audio, recherche préremplie (rien d'automatique). En pied :
// « Vérifier » et « Ne plus suivre ».
import type { AudibleBook, AudibleFollow } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msAdd,
  msCheckCircle,
  msDelete,
  msHeadphones,
  msOpenInNew,
  msSync,
} from '../../components/symbols';
import BookAddDialog from '../books/BookAddDialog.vue';
import {
  BOOK_STATE_COLORS,
  audibleImageUrl,
  chaptarrTerm,
  marketLabel,
  nextBook,
  useAudibleActions,
} from './audible-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ follow: AudibleFollow; chaptarr: boolean }>();
const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const router = useRouter();
const { check, unfollow } = useAudibleActions();

const confirmRemove = ref(false);

/** Prochain tome annoncé, en entier (l'affiche de la grille n'en montre que le numéro et la date). */
const nextLine = computed(() => {
  const book = nextBook(props.follow);
  if (book?.releaseDate == null) return t('audible.follow.no_next');
  return t('audible.follow.next', {
    sequence: book.sequence ?? 'none',
    title: book.title,
    date: format.date(book.releaseDate),
  });
});
const adding = ref<AudibleBook | null>(null);
const addOpen = ref(false);

function addToChaptarr(book: AudibleBook): void {
  adding.value = book;
  addOpen.value = true;
}

function showBook(id: number | null): void {
  if (id === null) return;
  open.value = false;
  void router.push({ name: 'chaptarr-book', params: { id: String(id) } });
}

function verify(): void {
  check.mutate(props.follow.id, {
    onSuccess: () => {
      notify.success('audible.flash.checked');
    },
    onError: (error) => {
      notifyError(notify, error, t, 'audible.error.failed');
    },
  });
}

function remove(): void {
  const title = props.follow.title;
  unfollow.mutate(props.follow.id, {
    onSuccess: () => {
      open.value = false;
      notify.success('audible.flash.unfollowed', { title });
    },
    onError: (error) => {
      notifyError(notify, error, t, 'audible.error.failed');
    },
  });
}

function bookTitle(book: AudibleBook): string {
  return book.subtitle === null ? book.title : `${book.title} — ${book.subtitle}`;
}
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="follow.title"
    :max-width="720"
    data-test="audible-follow-dialog"
  >
    <div class="audible-detail__meta">
      <StatusChip :label="t(`audible.kind.${follow.kind}`)" color="muted" />
      <span v-if="follow.authors">{{ follow.authors }}</span>
      <span>{{ marketLabel(follow.market) }}</span>
      <a :href="follow.url" target="_blank" rel="noopener" class="hb-list-card__link">
        {{ t('audible.action.open') }}
        <v-icon :icon="msOpenInNew" size="14" />
      </a>
    </div>
    <div class="audible-detail__meta mt-2">
      <span data-test="audible-follow-next">{{ nextLine }}</span>
      <span class="num">{{
        follow.lastCheckedAt === null
          ? t('audible.follow.never')
          : t('audible.follow.checked', { date: format.dateTime(follow.lastCheckedAt) })
      }}</span>
    </div>
    <v-alert
      v-if="follow.lastError"
      data-test="audible-follow-error"
      type="error"
      variant="tonal"
      density="compact"
      class="mt-3"
      >{{ t(`audible.error.${follow.lastError}`) }}</v-alert
    >

    <ul class="hb-list-card hb-list-card--flush mt-3" data-test="audible-books">
      <li
        v-for="book in follow.books"
        :key="book.asin"
        class="hb-list-card__row"
        data-test="audible-book"
      >
        <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
          <v-img v-if="book.image" :src="audibleImageUrl(book.image) ?? ''" cover />
          <v-icon v-else :icon="msHeadphones" size="22" />
        </span>
        <div class="hb-list-card__main">
          <div class="hb-list-card__line hb-list-card__line--wrap">
            <span class="hb-list-card__title">
              <span v-if="book.sequence" class="audible-detail__sequence">{{
                t('audible.book.sequence', { sequence: book.sequence })
              }}</span>
              <a :href="book.url" target="_blank" rel="noopener" class="hb-list-card__link">{{
                bookTitle(book)
              }}</a>
            </span>
            <StatusChip
              :label="t(`audible.book.state.${book.state}`)"
              :color="BOOK_STATE_COLORS[book.state]"
              data-test="audible-book-state"
            />
          </div>
          <div class="hb-list-card__line hb-list-card__line--wrap mt-1 audible-detail__muted">
            <span v-if="book.state !== 'unknown' && book.releaseDate" class="num">{{
              format.date(book.releaseDate)
            }}</span>
            <template v-if="chaptarr && book.chaptarrId !== undefined">
              <button
                v-if="book.chaptarrId !== null"
                type="button"
                class="audible-detail__in-chaptarr"
                data-test="audible-in-chaptarr"
                @click="showBook(book.chaptarrId)"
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
                @click="addToChaptarr(book)"
                >{{ t('audible.action.add_chaptarr') }}</v-btn
              >
            </template>
          </div>
        </div>
      </li>
    </ul>

    <template #actions-start>
      <v-btn
        color="error"
        variant="text"
        :prepend-icon="msDelete"
        data-test="audible-unfollow"
        @click="confirmRemove = true"
        >{{ t('audible.action.unfollow') }}</v-btn
      >
    </template>
    <template #actions>
      <v-btn
        variant="outlined"
        :prepend-icon="msSync"
        :loading="check.isPending.value"
        data-test="audible-check"
        @click="verify"
        >{{ t('audible.action.check') }}</v-btn
      >
    </template>
  </ResponsiveDialog>

  <ConfirmDialog
    v-model="confirmRemove"
    :message="t('audible.unfollow_confirm', { title: follow.title })"
    :confirm-label="t('audible.action.unfollow')"
    danger
    @confirm="remove"
  />
  <BookAddDialog
    v-if="chaptarr"
    v-model="addOpen"
    :initial-term="adding ? chaptarrTerm(adding, follow.authors) : ''"
    initial-media-type="audiobook"
    @show="showBook"
  />
</template>

<style scoped>
.audible-detail__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
}
.audible-detail__muted {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
.audible-detail__sequence {
  color: rgb(var(--v-theme-muted));
  margin-inline-end: 6px;
  font-weight: 600;
}
.audible-detail__in-chaptarr {
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
}
</style>
