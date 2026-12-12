<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Suivre sur Audible » depuis la page d'un livre Chaptarr (#461) : le livre
// est retrouvé sur le marché choisi (celui du service par défaut) par l'ASIN
// que Chaptarr connaît, sinon par titre et auteur ; plusieurs éditions
// trouvées : l'utilisateur choisit. Chaque résultat se suit seul, ou par sa
// série ; ce qui est déjà suivi l'indique.
import { AUDIBLE_MARKETS, type AudibleKind, type AudibleMarket } from '@hubarr/shared';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msCheck, msHeadphones, msSearchOff } from '../../components/symbols';
import {
  audibleImageUrl,
  marketLabel,
  useAudibleActions,
  useAudibleBookMatch,
  useAudibleFollows,
} from './audible-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ bookId: number; title: string }>();
const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const { follow } = useAudibleActions();
const follows = useAudibleFollows(open);

const market = ref<AudibleMarket | null>(null);
const markets = AUDIBLE_MARKETS.map((value) => ({ value, title: marketLabel(value) }));
const defaultMarket = computed(() => follows.data.value?.market ?? null);
watch(
  [open, defaultMarket],
  ([value, fallback]) => {
    if (!value) market.value = null;
    else market.value ??= fallback;
  },
  { immediate: true },
);

const match = useAudibleBookMatch(
  () => props.bookId,
  () => market.value ?? 'us',
  () => open.value && market.value !== null,
);
const items = computed(() => match.data.value?.items ?? []);
const hint = computed(() => {
  const data = match.data.value;
  if (!data || data.items.length === 0) return null;
  if (data.byAsin) return t('audible.chaptarr.by_asin');
  return t('audible.chaptarr.by_title', { count: data.items.length });
});

const pending = ref<string | null>(null);
function add(kind: AudibleKind, asin: string, title: string): void {
  if (market.value === null) return;
  pending.value = `${kind}:${asin}`;
  follow.mutate(
    { kind, asin, market: market.value },
    {
      onSuccess: () => {
        notify.success('audible.flash.followed', { title });
        open.value = false;
      },
      onError: (error) => {
        notifyError(notify, error, t, 'audible.error.failed');
      },
      onSettled: () => (pending.value = null),
    },
  );
}
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t('audible.chaptarr.book_title', { title })"
    :max-width="720"
    data-test="audible-book-match-dialog"
  >
    <v-select
      v-model="market"
      :items="markets"
      :label="t('audible.search.market')"
      hide-details
      class="audible-match__market"
      data-test="audible-match-market"
    />

    <v-progress-linear
      v-if="match.isFetching.value || market === null"
      indeterminate
      color="primary"
      class="mt-4"
    />
    <v-alert
      v-else-if="match.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="mt-4"
      >{{ apiErrorText(match.error.value, t, 'audible.error.failed') }}</v-alert
    >
    <EmptyState
      v-else-if="match.data.value && items.length === 0"
      inline
      :icon="msSearchOff"
      :title="t('audible.chaptarr.none_book')"
      data-test="audible-match-empty"
    />
    <template v-else-if="match.data.value">
      <p v-if="hint" class="audible-match__hint mt-4" data-test="audible-match-hint">{{ hint }}</p>
      <ul class="hb-list-card hb-list-card--flush mt-2">
        <li
          v-for="item in items"
          :key="item.asin"
          class="hb-list-card__row"
          data-test="audible-match-result"
        >
          <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
            <v-img v-if="item.image" :src="audibleImageUrl(item.image) ?? ''" cover />
            <v-icon v-else :icon="msHeadphones" size="22" />
          </span>
          <div class="hb-list-card__main">
            <div class="hb-list-card__title">
              <a :href="item.url" target="_blank" rel="noopener" class="hb-list-card__link">{{
                item.subtitle ? `${item.title} — ${item.subtitle}` : item.title
              }}</a>
            </div>
            <div class="hb-list-card__line hb-list-card__line--wrap mt-1 audible-match__muted">
              <span v-if="item.authors">{{ item.authors }}</span>
              <span v-if="item.narrators">{{ item.narrators }}</span>
              <span v-if="item.releaseDate" class="num">{{ format.date(item.releaseDate) }}</span>
            </div>
            <div class="audible-match__actions mt-2">
              <v-btn
                v-if="item.followId !== null"
                size="small"
                variant="tonal"
                :prepend-icon="msCheck"
                disabled
                >{{ t('audible.action.following') }}</v-btn
              >
              <v-btn
                v-else
                size="small"
                color="primary"
                variant="tonal"
                :loading="pending === `book:${item.asin}`"
                data-test="audible-match-follow-book"
                @click="add('book', item.asin, item.title)"
                >{{ t('audible.action.follow_book') }}</v-btn
              >
              <template v-for="series in item.series" :key="series.asin">
                <v-btn
                  v-if="series.followId !== null"
                  size="small"
                  variant="text"
                  :prepend-icon="msCheck"
                  disabled
                  >{{
                    t('audible.chaptarr.series_following', { series: series.title ?? '' })
                  }}</v-btn
                >
                <v-btn
                  v-else
                  size="small"
                  variant="text"
                  :loading="pending === `series:${series.asin}`"
                  data-test="audible-match-follow-series"
                  @click="add('series', series.asin, series.title ?? item.title)"
                  >{{
                    t('audible.chaptarr.follow_series', {
                      series: series.title ?? '',
                      sequence: series.sequence ?? 'none',
                    })
                  }}</v-btn
                >
              </template>
            </div>
          </div>
        </li>
      </ul>
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.audible-match__market {
  max-width: 220px;
}
.audible-match__hint,
.audible-match__muted {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
.audible-match__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
@media (max-width: 599px) {
  .audible-match__market {
    max-width: none;
  }
}
</style>
