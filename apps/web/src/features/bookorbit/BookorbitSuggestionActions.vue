<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Actions du détail d'une suggestion de Découvrir (Vikunja #302) : demander le
// livre, l'enregistrer, ou le masquer (pas intéressé, déjà lu, tout un auteur
// ou toute une série). `done` : la suggestion n'est plus à afficher. Rien pour
// un compte ou une clé sans droit d'écriture ; une permission de demande qui
// manque est expliquée.
import {
  BOOK_MEDIA_TYPES,
  type BookorbitDiscoverMute,
  type BookorbitDiscoverRequestState,
  type BookorbitHideReason,
  type BookorbitSuggestion,
} from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msAdd,
  msBookmark,
  msBookmarkFill,
  msDoneAll,
  msPersonOff,
  msVisibilityOff,
} from '../../components/symbols';
import BookorbitRequestDialog from './BookorbitRequestDialog.vue';
import { useDiscoverActions, useDiscoverRights } from './discover-actions';

const props = defineProps<{
  suggestion: BookorbitSuggestion;
  state?: BookorbitDiscoverRequestState | undefined;
}>();
const emit = defineEmits<{ done: [] }>();
const { t } = useI18n();
const { canMark, canRequest, missingRequest } = useDiscoverRights();
const actions = useDiscoverActions();

const requesting = ref(false);
const busy = ref<'save' | 'hide' | null>(null);
const requests = computed(() =>
  BOOK_MEDIA_TYPES.flatMap((kind) => {
    const status = props.state?.[kind].status ?? null;
    return status === null ? [] : [{ kind, status }];
  }),
);

async function toggleSaved(): Promise<void> {
  busy.value = 'save';
  await actions.save(props.suggestion, !props.suggestion.saved);
  busy.value = null;
}
async function hideWith(change: Promise<boolean>): Promise<void> {
  busy.value = 'hide';
  const hidden = await change;
  busy.value = null;
  if (hidden) emit('done');
}
const hide = (reason: BookorbitHideReason) => hideWith(actions.hide(props.suggestion, reason));
const mute = (target: BookorbitDiscoverMute) => hideWith(actions.mute(target));
</script>

<template>
  <div v-if="canMark && suggestion.links.length > 0" class="suggestion-actions">
    <div v-if="requests.length > 0" class="suggestion-actions__row">
      <StatusChip
        v-for="{ kind, status } in requests"
        :key="kind"
        :label="
          t('books.bookorbit.discover.request.state', {
            kind: t(`books.media.${kind}`),
            status: t(`requests.bookorbit.status.${status}`),
          })
        "
        color="info"
        :data-test="`bookorbit-suggestion-request-${kind}`"
      />
    </div>
    <div class="suggestion-actions__row">
      <v-btn
        v-if="canRequest"
        color="primary"
        variant="flat"
        :prepend-icon="msAdd"
        data-test="bookorbit-suggestion-ask"
        @click="requesting = true"
        >{{ t('books.bookorbit.discover.action.request') }}</v-btn
      >
      <v-btn
        variant="tonal"
        :prepend-icon="suggestion.saved ? msBookmarkFill : msBookmark"
        :loading="busy === 'save'"
        :disabled="busy !== null"
        :aria-pressed="suggestion.saved"
        data-test="bookorbit-suggestion-save"
        @click="toggleSaved"
        >{{ t(`books.bookorbit.discover.action.${suggestion.saved ? 'unsave' : 'save'}`) }}</v-btn
      >
      <v-menu location="bottom end">
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            variant="tonal"
            :prepend-icon="msVisibilityOff"
            :loading="busy === 'hide'"
            :disabled="busy !== null"
            data-test="bookorbit-suggestion-hide"
            >{{ t('books.bookorbit.discover.action.hide') }}</v-btn
          >
        </template>
        <v-list density="compact" data-test="bookorbit-suggestion-hide-menu">
          <v-list-item
            :prepend-icon="msVisibilityOff"
            :title="t('books.bookorbit.discover.action.not_interested')"
            data-test="bookorbit-hide-hidden"
            @click="hide('hidden')"
          />
          <v-list-item
            :prepend-icon="msDoneAll"
            :title="t('books.bookorbit.discover.action.already_read')"
            data-test="bookorbit-hide-read"
            @click="hide('read')"
          />
          <v-list-item
            v-for="name in suggestion.authors.slice(0, 3)"
            :key="name"
            :prepend-icon="msPersonOff"
            :title="t('books.bookorbit.discover.action.hide_author', { name })"
            data-test="bookorbit-hide-author"
            @click="mute({ kind: 'author', name })"
          />
          <v-list-item
            v-if="suggestion.seriesName"
            :prepend-icon="msVisibilityOff"
            :title="
              t('books.bookorbit.discover.action.hide_series', { name: suggestion.seriesName })
            "
            data-test="bookorbit-hide-series"
            @click="mute({ kind: 'series', name: suggestion.seriesName })"
          />
        </v-list>
      </v-menu>
    </div>
    <p
      v-if="missingRequest"
      class="text-body-small text-muted ma-0"
      data-test="bookorbit-suggestion-no-request"
    >
      {{ t('books.bookorbit.discover.request.no_permission') }}
    </p>
    <BookorbitRequestDialog v-model="requesting" :suggestion="suggestion" :state="state" />
  </div>
</template>

<style scoped>
.suggestion-actions {
  display: grid;
  gap: 10px;
  margin-top: 16px;
}
.suggestion-actions__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
