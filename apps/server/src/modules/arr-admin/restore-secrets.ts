// SPDX-License-Identifier: AGPL-3.0-or-later
// Restitution des secrets masqués côté routes : une destination modifiée
// (adresse, implémentation…) impose de ressaisir le secret (400 traduit).

import { ApiError } from '../../http/errors';
import type { ArrRecord } from '../../integrations/arr/admin';
import {
  restoreProviderSecrets,
  SECRET_REENTRY_MESSAGE,
  SecretReentryError,
} from '../../integrations/arr/secrets';

export function restoreSecretsOrReject<T extends ArrRecord>(
  payload: T,
  current: ArrRecord | null,
): T {
  try {
    return restoreProviderSecrets(payload, current);
  } catch (error) {
    if (error instanceof SecretReentryError)
      throw new ApiError(400, 'VALIDATION', {
        message: SECRET_REENTRY_MESSAGE,
        details: { field: error.field },
      });
    throw error;
  }
}
