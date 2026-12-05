// SPDX-License-Identifier: AGPL-3.0-or-later
// Connexion avec Emby ou Jellyfin (lot 29) : identifiant et mot de passe du
// serveur (`/api/auth/<service>/login`), ou Quick Connect pour Jellyfin
// (`/api/auth/jellyfin/quick-connect*`) : code affiché, à saisir dans une
// application Jellyfin déjà connectée, puis sondage toutes les 2 s jusqu'à la
// session ouverte, un refus ou l'expiration du code.

import {
  loginResponseSchema,
  quickConnectCheckResponseSchema,
  quickConnectStartResponseSchema,
  type LoginResponse,
  type MediaAuthService,
  type MediaLoginRequest,
} from '@hubarr/shared';
import { onBeforeUnmount, ref } from 'vue';
import { ApiError, api } from '../../app/api/client';

export const QUICK_CONNECT_POLL_INTERVAL_MS = 2_000;

/** Message d'un échec de la connexion avec Emby ou Jellyfin. */
export function mediaLoginErrorKey(failure: unknown): string {
  if (failure instanceof ApiError) {
    switch (failure.code) {
      case 'INVALID_CREDENTIALS':
        return 'login.media.error.invalid';
      case 'MEDIA_ACCOUNT_UNKNOWN':
        return 'login.media.error.unknown';
      case 'MEDIA_LOGIN_PROTECTED':
        return 'login.media.error.protected';
      case 'MEDIA_LOGIN_DISABLED':
        return 'login.media.error.disabled';
      case 'QUICK_CONNECT_DISABLED':
        return 'login.media.quick_connect.error.disabled';
      case 'QUICK_CONNECT_EXPIRED':
        return 'login.media.quick_connect.error.expired';
      case 'LOGIN_THROTTLED':
        return 'login.error.throttled';
      case 'SERVICE_UNREACHABLE':
      case 'UPSTREAM_ERROR':
      case 'SERVICE_NOT_CONFIGURED':
        return 'login.media.error.unreachable';
    }
  }
  return 'login.error.generic';
}

export function mediaLogin(
  service: MediaAuthService,
  request: MediaLoginRequest,
): Promise<LoginResponse> {
  return api.post(`/api/auth/${service}/login`, request, loginResponseSchema);
}

export type QuickConnectState = 'idle' | 'starting' | 'waiting' | 'done';

export function useQuickConnect(onSignedIn: (response: LoginResponse) => void | Promise<void>) {
  const state = ref<QuickConnectState>('idle');
  const code = ref<string | null>(null);
  const error = ref<string | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let deadline = 0;
  let remember = false;
  /** Incrémenté à chaque tentative : un sondage d'une tentative abandonnée est ignoré. */
  let attempt = 0;

  function stop(): void {
    clearTimeout(timer);
    timer = undefined;
    attempt += 1;
  }

  function fail(failure: unknown): void {
    stop();
    state.value = 'idle';
    code.value = null;
    error.value = mediaLoginErrorKey(failure);
  }

  async function poll(current: number): Promise<void> {
    if (current !== attempt) return;
    if (Date.now() > deadline) {
      fail(new ApiError(400, 'QUICK_CONNECT_EXPIRED'));
      return;
    }
    try {
      const result = await api.post(
        '/api/auth/jellyfin/quick-connect/check',
        { remember },
        quickConnectCheckResponseSchema,
      );
      if (current !== attempt) return;
      if (result.status === 'pending') {
        timer = setTimeout(() => void poll(current), QUICK_CONNECT_POLL_INTERVAL_MS);
        return;
      }
      stop();
      state.value = 'done';
      await onSignedIn(result);
    } catch (failure) {
      if (current === attempt) fail(failure);
    }
  }

  async function start(value: boolean): Promise<void> {
    stop();
    const current = attempt;
    remember = value;
    error.value = null;
    code.value = null;
    state.value = 'starting';
    try {
      const started = await api.post(
        '/api/auth/jellyfin/quick-connect',
        {},
        quickConnectStartResponseSchema,
      );
      if (current !== attempt) return;
      deadline = Date.parse(started.expiresAt);
      code.value = started.code;
      state.value = 'waiting';
      timer = setTimeout(() => void poll(current), QUICK_CONNECT_POLL_INTERVAL_MS);
    } catch (failure) {
      if (current === attempt) fail(failure);
    }
  }

  function cancel(): void {
    stop();
    state.value = 'idle';
    code.value = null;
  }

  onBeforeUnmount(stop);

  return { state, code, error, start, cancel };
}
