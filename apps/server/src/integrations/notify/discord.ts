// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi d'une notification à un webhook Discord : un embed (titre, texte, lien
// vers Hubarr, couleur selon la gravité de l'événement). Aucune mention n'est
// interprétée (`allowed_mentions`) : un nom de fichier contenant `@everyone`
// ne doit pas alerter tout un serveur.

import { DARK_PALETTE, type NotificationSeverity } from '@hubarr/shared';
import { postJson, type NotifyDeps, type NotifyResult } from './http';
import type { NotifyMessage } from './message';

export interface DiscordTarget {
  type: 'discord';
  webhookUrl: string;
}

/** Limites de Discord pour un embed. */
const TITLE_MAX = 256;
const DESCRIPTION_MAX = 4096;

/** Couleur de l'embed (thème sombre, celui de Discord par défaut). */
export function discordColor(severity: NotificationSeverity): number {
  return Number.parseInt(DARK_PALETTE[severity].slice(1), 16);
}

export function discordPayload(message: NotifyMessage): object {
  return {
    username: 'Hubarr',
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: truncate(message.title, TITLE_MAX),
        description: truncate(
          message.link === undefined
            ? message.message
            : `${message.message}\n[${message.link.label}](${message.link.url})`,
          DESCRIPTION_MAX,
        ),
        color: discordColor(message.severity),
        timestamp: message.at.toISOString(),
        footer: { text: 'Hubarr' },
        ...(message.click === undefined ? {} : { url: message.click }),
        ...(message.image === undefined ? {} : { thumbnail: { url: message.image } }),
      },
    ],
  };
}

export function sendDiscord(
  target: DiscordTarget,
  message: NotifyMessage,
  deps: NotifyDeps = {},
): Promise<NotifyResult> {
  return postJson(target.webhookUrl, JSON.stringify(discordPayload(message)), {}, deps);
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
