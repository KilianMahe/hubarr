// SPDX-License-Identifier: AGPL-3.0-or-later
// Portée d'un événement pour un compte (Audible #503, suivi des imports #504),
// dans un module à part : `notifications.ts` importe déjà `media-imports.ts`.

import { z } from 'zod';

/**
 * Destinataires d'un événement pour un compte : appareils du compte qui le
 * reçoivent et, pour un administrateur, canaux actifs qui le reçoivent.
 * Aucun des deux : l'écran rappelle comment s'abonner.
 */
export const notificationReachSchema = z.object({
  devices: z.number().int(),
  channels: z.number().int(),
});
export type NotificationReach = z.infer<typeof notificationReachSchema>;
