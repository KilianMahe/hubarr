// SPDX-License-Identifier: AGPL-3.0-or-later
// Webhook générique : `POST` d'un corps JSON versionné, signé par HMAC-SHA256.
//
// - `X-Hubarr-Timestamp` : horodatage de l'envoi, en secondes Unix ;
// - `X-Hubarr-Signature` : `sha256=` suivi de l'HMAC-SHA256 hexadécimal, avec le
//   secret du canal, de `<horodatage>.<corps brut>`.
//
// Le destinataire recalcule la signature sur le corps brut, la compare en temps
// constant et refuse un horodatage trop ancien (rejeu) : voir la page
// « Notifications » de la documentation.

import {
  WEBHOOK_EVENT_HEADER,
  WEBHOOK_PAYLOAD_VERSION,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
} from '@hubarr/shared';
import { createHmac, randomBytes } from 'node:crypto';
import { postJson, type NotifyDeps, type NotifyResult } from './http';
import type { NotifyMessage } from './message';

export interface WebhookTarget {
  type: 'webhook';
  url: string;
  secret: string;
}

/** Secret de signature : 32 octets aléatoires, préfixe lisible. */
export function generateWebhookSecret(): string {
  return `whsec_${randomBytes(32).toString('base64url')}`;
}

export function webhookPayload(message: NotifyMessage): object {
  return {
    version: WEBHOOK_PAYLOAD_VERSION,
    id: message.id,
    event: message.event,
    severity: message.severity,
    priority: message.priority,
    title: message.title,
    message: message.message,
    url: message.click ?? null,
    image: message.image ?? null,
    ...(message.link === undefined ? {} : { link: message.link }),
    timestamp: message.at.toISOString(),
  };
}

/** Signature `sha256=<hex>` de `<horodatage>.<corps>`. */
export function signWebhook(secret: string, timestamp: number, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}

export function sendWebhook(
  target: WebhookTarget,
  message: NotifyMessage,
  deps: NotifyDeps = {},
): Promise<NotifyResult> {
  const body = JSON.stringify(webhookPayload(message));
  const timestamp = Math.floor(message.at.getTime() / 1000);
  return postJson(
    target.url,
    body,
    {
      headers: {
        'user-agent': 'Hubarr-Webhook',
        [WEBHOOK_EVENT_HEADER]: message.event,
        [WEBHOOK_TIMESTAMP_HEADER]: String(timestamp),
        [WEBHOOK_SIGNATURE_HEADER]: signWebhook(target.secret, timestamp, body),
      },
    },
    deps,
  );
}
