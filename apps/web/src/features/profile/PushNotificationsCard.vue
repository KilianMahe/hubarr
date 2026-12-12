<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Notifications » du profil (lot 14.2) : web push sur ce navigateur
// (activation, types d'événements, test, désactivation) et liste des autres
// appareils abonnés du compte. Seuls les types que les droits du compte
// permettent sont proposés (le serveur les renvoie et filtre de même).
import {
  NOTIFICATION_EVENT_SPECS,
  notificationTestResponseSchema,
  webPushResponseSchema,
  type NotificationEvent,
  type NotificationTestResponse,
  type WebPushDevice,
  type WebPushResponse,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { api } from '../../app/api/client';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useNotifyStore } from '../../app/stores/notify';
import { msDelete, msNotificationsActive, msSend, msNotifications } from '../../components/symbols';
import {
  PushPermissionError,
  currentEndpoint,
  deviceLabel,
  notificationPermission,
  pushSupport,
  subscribeBrowser,
  unsubscribeBrowser,
} from './web-push';

const PUSH_URL = '/api/profil/notifications';
const PUSH_KEY = ['profile', 'push'] as const;

const { t, locale } = useI18n();
const notify = useNotifyStore();
const queryClient = useQueryClient();

const support = pushSupport();
const permission = ref(notificationPermission());
const endpoint = ref<string | null>(null);

const query = useQuery({
  queryKey: PUSH_KEY,
  queryFn: ({ signal }) => api.get(PUSH_URL, webPushResponseSchema, signal),
});

onMounted(async () => {
  endpoint.value = await currentEndpoint().catch(() => null);
});

const events = computed(() => query.data.value?.events ?? []);
const importSourceList = computed(() => query.data.value?.importSources ?? []);
const thisDevice = computed(
  () => query.data.value?.devices.find((device) => device.endpoint === endpoint.value) ?? null,
);
const otherDevices = computed(
  () => query.data.value?.devices.filter((device) => device !== thisDevice.value) ?? [],
);

function received(next: WebPushResponse): void {
  queryClient.setQueryData(PUSH_KEY, next);
}

const enable = useMutation({
  mutationFn: async () => {
    const data = query.data.value;
    if (data === undefined) throw new Error('not loaded');
    const subscription = await subscribeBrowser(data.publicKey);
    endpoint.value = subscription.endpoint;
    return api.post(
      `${PUSH_URL}/subscribe`,
      {
        ...subscription,
        label: deviceLabel(navigator.userAgent),
        // Par défaut, les types actifs par défaut des canaux.
        events: data.events.filter((event) => NOTIFICATION_EVENT_SPECS[event].enabled),
        // Imports (#458) : toutes les instances lisibles, reçues une fois l'événement coché.
        importSources: data.importSources.map((source) => source.id),
      },
      webPushResponseSchema,
    );
  },
  onSuccess: (next) => {
    received(next);
    notify.success('profile.push.enabled');
  },
  onError: (error) => {
    permission.value = notificationPermission();
    notify.error(
      error instanceof PushPermissionError ? 'profile.push.denied' : 'profile.push.error.subscribe',
    );
  },
});

const edit = useMutation({
  mutationFn: ({
    device,
    events,
    importSources,
  }: {
    device: WebPushDevice;
    events: NotificationEvent[];
    importSources?: string[];
  }) =>
    api.post(
      `${PUSH_URL}/${device.id}/edit`,
      { events, ...(importSources === undefined ? {} : { importSources }) },
      webPushResponseSchema,
    ),
  onSuccess: received,
  onError: () => {
    notify.error('error.generic.message');
  },
});

// Cases des événements et des imports : bascule immédiate, état du serveur au retour.
const checks = useOptimisticToggle<string>();

function toggle(event: NotificationEvent, on: boolean | null): void {
  const device = thisDevice.value;
  if (device === null) return;
  const next = on === true ? [...device.events, event] : device.events.filter((id) => id !== event);
  // Imports cochés sans instance choisie : toutes les instances lisibles.
  const importSources =
    event === 'media_imported' && on === true && device.importSources.length === 0
      ? importSourceList.value.map((source) => source.id)
      : undefined;
  checks.run(`event:${event}`, on === true, () =>
    edit.mutateAsync({
      device,
      events: next,
      ...(importSources === undefined ? {} : { importSources }),
    }),
  );
}

function toggleSource(source: string, on: boolean | null): void {
  const device = thisDevice.value;
  if (device === null) return;
  const importSources =
    on === true
      ? [...device.importSources, source]
      : device.importSources.filter((id) => id !== source);
  checks.run(`source:${source}`, on === true, () =>
    edit.mutateAsync({ device, events: device.events, importSources }),
  );
}

const removing = ref<number | null>(null);
const remove = useMutation({
  mutationFn: async (device: WebPushDevice) => {
    removing.value = device.id;
    if (device === thisDevice.value) {
      await unsubscribeBrowser().catch(() => undefined);
      endpoint.value = null;
    }
    return api.post(`${PUSH_URL}/${device.id}/delete`, undefined, webPushResponseSchema);
  },
  onSuccess: (next) => {
    received(next);
    notify.success('profile.push.disabled');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
  onSettled: () => {
    removing.value = null;
  },
});

const test = useMutation({
  mutationFn: (device: WebPushDevice) =>
    api.post(`${PUSH_URL}/${device.id}/test`, undefined, notificationTestResponseSchema),
  onSuccess: async (result: NotificationTestResponse) => {
    if (result.ok) notify.success('profile.push.test_sent', undefined, { history: false });
    else
      notify.error('common.labels.text', {
        text: t(`admin.notifications.error.${result.error ?? 'network'}`, {
          status: result.httpStatus ?? '',
        }),
      });
    // Abonnement expiré : supprimé par le serveur.
    if (result.error === 'expired') await query.refetch();
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});

const dateOf = (iso: string) =>
  new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(iso));
</script>

<template>
  <SettingsCard
    data-test="profile-push"
    :title="t('profile.push.section')"
    :icon="msNotifications"
    :description="t('profile.push.hint')"
  >
    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal" density="compact">{{
      t('error.generic.message')
    }}</v-alert>
    <template v-else-if="query.data.value">
      <p v-if="events.length === 0" class="text-body-medium" data-test="profile-push-none">
        {{ t('profile.push.no_events') }}
      </p>
      <v-alert
        v-else-if="support !== 'supported'"
        type="info"
        variant="tonal"
        density="compact"
        data-test="profile-push-unsupported"
        >{{ t(`profile.push.support.${support}`) }}</v-alert
      >
      <template v-else>
        <v-alert
          v-if="permission === 'denied' && !thisDevice"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-4"
          data-test="profile-push-blocked"
          >{{ t('profile.push.blocked') }}</v-alert
        >
        <div v-if="thisDevice" data-test="profile-push-device">
          <div class="d-flex flex-wrap align-center ga-2 mb-2">
            <v-chip
              color="success"
              variant="tonal"
              size="small"
              :prepend-icon="msNotificationsActive"
              >{{ t('profile.push.active_here') }}</v-chip
            >
            <span class="text-body-small text-muted">{{ thisDevice.label }}</span>
          </div>
          <div class="text-label-large mt-4 mb-1">{{ t('profile.push.events') }}</div>
          <v-checkbox
            v-for="event in events"
            :key="event"
            :model-value="checks.value(`event:${event}`, thisDevice.events.includes(event))"
            :label="t(`admin.notifications.events.${event}.label`)"
            :hint="t(`admin.notifications.events.${event}.hint`)"
            :disabled="edit.isPending.value"
            persistent-hint
            density="compact"
            class="mb-2"
            :data-event="event"
            data-test="profile-push-event"
            @update:model-value="(on: boolean | null) => toggle(event, on)"
          />
          <!-- Imports (#458) : instances dont les imports arrivent sur cet appareil. -->
          <fieldset
            v-if="thisDevice.events.includes('media_imported') && importSourceList.length > 0"
            class="push-sources mb-2"
            data-test="profile-push-import-sources"
          >
            <legend class="text-label-large">{{ t('profile.push.import_sources.title') }}</legend>
            <p class="text-body-small text-muted mb-1">
              {{ t('profile.push.import_sources.hint') }}
            </p>
            <v-checkbox
              v-for="source in importSourceList"
              :key="source.id"
              :model-value="
                checks.value(`source:${source.id}`, thisDevice.importSources.includes(source.id))
              "
              :label="source.label"
              :disabled="edit.isPending.value"
              density="compact"
              hide-details
              :data-source="source.id"
              data-test="profile-push-import-source"
              @update:model-value="(on: boolean | null) => toggleSource(source.id, on)"
            />
          </fieldset>
        </div>
        <p v-else class="text-body-medium" data-test="profile-push-off">
          {{ t('profile.push.off_here') }}
        </p>
      </template>

      <template v-if="otherDevices.length">
        <div class="text-label-large mt-4">{{ t('profile.push.other_devices') }}</div>
        <v-list density="compact" bg-color="transparent" data-test="profile-push-others">
          <v-list-item
            v-for="device in otherDevices"
            :key="device.id"
            class="px-0"
            data-test="profile-push-other"
          >
            <v-list-item-title>{{
              device.label || t('profile.push.unknown_device')
            }}</v-list-item-title>
            <v-list-item-subtitle>{{
              t('profile.push.since', { date: dateOf(device.createdAt) })
            }}</v-list-item-subtitle>
            <template #append>
              <v-btn
                :icon="msDelete"
                :aria-label="t('profile.push.remove_device')"
                :title="t('profile.push.remove_device')"
                :loading="removing === device.id"
                variant="text"
                size="small"
                data-test="profile-push-other-delete"
                @click="remove.mutate(device)"
              />
            </template>
          </v-list-item>
        </v-list>
      </template>
    </template>
    <div
      v-if="query.data.value && events.length > 0 && support === 'supported'"
      class="hb-settings-card__footer"
    >
      <template v-if="thisDevice">
        <v-btn
          :prepend-icon="msSend"
          :loading="test.isPending.value"
          color="primary"
          variant="tonal"
          data-test="profile-push-test"
          @click="test.mutate(thisDevice)"
          >{{ t('profile.push.test') }}</v-btn
        >
        <v-btn
          :loading="removing === thisDevice.id"
          color="error"
          variant="outlined"
          data-test="profile-push-disable"
          @click="remove.mutate(thisDevice)"
          >{{ t('profile.push.disable') }}</v-btn
        >
      </template>
      <v-btn
        v-else
        :prepend-icon="msNotificationsActive"
        :loading="enable.isPending.value"
        :disabled="permission === 'denied'"
        color="primary"
        variant="flat"
        data-test="profile-push-enable"
        @click="enable.mutate()"
        >{{ t('profile.push.enable') }}</v-btn
      >
    </div>
  </SettingsCard>
</template>

<style scoped>
.push-sources {
  margin-inline-start: 40px;
  padding: 0;
  border: 0;
}
</style>
