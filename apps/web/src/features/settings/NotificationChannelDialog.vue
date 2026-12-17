<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ajout ou modification d'un canal de notification (lot 14), en fenêtre à
// onglets : « Connexion » (nom, activation, champs du type) et « Événements »
// (types cochés et priorité ; Discord n'a pas de priorité).
//
// Les secrets ne reviennent jamais du serveur : laissés vides, ils sont
// conservés. Le secret de signature d'un webhook, généré par Hubarr, est montré
// une seule fois (création ou régénération) : la fenêtre reste alors ouverte
// pour le copier. « Envoyer un test » enregistre d'abord les modifications ;
// un canal ainsi créé garde « Enregistrer » actif pour fermer la fenêtre (#565).
import {
  NOTIFICATION_EVENTS,
  NOTIFICATION_PRIORITIES,
  NTFY_AUTH_MODES,
  PRIORITIZED_CHANNEL_TYPES,
  notificationChannelResponseSchema,
  notificationTestResponseSchema,
  type NotificationChannel,
  type NotificationChannelConfigSave,
  type NotificationChannelResponse,
  type ImportSource,
  type NotificationChannelType,
  type NotificationEventConfigs,
  type NotificationTestResponse,
  type NtfyAuthMode,
} from '@hubarr/shared';
import { useMutation } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import PasswordField from '../../components/PasswordField.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msContentCopy, msRefresh, msSend } from '../../components/symbols';
import {
  NOTIFICATIONS_URL,
  channelEventsPayload,
  defaultChannelEvents,
} from './notification-channels';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  /** Canal modifié ; `null` pour un nouveau canal de type `type`. */
  channel: NotificationChannel | null;
  type: NotificationChannelType;
  /** Instances proposées pour les imports (`media_imported`, #458). */
  importSources: ImportSource[];
}>();
const emit = defineEmits<{ saved: [data: NotificationChannelResponse]; tested: [] }>();

const { t } = useI18n();
const notify = useNotifyStore();

interface Form {
  name: string;
  enabled: boolean;
  serverUrl: string;
  topic: string;
  auth: NtfyAuthMode;
  token: string;
  user: string;
  password: string;
  webhookUrl: string;
  appToken: string;
  userKey: string;
  device: string;
  url: string;
  events: NotificationEventConfigs;
  importSources: string[];
}

const form = reactive<Form>({
  name: '',
  enabled: true,
  serverUrl: '',
  topic: '',
  auth: 'none',
  token: '',
  user: '',
  password: '',
  webhookUrl: '',
  appToken: '',
  userKey: '',
  device: '',
  url: '',
  events: defaultChannelEvents(),
  importSources: [],
});
const tab = ref<'connection' | 'events'>('connection');
const clear = ref<('token' | 'password')[]>([]);
/** Canal enregistré (après une création, la fenêtre continue sur le canal créé). */
const current = ref<NotificationChannel | null>(null);
/**
 * Canal créé depuis l'ouverture de la fenêtre (par « Tester » ou un webhook
 * enregistré) : « Enregistrer » reste actif pour fermer la fenêtre (#565).
 */
const created = ref(false);
/** Secret de signature à copier, montré une seule fois. */
const secret = ref<string | null>(null);
const confirmRegenerate = ref(false);
/** Valeur de référence du formulaire, pour savoir s'il a changé. */
const baseline = ref('');

const channelType = computed(() => current.value?.type ?? props.type);
const prioritized = computed(() => PRIORITIZED_CHANNEL_TYPES.includes(channelType.value));
const title = computed(() =>
  current.value === null
    ? t('admin.notifications.add_title', {
        type: t(`admin.notifications.channel_types.${props.type}`),
      })
    : t('admin.notifications.edit_title', { name: current.value.name }),
);

function reset(channel: NotificationChannel | null): void {
  current.value = channel;
  const config = channel?.config;
  Object.assign(form, {
    name: channel?.name ?? t(`admin.notifications.channel_types.${props.type}`),
    enabled: channel?.enabled ?? true,
    serverUrl: config?.type === 'ntfy' ? config.serverUrl : 'https://ntfy.sh',
    topic: config?.type === 'ntfy' ? config.topic : '',
    auth: config?.type === 'ntfy' ? config.auth : 'none',
    user: config?.type === 'ntfy' ? config.user : '',
    device: config?.type === 'pushover' ? config.device : '',
    url: config?.type === 'webhook' ? config.url : '',
    token: '',
    password: '',
    webhookUrl: '',
    appToken: '',
    userKey: '',
    // Copie par événement (données de la requête en lecture seule).
    events: Object.fromEntries(
      NOTIFICATION_EVENTS.map((id) => [
        id,
        { ...(channel?.events[id] ?? defaultChannelEvents()[id]) },
      ]),
    ) as NotificationEventConfigs,
    // Nouveau canal : toutes les instances, actives dès que l'événement est coché.
    importSources: channel?.importSources.slice() ?? props.importSources.map((source) => source.id),
  });
  clear.value = [];
  baseline.value = JSON.stringify(body());
}

watch(open, (value) => {
  if (!value) return;
  tab.value = 'connection';
  secret.value = null;
  created.value = false;
  reset(props.channel);
});

function config(): NotificationChannelConfigSave {
  switch (channelType.value) {
    case 'ntfy':
      return {
        type: 'ntfy',
        serverUrl: form.serverUrl,
        topic: form.topic,
        auth: form.auth,
        user: form.user,
        ...(form.token === '' ? {} : { token: form.token }),
        ...(form.password === '' ? {} : { password: form.password }),
        ...(clear.value.length === 0 ? {} : { clear: clear.value }),
      };
    case 'discord':
      return {
        type: 'discord',
        ...(form.webhookUrl === '' ? {} : { webhookUrl: form.webhookUrl }),
      };
    case 'pushover':
      return {
        type: 'pushover',
        device: form.device,
        ...(form.appToken === '' ? {} : { appToken: form.appToken }),
        ...(form.userKey === '' ? {} : { userKey: form.userKey }),
      };
    case 'webhook':
      return { type: 'webhook', url: form.url };
  }
}

function body() {
  return {
    name: form.name,
    enabled: form.enabled,
    config: config(),
    events: channelEventsPayload(form.events),
    importSources: [...form.importSources],
  };
}

const dirty = computed(() => current.value === null || JSON.stringify(body()) !== baseline.value);
/** « Enregistrer » actif : formulaire modifié, ou canal créé dans cette fenêtre. */
const savable = computed(() => dirty.value || created.value);

function stored(data: NotificationChannelResponse): void {
  emit('saved', data);
  if (data.secret !== null) secret.value = data.secret;
  reset(data.channels.find((channel) => channel.id === data.channelId) ?? null);
}

async function persist(): Promise<NotificationChannelResponse> {
  const id = current.value?.id;
  const path =
    id === undefined
      ? `${NOTIFICATIONS_URL}/channels/add`
      : `${NOTIFICATIONS_URL}/channels/${id}/edit`;
  const data = await api.post(path, body(), notificationChannelResponseSchema);
  if (id === undefined) created.value = true;
  stored(data);
  return data;
}

const errorToast = (error: unknown) => {
  notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
};

const save = useMutation({
  // Canal déjà enregistré par « Tester », sans modification depuis : rien à
  // envoyer, la fenêtre se ferme (#565).
  mutationFn: (): Promise<NotificationChannelResponse | null> =>
    dirty.value ? persist() : Promise.resolve(null),
  onSuccess: (data) => {
    notify.success('admin.notifications.saved');
    // Secret à copier : la fenêtre reste ouverte.
    if (data === null || data.secret === null) open.value = false;
  },
  onError: errorToast,
});

const test = useMutation({
  mutationFn: async (): Promise<NotificationTestResponse> => {
    const id = dirty.value ? (await persist()).channelId : current.value?.id;
    return api.post(
      `${NOTIFICATIONS_URL}/channels/${id}/test`,
      undefined,
      notificationTestResponseSchema,
    );
  },
  onSuccess: (result) => {
    if (result.ok) notify.success('admin.notifications.test_sent', undefined, { history: false });
    else
      notify.error('common.labels.text', {
        text: t(`admin.notifications.error.${result.error ?? 'network'}`, {
          status: result.httpStatus ?? '',
        }),
      });
    emit('tested');
  },
  onError: errorToast,
});

const regenerate = useMutation({
  mutationFn: () =>
    api.post(
      `${NOTIFICATIONS_URL}/channels/${current.value?.id}/secret`,
      undefined,
      notificationChannelResponseSchema,
    ),
  onSuccess: stored,
  onError: errorToast,
});

async function copySecret(): Promise<void> {
  if (secret.value === null) return;
  await navigator.clipboard.writeText(secret.value);
  notify.success('admin.notifications.webhook.copied', undefined, { history: false });
}

const authItems = NTFY_AUTH_MODES.map((value) => ({
  value,
  title: t(`admin.notifications.auth.${value}`),
}));
const priorityItems = NOTIFICATION_PRIORITIES.map((value) => ({
  value,
  title: t(`admin.notifications.priority.p${value}`),
}));

function clearSecret(field: 'token' | 'password'): void {
  if (field === 'token') form.token = '';
  else form.password = '';
  if (!clear.value.includes(field)) clear.value.push(field);
}

/** « Enregistré, laisser vide pour le conserver » sous un secret déjà enregistré. */
function savedHint(field: 'token' | 'password' | 'webhookUrl' | 'appToken' | 'userKey') {
  const config = current.value?.config;
  if (config === undefined) return undefined;
  const has =
    (config.type === 'ntfy' &&
      !clear.value.includes(field as 'token') &&
      ((field === 'token' && config.hasToken) || (field === 'password' && config.hasPassword))) ||
    (config.type === 'discord' && field === 'webhookUrl' && config.hasWebhookUrl) ||
    (config.type === 'pushover' &&
      ((field === 'appToken' && config.hasAppToken) || (field === 'userKey' && config.hasUserKey)));
  return has ? t('admin.services.secret_saved') : undefined;
}
const hint = (field: Parameters<typeof savedHint>[0], fallback?: string) =>
  savedHint(field) ?? fallback;
</script>

<template>
  <ResponsiveDialog v-model="open" :title="title" :max-width="640" fullscreen>
    <template #tabs>
      <v-tabs v-model="tab" color="primary" grow density="compact">
        <v-tab value="connection" data-test="channel-tab-connection">{{
          t('admin.notifications.tab_connection')
        }}</v-tab>
        <v-tab value="events" data-test="channel-tab-events">{{
          t('admin.notifications.tab_events')
        }}</v-tab>
      </v-tabs>
    </template>

    <v-form id="channel-form" data-test="channel-dialog" @submit.prevent="save.mutate()">
      <v-window v-model="tab">
        <v-window-item value="connection">
          <div class="channel-grid pt-2">
            <v-text-field
              v-model.trim="form.name"
              :label="t('admin.notifications.name')"
              maxlength="64"
              autocomplete="off"
              data-test="channel-name"
            />
            <v-switch
              v-model="form.enabled"
              :label="t('admin.notifications.channel_enabled')"
              color="primary"
              inset
              hide-details
              data-test="channel-enabled"
            />

            <template v-if="channelType === 'ntfy'">
              <v-text-field
                v-model.trim="form.serverUrl"
                :label="t('admin.notifications.server_url')"
                :placeholder="t('admin.notifications.server_url_placeholder')"
                inputmode="url"
                autocomplete="off"
                data-test="ntfy-server"
              />
              <v-text-field
                v-model.trim="form.topic"
                :label="t('admin.notifications.topic')"
                :hint="t('admin.notifications.topic_hint')"
                persistent-hint
                autocomplete="off"
                data-test="ntfy-topic"
              />
              <v-select
                v-model="form.auth"
                :items="authItems"
                :label="t('admin.notifications.auth_label')"
                data-test="ntfy-auth"
              />
              <PasswordField
                v-if="form.auth === 'token'"
                v-model="form.token"
                :label="t('admin.notifications.token')"
                :hint="hint('token')"
                persistent-hint
                autocomplete="off"
                name="ntfy-token"
                data-test="ntfy-token"
              />
              <template v-else-if="form.auth === 'basic'">
                <v-text-field
                  v-model.trim="form.user"
                  :label="t('admin.notifications.user')"
                  autocomplete="off"
                  data-test="ntfy-user"
                />
                <PasswordField
                  v-model="form.password"
                  :label="t('admin.notifications.password')"
                  :hint="hint('password')"
                  persistent-hint
                  autocomplete="off"
                  name="ntfy-password"
                  data-test="ntfy-password"
                />
              </template>
              <div
                v-if="
                  (form.auth === 'token' && savedHint('token')) ||
                  (form.auth === 'basic' && savedHint('password'))
                "
                class="channel-grid__full"
              >
                <v-btn
                  variant="text"
                  size="small"
                  color="error"
                  data-test="ntfy-clear-secret"
                  @click="clearSecret(form.auth === 'token' ? 'token' : 'password')"
                  >{{ t('admin.notifications.clear_secret') }}</v-btn
                >
              </div>
            </template>

            <PasswordField
              v-else-if="channelType === 'discord'"
              v-model="form.webhookUrl"
              class="channel-grid__full"
              :label="t('admin.notifications.discord.webhook_url')"
              :hint="hint('webhookUrl', t('admin.notifications.discord.webhook_url_hint'))"
              persistent-hint
              autocomplete="off"
              name="discord-webhook"
              data-test="discord-webhook"
            />

            <template v-else-if="channelType === 'pushover'">
              <PasswordField
                v-model="form.appToken"
                :label="t('admin.notifications.pushover.app_token')"
                :hint="hint('appToken', t('admin.notifications.pushover.app_token_hint'))"
                persistent-hint
                autocomplete="off"
                name="pushover-token"
                data-test="pushover-token"
              />
              <PasswordField
                v-model="form.userKey"
                :label="t('admin.notifications.pushover.user_key')"
                :hint="hint('userKey')"
                persistent-hint
                autocomplete="off"
                name="pushover-user"
                data-test="pushover-user"
              />
              <v-text-field
                v-model.trim="form.device"
                class="channel-grid__full"
                :label="t('admin.notifications.pushover.device')"
                :hint="t('admin.notifications.pushover.device_hint')"
                persistent-hint
                autocomplete="off"
                data-test="pushover-device"
              />
            </template>

            <template v-else-if="channelType === 'webhook'">
              <v-text-field
                v-model.trim="form.url"
                class="channel-grid__full"
                :label="t('admin.notifications.webhook.url')"
                :hint="t('admin.notifications.webhook.url_hint')"
                persistent-hint
                inputmode="url"
                autocomplete="off"
                data-test="webhook-url"
              />
              <div class="channel-grid__full" data-test="webhook-secret">
                <div class="text-title-small mb-1">
                  {{ t('admin.notifications.webhook.secret_title') }}
                </div>
                <v-alert
                  v-if="secret !== null"
                  type="warning"
                  variant="tonal"
                  density="compact"
                  class="mb-2"
                >
                  {{ t('admin.notifications.webhook.secret_once') }}
                  <div class="d-flex align-center ga-2 mt-2">
                    <code class="webhook-secret text-body-small" data-test="webhook-secret-value">{{
                      secret
                    }}</code>
                    <v-btn
                      :icon="msContentCopy"
                      :aria-label="t('admin.notifications.webhook.copy')"
                      :title="t('admin.notifications.webhook.copy')"
                      variant="text"
                      size="small"
                      data-test="webhook-secret-copy"
                      @click="copySecret"
                    />
                  </div>
                </v-alert>
                <p v-else class="text-body-small text-muted mb-2">
                  {{
                    current?.config.type === 'webhook' && current.config.hasSecret
                      ? t('admin.notifications.webhook.secret_saved')
                      : t('admin.notifications.webhook.secret_hint')
                  }}
                </p>
                <v-btn
                  v-if="current !== null"
                  variant="text"
                  size="small"
                  :prepend-icon="msRefresh"
                  :loading="regenerate.isPending.value"
                  data-test="webhook-secret-regenerate"
                  @click="confirmRegenerate = true"
                  >{{ t('admin.notifications.webhook.regenerate') }}</v-btn
                >
              </div>
            </template>
          </div>
        </v-window-item>

        <v-window-item value="events">
          <p class="text-body-medium text-muted pt-2 mb-2">
            {{ t('admin.notifications.events_hint') }}
            <template v-if="!prioritized">{{
              t('admin.notifications.discord.priority_hint')
            }}</template>
          </p>
          <v-list density="compact" lines="two" class="bg-transparent" data-test="channel-events">
            <template v-for="id in NOTIFICATION_EVENTS" :key="id">
              <v-list-item :data-event="id" class="px-0 channel-event">
                <template #prepend>
                  <v-checkbox-btn
                    v-model="form.events[id].enabled"
                    :aria-label="t(`admin.notifications.events.${id}.label`)"
                    data-test="channel-event-enabled"
                  />
                </template>
                <v-list-item-title class="text-wrap">{{
                  t(`admin.notifications.events.${id}.label`)
                }}</v-list-item-title>
                <v-list-item-subtitle class="text-wrap">{{
                  t(`admin.notifications.events.${id}.hint`)
                }}</v-list-item-subtitle>
                <template v-if="prioritized" #append>
                  <v-select
                    v-model="form.events[id].priority"
                    :items="priorityItems"
                    :aria-label="t('admin.notifications.priority_label')"
                    :disabled="!form.events[id].enabled"
                    density="compact"
                    hide-details
                    class="channel-event__priority"
                    data-test="channel-event-priority"
                  />
                </template>
              </v-list-item>
              <!-- Imports (#458) : instances dont les imports partent sur ce canal,
                   sous la ligne de l'événement (case et priorité restent alignées). -->
              <fieldset
                v-if="id === 'media_imported' && form.events[id].enabled"
                class="channel-event__sources"
                data-test="channel-import-sources"
              >
                <legend class="text-label-large">
                  {{ t('admin.notifications.import_sources.title') }}
                </legend>
                <p class="text-body-small text-muted mb-1">
                  {{ t('admin.notifications.import_sources.hint') }}
                </p>
                <p v-if="importSources.length === 0" class="text-body-small">
                  {{ t('admin.notifications.import_sources.none') }}
                </p>
                <v-checkbox
                  v-for="source in importSources"
                  :key="source.id"
                  v-model="form.importSources"
                  :value="source.id"
                  :label="source.label"
                  density="compact"
                  hide-details
                  :data-source="source.id"
                  data-test="channel-import-source"
                />
              </fieldset>
            </template>
          </v-list>
        </v-window-item>
      </v-window>
    </v-form>

    <template #actions-start>
      <v-btn
        variant="text"
        :prepend-icon="msSend"
        :loading="test.isPending.value"
        :disabled="save.isPending.value"
        data-test="channel-test"
        @click="test.mutate()"
        >{{ t('admin.notifications.test') }}</v-btn
      >
    </template>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.cancel') }}</v-btn>
      <v-btn
        type="submit"
        form="channel-form"
        color="primary"
        variant="flat"
        :disabled="!savable || form.name === ''"
        :loading="save.isPending.value"
        data-test="channel-save"
        >{{ t('common.action.save') }}</v-btn
      >
    </template>
  </ResponsiveDialog>

  <ConfirmDialog
    v-model="confirmRegenerate"
    :message="t('admin.notifications.webhook.regenerate_message')"
    :confirm-label="t('admin.notifications.webhook.regenerate')"
    danger
    focus-cancel
    @confirm="regenerate.mutate()"
  />
</template>

<style scoped>
.channel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 4px 16px;
  align-items: start;
}
.channel-grid__full {
  grid-column: 1 / -1;
}
.webhook-secret {
  word-break: break-all;
  user-select: all;
}
.channel-event__priority {
  width: 140px;
}
.channel-event__sources {
  margin: 0 0 8px;
  padding: 0 0 0 40px;
  border: 0;
}
@media (max-width: 599px) {
  .channel-event :deep(.v-list-item__append) {
    align-self: flex-start;
  }
  .channel-event__priority {
    width: 136px;
  }
}
</style>
