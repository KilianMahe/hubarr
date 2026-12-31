<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Un service à configuration unique dans la section « Services externes »
// (`admin/_services_list.html.twig`) : champs, « Tester », « Retirer »,
// interrupteurs « Activé » et « Menu ». Les secrets ne sont jamais préremplis :
// un champ vide les conserve. Plex : « Se connecter à Plex » remplit l'URL et
// le jeton d'un serveur du compte (lot 7.4), puis lance le test.
import {
  AUDIBLE_CHECK_INTERVALS,
  AUDIBLE_MARKETS,
  SERVICE_SETTINGS,
  isKeylessService,
  type AudibleSettings,
  type FlatServiceId,
  type FlatServiceState,
  type ServiceOptionKey,
  type ServicePatch,
  type ServiceSettingsSpec,
  type ServiceTestResponse,
  type SettingsResponse,
} from '@hubarr/shared';
import { msBolt, msDelete, msSettings } from '../../components/symbols';
import { useMutation, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useNotifyStore } from '../../app/stores/notify';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import PasswordField from '../../components/PasswordField.vue';
import PlexServerPicker from './PlexServerPicker.vue';
import { SETTINGS_KEY, saveSettings, testService } from './settings-api';
import ServiceLogo from './ServiceLogo.vue';
import ServiceStatusChip from './ServiceStatusChip.vue';
import { isAdministered, serviceSettingsEntry } from '../../app/service-admin';
import { marketLabel } from '../audible/audible-api';
import type { HealthState } from './service-status';

const props = defineProps<{
  id: FlatServiceId;
  state: FlatServiceState;
  sidebarVisible: boolean;
  health: HealthState;
  latency?: number | null | undefined;
  /** Réglages propres à Audible (#459) : marché par défaut, intervalle du relevé. */
  audible?: AudibleSettings | undefined;
}>();

const { t } = useI18n();
const { mdAndUp } = useDisplay();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const spec = computed(() => SERVICE_SETTINGS[props.id]);
const administered = computed(() => (isAdministered(props.id) ? props.id : null));

const form = reactive({
  url: '',
  apiKey: '',
  user: '',
  password: '',
  allowSelfSigned: false,
  requests: true,
});
/** Options en cases à cocher (`allowSelfSigned` : TrueNAS ; `requests` : BookOrbit, #576). */
const options = computed<readonly ServiceOptionKey[]>(() => {
  const value: ServiceSettingsSpec = spec.value;
  return value.options ?? [];
});
// TrueNAS révoque une clé d'API reçue sans chiffrement : avertissement sur une URL en clair.
const insecure = computed(
  () => options.value.includes('allowSelfSigned') && /^(http|ws):\/\//i.test(form.url.trim()),
);
const cleared = ref(new Set<'user' | 'password'>());
const result = ref<ServiceTestResponse | null>(null);
const confirmRemove = ref(false);
/** URL et jeton remplis depuis le compte Plex, pas encore enregistrés. */
const plexFilled = ref(false);

const audibleForm = reactive<AudibleSettings>({ market: 'us', intervalHours: 6 });
watch(
  () => props.audible,
  (value) => {
    if (value !== undefined) Object.assign(audibleForm, value);
  },
  { immediate: true },
);
const audibleMarkets = AUDIBLE_MARKETS.map((value) => ({ value, title: marketLabel(value) }));
const audibleIntervals = computed(() =>
  AUDIBLE_CHECK_INTERVALS.map((value) => ({
    value,
    title: t('admin.field.audible.interval_option', { hours: value }),
  })),
);

function reset(state: FlatServiceState): void {
  Object.assign(form, {
    url: state.url,
    user: state.user,
    apiKey: '',
    password: '',
    allowSelfSigned: state.allowSelfSigned === true,
    requests: state.requests !== false,
  });
  cleared.value = new Set();
  plexFilled.value = false;
}
watch(() => props.state, reset, { immediate: true });

function received(next: SettingsResponse): void {
  queryClient.setQueryData(SETTINGS_KEY, next);
}

function patch(): ServicePatch {
  const out: ServicePatch = {};
  for (const field of spec.value.fields) out[field.key] = form[field.key];
  if (options.value.includes('allowSelfSigned')) out.allowSelfSigned = form.allowSelfSigned;
  if (options.value.includes('requests')) out.requests = form.requests;
  if (cleared.value.size > 0) out.clear = [...cleared.value];
  return out;
}

const save = useMutation({
  mutationFn: (body: Parameters<typeof saveSettings>[0]) => saveSettings(body),
  onSuccess: (next) => {
    received(next);
    notify.success('admin.flash.saved');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});

// Interrupteurs « Activé » et « Dans le menu » : bascule immédiate, état du serveur au retour.
const toggles = useOptimisticToggle<'enabled' | 'sidebar'>();
function setEnabled(enabled: boolean): void {
  toggles.run('enabled', enabled, () =>
    save.mutateAsync({ services: { [props.id]: { enabled } } }),
  );
}
function setSidebar(visible: boolean): void {
  toggles.run('sidebar', visible, () => save.mutateAsync({ sidebar: { [props.id]: visible } }));
}

const test = useMutation({
  mutationFn: () => {
    const { allowSelfSigned, requests: _requests, ...values } = form;
    return testService(props.id, {
      ...values,
      ...(options.value.includes('allowSelfSigned') ? { allowSelfSigned } : {}),
    });
  },
  onMutate: () => (result.value = null),
  onSuccess: (next) => (result.value = next),
  onError: () => {
    notify.error('error.generic.message');
  },
});

function usePlexServer(value: { url: string; token: string }): void {
  form.url = value.url;
  form.apiKey = value.token;
  plexFilled.value = true;
  test.mutate();
}

function clearField(key: 'user' | 'password'): void {
  form[key] = '';
  cleared.value = new Set([...cleared.value, key]);
}

function isCleared(key: string): boolean {
  return (cleared.value as Set<string>).has(key);
}

const secretHint = (key: string) =>
  (key === 'apiKey' && props.state.hasApiKey) ||
  (key === 'password' && props.state.hasPassword && !isCleared(key))
    ? t('admin.services.secret_saved')
    : undefined;

const subtitle = computed(() =>
  props.state.saved && props.state.url !== ''
    ? props.state.url
    : t(`admin.services.subtitle.${subtitleKey(props.id)}`),
);

/** Clés de sous-titre de l'original (`jellyseerr` pour Seerr). */
function subtitleKey(id: FlatServiceId): string {
  return id === 'seerr' ? 'jellyseerr' : id;
}

const resultColor = computed(() => (result.value?.ok ? 'success' : 'error'));
</script>

<template>
  <v-expansion-panel
    :value="id"
    :data-service-card="id"
    :data-setting="`service-${id}`"
    elevation="0"
  >
    <v-expansion-panel-title>
      <div class="d-flex align-center ga-3 flex-grow-1 min-w-0">
        <ServiceLogo :service="id" :size="mdAndUp ? 38 : 40" />
        <div class="min-w-0 flex-grow-1">
          <div class="service-card__name">{{ spec.label }}</div>
          <div class="service-card__subtitle text-truncate">{{ subtitle }}</div>
        </div>
        <ServiceStatusChip
          :saved="state.saved"
          :disabled="spec.toggleable && !state.enabled"
          :probe="spec.testable"
          :keyless="isKeylessService(id)"
          :health="health"
          :latency="latency"
        />
      </div>
    </v-expansion-panel-title>

    <v-expansion-panel-text>
      <form
        class="service-card__form"
        autocomplete="off"
        @submit.prevent="
          save.mutate({
            services: { [id]: patch() },
            ...(audible === undefined ? {} : { audible: { ...audibleForm } }),
          })
        "
      >
        <PlexServerPicker v-if="id === 'plex'" @select="usePlexServer" />
        <div v-for="field in spec.fields" :key="field.key" class="d-flex align-start ga-2">
          <PasswordField
            v-if="field.key === 'apiKey' || field.key === 'password'"
            v-model="form[field.key]"
            :label="t(field.labelKey)"
            :placeholder="'placeholder' in field ? field.placeholder : undefined"
            :hint="secretHint(field.key)"
            persistent-hint
            autocomplete="off"
            :name="`${id}-${field.key}`"
            class="flex-grow-1"
          />
          <v-text-field
            v-else
            v-model="form[field.key]"
            :label="t(field.labelKey)"
            :placeholder="'placeholder' in field ? field.placeholder : undefined"
            autocomplete="off"
            spellcheck="false"
            :name="`${id}-${field.key}`"
            class="flex-grow-1"
          />
          <v-btn
            v-if="
              'clearable' in field &&
              field.clearable &&
              (field.key === 'user' || field.key === 'password')
            "
            :prepend-icon="msDelete"
            variant="text"
            class="mt-2"
            :disabled="isCleared(field.key)"
            @click="clearField(field.key)"
            >{{ t('admin.field.clear') }}</v-btn
          >
        </div>

        <!-- Audible (#459) : ni URL ni clé, marché par défaut et intervalle du relevé. -->
        <div v-if="audible !== undefined" class="d-flex flex-wrap ga-3">
          <v-select
            v-model="audibleForm.market"
            :items="audibleMarkets"
            :label="t('admin.field.audible.market')"
            :hint="t('admin.field.audible.market_hint')"
            persistent-hint
            class="flex-grow-1"
            data-test="audible-setting-market"
          />
          <v-select
            v-model="audibleForm.intervalHours"
            :items="audibleIntervals"
            :label="t('admin.field.audible.interval')"
            class="flex-grow-1"
            data-test="audible-setting-interval"
          />
        </div>
        <v-checkbox
          v-if="options.includes('allowSelfSigned')"
          v-model="form.allowSelfSigned"
          :label="t('admin.field.allow_self_signed')"
          :hint="t('admin.field.allow_self_signed_hint')"
          persistent-hint
          color="primary"
          density="compact"
          class="mb-2"
          data-test="service-allow-self-signed"
        />
        <v-checkbox
          v-if="options.includes('requests')"
          v-model="form.requests"
          :label="t('admin.field.bookorbit_requests')"
          :hint="t('admin.field.bookorbit_requests_hint')"
          persistent-hint
          color="primary"
          density="compact"
          class="mb-2"
          data-test="service-requests"
        />
        <v-alert
          v-if="insecure"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-2"
          data-test="service-insecure"
          >{{ t('admin.field.insecure_url') }}</v-alert
        >
        <v-alert
          v-if="result"
          :type="resultColor"
          variant="tonal"
          density="compact"
          class="mb-2"
          data-test="test-result"
          >{{ t(`admin.test.category.${result.category}`, { http: result.http ?? '' }) }}
          <!-- Jeton Plex refusé (appareil révoqué) : un nouveau s'obtient par le compte Plex. -->
          <template v-if="id === 'plex' && result.category === 'auth'">{{
            t('admin.services.plex.reconnect')
          }}</template></v-alert
        >
        <!-- Connexion réussie, clé plus permissive que nécessaire (BookOrbit, #507). -->
        <v-alert
          v-for="warning in result?.warnings ?? []"
          :key="warning"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-2"
          :data-test="`test-warning-${warning}`"
          >{{ t(`admin.test.warning.${warning}`) }}</v-alert
        >
        <v-alert
          v-if="plexFilled"
          type="info"
          variant="tonal"
          density="compact"
          class="mb-2"
          data-test="plex-setup-filled"
          >{{ t('admin.services.plex.filled') }}</v-alert
        >

        <!-- Actions : Tester, Enregistrer, Paramètres du service ; interrupteurs
             Activé et Menu (enregistrés tout de suite) ; Retirer en danger. -->
        <div class="service-card__actions">
          <div class="service-card__buttons">
            <v-btn
              v-if="spec.testable"
              :prepend-icon="msBolt"
              variant="outlined"
              :loading="test.isPending.value"
              data-test="service-test"
              @click="test.mutate()"
              >{{ t('admin.services.test') }}</v-btn
            >
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              :loading="save.isPending.value"
              data-test="service-save"
              >{{ t('common.action.save') }}</v-btn
            >
            <!-- Paramètres du service, page à onglets (P5d.3, V24, D149) -->
            <v-btn
              v-if="administered && state.saved"
              :to="serviceSettingsEntry(administered)"
              :prepend-icon="msSettings"
              :title="t('admin.service_admin.hint', { service: spec.label })"
              variant="outlined"
              :data-test="`service-settings-${id}`"
              >{{ t('admin.service_admin.open') }}</v-btn
            >
          </div>
          <div class="service-card__toggles">
            <v-switch
              v-if="spec.toggleable"
              :model-value="toggles.value('enabled', state.enabled)"
              :label="t('admin.services.enabled')"
              :title="t('admin.services.enabled_title')"
              hide-details
              data-test="service-enabled"
              @update:model-value="(value) => setEnabled(value === true)"
            />
            <v-switch
              :model-value="toggles.value('sidebar', sidebarVisible)"
              :label="t('admin.services.sidebar_toggle')"
              :title="t('admin.services.sidebar_toggle_title')"
              hide-details
              @update:model-value="(value) => setSidebar(value === true)"
            />
            <v-btn
              v-if="state.saved"
              :prepend-icon="msDelete"
              color="error"
              variant="outlined"
              data-test="service-remove"
              @click="confirmRemove = true"
              >{{ t('admin.services.remove') }}</v-btn
            >
          </div>
        </div>
      </form>
    </v-expansion-panel-text>

    <ConfirmDialog
      v-model="confirmRemove"
      :message="t('admin.services.remove_confirm', { service: spec.label })"
      :confirm-label="t('admin.services.remove')"
      danger
      @confirm="save.mutate({ services: { [id]: { remove: true } } })"
    />
  </v-expansion-panel>
</template>

<style scoped>
/* Interligne explicite : celui du titre d'un volet (1) colle les deux lignes et coupe le bas des lettres. */
.service-card__name {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.35;
}
.service-card__subtitle {
  margin-top: 2px;
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
  line-height: 1.4;
}
.service-card__form {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
/* Champs sur `surfaceAlt` (clé, URL), comme la recherche. */
.service-card__form :deep(.v-field--variant-outlined) {
  background: rgb(var(--v-theme-surface-alt));
}
.service-card__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 4px;
}
.service-card__buttons,
.service-card__toggles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.service-card__toggles {
  margin-inline-start: auto;
}
.service-card__toggles :deep(.v-switch) {
  flex: none;
}
.service-card__toggles :deep(.v-label) {
  font-size: 13px;
  font-weight: 700;
  opacity: 1;
}
/* PC : boutons de 40 px (`PC-Parametres-Services`). */
@media (min-width: 960px) {
  .service-card__actions :deep(.v-btn--size-default:not(.v-btn--icon)) {
    --v-btn-height: 40px;
  }
}
/* Mobile : Tester et Enregistrer côte à côte sur toute la largeur. */
@media (max-width: 959px) {
  .service-card__buttons,
  .service-card__toggles {
    width: 100%;
    margin-inline-start: 0;
  }
  .service-card__buttons > :deep(.v-btn) {
    flex: 1 1 0;
  }
}
</style>
