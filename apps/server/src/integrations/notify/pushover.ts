// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi d'une notification à Pushover (`POST /1/messages.json`) : jeton de
// l'application et clé de l'utilisateur (ou du groupe), appareils facultatifs.
// L'origine est fixe en production ; `HUBARR_PUSHOVER_API_URL` la remplace pour
// les tests de bout en bout (faux Pushover, le conteneur E2E n'a pas accès à
// Internet).

import type { NotificationErrorCode, NotificationPriority } from '@hubarr/shared';
import { postJson, type NotifyDeps, type NotifyResult } from './http';
import type { NotifyMessage } from './message';

export const DEFAULT_PUSHOVER_API_ORIGIN = 'https://api.pushover.net';

let origin = DEFAULT_PUSHOVER_API_ORIGIN;

/** Remplace l'origine (démarrage du serveur) ; `undefined` rétablit la valeur par défaut. */
export function setPushoverApiOrigin(url: string | undefined): void {
  origin = (url ?? DEFAULT_PUSHOVER_API_ORIGIN).replace(/\/+$/, '');
}

export interface PushoverTarget {
  type: 'pushover';
  appToken: string;
  userKey: string;
  device: string;
}

/**
 * Priorité Pushover : -2 (silencieuse) à 1 (haute). L'urgence (2) exige un
 * accusé de réception répété : Hubarr s'arrête à 1.
 */
export function pushoverPriority(priority: NotificationPriority): -2 | -1 | 0 | 1 {
  if (priority === 1) return -2;
  if (priority === 2) return -1;
  if (priority === 3) return 0;
  return 1;
}

/** Limites de Pushover. */
const TITLE_MAX = 250;
const MESSAGE_MAX = 1024;

export function pushoverPayload(target: PushoverTarget, message: NotifyMessage): object {
  return {
    token: target.appToken,
    user: target.userKey,
    title: message.title.slice(0, TITLE_MAX),
    message: message.message.slice(0, MESSAGE_MAX),
    priority: pushoverPriority(message.priority),
    timestamp: Math.floor(message.at.getTime() / 1000),
    ...(target.device === '' ? {} : { device: target.device }),
    ...(message.click !== undefined
      ? { url: message.click, url_title: 'Hubarr' }
      : message.link === undefined
        ? {}
        : { url: message.link.url, url_title: message.link.label }),
  };
}

/** Pushover répond 400 `{"token":"invalid"}` ou `{"user":"invalid"}` à une clé refusée. */
function classify(status: number, body: string): NotificationErrorCode | null {
  if (status !== 400) return null;
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    return parsed.token === 'invalid' || parsed.user === 'invalid' ? 'unauthorized' : null;
  } catch {
    return null;
  }
}

export function sendPushover(
  target: PushoverTarget,
  message: NotifyMessage,
  deps: NotifyDeps = {},
): Promise<NotifyResult> {
  return postJson(
    `${origin}/1/messages.json`,
    JSON.stringify(pushoverPayload(target, message)),
    { classify },
    deps,
  );
}
