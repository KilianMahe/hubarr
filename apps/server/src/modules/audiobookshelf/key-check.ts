// SPDX-License-Identifier: AGPL-3.0-or-later
// Avertissements du « Tester la connexion » d'Audiobookshelf (#616) : la clé
// essayée (formulaire, sinon clé enregistrée) appartient-elle à un
// administrateur, ou à un utilisateur qui peut modifier, supprimer ou envoyer
// des livres ? Hubarr ne fait que lire Audiobookshelf : la clé d'un simple
// utilisateur suffit et limite les dégâts si elle fuit.

import type { ServiceTestRequest, ServiceTestWarning } from '@hubarr/shared';
import type { DbExecutor } from '../../db/client';
import {
  AUDIOBOOKSHELF_DEFAULT_TIMEOUT_MS,
  AudiobookshelfClient,
} from '../../integrations/audiobookshelf/client';
import { HttpClient, bearer } from '../../integrations/http';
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
export async function audiobookshelfKeyWarnings(
  db: DbExecutor,
  overrides: ServiceTestRequest,
  deps: DiagnoseDeps,
): Promise<ServiceTestWarning[]> {
  const values = mergeOverrides(savedValues(db, 'audiobookshelf'), overrides);
  if (values.url === '' || values.apiKey === '') return [];
  const http = new HttpClient({
    service: 'audiobookshelf',
    baseUrl: values.url,
    auth: bearer(values.apiKey),
    health: deps.health,
    timeoutMs: Math.min(PROBE_TIMEOUT_MS, AUDIOBOOKSHELF_DEFAULT_TIMEOUT_MS),
    ...(deps.dispatcher ? { dispatcher: deps.dispatcher } : {}),
  });
  try {
    return await new AudiobookshelfClient(http).keyWarnings();
  } catch {
    return [];
  }
}
