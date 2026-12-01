// SPDX-License-Identifier: AGPL-3.0-or-later
// Format unique des erreurs de l'API : `{ code, message?, service?, details? }`.
// Le front traduit `code` ; `message` n'est qu'une aide au diagnostic.

import { z } from 'zod';

export const API_ERROR_CODES = [
  'VALIDATION',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'CSRF',
  'INVALID_CREDENTIALS',
  'LOGIN_THROTTLED',
  'SETUP_REQUIRED',
  'SETUP_COMPLETED',
  'PAYLOAD_TOO_LARGE',
  'AVATAR_MISSING',
  'AVATAR_INVALID_TYPE',
  /** Adresse déjà prise par un autre compte. */
  'EMAIL_TAKEN',
  /** Opération qui laisserait Hubarr sans administrateur (ou retirerait ses droits au compte courant). */
  'LAST_ADMIN',
  /** Connexion avec Plex désactivée, ou Plex non configuré. */
  'PLEX_LOGIN_DISABLED',
  /** PIN Plex absent ou expiré : recommencer. */
  'PLEX_PIN_EXPIRED',
  /** Compte Plex non importé dans Hubarr. */
  'PLEX_ACCOUNT_UNKNOWN',
  /** Compte Plex importé, mais sans accès au serveur Plex configuré. */
  'PLEX_NO_ACCESS',
  /** Demande Seerr refusée : quota de l'utilisateur Seerr atteint. */
  'SEERR_QUOTA_EXCEEDED',
  /** Titre (ou saisons) déjà demandé ou disponible. */
  'SEERR_ALREADY_REQUESTED',
  /** L'utilisateur Seerr lié n'a pas le droit de demander ce titre. */
  'SEERR_REQUEST_FORBIDDEN',
  'SERVICE_NOT_CONFIGURED',
  'SERVICE_UNREACHABLE',
  'UPSTREAM_ERROR',
  /** Recherche interactive trop longue (indexeurs lents) : 504 de l'original. */
  'SEARCH_TIMED_OUT',
  'INTERNAL',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export const apiErrorSchema = z.object({
  code: z.enum(API_ERROR_CODES),
  message: z.string().optional(),
  service: z.string().optional(),
  details: z.unknown().optional(),
});
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
