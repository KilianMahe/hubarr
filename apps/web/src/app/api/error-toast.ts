// SPDX-License-Identifier: AGPL-3.0-or-later
// Toast d'une erreur d'action (lot 10) : texte de `apiErrorText`, service en
// cause en seconde ligne (`service` des erreurs API), et « Réessayer » quand
// l'échec est passager (réseau coupé, service injoignable) et que l'appelant
// sait relancer l'action. S'utilise tel quel comme issue d'erreur de
// `notify.promise`, ou par `notifyError`.

import { isServiceId } from '@hubarr/shared';
import { serviceLabel } from '../services';
import type { ToastOutcome, useNotifyStore } from '../stores/notify';
import { ApiError } from './client';
import { apiErrorText } from './error-text';

/** Échec passager : relancer l'action a des chances d'aboutir. */
export function isRetryable(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.code === 'NETWORK' || error.code === 'SERVICE_UNREACHABLE')
  );
}

export function errorToast(
  error: unknown,
  t: (key: string) => string,
  fallbackKey: string,
  retry?: () => void,
): ToastOutcome {
  const service = error instanceof ApiError ? error.service : undefined;
  return {
    key: 'common.labels.text',
    values: { text: apiErrorText(error, t, fallbackKey) },
    ...(service === undefined
      ? {}
      : {
          description: {
            key: 'common.toast.service',
            values: { service: isServiceId(service) ? serviceLabel(service) : service },
          },
        }),
    ...(retry !== undefined && isRetryable(error)
      ? { action: { key: 'common.action.retry', handler: retry } }
      : {}),
  };
}

/** Affiche l'erreur d'une action en toast (voir `errorToast`). */
export function notifyError(
  notify: ReturnType<typeof useNotifyStore>,
  ...args: Parameters<typeof errorToast>
): void {
  const { key, values, ...options } = errorToast(...args);
  notify.error(key, values, options);
}
