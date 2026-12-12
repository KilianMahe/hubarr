<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Écran de connexion (`security/login.html.twig`) : e-mail, mot de passe
// masquable, « Se souvenir de moi » (coché par défaut, comme l'original),
// erreurs `invalid` / `throttled` / `generic`, indication « mot de passe
// oublié », bascule de thème. Après connexion, la page demandée
// (`login?redirect=…`, #488, gardée pendant l'aller-retour OIDC) ou l'accueil.
// « Se connecter avec Plex » (lot 7) sous le formulaire, si l'admin l'a activé.
// « Se connecter avec Emby / Jellyfin » (lot 29) : formulaire du serveur
// média à la place du formulaire local, dans la même carte.
// « Se connecter avec <fournisseur> » (lot 40) : authentification unique
// OpenID Connect dans l'onglet courant ; au retour (`login?oidc=1`), l'écran
// termine la connexion, ou explique l'attente de validation par un admin.
// Habillage Cinéma (`AuthScreen`) : carte centrée sur le dégradé, messages
// d'erreur dans la carte (lisibles dans les deux thèmes).
import { MEDIA_AUTH_SERVICES, type LoginResponse, type MediaAuthService } from '@hubarr/shared';
import { msError, msInfo, msOpenInNew, msShieldLock } from '../../components/symbols';
import { computed, onMounted, reactive, ref, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useInitialFocus, type Focusable } from '../../app/initial-focus';
import {
  afterLoginLocation,
  LOGIN_REDIRECT_QUERY,
  safeRedirect,
  storeRedirect,
  takeStoredRedirect,
} from '../../app/login-redirect';
import { serviceLabel } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import AuthScreen from '../../components/AuthScreen.vue';
import PasswordField from '../../components/PasswordField.vue';
import { loginErrorKey } from './login-error';
import MediaLoginForm from './MediaLoginForm.vue';
import { OIDC_RETURN_QUERY, useOidcLogin } from './oidc-login';
import { usePlexLogin } from './plex-login';

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const session = useSessionStore();

const form = reactive({ email: '', password: '', remember: true });
const error = ref<string | null>(session.serverReachable ? null : 'error.503.message');
const submitting = ref(false);
// Focus initial sur l'e-mail, sans le reprendre à un champ déjà choisi (#311).
useInitialFocus(useTemplateRef<Focusable>('emailField'));

/** Page demandée avant la connexion (chemin interne), sinon l'accueil. */
const redirect = ref(safeRedirect(route.query[LOGIN_REDIRECT_QUERY]));

async function signedIn(response: LoginResponse): Promise<void> {
  await session.signedIn(response);
  await router.replace(afterLoginLocation(redirect.value));
}

const plex = usePlexLogin(signedIn);
const oidc = useOidcLogin(signedIn);

/** Formulaire affiché : local, ou celui d'un serveur média. */
const mode = ref<'local' | MediaAuthService>('local');
const mediaServices = computed(() =>
  MEDIA_AUTH_SERVICES.filter((service) =>
    service === 'emby' ? session.embyLogin : session.jellyfinLogin,
  ),
);
const otherMethods = computed(
  () => session.plexLogin || mediaServices.value.length > 0 || session.oidcLogin !== null,
);
/** Message d'erreur affiché au-dessus de la carte, le premier qui s'applique. */
const methodError = computed(() => plex.error.value ?? oidc.error.value);

// Retour du fournisseur d'identité : paramètre retiré de l'adresse, puis échange.
onMounted(() => {
  if (route.query[OIDC_RETURN_QUERY] === undefined) return;
  redirect.value = takeStoredRedirect();
  void router.replace({ name: 'login' });
  void oidc.complete();
});

function useMediaServer(service: MediaAuthService): void {
  error.value = null;
  oidc.error.value = null;
  oidc.pending.value = false;
  plex.cancel();
  mode.value = service;
}

async function signInWithPlex(): Promise<void> {
  error.value = null;
  oidc.error.value = null;
  oidc.pending.value = false;
  await plex.start(form.remember);
}

async function signInWithOidc(): Promise<void> {
  error.value = null;
  plex.cancel();
  storeRedirect(redirect.value);
  await oidc.start(form.remember);
}

async function submit(): Promise<void> {
  if (form.email.trim() === '' || form.password === '') return;
  submitting.value = true;
  error.value = null;
  try {
    await session.login({ email: form.email, password: form.password, remember: form.remember });
    await router.replace(afterLoginLocation(redirect.value));
  } catch (failure) {
    error.value = loginErrorKey(failure);
    form.password = '';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AuthScreen>
    <MediaLoginForm
      v-if="mode !== 'local'"
      :key="mode"
      v-model:remember="form.remember"
      :service="mode"
      @back="mode = 'local'"
      @signed-in="signedIn"
    />
    <template v-else>
      <v-card-item>
        <v-card-title class="text-headline-small font-weight-bold text-wrap">{{
          t('login.title')
        }}</v-card-title>
        <v-card-subtitle class="text-wrap">{{ t('login.subtitle') }}</v-card-subtitle>
      </v-card-item>
      <v-form @submit.prevent="submit">
        <v-card-text>
          <v-alert
            v-if="error"
            type="error"
            variant="tonal"
            :icon="msError"
            class="mb-4"
            role="alert"
            data-test="login-error"
            >{{ t(error) }}</v-alert
          >
          <v-alert
            v-else-if="methodError"
            type="error"
            variant="tonal"
            :icon="msError"
            class="mb-4"
            role="alert"
            :data-test="plex.error.value ? 'login-plex-error' : 'login-oidc-error'"
            >{{ t(methodError) }}</v-alert
          >
          <v-alert
            v-else-if="oidc.pending.value"
            type="info"
            variant="tonal"
            :icon="msInfo"
            class="mb-4"
            role="status"
            data-test="login-oidc-pending"
            >{{ t('login.oidc.error.pending') }}</v-alert
          >
          <div
            v-else-if="oidc.state.value === 'completing'"
            class="mb-4 text-body-medium text-muted"
            role="status"
            data-test="login-oidc-completing"
          >
            <v-progress-linear indeterminate class="mb-2" />
            {{ t('login.oidc.completing') }}
          </div>
          <v-text-field
            ref="emailField"
            v-model="form.email"
            :label="t('login.email')"
            :placeholder="t('login.email_placeholder')"
            type="email"
            autocomplete="username"
            required
            data-test="login-email"
          />
          <PasswordField
            v-model="form.password"
            :label="t('login.password')"
            autocomplete="current-password"
            required
            data-test="login-password"
          />
          <v-checkbox
            v-model="form.remember"
            :label="t('login.remember')"
            density="compact"
            hide-details
          />
          <v-btn
            type="submit"
            color="primary"
            variant="flat"
            size="large"
            block
            class="mt-4"
            :loading="submitting"
            data-test="login-submit"
            >{{ t('login.submit') }}</v-btn
          >
          <div v-if="otherMethods" class="d-flex align-center ga-3 my-4" aria-hidden="true">
            <v-divider />
            <span class="text-label-medium text-muted">{{ t('login.plex.or') }}</span>
            <v-divider />
          </div>
          <template v-if="session.plexLogin">
            <v-btn
              variant="flat"
              color="plex"
              size="large"
              block
              :append-icon="msOpenInNew"
              :loading="plex.state.value !== 'idle'"
              data-test="login-plex"
              @click="signInWithPlex"
            >
              {{ t('login.plex.submit') }}
            </v-btn>
            <div
              v-if="plex.state.value === 'waiting'"
              class="text-body-small text-muted mt-2 d-flex flex-wrap align-center ga-2"
              role="status"
              data-test="login-plex-waiting"
            >
              <span class="flex-grow-1">{{ t('login.plex.waiting') }}</span>
              <a
                v-if="plex.authUrl.value"
                :href="plex.authUrl.value"
                target="_blank"
                rel="noopener"
                data-test="login-plex-open"
                >{{ t('login.plex.open') }}</a
              >
              <v-btn
                size="small"
                variant="text"
                data-test="login-plex-cancel"
                @click="plex.cancel()"
                >{{ t('common.action.cancel') }}</v-btn
              >
            </div>
          </template>
          <v-btn
            v-if="session.oidcLogin !== null"
            variant="outlined"
            size="large"
            block
            :prepend-icon="msShieldLock"
            :class="{ 'mt-3': session.plexLogin }"
            :loading="oidc.state.value !== 'idle'"
            data-test="login-oidc"
            @click="signInWithOidc"
            >{{ t('login.oidc.submit', { provider: session.oidcLogin }) }}</v-btn
          >
          <v-btn
            v-for="(service, index) in mediaServices"
            :key="service"
            variant="outlined"
            size="large"
            block
            :class="{ 'mt-3': session.plexLogin || session.oidcLogin !== null || index > 0 }"
            :data-test="`login-${service}`"
            @click="useMediaServer(service)"
            >{{ t('login.media.submit', { service: serviceLabel(service) }) }}</v-btn
          >
          <p class="text-body-small text-muted mt-4 mb-0">{{ t('login.forgot_hint') }}</p>
        </v-card-text>
      </v-form>
    </template>
  </AuthScreen>
</template>
