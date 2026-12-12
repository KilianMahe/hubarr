<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Suivre sur Audible » depuis la page d'un auteur Chaptarr (#461) : séries
// de l'auteur trouvées sur le marché choisi (celui du service par défaut),
// à cocher, puis suivies d'un coup. Une série déjà suivie reste cochée et
// grisée.
import { AUDIBLE_MARKETS, type AudibleMarket } from '@hubarr/shared';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { notifyError } from '../../app/api/error-toast';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msHeadphones, msSearchOff } from '../../components/symbols';
import {
  audibleImageUrl,
  marketLabel,
  useAudibleActions,
  useAudibleAuthorMatch,
  useAudibleFollows,
} from './audible-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ authorId: number; name: string }>();
const { t } = useI18n();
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

const match = useAudibleAuthorMatch(
  () => props.authorId,
  () => market.value ?? 'us',
  () => open.value && market.value !== null,
);
const items = computed(() => match.data.value?.items ?? []);

const selected = reactive(new Set<string>());
watch([open, market], () => {
  selected.clear();
});

function toggle(asin: string): void {
  if (selected.has(asin)) selected.delete(asin);
  else selected.add(asin);
}

const saving = ref(false);
async function submit(): Promise<void> {
  const chosen = market.value;
  if (chosen === null || selected.size === 0) return;
  saving.value = true;
  let done = 0;
  try {
    for (const asin of selected) {
      await follow.mutateAsync({ kind: 'series', asin, market: chosen });
      done += 1;
    }
    notify.success('audible.chaptarr.followed_many', { count: done });
    open.value = false;
  } catch (error) {
    if (done > 0) notify.success('audible.chaptarr.followed_many', { count: done });
    notifyError(notify, error, t, 'audible.error.failed');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t('audible.chaptarr.author_title', { name })"
    :max-width="640"
    data-test="audible-author-match-dialog"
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
      :title="t('audible.chaptarr.none_author')"
      data-test="audible-match-empty"
    />
    <ul v-else-if="match.data.value" class="hb-list-card hb-list-card--flush mt-4">
      <li
        v-for="series in items"
        :key="series.asin"
        class="hb-list-card__row"
        :class="{ 'hb-list-card__row--clickable': series.followId === null }"
        data-test="audible-match-series"
        @click="series.followId === null && toggle(series.asin)"
      >
        <v-checkbox-btn
          :model-value="series.followId !== null || selected.has(series.asin)"
          :disabled="series.followId !== null"
          :aria-label="series.title"
          density="compact"
          class="flex-grow-0"
          @click.stop
          @update:model-value="toggle(series.asin)"
        />
        <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
          <v-img v-if="series.image" :src="audibleImageUrl(series.image) ?? ''" cover />
          <v-icon v-else :icon="msHeadphones" size="22" />
        </span>
        <div class="hb-list-card__main">
          <div class="hb-list-card__line hb-list-card__line--wrap">
            <span class="hb-list-card__title">{{ series.title }}</span>
            <StatusChip
              v-if="series.followId !== null"
              :label="t('audible.action.following')"
              color="success"
            />
          </div>
          <div class="hb-list-card__line mt-1 audible-match__muted">
            {{ t('audible.chaptarr.series_books', { count: series.books }) }}
          </div>
        </div>
      </li>
    </ul>

    <template #actions>
      <v-btn
        color="primary"
        variant="flat"
        :disabled="selected.size === 0"
        :loading="saving"
        data-test="audible-match-follow-selected"
        @click="submit"
        >{{ t('audible.chaptarr.follow_selected', { count: selected.size }) }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.audible-match__market {
  max-width: 220px;
}
.audible-match__muted {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
@media (max-width: 599px) {
  .audible-match__market {
    max-width: none;
  }
}
</style>
