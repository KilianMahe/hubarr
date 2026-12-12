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
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import {
  msAdd,
  msCalendarMonth,
  msDelete,
  msHistory,
  msLink,
  msNotifications,
  msSend,
} from '../../components/symbols';
import SettingsSectionHead from './SettingsSectionHead.vue';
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
    <SettingsSectionHead
      :title="t('admin.notifications.title')"
      :description="t('admin.notifications.description')"
    />

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <div v-else-if="query.data.value" class="hb-stack">
      <SettingsCard
        :title="t('admin.notifications.channels_title')"
        :icon="msNotifications"
        data-test="channels"
        data-setting="notifications-channels"
      >
        <template #actions>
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
        <p v-if="channels.length === 0" class="notifications-note" data-test="channels-empty">
          {{ t('admin.notifications.channels_empty') }}
        </p>
        <ul v-else class="hb-list-card hb-list-card--flush">
          <!-- Toute la ligne ouvre le canal à la souris ; le nom est le bouton
               du clavier et des lecteurs d'écran. -->
          <li
            v-for="channel in channels"
            :key="channel.id"
            class="hb-list-card__row hb-list-card__row--clickable"
            :data-channel="channel.name"
            data-test="channel-row"
            @click="edit(channel)"
          >
            <span class="hb-settings-card__icon" aria-hidden="true"
              ><v-icon :icon="CHANNEL_ICONS[channel.type]" size="18"
            /></span>
            <div class="hb-list-card__main">
              <div class="hb-list-card__title">
                <button type="button" class="hb-list-card__open" @click.stop="edit(channel)">
                  {{ channel.name }}
                </button>
              </div>
              <div class="hb-list-card__meta">
                {{ t(`admin.notifications.channel_types.${channel.type}`) }} ·
                {{ t('admin.notifications.events_count', { count: enabledEvents(channel) }) }}
              </div>
            </div>
            <div class="hb-list-card__actions">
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
                data-test="channel-row-test"
                @click.stop="test.mutate(channel)"
              />
              <v-btn
                :icon="msDelete"
                :aria-label="t('admin.notifications.delete_channel', { name: channel.name })"
                :title="t('admin.notifications.delete_channel', { name: channel.name })"
                variant="text"
                color="error"
                data-test="channel-row-delete"
                @click.stop="askRemove(channel)"
              />
            </div>
          </li>
        </ul>
      </SettingsCard>

      <SettingsCard :title="t('admin.notifications.general_title')" :icon="msLink">
        <v-form @submit.prevent="saveGeneral.mutate()">
          <SettingRow
            v-slot="{ labelId, helpId }"
            :title="t('admin.notifications.public_url')"
            :help="t('admin.notifications.public_url_hint')"
          >
            <v-text-field
              v-model.trim="publicUrl"
              :aria-labelledby="labelId"
              :aria-describedby="helpId"
              :placeholder="t('admin.notifications.public_url_placeholder')"
              inputmode="url"
              autocomplete="off"
              density="compact"
              hide-details
              data-test="notifications-public-url"
              data-setting="notifications-public-url"
            />
          </SettingRow>
          <div class="notifications-actions">
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              :disabled="publicUrl === query.data.value.publicUrl"
              :loading="saveGeneral.isPending.value"
              data-test="notifications-public-url-save"
              >{{ t('common.action.save') }}</v-btn
            >
          </div>
        </v-form>
      </SettingsCard>

      <SettingsCard
        :title="t('admin.notifications.digest.title')"
        :icon="msCalendarMonth"
        :description="t('admin.notifications.digest.description')"
        data-test="notifications-digest"
        data-setting="notifications-digest"
      >
        <v-form @submit.prevent="saveDigest.mutate()">
          <SettingRow v-slot="{ labelId }" :title="t('admin.notifications.digest.day')">
            <v-select
              v-model="digestDay"
              :items="dayItems"
              :aria-labelledby="labelId"
              density="compact"
              hide-details
              data-test="notifications-digest-day"
            />
          </SettingRow>
          <SettingRow v-slot="{ labelId }" :title="t('admin.notifications.digest.hour')">
            <v-select
              v-model="digestHour"
              :items="hourItems"
              :aria-labelledby="labelId"
              density="compact"
              hide-details
              data-test="notifications-digest-hour"
            />
          </SettingRow>
          <div class="notifications-actions">
            <p class="notifications-note flex-grow-1" data-test="notifications-digest-next">
              {{
                t('admin.notifications.digest.next', {
                  date: format.dateTime(query.data.value.digest.nextAt),
                })
              }}
            </p>
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              :disabled="!digestChanged"
              :loading="saveDigest.isPending.value"
              data-test="notifications-digest-save"
              >{{ t('common.action.save') }}</v-btn
            >
          </div>
        </v-form>
      </SettingsCard>

      <SettingsCard
        :title="t('admin.notifications.log_title')"
        :icon="msHistory"
        data-setting="notifications-log"
      >
        <p
          v-if="query.data.value.log.length === 0"
          class="notifications-note"
          data-test="notifications-log-empty"
        >
          {{ t('admin.notifications.log_empty') }}
        </p>
        <ul v-else class="hb-list-card hb-list-card--flush" data-test="notifications-log">
          <li
            v-for="entry in query.data.value.log"
            :key="entry.id"
            class="hb-list-card__row"
            data-test="notifications-log-row"
          >
            <div class="hb-list-card__main">
              <div class="notifications-log__title">{{ entry.title }}</div>
              <div class="hb-list-card__meta">
                {{ format.dateTime(entry.at) }} · {{ eventLabel(entry.event) }}
                <template v-if="entry.channel"> · {{ entry.channel.name }}</template>
                <span v-if="entry.status === 'failed'" class="text-error">
                  · {{ errorText(entry.error, entry.httpStatus) }}</span
                >
              </div>
            </div>
            <StatusChip
              :color="entry.status === 'sent' ? 'success' : 'error'"
              :label="t(`admin.notifications.status.${entry.status}`)"
            />
          </li>
        </ul>
      </SettingsCard>
    </div>

    <NotificationChannelDialog
      v-model="dialog"
      :channel="editing"
      :type="newType"
      :import-sources="query.data.value?.importSources ?? []"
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
.notifications-note {
  margin: 0;
  padding: 8px 0 14px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
.notifications-log__title {
  font-size: 0.875rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
/* Pied d'une carte : texte d'état à gauche, Enregistrer à droite. */
.notifications-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px 16px;
  padding: 4px 0 14px;
}
.notifications-actions .notifications-note {
  padding: 0;
}
</style>
