// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi d'un message à un canal, quel que soit son type.

import { sendDiscord, type DiscordTarget } from './discord';
import type { NotifyDeps, NotifyResult } from './http';
import type { NotifyMessage } from './message';
import { sendNtfy, type NtfyTarget } from './ntfy';
import { sendPushover, type PushoverTarget } from './pushover';
import { sendWebhook, type WebhookTarget } from './webhook';

export type { NotifyDeps, NotifyResult } from './http';
export { isTransient } from './http';
export type { NotifyMessage } from './message';
export type { DiscordTarget, NtfyTarget, PushoverTarget, WebhookTarget };

/** Configuration complète d'un canal, secrets compris. */
export type NotifyTarget = NtfyTarget | DiscordTarget | PushoverTarget | WebhookTarget;

export function sendToChannel(
  target: NotifyTarget,
  message: NotifyMessage,
  deps: NotifyDeps = {},
): Promise<NotifyResult> {
  switch (target.type) {
    case 'ntfy':
      return sendNtfy(target, message, deps);
    case 'discord':
      return sendDiscord(target, message, deps);
    case 'pushover':
      return sendPushover(target, message, deps);
    case 'webhook':
      return sendWebhook(target, message, deps);
  }
}
