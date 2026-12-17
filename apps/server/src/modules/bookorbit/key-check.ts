// SPDX-License-Identifier: AGPL-3.0-or-later
// Avertissements du « Tester la connexion » de BookOrbit (#507) : la clé
// essayée (formulaire, sinon clé enregistrée) peut-elle écrire, ou est-elle
// administrateur ? Hubarr ne fait que lire BookOrbit : une clé en lecture
// seule suffit et limite les dégâts si elle fuit.

import type { ServiceTestRequest, ServiceTestWarning } from '@hubarr/shared';
import type { DbExecutor } from '../../db/client';
import { BookorbitClient, BOOKORBIT_DEFAULT_TIMEOUT_MS } from '../../integrations/bookorbit/client';
import { HttpClient, apiKeyHeader } from '../../integrations/http';
import {
  PROBE_TIMEOUT_MS,
  mergeOverrides,
  savedValues,
  type DiagnoseDeps,
} from '../services/diagnose';

/**
 * Avertissements sur la clé, à appeler après un diagnostic `ok` (URL déjà
 * vérifiée par la garde SSRF de la sonde). Ne lève jamais : un échec ne
 * donne aucun avertissement.
 */
export async function bookorbitKeyWarnings(
  db: DbExecutor,
  overrides: ServiceTestRequest,
  deps: DiagnoseDeps,
): Promise<ServiceTestWarning[]> {
  const values = mergeOverrides(savedValues(db, 'bookorbit'), overrides);
  if (values.url === '' || values.apiKey === '') return [];
  const http = new HttpClient({
    service: 'bookorbit',
    baseUrl: values.url,
    auth: apiKeyHeader('X-Api-Key', values.apiKey),
    health: deps.health,
    timeoutMs: Math.min(PROBE_TIMEOUT_MS, BOOKORBIT_DEFAULT_TIMEOUT_MS),
    ...(deps.dispatcher ? { dispatcher: deps.dispatcher } : {}),
  });
  try {
    return await new BookorbitClient(http).keyWarnings();
  } catch {
    return [];
  }
}
