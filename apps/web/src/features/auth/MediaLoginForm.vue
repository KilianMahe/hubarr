<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Connexion avec Emby ou Jellyfin (lot 29), à la place du formulaire local
// dans la carte de l'écran de connexion : identifiant et mot de passe du
// serveur média ; pour Jellyfin, Quick Connect en plus (code à saisir dans
// une application Jellyfin déjà connectée). « Autres méthodes » revient au
// formulaire local.
import type { LoginResponse, MediaAuthService } from '@hubarr/shared';
import { computed, reactive, ref, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useInitialFocus, type Focusable } from '../../app/initial-focus';
import { serviceLabel } from '../../app/services';
import PasswordField from '../../components/PasswordField.vue';
import { msArrowBack, msError } from '../../components/symbols';
import { mediaLogin, mediaLoginErrorKey, useQuickConnect } from './media-login';

const props = defineProps<{ service: MediaAuthService }>();
const remember = defineModel<boolean>('remember', { required: true });
const emit = defineEmits<{ back: []; 'signed-in': [response: LoginResponse] }>();

const { t } = useI18n();

const form = reactive({ username: '', password: '' });
const submitting = ref(false);
useInitialFocus(useTemplateRef<Focusable>('usernameField'));
const error = ref<string | null>(null);
const name = computed(() => serviceLabel(props.service));

const quickConnect = useQuickConnect((response) => {
  emit('signed-in', response);
});
const shownError = computed(() => error.value ?? quickConnect.error.value);

async function submit(): Promise<void> {
  if (form.username.trim() === '') return;
  quickConnect.cancel();
  submitting.value = true;
  error.value = null;
  quickConnect.error.value = null;
  try {
    const response = await mediaLogin(props.service, {
      username: form.username,
      password: form.password,
      remember: remember.value,
    });
    emit('signed-in', response);
  } catch (failure) {
    error.value = mediaLoginErrorKey(failure);
    form.password = '';
  } finally {
    submitting.value = false;
  }
}

async function startQuickConnect(): Promise<void> {
  error.value = null;
  await quickConnect.start(remember.value);
}
</script>

<template>
  <v-card-item>
    <v-card-title class="text-headline-small font-weight-bold">{{
      t('login.media.title', { service: name })
    }}</v-card-title>
    <v-card-subtitle class="text-wrap">{{
      t('login.media.subtitle', { service: name })
    }}</v-card-subtitle>
  </v-card-item>
  <v-form @submit.prevent="submit">
    <v-card-text>
      <v-alert
        v-if="shownError"
        type="error"
        variant="tonal"
        :icon="msError"
        class="mb-4"
        role="alert"
        data-test="login-media-error"
        >{{ t(shownError, { service: name }) }}</v-alert
      >
      <v-text-field
        ref="usernameField"
        v-model="form.username"
        :label="t('login.media.username')"
        autocomplete="username"
        autocapitalize="none"
        spellcheck="false"
        required
        data-test="login-media-username"
      />
      <PasswordField
        v-model="form.password"
        :label="t('login.password')"
        autocomplete="current-password"
        data-test="login-media-password"
      />
      <v-checkbox v-model="remember" :label="t('login.remember')" density="compact" hide-details />
      <v-btn
        type="submit"
        color="primary"
        variant="flat"
        size="large"
        block
        class="mt-4"
        :loading="submitting"
        :disabled="quickConnect.state.value === 'waiting'"
        data-test="login-media-submit"
        >{{ t('login.submit') }}</v-btn
      >

      <template v-if="service === 'jellyfin'">
        <div class="d-flex align-center ga-3 my-4" aria-hidden="true">
          <v-divider />
          <span class="text-label-medium text-muted">{{ t('login.plex.or') }}</span>
          <v-divider />
        </div>
        <v-btn
          v-if="quickConnect.state.value !== 'waiting'"
          variant="outlined"
          size="large"
          block
          :loading="quickConnect.state.value !== 'idle'"
          data-test="login-quick-connect"
          @click="startQuickConnect"
          >{{ t('login.media.quick_connect.submit') }}</v-btn
        >
        <div
          v-else
          class="text-center"
          role="status"
          aria-live="polite"
          data-test="login-quick-connect-waiting"
        >
          <p class="text-body-medium text-muted mb-2">
            {{ t('login.media.quick_connect.hint') }}
          </p>
          <p
            class="text-display-small font-weight-medium quick-connect-code mb-2"
            data-test="login-quick-connect-code"
          >
            {{ quickConnect.code.value }}
          </p>
          <p class="text-body-small text-muted mb-1">
            {{ t('login.media.quick_connect.waiting') }}
          </p>
          <v-btn
            size="small"
            variant="text"
            data-test="login-quick-connect-cancel"
            @click="quickConnect.cancel()"
            >{{ t('common.action.cancel') }}</v-btn
          >
        </div>
      </template>

      <v-btn
        variant="text"
        :prepend-icon="msArrowBack"
        class="mt-4 px-2"
        data-test="login-media-back"
        @click="emit('back')"
        >{{ t('login.media.back') }}</v-btn
      >
    </v-card-text>
  </v-form>
</template>

<style scoped>
.quick-connect-code {
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.2em;
}
</style>
