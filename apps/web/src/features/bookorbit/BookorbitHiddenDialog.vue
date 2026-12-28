<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ce que le compte a masqué dans Découvrir (Vikunja #302) : auteurs et séries,
// puis livres, le dernier masqué d'abord, chacun avec « Rétablir ».
import type { BookorbitDiscoverMute, BookorbitSuggestion } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msVisibilityOff } from '../../components/symbols';
import { muteId, useDiscoverActions, useDiscoverHidden } from './discover-actions';

const open = defineModel<boolean>({ required: true });
defineProps<{ canRestore: boolean }>();
const { t } = useI18n();
const actions = useDiscoverActions();
const query = useDiscoverHidden(open);
const pages = computed(() => query.data.value?.pages ?? []);
const mutes = computed(() => pages.value[0]?.mutes ?? []);
const books = computed(() => pages.value.flatMap((page) => page.books));
const empty = computed(() => mutes.value.length === 0 && books.value.length === 0);

const busy = ref<string | null>(null);
async function run(id: string, change: () => Promise<boolean>): Promise<void> {
  busy.value = id;
  await change();
  busy.value = null;
}
const unmute = (mute: BookorbitDiscoverMute) => run(muteId(mute), () => actions.unmute(mute));
const restore = (suggestion: BookorbitSuggestion) =>
  run(suggestion.key, () => actions.restore(suggestion));
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t('books.bookorbit.discover.hidden.title')"
    data-test="bookorbit-hidden-dialog"
  >
    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="query.isError.value && pages.length === 0"
      inline
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="query.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <EmptyState
      v-else-if="empty"
      inline
      :icon="msVisibilityOff"
      :title="t('books.bookorbit.discover.hidden.empty')"
    />
    <div v-else class="hidden-dialog">
      <ul v-if="mutes.length > 0" class="hb-list-card">
        <li
          v-for="mute in mutes"
          :key="muteId(mute)"
          class="hb-list-card__row"
          data-test="bookorbit-hidden-name"
        >
          <div class="hb-list-card__main">
            <div class="hb-list-card__title">{{ mute.name }}</div>
            <div class="hb-list-card__meta">
              {{ t(`books.bookorbit.discover.hidden.${mute.kind}`) }}
            </div>
          </div>
          <v-btn
            v-if="canRestore"
            variant="tonal"
            size="small"
            :loading="busy === muteId(mute)"
            :disabled="busy !== null"
            :aria-label="t('books.bookorbit.discover.hidden.restore_name', { name: mute.name })"
            data-test="bookorbit-hidden-restore"
            @click="unmute(mute)"
            >{{ t('books.bookorbit.discover.hidden.restore') }}</v-btn
          >
        </li>
      </ul>
      <ul v-if="books.length > 0" class="hb-list-card">
        <li
          v-for="{ suggestion, reason } in books"
          :key="suggestion.key"
          class="hb-list-card__row"
          data-test="bookorbit-hidden-book"
        >
          <div class="hb-list-card__main">
            <div class="hb-list-card__title">{{ suggestion.title }}</div>
            <div class="hb-list-card__meta">
              {{
                [...suggestion.authors, t(`books.bookorbit.discover.hidden.reason.${reason}`)].join(
                  ' · ',
                )
              }}
            </div>
          </div>
          <v-btn
            v-if="canRestore"
            variant="tonal"
            size="small"
            :loading="busy === suggestion.key"
            :disabled="busy !== null"
            :aria-label="
              t('books.bookorbit.discover.hidden.restore_name', { name: suggestion.title })
            "
            data-test="bookorbit-hidden-restore"
            @click="restore(suggestion)"
            >{{ t('books.bookorbit.discover.hidden.restore') }}</v-btn
          >
        </li>
      </ul>
      <v-btn
        v-if="query.hasNextPage.value"
        variant="tonal"
        :loading="query.isFetchingNextPage.value"
        class="justify-self-center"
        @click="query.fetchNextPage()"
        >{{ t('common.action.view_more') }}</v-btn
      >
    </div>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.close') }}</v-btn>
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.hidden-dialog {
  display: grid;
  gap: 16px;
}
</style>
