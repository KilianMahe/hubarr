<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Dernières notifications (lot 9.3, admins) : derniers envois, tous canaux (titre,
// heure, type d'événement, motif d'un échec), comme l'historique des
// Paramètres › Notifications, vers lequel mène le lien de la carte. Autant
// de lignes que la case en contient (`v-fit`, ticket #372).
import type { NotificationLogEntry } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { useI18n } from 'vue-i18n';
import { vFit } from '../../../app/fit';
import { useFormat } from '../../../app/format';
import StatusChip from '../../../components/ds/StatusChip.vue';
import { dashboardApi } from '../dashboard-api';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const format = useFormat();
const query = useQuery({
  queryKey: ['dashboard', 'notifications'],
  queryFn: ({ signal }) => dashboardApi.notifications(signal),
  staleTime: 45_000,
  refetchInterval: 60_000,
  retry: false,
});
const errorText = (entry: NotificationLogEntry) =>
  t(`admin.notifications.error.${entry.error ?? 'network'}`, { status: entry.httpStatus ?? '' });
</script>

<template>
  <DashCard
    :title="t('dashboard.notifications.title')"
    :to="{ name: 'settings-notifications' }"
    :link-label="t('dashboard.notifications.cta')"
    :loading="query.isPending.value"
    data-test="card-notifications"
  >
    <template #append>
      <StatusChip
        v-if="query.data.value && !query.data.value.enabled"
        color="neutral"
        :label="t('dashboard.notifications.disabled')"
        data-test="notifications-disabled"
      />
    </template>
    <p
      v-if="query.data.value && query.data.value.items.length === 0"
      class="dash-card__empty text-body-medium text-muted"
      data-test="notifications-empty"
    >
      {{ t('dashboard.notifications.empty') }}
    </p>
    <v-list v-else v-fit.floor density="compact" class="bg-transparent pa-0">
      <v-list-item
        v-for="entry in query.data.value?.items ?? []"
        :key="entry.id"
        class="px-0"
        data-test="notification-row"
      >
        <v-list-item-title class="text-wrap">{{ entry.title }}</v-list-item-title>
        <v-list-item-subtitle class="text-wrap">
          {{ format.dateTime(entry.at) }} ·
          {{ t(`admin.notifications.events.${entry.event}.label`) }}
          <span v-if="entry.status === 'failed'" class="text-error"> · {{ errorText(entry) }}</span>
        </v-list-item-subtitle>
        <template #append>
          <StatusChip
            :color="entry.status === 'sent' ? 'success' : 'error'"
            :label="t(`admin.notifications.status.${entry.status}`)"
          />
        </template>
      </v-list-item>
    </v-list>
  </DashCard>
</template>
