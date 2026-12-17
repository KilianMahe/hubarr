// SPDX-License-Identifier: AGPL-3.0-or-later
// Portée d'un événement pour un compte : nombre d'appareils et de canaux qui
// le recevraient. Calculée à partir des destinataires réels de l'envoi
// (`AudibleService.recipients`, `followRecipients` des imports), pour que le
// rappel « aucun appareil » d'un écran ne s'affiche que si rien ne recevrait
// l'événement.

import type { NotificationReach } from '@hubarr/shared';

export function reach(recipients: {
  devices: readonly unknown[];
  channels: readonly unknown[];
}): NotificationReach {
  return { devices: recipients.devices.length, channels: recipients.channels.length };
}
