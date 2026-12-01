// SPDX-License-Identifier: AGPL-3.0-or-later
// Message à envoyer, commun à tous les canaux : chaque canal le met à son format
// (publication ntfy, embed Discord, message Pushover, corps JSON du webhook).

import type { NotificationEvent, NotificationPriority, NotificationSeverity } from '@hubarr/shared';

export interface NotifyMessage {
  /** Identifiant unique de l'envoi (champ `id` des webhooks). */
  id: string;
  /** Type d'événement, ou `test` (bouton « Envoyer un test »). */
  event: NotificationEvent | 'test';
  title: string;
  message: string;
  priority: NotificationPriority;
  severity: NotificationSeverity;
  /** Tags ntfy (émojis). */
  tags: readonly string[];
  /** Page de Hubarr ouverte au clic, absente sans adresse publique. */
  click?: string | undefined;
  at: Date;
}
