<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Éléments suivis » du profil (#458) : films, séries, artistes,
// albums et livres suivis avec « Me notifier des sorties », chacun avec un
// lien vers sa page et un bouton pour ne plus en être notifié.
import { importFollowsResponseSchema, type ImportFollow } from '@hubarr/shared';
import { useMutation, useQueryClient } from '@tanstack/vue-query';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { useNotifyStore } from '../../app/stores/notify';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msDelete, msNotificationsActive } from '../../components/symbols';
import { FOLLOWS_KEY, FOLLOWS_URL, useImportFollows } from './import-follows';

const { t } = useI18n();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const query = useImportFollows();

const removing = ref<number | null>(null);
const remove = useMutation({
  mutationFn: (follow: ImportFollow) => {
    removing.value = follow.id;
    return api.post(`${FOLLOWS_URL}/${follow.id}/delete`, undefined, importFollowsResponseSchema);
  },
  onSuccess: (next) => {
    queryClient.setQueryData(FOLLOWS_KEY, next);
    // État des boutons des pages détail.
    void queryClient.invalidateQueries({ queryKey: [...FOLLOWS_KEY, 'state'] });
    notify.success('profile.follows.removed');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
  onSettled: () => {
    removing.value = null;
  },
});
</script>

<template>
  <SettingsCard
    data-test="profile-follows"
    :title="t('profile.follows.title')"
    :icon="msNotificationsActive"
    :description="t('profile.follows.hint')"
  >
    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal" density="compact">{{
      t('error.generic.message')
    }}</v-alert>
    <p
      v-else-if="query.data.value?.follows.length === 0"
      class="text-body-medium"
      data-test="profile-follows-empty"
    >
      {{ t('profile.follows.empty') }}
    </p>
    <v-list v-else density="compact" bg-color="transparent" data-test="profile-follows-list">
      <v-list-item
        v-for="follow in query.data.value?.follows ?? []"
        :key="follow.id"
        :to="follow.path"
        class="px-0"
        data-test="profile-follow"
      >
        <v-list-item-title>{{ follow.title }}</v-list-item-title>
        <v-list-item-subtitle>{{ t(`profile.follows.kind.${follow.kind}`) }}</v-list-item-subtitle>
        <template #append>
          <v-btn
            :icon="msDelete"
            :aria-label="t('profile.follows.remove')"
            :title="t('profile.follows.remove')"
            :loading="removing === follow.id"
            variant="text"
            size="small"
            data-test="profile-follow-delete"
            @click.prevent.stop="remove.mutate(follow)"
          />
        </template>
      </v-list-item>
    </v-list>
  </SettingsCard>
</template>
