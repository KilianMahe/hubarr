<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Authentification unique » de la section « Utilisateurs » (lot 40) :
// réglage du fournisseur OpenID Connect (le secret du client n'est jamais
// relu : seulement « enregistré »), URL de retour à déclarer chez lui, et
// comptes en attente de validation (valider avec rôle et droits, ou refuser).
import {
  OIDC_DEFAULT_PROVIDER_NAME,
  OIDC_PROVIDER_NAME_MAX,
  type ManagedUser,
  type OidcRequest,
  type OidcSettings,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { useFormat } from '../../app/format';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import PasswordField from '../../components/PasswordField.vue';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msCheck, msClose, msContentCopy, msShieldLock } from '../../components/symbols';
import OidcApproveDialog from './OidcApproveDialog.vue';
import { OIDC_REQUESTS_KEY, OIDC_SETTINGS_KEY, USERS_KEY, usersApi } from './users-api';

const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const session = useSessionStore();
const queryClient = useQueryClient();

const settings = useQuery({
  queryKey: OIDC_SETTINGS_KEY,
  queryFn: ({ signal }) => usersApi.oidcSettings(signal),
});
const requests = useQuery({
  queryKey: OIDC_REQUESTS_KEY,
  queryFn: ({ signal }) => usersApi.oidcRequests(signal),
});

const form = reactive({
  enabled: false,
  providerName: '',
  issuerUrl: '',
  clientId: '',
  clientSecret: '',
  clearClientSecret: false,
});
const error = ref<string | null>(null);

function reset(value: OidcSettings | undefined): void {
  if (value === undefined) return;
  Object.assign(form, {
    enabled: value.enabled,
    providerName: value.providerName,
    issuerUrl: value.issuerUrl,
    clientId: value.clientId,
    clientSecret: '',
    clearClientSecret: false,
  });
}
watch(() => settings.data.value, reset, { immediate: true });

const provider = computed(() =>
  form.providerName.trim() === '' ? OIDC_DEFAULT_PROVIDER_NAME : form.providerName.trim(),
);

const save = useMutation({
  mutationFn: () =>
    usersApi.saveOidcSettings({
      enabled: form.enabled,
      providerName: form.providerName,
      issuerUrl: form.issuerUrl,
      clientId: form.clientId,
      ...(form.clientSecret === '' ? {} : { clientSecret: form.clientSecret }),
      ...(form.clearClientSecret ? { clearClientSecret: true } : {}),
    }),
  onMutate: () => (error.value = null),
  onSuccess: async (saved) => {
    queryClient.setQueryData(OIDC_SETTINGS_KEY, saved);
    notify.success('users.oidc.flash.saved');
    // Bouton de l'écran de connexion : relu avec le bootstrap.
    await session.refreshServices();
  },
  onError: (failure) => {
    error.value =
      failure instanceof ApiError && failure.code === 'OIDC_UNREACHABLE'
        ? t('users.oidc.error.unreachable')
        : apiErrorText(failure, t, 'users.oidc.error.save');
  },
});

async function copyRedirectUri(): Promise<void> {
  const uri = settings.data.value?.redirectUri;
  if (uri === undefined) return;
  await navigator.clipboard.writeText(uri);
  notify.success('users.oidc.copied', undefined, { history: false });
}

const pending = computed<OidcRequest[]>(() => requests.data.value?.requests ?? []);
const approving = ref<OidcRequest | null>(null);
const approveOpen = ref(false);
const refusing = ref<OidcRequest | null>(null);
const refuseOpen = ref(false);

function askApprove(request: OidcRequest): void {
  approving.value = request;
  approveOpen.value = true;
}

function askRefuse(request: OidcRequest): void {
  refusing.value = request;
  refuseOpen.value = true;
}

async function onApproved(user: ManagedUser): Promise<void> {
  notify.success('users.oidc.flash.approved', { name: user.displayName });
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: OIDC_REQUESTS_KEY }),
    queryClient.invalidateQueries({ queryKey: USERS_KEY }),
  ]);
}

const refuse = useMutation({
  mutationFn: (request: OidcRequest) => usersApi.refuseOidcRequest(request.id),
  onSuccess: async (_result, request) => {
    notify.success('users.oidc.flash.refused', { name: request.name });
    await queryClient.invalidateQueries({ queryKey: OIDC_REQUESTS_KEY });
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
</script>

<template>
  <SettingsCard
    :title="t('users.oidc.title')"
    :icon="msShieldLock"
    :description="t('users.oidc.description')"
    data-test="users-oidc"
  >
    <template v-if="pending.length > 0">
      <h4 class="hb-micro-label mt-2">{{ t('users.oidc.pending.title') }}</h4>
      <p class="oidc-pending__help">{{ t('users.oidc.pending.description') }}</p>
      <ul class="hb-list-card mb-4" data-test="users-oidc-pending">
        <li
          v-for="request in pending"
          :key="request.id"
          class="hb-list-card__row oidc-request"
          :data-test="`oidc-request-${request.id}`"
        >
          <div class="hb-list-card__main oidc-request__text">
            <div class="hb-list-card__title">
              <span class="text-truncate">{{ request.name }}</span>
            </div>
            <div v-if="request.email" class="hb-list-card__meta text-break">
              {{ request.email
              }}<template v-if="!request.emailVerified">
                · {{ t('users.oidc.pending.email_unverified') }}</template
              >
            </div>
            <div class="hb-list-card__meta">
              {{
                t('users.oidc.pending.last_attempt', {
                  date: format.dateTime(request.lastAttemptAt),
                })
              }}
            </div>
          </div>
          <div class="hb-list-card__actions ga-1">
            <v-btn
              variant="tonal"
              color="primary"
              size="small"
              :prepend-icon="msCheck"
              :aria-label="t('users.oidc.pending.approve', { name: request.name })"
              :data-test="`oidc-approve-${request.id}`"
              @click="askApprove(request)"
              >{{ t('users.oidc.action.approve') }}</v-btn
            >
            <v-btn
              variant="text"
              color="error"
              size="small"
              :prepend-icon="msClose"
              :aria-label="t('users.oidc.pending.refuse', { name: request.name })"
              :data-test="`oidc-refuse-${request.id}`"
              @click="askRefuse(request)"
              >{{ t('users.oidc.action.refuse') }}</v-btn
            >
          </div>
        </li>
      </ul>
    </template>
    <v-progress-linear v-if="settings.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="settings.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <v-form v-else @submit.prevent="save.mutate()">
      <SettingRow
        v-slot="{ labelId, helpId }"
        :title="t('users.oidc.enabled')"
        :help="t('users.oidc.enabled_hint')"
        inline
      >
        <v-switch
          v-model="form.enabled"
          :aria-labelledby="labelId"
          :aria-describedby="helpId"
          hide-details
          data-test="users-oidc-enabled"
        />
      </SettingRow>
      <v-row dense class="oidc-fields">
        <v-col cols="12" md="6">
          <v-text-field
            v-model="form.providerName"
            :label="t('users.oidc.provider_name')"
            :hint="t('users.oidc.provider_name_hint')"
            :placeholder="OIDC_DEFAULT_PROVIDER_NAME"
            :maxlength="OIDC_PROVIDER_NAME_MAX"
            persistent-hint
            data-test="users-oidc-provider"
          />
        </v-col>
        <v-col cols="12" md="6">
          <v-text-field
            v-model="form.issuerUrl"
            :label="t('users.oidc.issuer')"
            :hint="t('users.oidc.issuer_hint')"
            :placeholder="t('users.oidc.issuer_placeholder')"
            type="url"
            persistent-hint
            spellcheck="false"
            autocapitalize="off"
            data-test="users-oidc-issuer"
          />
        </v-col>
        <v-col cols="12" md="6">
          <v-text-field
            v-model="form.clientId"
            :label="t('users.oidc.client_id')"
            spellcheck="false"
            autocapitalize="off"
            autocomplete="off"
            data-test="users-oidc-client-id"
          />
        </v-col>
        <v-col cols="12" md="6">
          <PasswordField
            v-model="form.clientSecret"
            :label="t('users.oidc.client_secret')"
            :hint="
              settings.data.value?.hasClientSecret
                ? t('users.oidc.client_secret_saved')
                : t('users.oidc.client_secret_hint')
            "
            :disabled="form.clearClientSecret"
            persistent-hint
            autocomplete="new-password"
            data-test="users-oidc-client-secret"
          />
          <v-checkbox
            v-if="settings.data.value?.hasClientSecret"
            v-model="form.clearClientSecret"
            :label="t('users.oidc.clear_secret')"
            density="compact"
            hide-details
            data-test="users-oidc-clear-secret"
          />
        </v-col>
        <v-col cols="12">
          <v-text-field
            :model-value="settings.data.value?.redirectUri ?? ''"
            :label="t('users.oidc.redirect_uri')"
            :hint="t('users.oidc.redirect_uri_hint')"
            persistent-hint
            readonly
            data-test="users-oidc-redirect-uri"
          >
            <template #append-inner>
              <v-btn
                :icon="msContentCopy"
                :aria-label="t('users.oidc.copy')"
                size="small"
                variant="text"
                density="comfortable"
                data-test="users-oidc-copy"
                @click="copyRedirectUri"
              />
            </template>
          </v-text-field>
        </v-col>
      </v-row>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-3"
        role="alert"
        data-test="users-oidc-error"
        >{{ error }}</v-alert
      >
      <div class="d-flex justify-end mt-3 mb-3">
        <v-btn
          type="submit"
          color="primary"
          variant="flat"
          :loading="save.isPending.value"
          data-test="users-oidc-save"
          >{{ t('common.action.save') }}</v-btn
        >
      </div>
    </v-form>

    <OidcApproveDialog
      v-model="approveOpen"
      :request="approving"
      :provider="provider"
      @approved="onApproved"
    />
    <ConfirmDialog
      v-model="refuseOpen"
      danger
      :message="
        refusing === null ? '' : t('users.oidc.pending.refuse_confirm', { name: refusing.name })
      "
      :confirm-label="t('users.oidc.action.refuse')"
      @confirm="refusing && refuse.mutate(refusing)"
    />
  </SettingsCard>
</template>

<style scoped>
/* Texte d'une demande : prend la ligne sur mobile, boutons renvoyés dessous. */
.oidc-request {
  flex-wrap: wrap;
}
.oidc-request__text {
  flex: 1 1 14rem;
}
.oidc-pending__help {
  margin: 4px 0 8px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
.oidc-fields {
  padding-top: 8px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
