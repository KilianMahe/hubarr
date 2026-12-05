// SPDX-License-Identifier: AGPL-3.0-or-later
// Secrets des ressources d'administration Radarr/Sonarr.
//
// L'original renvoyait au navigateur les mots de passe et clés des indexeurs,
// clients, notifications, ainsi que la clé d'API et les mots de passe de la
// configuration de l'hôte. Hubarr ne transmet jamais un secret (D64) : le
// serveur remplace leur valeur par `ARR_SECRET_MASK`, et, à l'enregistrement,
// une valeur restée masquée reprend le secret actuel de l'instance. Radarr v5
// et Sonarr v4 masquent déjà ces champs de la même façon : les deux règles se
// recouvrent sans se gêner.

import { ARR_SECRET_MASK } from '@hubarr/shared';
import type { ArrRecord } from './admin';

/** Niveaux de confidentialité des champs à masquer. */
const SECRET_PRIVACY = new Set(['password', 'apiKey']);

/** Clés secrètes des sections de configuration (hôte surtout). */
export const CONFIG_SECRET_KEYS = [
  'apiKey',
  'password',
  'passwordConfirmation',
  'proxyPassword',
  'sslCertPassword',
] as const;

function isRecord(value: unknown): value is ArrRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSecretField(field: ArrRecord): boolean {
  return typeof field.privacy === 'string' && SECRET_PRIVACY.has(field.privacy);
}

function hasValue(value: unknown): boolean {
  return value !== null && value !== undefined && value !== '';
}

function fieldsOf(resource: ArrRecord): ArrRecord[] {
  return Array.isArray(resource.fields) ? resource.fields.filter(isRecord) : [];
}

/**
 * Copie d'une ressource dont les champs secrets renseignés sont masqués. Un
 * champ est secret d'après sa confidentialité, dans la ressource ou dans la
 * ressource de référence (`reference` : la ressource de l'instance, quand la
 * réponse ne reprend que les noms et valeurs envoyés).
 */
export function maskProviderSecrets<T extends ArrRecord>(
  resource: T,
  reference: ArrRecord | null = null,
): T {
  if (!Array.isArray(resource.fields)) return resource;
  const secretNames = new Set(
    [...fieldsOf(resource), ...(reference ? fieldsOf(reference) : [])]
      .filter(isSecretField)
      .map((field) => field.name),
  );
  return {
    ...resource,
    fields: fieldsOf(resource).map((field) =>
      secretNames.has(field.name) && hasValue(field.value)
        ? { ...field, value: ARR_SECRET_MASK }
        : field,
    ),
  };
}

/**
 * Champs qui désignent où part la ressource (adresse, hôte, port, chemin de
 * base…) : un secret masqué n'est restitué que s'ils sont inchangés, sinon la
 * vraie clé partirait vers une adresse choisie par le compte (PT-BLANC-02).
 */
const DESTINATION_FIELD = /url|host|server|address|domain|endpoint|port|ssl|tls|definition/i;
/** Propriétés de la ressource qui changent sa nature (donc sa destination). */
const DESTINATION_KEYS = ['implementation', 'configContract', 'definitionName', 'indexerUrls'];

/** Message renvoyé quand un secret masqué doit être ressaisi. */
export const SECRET_REENTRY_MESSAGE = 'media.api.secret_reentry';

/** Erreur levée par `restoreProviderSecrets` : le secret doit être ressaisi. */
export class SecretReentryError extends Error {
  constructor(readonly field: string) {
    super(`secret « ${field} » à ressaisir : destination modifiée`);
  }
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Restitue les secrets restés masqués d'une ressource à enregistrer ou à
 * tester, d'après la ressource actuelle de l'instance (même nom de champ).
 * Refusé (`SecretReentryError`) si la destination de la ressource a changé :
 * champ d'adresse modifié, autre implémentation ou autre définition.
 */
export function restoreProviderSecrets<T extends ArrRecord>(
  payload: T,
  current: ArrRecord | null,
): T {
  if (current === null || !Array.isArray(payload.fields)) return payload;
  const currentFields = fieldsOf(current);
  const currentValues = new Map(currentFields.map((field) => [field.name, field.value]));
  const masked = fieldsOf(payload).filter(
    (field) => field.value === ARR_SECRET_MASK && currentValues.has(field.name),
  );
  if (masked.length === 0) return payload;

  for (const key of DESTINATION_KEYS) {
    if (key in payload && !sameValue(payload[key], current[key]))
      throw new SecretReentryError(String(masked[0]?.name));
  }
  const secretNames = new Set(masked.map((field) => field.name));
  for (const field of fieldsOf(payload)) {
    const name = typeof field.name === 'string' ? field.name : '';
    if (secretNames.has(name) || !DESTINATION_FIELD.test(name)) continue;
    if (!sameValue(field.value, currentValues.get(name)))
      throw new SecretReentryError(String(masked[0]?.name));
  }
  return {
    ...payload,
    fields: fieldsOf(payload).map((field) =>
      field.value === ARR_SECRET_MASK && currentValues.has(field.name)
        ? { ...field, value: currentValues.get(field.name) }
        : field,
    ),
  };
}

/** Copie d'une section de configuration dont les secrets renseignés sont masqués. */
export function maskConfigSecrets<T extends ArrRecord>(config: T): T {
  const copy: ArrRecord = { ...config };
  for (const key of CONFIG_SECRET_KEYS) {
    if (hasValue(copy[key])) copy[key] = ARR_SECRET_MASK;
  }
  return copy as T;
}

/**
 * Modification d'une section : un secret masqué, vide ou absent n'est pas
 * modifié (il garde la valeur actuelle à la fusion) ; la clé d'API ne se
 * modifie jamais depuis Hubarr (l'original l'affichait en lecture seule).
 */
export function configPatchWithoutSecrets(patch: ArrRecord): ArrRecord {
  const secrets = new Set<string>(CONFIG_SECRET_KEYS);
  return Object.fromEntries(
    Object.entries(patch).filter(
      ([key, value]) =>
        key !== 'apiKey' &&
        !(secrets.has(key) && (value === ARR_SECRET_MASK || value === '' || value === null)),
    ),
  );
}
