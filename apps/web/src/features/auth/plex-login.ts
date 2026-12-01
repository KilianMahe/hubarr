// SPDX-License-Identifier: AGPL-3.0-or-later
// Connexion avec Plex (lot 7) : flux PIN de plex.tv (`app/plex-pin`) sur
// `/api/auth/plex/*`, jusqu'à la session ouverte ou un refus.

import { plexCheckResponseSchema, plexPinResponseSchema, type LoginResponse } from '@hubarr/shared';
import { ApiError, api } from '../../app/api/client';
import { usePlexPin } from '../../app/plex-pin';

export { PLEX_POLL_INTERVAL_MS } from '../../app/plex-pin';

/** Message d'un échec de la connexion avec Plex. */
export function plexLoginErrorKey(failure: unknown): string {
  if (failure instanceof ApiError) {
    switch (failure.code) {
      case 'PLEX_ACCOUNT_UNKNOWN':
        return 'login.plex.error.unknown';
      case 'PLEX_NO_ACCESS':
        return 'login.plex.error.no_access';
      case 'PLEX_PIN_EXPIRED':
        return 'login.plex.error.expired';
      case 'PLEX_LOGIN_DISABLED':
        return 'login.plex.error.disabled';
      case 'LOGIN_THROTTLED':
        return 'login.error.throttled';
      case 'SERVICE_UNREACHABLE':
      case 'UPSTREAM_ERROR':
        return 'login.plex.error.unreachable';
    }
  }
  return 'login.error.generic';
}

export function usePlexLogin(onSignedIn: (response: LoginResponse) => Promise<void>) {
  let remember = false;
  const flow = usePlexPin<LoginResponse>({
    pin: () => api.post('/api/auth/plex/pin', {}, plexPinResponseSchema),
    check: async () => {
      const result = await api.post('/api/auth/plex/check', { remember }, plexCheckResponseSchema);
      return result.status === 'pending' ? null : result;
    },
    done: onSignedIn,
    errorKey: plexLoginErrorKey,
  });
  return {
    ...flow,
    start: (value: boolean) => {
      remember = value;
      return flow.start();
    },
  };
}
