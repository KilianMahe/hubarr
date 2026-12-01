// SPDX-License-Identifier: AGPL-3.0-or-later
// Canaux de notification (lot 14) : adresse de l'API, valeurs par défaut des
// événements, icône et état d'un canal.

import {
  NOTIFICATION_EVENTS,
  NOTIFICATION_EVENT_SPECS,
  type NotificationChannel,
  type NotificationChannelType,
  type NotificationEventConfigs,
} from '@hubarr/shared';
import { msCode, msGroup, msMoveToInbox, msNotificationsActive } from '../../components/symbols';

export const NOTIFICATIONS_URL = '/api/admin/settings/notifications';
export const NOTIFICATIONS_KEY = ['admin', 'settings', 'notifications'] as const;

/** Événements d'un nouveau canal (catalogue partagé). */
export function defaultChannelEvents(): NotificationEventConfigs {
  return Object.fromEntries(
    NOTIFICATION_EVENTS.map((id) => [
      id,
      {
        enabled: NOTIFICATION_EVENT_SPECS[id].enabled,
        priority: NOTIFICATION_EVENT_SPECS[id].priority,
      },
    ]),
  ) as NotificationEventConfigs;
}

/** Copie des événements pour l'envoi (le formulaire est réactif). */
export function channelEventsPayload(events: NotificationEventConfigs): NotificationEventConfigs {
  return Object.fromEntries(
    NOTIFICATION_EVENTS.map((id) => [
      id,
      { enabled: events[id].enabled, priority: events[id].priority },
    ]),
  ) as NotificationEventConfigs;
}

export const CHANNEL_ICONS: Record<NotificationChannelType, string> = {
  ntfy: msNotificationsActive,
  discord: msGroup,
  pushover: msMoveToInbox,
  webhook: msCode,
};

export type ChannelState = 'enabled' | 'disabled' | 'incomplete';

export function channelState(channel: NotificationChannel): ChannelState {
  if (!channel.enabled) return 'disabled';
  return channel.ready ? 'enabled' : 'incomplete';
}

/** Couleur de la puce d'état (désactivé : neutre). */
export const CHANNEL_STATE_COLORS: Record<ChannelState, string | undefined> = {
  enabled: 'success',
  disabled: undefined,
  incomplete: 'warning',
};

/** Nombre d'événements cochés. */
export const enabledEvents = (channel: NotificationChannel): number =>
  NOTIFICATION_EVENTS.filter((id) => channel.events[id].enabled).length;
