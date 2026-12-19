<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Suivre sur Audible » (#459), en deux étapes (#544, comme l'ajout d'une
// série dans Sonarr) :
// 1. recherche dans le catalogue d'un marché (le marché par défaut du service,
//    modifiable) par titre, auteur, série, ASIN ou lien Audible collé, lancée
//    à la validation. Chaque résultat se suit tel quel (série ou livre) ; un
//    livre qui fait partie d'une série propose aussi de suivre la série. Un
//    élément déjà suivi l'indique ;
// 2. formulaire : tomes à surveiller (tous, à venir seulement, aucun) et, pour
//    une série, surveillance des nouveaux tomes. « Retour » revient aux
//    résultats (recherche conservée).
// Une recherche en cours s'annule (#624) par « Annuler », qui remplace
// « Rechercher » le temps de la réponse, ou en fermant la boîte.
import {
  AUDIBLE_ADD_MONITOR,
  AUDIBLE_MARKETS,
  type AudibleAddMonitor,
  type AudibleKind,
  type AudibleMarket,
  type AudibleSearchResult,
} from '@hubarr/shared';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msArrowBack,
  msCheck,
  msHeadphones,
  msSearch,
  msSearchOff,
} from '../../components/symbols';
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

/** Élément choisi pour le formulaire ; `null` : étape des résultats. */
interface Selection {
  kind: AudibleKind;
  asin: string;
  title: string;
  authors: string;
  image: string | null;
}
const selected = ref<Selection | null>(null);
const form = reactive<{ monitor: AudibleAddMonitor; monitorNew: boolean }>({
  monitor: 'all',
  monitorNew: true,
});
const monitorItems = computed(() =>
  AUDIBLE_ADD_MONITOR.map((value) => ({ value, title: t(`audible.add.monitor.${value}`) })),
);

watch(open, (value) => {
  if (!value) {
    if (search.isFetching.value) cancel();
    return;
  }
  market.value = props.market;
  term.value = '';
  submitted.value = '';
  selected.value = null;
});

function submit(): void {
  submitted.value = term.value.trim();
}

/** Retour au formulaire, saisie conservée ; relancer la même recherche la refait. */
function cancel(): void {
  void search.cancel();
  submitted.value = '';
}

/** Étape 2 : formulaire de l'élément choisi, réglages par défaut. */
function choose(item: Selection): void {
  selected.value = item;
  form.monitor = 'all';
  form.monitorNew = true;
}

function add(): void {
  const item = selected.value;
  if (item === null) return;
  follow.mutate(
    {
      kind: item.kind,
      asin: item.asin,
      market: market.value,
      monitor: form.monitor,
      ...(item.kind === 'series' ? { monitorNew: form.monitorNew } : {}),
    },
    {
      onSuccess: () => {
        notify.success('audible.flash.followed', { title: item.title });
        selected.value = null;
        emit('followed');
      },
      onError: (error) => {
        notifyError(notify, error, t, 'audible.error.failed');
      },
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
    <!-- Étape 2 : tomes à surveiller et nouveaux tomes. -->
    <div v-if="selected" data-test="audible-add-form">
      <div class="hb-list-card hb-list-card--flush">
        <div class="hb-list-card__row">
          <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
            <v-img v-if="selected.image" :src="audibleImageUrl(selected.image) ?? ''" cover />
            <v-icon v-else :icon="msHeadphones" size="22" />
          </span>
          <div class="hb-list-card__main">
            <div class="hb-list-card__line hb-list-card__line--wrap">
              <span class="hb-list-card__title" data-test="audible-add-title">{{
                selected.title
              }}</span>
              <StatusChip :label="t(`audible.kind.${selected.kind}`)" color="muted" />
            </div>
            <div v-if="selected.authors" class="mt-1 audible-muted">{{ selected.authors }}</div>
          </div>
        </div>
      </div>
      <v-select
        v-model="form.monitor"
        :items="monitorItems"
        :label="t('audible.add.books')"
        :hint="t('audible.add.books_hint')"
        persistent-hint
        class="mt-4"
        data-test="audible-add-monitor"
      />
      <v-switch
        v-if="selected.kind === 'series'"
        v-model="form.monitorNew"
        :label="t('audible.monitor.new')"
        :hint="t('audible.add.new_hint')"
        persistent-hint
        color="primary"
        inset
        class="mt-2"
        data-test="audible-add-monitor-new"
      />
    </div>

    <!-- Étape 1 : recherche et résultats (conservés pendant le formulaire). -->
    <div v-show="selected === null">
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
        <v-btn
          v-if="search.isFetching.value"
          variant="tonal"
          data-test="audible-search-cancel"
          @click="cancel"
          >{{ t('common.action.cancel') }}</v-btn
        >
        <v-btn
          v-else
          type="submit"
          color="primary"
          variant="flat"
          data-test="audible-search-submit"
          >{{ t('audible.search.submit') }}</v-btn
        >
      </form>

      <v-progress-linear
        v-if="search.isFetching.value"
        indeterminate
        color="primary"
        class="mt-4"
        data-test="audible-search-loading"
      />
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
                data-test="audible-search-follow"
                @click="
                  choose({
                    kind: item.kind,
                    asin: item.asin,
                    title: item.title,
                    authors: item.authors,
                    image: item.image,
                  })
                "
                >{{ t(`audible.action.follow_${item.kind}`) }}</v-btn
              >
              <v-btn
                v-if="seriesOf(item)"
                size="small"
                variant="text"
                data-test="audible-search-follow-series"
                @click="
                  choose({
                    kind: 'series',
                    asin: seriesOf(item)?.asin ?? '',
                    title: seriesOf(item)?.title ?? item.title,
                    authors: item.authors,
                    image: null,
                  })
                "
                >{{ t('audible.action.follow_series') }}</v-btn
              >
            </div>
          </div>
        </li>
      </ul>
    </div>

    <template v-if="selected" #actions-start>
      <v-btn
        variant="text"
        :prepend-icon="msArrowBack"
        data-test="audible-add-back"
        @click="selected = null"
        >{{ t('common.action.back') }}</v-btn
      >
    </template>
    <template v-if="selected" #actions>
      <v-btn
        color="primary"
        variant="flat"
        :loading="follow.isPending.value"
        data-test="audible-add-submit"
        @click="add"
        >{{ t(`audible.action.follow_${selected.kind}`) }}</v-btn
      >
    </template>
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
