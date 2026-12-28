<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Demande d'une suggestion de Découvrir à BookOrbit (Vikunja #302), au nom du
// compte : type voulu (celui du site qui propose le livre par défaut), ce qui
// existe déjà pour ce type, et ce que la demande peut déclencher.
import {
  BOOK_MEDIA_TYPES,
  type BookMediaType,
  type BookorbitDiscoverRequestState,
  type BookorbitSuggestion,
} from '@hubarr/shared';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { useDiscoverActions } from './discover-actions';
import { suggestionKinds } from './discover-criteria';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  suggestion: BookorbitSuggestion;
  state?: BookorbitDiscoverRequestState | undefined;
}>();
const { t } = useI18n();
const actions = useDiscoverActions();

const kind = ref<BookMediaType>('ebook');
const error = ref<string | null>(null);
const sending = ref(false);
watch(
  open,
  (visible) => {
    if (!visible) return;
    kind.value = suggestionKinds(props.suggestion)[0] ?? 'ebook';
    error.value = null;
  },
  { immediate: true },
);
watch(kind, () => {
  error.value = null;
});
const kinds = computed(() =>
  BOOK_MEDIA_TYPES.map((value) => ({
    value,
    label: t(`books.media.${value}`),
    dataTest: `bookorbit-request-kind-${value}`,
  })),
);
/** Ce type est déjà présent, déjà demandé par le compte, ou par un autre lecteur. */
const standing = computed(() => {
  const state = props.state?.[kind.value];
  if (state?.owned) return 'owned';
  if (state === undefined || state.status === null) return 'new';
  return state.mine ? 'mine' : 'other';
});
const blocked = computed(() => standing.value === 'owned' || standing.value === 'mine');

async function submit(): Promise<void> {
  sending.value = true;
  error.value = null;
  try {
    await actions.request(props.suggestion, kind.value);
    open.value = false;
  } catch (failure) {
    error.value = apiErrorText(failure, t, 'books.bookorbit.discover.error.action_failed');
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t('books.bookorbit.discover.request.title')"
    :max-width="480"
    data-test="bookorbit-request-dialog"
  >
    <div class="request-dialog">
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        density="compact"
        data-test="bookorbit-request-error"
        >{{ error }}</v-alert
      >
      <p class="text-body-large font-weight-medium ma-0">{{ suggestion.title }}</p>
      <SegmentedControl
        v-model="kind"
        :options="kinds"
        :aria-label="t('books.media_filter.label')"
        block
      />
      <v-alert
        v-if="standing !== 'new'"
        type="info"
        variant="tonal"
        density="compact"
        data-test="bookorbit-request-standing"
        >{{ t(`books.bookorbit.discover.request.${standing}`) }}</v-alert
      >
      <p class="text-body-small text-muted ma-0">
        {{ t('books.bookorbit.discover.request.hint') }}
      </p>
    </div>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :loading="sending"
        :disabled="blocked"
        data-test="bookorbit-request-submit"
        @click="submit"
        >{{ t('books.bookorbit.discover.action.request') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.request-dialog {
  display: grid;
  gap: 14px;
}
</style>
