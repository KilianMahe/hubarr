// SPDX-License-Identifier: AGPL-3.0-or-later
// Flux PIN de plex.tv (lot 7) : PIN créé par le serveur, page d'autorisation
// de Plex ouverte dans une fenêtre, puis sondage du serveur toutes les 2 s
// jusqu'au résultat, un refus ou l'expiration. Sert à la connexion avec Plex
// et à la configuration du service Plex par le compte Plex (lot 7.4).
//
// La fenêtre est ouverte dès le clic (sans quoi le navigateur la bloque),
// vide, puis dirigée vers Plex une fois le PIN reçu. Si elle est bloquée
// malgré tout, `authUrl` reste exposée pour un lien à ouvrir à la main.

import type { PlexPinResponse } from '@hubarr/shared';
import { onBeforeUnmount, ref } from 'vue';
import { ApiError } from './api/client';

export const PLEX_POLL_INTERVAL_MS = 2_000;

export type PlexPinState = 'idle' | 'waiting' | 'done';

export interface PlexPinFlow<T> {
  /** Crée le PIN côté serveur. */
  pin: () => Promise<PlexPinResponse>;
  /** Sonde le PIN : `null` tant que Plex n'a pas autorisé. */
  check: () => Promise<T | null>;
  /** Résultat une fois le PIN autorisé. */
  done: (result: T) => void | Promise<void>;
  /** Clé i18n du message d'un échec. */
  errorKey: (failure: unknown) => string;
}

export function usePlexPin<T>(flow: PlexPinFlow<T>) {
  const state = ref<PlexPinState>('idle');
  const error = ref<string | null>(null);
  /** Page d'autorisation, si la fenêtre n'a pas pu s'ouvrir. */
  const authUrl = ref<string | null>(null);
  let popup: Window | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let deadline = 0;
  /** Incrémenté à chaque tentative : un sondage d'une tentative abandonnée est ignoré. */
  let attempt = 0;

  function stop(): void {
    clearTimeout(timer);
    timer = undefined;
    attempt += 1;
    if (popup !== null && !popup.closed) popup.close();
    popup = null;
  }

  function fail(failure: unknown): void {
    stop();
    state.value = 'idle';
    error.value = flow.errorKey(failure);
  }

  async function poll(current: number): Promise<void> {
    if (current !== attempt) return;
    if (Date.now() > deadline) {
      fail(new ApiError(400, 'PLEX_PIN_EXPIRED'));
      return;
    }
    try {
      const result = await flow.check();
      if (current !== attempt) return;
      if (result === null) {
        timer = setTimeout(() => void poll(current), PLEX_POLL_INTERVAL_MS);
        return;
      }
      stop();
      state.value = 'done';
      authUrl.value = null;
      await flow.done(result);
    } catch (failure) {
      if (current === attempt) fail(failure);
    }
  }

  async function start(): Promise<void> {
    stop();
    const current = attempt;
    error.value = null;
    authUrl.value = null;
    state.value = 'waiting';
    popup = window.open('', 'hubarr-plex-auth', 'popup,width=600,height=720');
    try {
      const pin = await flow.pin();
      if (current !== attempt) return;
      deadline = Date.parse(pin.expiresAt);
      if (popup === null || popup.closed) authUrl.value = pin.authUrl;
      else popup.location.href = pin.authUrl;
      timer = setTimeout(() => void poll(current), PLEX_POLL_INTERVAL_MS);
    } catch (failure) {
      if (current === attempt) fail(failure);
    }
  }

  function cancel(): void {
    stop();
    state.value = 'idle';
    authUrl.value = null;
  }

  onBeforeUnmount(stop);

  return { state, error, authUrl, start, cancel };
}
