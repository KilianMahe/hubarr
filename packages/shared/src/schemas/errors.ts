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
  /** Connexion avec Emby ou Jellyfin désactivée, ou service non configuré (`service`). */
  'MEDIA_LOGIN_DISABLED',
  /** Compte Emby ou Jellyfin authentifié par Quick Connect, mais non importé dans Hubarr. */
  'MEDIA_ACCOUNT_UNKNOWN',
  /** Compte protégé (mot de passe local, admin relié à Plex ou OIDC) : connexion par Emby/Jellyfin refusée (#243). */
  'MEDIA_LOGIN_PROTECTED',
  /** Utilisateur Emby ou Jellyfin déjà relié à un autre compte de Hubarr. */
  'MEDIA_USER_TAKEN',
  /** Identité Tracearr déjà associée à un autre compte de Hubarr. */
  'TRACEARR_USER_TAKEN',
  /** Quick Connect désactivé sur le serveur Jellyfin. */
  'QUICK_CONNECT_DISABLED',
  /** Code Quick Connect absent ou expiré : recommencer. */
  'QUICK_CONNECT_EXPIRED',
  /** Authentification unique désactivée ou incomplète (lot 40). */
  'OIDC_LOGIN_DISABLED',
  /** Transaction OpenID Connect absente ou expirée : recommencer. */
  'OIDC_EXPIRED',
  /** Connexion refusée ou abandonnée chez le fournisseur. */
  'OIDC_DENIED',
  /** Réponse du fournisseur invalide (state, jeton, signature, claims) ou code refusé. */
  'OIDC_FAILED',
  /** Fournisseur injoignable, ou document de découverte illisible. */
  'OIDC_UNREACHABLE',
  /** Compte inconnu : demande en attente de la validation d'un admin. */
  'OIDC_PENDING',
  /**
   * Adresse vérifiée d'un compte admin ou avec mot de passe : se connecter
   * autrement, puis relier le fournisseur depuis le profil (#237).
   */
  'OIDC_LINK_REQUIRED',
  /** Identité du fournisseur déjà reliée à un autre compte de Hubarr. */
  'OIDC_IDENTITY_TAKEN',
  /** Demande Seerr refusée : quota de l'utilisateur Seerr atteint. */
  'SEERR_QUOTA_EXCEEDED',
  /** Titre (ou saisons) déjà demandé ou disponible. */
  'SEERR_ALREADY_REQUESTED',
  /** L'utilisateur Seerr lié n'a pas le droit de demander ce titre. */
  'SEERR_REQUEST_FORBIDDEN',
  /** Clé d'API BookOrbit personnelle refusée par BookOrbit (Profil, #527). */
  'BOOKORBIT_KEY_INVALID',
  /** Statistiques « Mon BookOrbit » demandées sans clé personnelle enregistrée (#527). */
  'BOOKORBIT_KEY_MISSING',
  /** Clé d'API Audiobookshelf personnelle refusée par Audiobookshelf (Profil, #619). */
  'AUDIOBOOKSHELF_KEY_INVALID',
  /** Statistiques « Mon Audiobookshelf » demandées sans clé personnelle enregistrée (#619). */
  'AUDIOBOOKSHELF_KEY_MISSING',
  'SERVICE_NOT_CONFIGURED',
  'SERVICE_UNREACHABLE',
  'UPSTREAM_ERROR',
  /** Serveur de métadonnées du service momentanément indisponible (503 de Chaptarr) : réessayer plus tard. */
  'METADATA_UNAVAILABLE',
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
