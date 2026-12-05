// SPDX-License-Identifier: AGPL-3.0-or-later
// Authentification unique OpenID Connect (lot 40) : `POST /api/auth/oidc/start`
// donne la page d'autorisation du fournisseur, ouverte dans l'onglet courant ;
// au retour, le serveur renvoie vers l'écran de connexion (`login?oidc=1`),
// qui termine par `POST /api/auth/oidc/complete`.

import {
  oidcCompleteResponseSchema,
  oidcStartResponseSchema,
  type LoginResponse,
} from '@hubarr/shared';
import { ref } from 'vue';
import { ApiError, api } from '../../app/api/client';

/** Paramètre de l'écran de connexion au retour du fournisseur. */
export const OIDC_RETURN_QUERY = 'oidc';

/** Message d'un échec de l'authentification unique. */
export function oidcLoginErrorKey(failure: unknown): string {
  if (failure instanceof ApiError) {
    switch (failure.code) {
      case 'OIDC_PENDING':
        return 'login.oidc.error.pending';
      case 'OIDC_LINK_REQUIRED':
        return 'login.oidc.error.link_required';
      case 'OIDC_EXPIRED':
        return 'login.oidc.error.expired';
      case 'OIDC_DENIED':
        return 'login.oidc.error.denied';
      case 'OIDC_FAILED':
        return 'login.oidc.error.failed';
      case 'OIDC_LOGIN_DISABLED':
        return 'login.oidc.error.disabled';
      case 'OIDC_UNREACHABLE':
        return 'login.oidc.error.unreachable';
      case 'LOGIN_THROTTLED':
        return 'login.error.throttled';
    }
  }
  return 'login.error.generic';
}

/** Départ vers le fournisseur (remplaçable dans les tests : jsdom ne navigue pas). */
export const oidcNavigation = {
  assign(url: string): void {
    window.location.assign(url);
  },
};

export function useOidcLogin(onSignedIn: (response: LoginResponse) => Promise<void>) {
  /** `redirecting` : départ vers le fournisseur ; `completing` : retour en cours d'échange. */
  const state = ref<'idle' | 'redirecting' | 'completing'>('idle');
  const error = ref<string | null>(null);
  /** Refus en attente de validation : message d'information, pas une erreur. */
  const pending = ref(false);

  async function start(remember: boolean): Promise<void> {
    error.value = null;
    pending.value = false;
    state.value = 'redirecting';
    try {
      const { authUrl } = await api.post(
        '/api/auth/oidc/start',
        { remember },
        oidcStartResponseSchema,
      );
      oidcNavigation.assign(authUrl);
    } catch (failure) {
      error.value = oidcLoginErrorKey(failure);
      state.value = 'idle';
    }
  }

  async function complete(): Promise<void> {
    error.value = null;
    pending.value = false;
    state.value = 'completing';
    try {
      const response = await api.post('/api/auth/oidc/complete', {}, oidcCompleteResponseSchema);
      await onSignedIn(response);
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'OIDC_PENDING') pending.value = true;
      else error.value = oidcLoginErrorKey(failure);
    } finally {
      state.value = 'idle';
    }
  }

  return { state, error, pending, start, complete };
}
