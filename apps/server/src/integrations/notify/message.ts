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
  /**
   * Image publique (affiche TMDB, pochette) montrée par les canaux qui le
   * permettent (ntfy, Discord, webhook) ; jamais l'adresse d'un service local.
   */
  image?: string | undefined;
  /**
   * Lien externe public (« Ouvrir sur Audible », #459) : action ntfy, lien de
   * l'embed Discord, lien Pushover sans adresse publique, champ des webhooks.
   */
  link?: { label: string; url: string } | undefined;
  at: Date;
}
