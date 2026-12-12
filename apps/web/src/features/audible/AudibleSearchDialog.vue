<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Suivre sur Audible » (#459) : recherche dans le catalogue d'un marché (le
// marché par défaut du service, modifiable) par titre, auteur, série, ASIN ou
// lien Audible collé, lancée à la validation. Chaque résultat se suit tel quel
// (série ou livre) ; un livre qui fait partie d'une série propose aussi de
// suivre la série. Un élément déjà suivi l'indique.
import {
  AUDIBLE_MARKETS,
  type AudibleKind,
  type AudibleMarket,
  type AudibleSearchResult,
} from '@hubarr/shared';
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msCheck, msHeadphones, msSearch, msSearchOff } from '../../components/symbols';
import { audibleImageUrl, marketLabel, useAudibleActions, useAudibleSearch } from './audible-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ market: AudibleMarket }>();
const emit = defineEmits<{ followed: [] }>();
const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const { follow } = useAudibleActions();

const market = ref<AudibleMarket>(props.market);
const term = ref('');
const submitted = ref('');
const search = useAudibleSearch(submitted, market);
const markets = AUDIBLE_MARKETS.map((value) => ({ value, title: marketLabel(value) }));

watch(open, (value) => {
  if (!value) return;
  market.value = props.market;
  term.value = '';
  submitted.value = '';
});

function submit(): void {
  submitted.value = term.value.trim();
}

const pending = ref<string | null>(null);
function add(kind: AudibleKind, asin: string, title: string): void {
  pending.value = `${kind}:${asin}`;
  follow.mutate(
    { kind, asin, market: market.value },
    {
      onSuccess: () => {
        notify.success('audible.flash.followed', { title });
        emit('followed');
      },
      onError: (error) => {
        notifyError(notify, error, t, 'audible.error.failed');
      },
      onSettled: () => (pending.value = null),
    },
  );
}

function seriesOf(item: AudibleSearchResult) {
  return item.kind === 'book' ? (item.series[0] ?? null) : null;
}
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t('audible.search.title')"
    :max-width="720"
    data-test="audible-search-dialog"
  >
    <form class="audible-search" @submit.prevent="submit">
      <v-select
        v-model="market"
        :items="markets"
        :label="t('audible.search.market')"
        hide-details
        class="audible-search__market"
        data-test="audible-search-market"
      />
      <v-text-field
        v-model="term"
        :label="t('audible.search.label')"
        :prepend-inner-icon="msSearch"
        hide-details
        autofocus
        spellcheck="false"
        class="audible-search__term"
        data-test="audible-search-input"
      />
      <v-btn type="submit" color="primary" variant="flat" data-test="audible-search-submit">{{
        t('audible.search.submit')
      }}</v-btn>
    </form>

    <v-progress-linear v-if="search.isFetching.value" indeterminate color="primary" class="mt-4" />
    <v-alert
      v-else-if="search.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="mt-4"
      >{{ apiErrorText(search.error.value, t, 'audible.error.failed') }}</v-alert
    >
    <EmptyState
      v-else-if="search.data.value && search.data.value.items.length === 0"
      inline
      :icon="msSearchOff"
      :title="t('audible.search.empty')"
    />
    <ul v-else-if="search.data.value" class="hb-list-card hb-list-card--flush mt-4">
      <li
        v-for="item in search.data.value.items"
        :key="item.asin"
        class="hb-list-card__row"
        data-test="audible-search-result"
      >
        <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
          <v-img v-if="item.image" :src="audibleImageUrl(item.image) ?? ''" cover />
          <v-icon v-else :icon="msHeadphones" size="22" />
        </span>
        <div class="hb-list-card__main">
          <div class="hb-list-card__line hb-list-card__line--wrap">
            <span class="hb-list-card__title">{{ item.title }}</span>
            <StatusChip :label="t(`audible.kind.${item.kind}`)" color="muted" />
          </div>
          <div class="hb-list-card__line hb-list-card__line--wrap mt-1 audible-muted">
            <span v-if="item.authors">{{ item.authors }}</span>
            <span v-if="seriesOf(item)">{{
              t('audible.search.in_series', {
                series: seriesOf(item)?.title ?? '',
                sequence: seriesOf(item)?.sequence ?? 'none',
              })
            }}</span>
            <span v-if="item.releaseDate" class="num">{{ format.date(item.releaseDate) }}</span>
          </div>
          <div class="audible-search__actions mt-2">
            <v-btn
              v-if="item.following"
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
              :loading="pending === `${item.kind}:${item.asin}`"
              data-test="audible-search-follow"
              @click="add(item.kind, item.asin, item.title)"
              >{{ t(`audible.action.follow_${item.kind}`) }}</v-btn
            >
            <v-btn
              v-if="seriesOf(item)"
              size="small"
              variant="text"
              :loading="pending === `series:${seriesOf(item)?.asin}`"
              data-test="audible-search-follow-series"
              @click="
                add('series', seriesOf(item)?.asin ?? '', seriesOf(item)?.title ?? item.title)
              "
              >{{ t('audible.action.follow_series') }}</v-btn
            >
          </div>
        </div>
      </li>
    </ul>
  </ResponsiveDialog>
</template>

<style scoped>
.audible-search {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.audible-search__market {
  flex: 0 0 170px;
}
.audible-search__term {
  flex: 1 1 260px;
}
.audible-search__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.audible-muted {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
@media (max-width: 599px) {
  .audible-search__market,
  .audible-search__term {
    flex: 1 1 100%;
  }
}
</style>
