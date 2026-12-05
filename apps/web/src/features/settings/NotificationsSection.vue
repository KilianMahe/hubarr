<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Notifications » : envoi des événements de Hubarr vers des canaux
// (lot 14 : ntfy, Discord, Pushover, webhook signé ; réglage global). Adresse
// publique de Hubarr (lien des notifications, commune aux canaux), liste des
// canaux (état, événements cochés, test, suppression ; clic = modification) et
// historique des 30 derniers jours. L'ajout et la modification passent par
// `NotificationChannelDialog`. Jour et heure du résumé de la semaine (lot 39),
// dans le fuseau du serveur, avec la date du prochain envoi.
import {
  NOTIFICATION_CHANNEL_LIMIT,
  NOTIFICATION_CHANNEL_TYPES,
  notificationsResponseSchema,
  notificationTestResponseSchema,
  type NotificationChannel,
  type NotificationChannelType,
  type NotificationLogEntry,
  type NotificationsResponse,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msAdd, msDelete, msSend } from '../../components/symbols';
import NotificationChannelDialog from './NotificationChannelDialog.vue';
import {
  CHANNEL_ICONS,
  CHANNEL_STATE_COLORS,
  NOTIFICATIONS_KEY,
  NOTIFICATIONS_URL,
  channelState,
  enabledEvents,
} from './notification-channels';

const { t } = useI18n();
const notify = useNotifyStore();
const format = useFormat();
const queryClient = useQueryClient();

const query = useQuery({
  queryKey: NOTIFICATIONS_KEY,
  queryFn: ({ signal }) => api.get(NOTIFICATIONS_URL, notificationsResponseSchema, signal),
});
const channels = computed(() => query.data.value?.channels ?? []);

function store(data: NotificationsResponse): void {
  queryClient.setQueryData(NOTIFICATIONS_KEY, {
    publicUrl: data.publicUrl,
    digest: data.digest,
    channels: data.channels,
    log: data.log,
  });
}
const refresh = () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
const errorToast = (error: unknown) => {
  notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
};

// Adresse publique, commune à tous les canaux.
const publicUrl = ref('');
watch(
  () => query.data.value?.publicUrl,
  (value) => {
    if (value !== undefined) publicUrl.value = value;
  },
  { immediate: true },
);
const saveGeneral = useMutation({
  mutationFn: () =>
    api.post(NOTIFICATIONS_URL, { publicUrl: publicUrl.value }, notificationsResponseSchema),
  onSuccess: (data) => {
    store(data);
    notify.success('admin.notifications.general_saved');
  },
  onError: errorToast,
});

// Résumé de la semaine : jour (ISO, 1 = lundi) et heure de l'envoi.
const digestDay = ref(1);
const digestHour = ref(9);
watch(
  () => query.data.value?.digest,
  (value) => {
    if (value === undefined) return;
    digestDay.value = value.day;
    digestHour.value = value.hour;
  },
  { immediate: true },
);
// Noms des jours du calendrier (index 0 = lundi).
const dayItems = computed(() =>
  [1, 2, 3, 4, 5, 6, 7].map((day) => ({
    value: day,
    title: t(`calendar.weekdays.full.${day - 1}`),
  })),
);
const hourItems = computed(() =>
  Array.from({ length: 24 }, (_, hour) => ({
    value: hour,
    title: t('admin.notifications.digest.hour_option', { hour }),
  })),
);
const digestChanged = computed(
  () =>
    digestDay.value !== query.data.value?.digest.day ||
    digestHour.value !== query.data.value.digest.hour,
);
const saveDigest = useMutation({
  mutationFn: () =>
    api.post(
      NOTIFICATIONS_URL,
      {
        // Adresse enregistrée : une saisie en cours n'est pas envoyée avec le résumé.
        publicUrl: query.data.value?.publicUrl ?? '',
        digest: { day: digestDay.value, hour: digestHour.value },
      },
      notificationsResponseSchema,
    ),
  onSuccess: (data) => {
    store(data);
    notify.success('admin.notifications.digest.saved');
  },
  onError: errorToast,
});

// Fenêtre d'ajout ou de modification.
const dialog = ref(false);
const editing = ref<NotificationChannel | null>(null);
const newType = ref<NotificationChannelType>('ntfy');
function add(type: NotificationChannelType): void {
  editing.value = null;
  newType.value = type;
  dialog.value = true;
}
function edit(channel: NotificationChannel): void {
  editing.value = channel;
  newType.value = channel.type;
  dialog.value = true;
}

const testing = ref<number | null>(null);
const test = useMutation({
  mutationFn: (channel: NotificationChannel) => {
    testing.value = channel.id;
    return api.post(
      `${NOTIFICATIONS_URL}/channels/${channel.id}/test`,
      undefined,
      notificationTestResponseSchema,
    );
  },
  onSuccess: (result) => {
    if (result.ok) notify.success('admin.notifications.test_sent', undefined, { history: false });
    else notify.error('common.labels.text', { text: errorText(result.error, result.httpStatus) });
  },
  onError: errorToast,
  onSettled: async () => {
    testing.value = null;
    await refresh();
  },
});

const removing = ref<NotificationChannel | null>(null);
const confirmRemove = ref(false);
function askRemove(channel: NotificationChannel): void {
  removing.value = channel;
  confirmRemove.value = true;
}
const remove = useMutation({
  mutationFn: (channel: NotificationChannel) =>
    api.post(
      `${NOTIFICATIONS_URL}/channels/${channel.id}/delete`,
      undefined,
      notificationsResponseSchema,
    ),
  onSuccess: (data) => {
    store(data);
    notify.success('admin.notifications.deleted');
  },
  onError: errorToast,
});

function errorText(code: NotificationLogEntry['error'], status: number | null): string {
  return t(`admin.notifications.error.${code ?? 'network'}`, { status: status ?? '' });
}
const eventLabel = (event: NotificationLogEntry['event']) =>
  t(`admin.notifications.events.${event}.label`);
</script>

<template>
  <section id="section-notifications" data-section="notifications">
    <h2 class="text-title-large mb-1">{{ t('admin.notifications.title') }}</h2>
    <p class="text-body-medium text-muted mb-4">{{ t('admin.notifications.description') }}</p>

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <template v-else-if="query.data.value">
      <v-card variant="outlined" class="mb-4" data-test="channels">
        <v-card-item>
          <v-card-title class="text-title-medium">{{
            t('admin.notifications.channels_title')
          }}</v-card-title>
          <template #append>
            <v-menu location="bottom end">
              <template #activator="{ props: menu }">
                <v-btn
                  v-bind="menu"
                  color="primary"
                  variant="tonal"
                  :prepend-icon="msAdd"
                  :disabled="channels.length >= NOTIFICATION_CHANNEL_LIMIT"
                  data-test="channel-add"
                  >{{ t('admin.notifications.add_channel') }}</v-btn
                >
              </template>
              <v-list max-width="360" data-test="channel-add-menu">
                <v-list-item
                  v-for="type in NOTIFICATION_CHANNEL_TYPES"
                  :key="type"
                  :prepend-icon="CHANNEL_ICONS[type]"
                  :data-type="type"
                  @click="add(type)"
                >
                  <v-list-item-title>{{
                    t(`admin.notifications.channel_types.${type}`)
                  }}</v-list-item-title>
                  <v-list-item-subtitle class="text-wrap">{{
                    t(`admin.notifications.channel_type_hints.${type}`)
                  }}</v-list-item-subtitle>
                </v-list-item>
              </v-list>
            </v-menu>
          </template>
        </v-card-item>
        <p
          v-if="channels.length === 0"
          class="text-body-medium text-muted px-4 pb-4"
          data-test="channels-empty"
        >
          {{ t('admin.notifications.channels_empty') }}
        </p>
        <v-list v-else density="comfortable" lines="two" class="bg-transparent py-0">
          <v-list-item
            v-for="channel in channels"
            :key="channel.id"
            :prepend-icon="CHANNEL_ICONS[channel.type]"
            :data-channel="channel.name"
            data-test="channel-row"
            @click="edit(channel)"
          >
            <v-list-item-title>{{ channel.name }}</v-list-item-title>
            <v-list-item-subtitle class="text-wrap">
              {{ t(`admin.notifications.channel_types.${channel.type}`) }} ·
              {{ t('admin.notifications.events_count', { count: enabledEvents(channel) }) }}
            </v-list-item-subtitle>
            <template #append>
              <StatusChip
                :color="CHANNEL_STATE_COLORS[channelState(channel)]"
                :label="t(`admin.notifications.channel_state.${channelState(channel)}`)"
                class="me-1"
                data-test="channel-state"
              />
              <v-btn
                :icon="msSend"
                :aria-label="t('admin.notifications.test')"
                :title="t('admin.notifications.test')"
                :loading="testing === channel.id"
                variant="text"
                size="small"
                data-test="channel-row-test"
                @click.stop="test.mutate(channel)"
              />
              <v-btn
                :icon="msDelete"
                :aria-label="t('admin.notifications.delete_channel', { name: channel.name })"
                :title="t('admin.notifications.delete_channel', { name: channel.name })"
                variant="text"
                size="small"
                data-test="channel-row-delete"
                @click.stop="askRemove(channel)"
              />
            </template>
          </v-list-item>
        </v-list>
      </v-card>

      <v-card variant="outlined" class="mb-6">
        <v-card-item>
          <v-card-title class="text-title-medium">{{
            t('admin.notifications.general_title')
          }}</v-card-title>
        </v-card-item>
        <v-card-text>
          <v-form class="d-flex flex-wrap align-start ga-2" @submit.prevent="saveGeneral.mutate()">
            <v-text-field
              v-model.trim="publicUrl"
              class="flex-grow-1 general-url"
              :label="t('admin.notifications.public_url')"
              :hint="t('admin.notifications.public_url_hint')"
              persistent-hint
              :placeholder="t('admin.notifications.public_url_placeholder')"
              inputmode="url"
              autocomplete="off"
              data-test="notifications-public-url"
            />
            <v-btn
              type="submit"
              color="primary"
              class="mt-2"
              :disabled="publicUrl === query.data.value.publicUrl"
              :loading="saveGeneral.isPending.value"
              data-test="notifications-public-url-save"
              >{{ t('common.action.save') }}</v-btn
            >
          </v-form>
        </v-card-text>
      </v-card>

      <v-card variant="outlined" class="mb-6" data-test="notifications-digest">
        <v-card-item>
          <v-card-title class="text-title-medium">{{
            t('admin.notifications.digest.title')
          }}</v-card-title>
          <v-card-subtitle class="text-wrap">{{
            t('admin.notifications.digest.description')
          }}</v-card-subtitle>
        </v-card-item>
        <v-card-text>
          <v-form class="d-flex flex-wrap align-start ga-2" @submit.prevent="saveDigest.mutate()">
            <v-select
              v-model="digestDay"
              class="digest-field"
              :items="dayItems"
              :label="t('admin.notifications.digest.day')"
              data-test="notifications-digest-day"
            />
            <v-select
              v-model="digestHour"
              class="digest-field"
              :items="hourItems"
              :label="t('admin.notifications.digest.hour')"
              data-test="notifications-digest-hour"
            />
            <v-btn
              type="submit"
              color="primary"
              class="mt-2"
              :disabled="!digestChanged"
              :loading="saveDigest.isPending.value"
              data-test="notifications-digest-save"
              >{{ t('common.action.save') }}</v-btn
            >
          </v-form>
          <p class="text-body-small text-muted" data-test="notifications-digest-next">
            {{
              t('admin.notifications.digest.next', {
                date: format.dateTime(query.data.value.digest.nextAt),
              })
            }}
          </p>
        </v-card-text>
      </v-card>

      <h3 class="text-title-medium mb-2">{{ t('admin.notifications.log_title') }}</h3>
      <p
        v-if="query.data.value.log.length === 0"
        class="text-body-medium text-muted"
        data-test="notifications-log-empty"
      >
        {{ t('admin.notifications.log_empty') }}
      </p>
      <v-list v-else density="compact" class="bg-transparent" data-test="notifications-log">
        <v-list-item
          v-for="entry in query.data.value.log"
          :key="entry.id"
          class="px-0"
          data-test="notifications-log-row"
        >
          <v-list-item-title class="text-wrap">{{ entry.title }}</v-list-item-title>
          <v-list-item-subtitle class="text-wrap">
            {{ format.dateTime(entry.at) }} · {{ eventLabel(entry.event) }}
            <template v-if="entry.channel"> · {{ entry.channel.name }}</template>
            <span v-if="entry.status === 'failed'" class="text-error">
              · {{ errorText(entry.error, entry.httpStatus) }}</span
            >
          </v-list-item-subtitle>
          <template #append>
            <StatusChip
              :color="entry.status === 'sent' ? 'success' : 'error'"
              :label="t(`admin.notifications.status.${entry.status}`)"
            />
          </template>
        </v-list-item>
      </v-list>
    </template>

    <NotificationChannelDialog
      v-model="dialog"
      :channel="editing"
      :type="newType"
      @saved="store"
      @tested="refresh"
    />
    <ConfirmDialog
      v-model="confirmRemove"
      :message="t('admin.notifications.delete_message', { name: removing?.name ?? '' })"
      :confirm-label="t('common.action.delete')"
      danger
      focus-cancel
      @confirm="removing && remove.mutate(removing)"
    />
  </section>
</template>

<style scoped>
.general-url {
  min-width: min(100%, 320px);
}
.digest-field {
  flex: 1 1 160px;
  max-width: 240px;
}
</style>
