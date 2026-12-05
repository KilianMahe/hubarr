// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Emby et Jellyfin (lot 29), sur le modèle des comptes Plex (lot 7) :
// import des utilisateurs du serveur configuré (`/api/admin/users/<service>/import`,
// admins) et connexion par l'identifiant et le mot de passe du serveur
// (`/api/auth/<service>/login`), ou par Quick Connect pour Jellyfin
// (`/api/auth/jellyfin/quick-connect*`), publiques. Seul un compte importé
// (ou relié par l'admin au suivi de lecture, lot 8.2 : c'est le même champ)
// peut se connecter.

import { z } from 'zod';
import { USER_ROLES } from '../constants/domain';
import { loginResponseSchema } from './auth';
import { userPermissionsSchema } from './users';
import { embyUserIdSchema } from './watch-progress';

/** Serveurs média dont les comptes peuvent être importés et se connecter. */
export const MEDIA_AUTH_SERVICES = ['emby', 'jellyfin'] as const;
export type MediaAuthService = (typeof MEDIA_AUTH_SERVICES)[number];

/** Réglage de la connexion avec Emby ou Jellyfin (section « Utilisateurs »). */
export const mediaAuthSettingsSchema = z.object({
  /** Bouton « Se connecter avec Emby / Jellyfin » sur l'écran de connexion. */
  loginEnabled: z.boolean(),
});
export type MediaAuthSettings = z.infer<typeof mediaAuthSettingsSchema>;

/** État d'un utilisateur du serveur au regard des comptes de Hubarr. */
export const MEDIA_CANDIDATE_STATES = [
  /** Aucun compte : l'import le crée. */
  'new',
  /** Déjà importé ou relié par l'admin : l'import met à jour le nom affiché. */
  'imported',
] as const;
export type MediaCandidateState = (typeof MEDIA_CANDIDATE_STATES)[number];

/** Utilisateur actif du serveur Emby ou Jellyfin. */
export const mediaCandidateSchema = z.object({
  /** Identifiant de l'utilisateur sur le serveur (32 caractères hexadécimaux, minuscules). */
  id: z.string(),
  name: z.string(),
  /** Administrateur du serveur média. */
  admin: z.boolean(),
  state: z.enum(MEDIA_CANDIDATE_STATES),
  /** Compte de Hubarr lié (`imported`). */
  accountId: z.number().int().nullable(),
});
export type MediaCandidate = z.infer<typeof mediaCandidateSchema>;

export const mediaCandidatesResponseSchema = z.object({
  users: z.array(mediaCandidateSchema),
});
export type MediaCandidatesResponse = z.infer<typeof mediaCandidatesResponseSchema>;

export const mediaImportRequestSchema = z.object({
  userIds: z.array(embyUserIdSchema).min(1).max(1000),
  /** Rôle et droits des comptes créés ; les comptes existants gardent les leurs. */
  role: z.enum(USER_ROLES).default('user'),
  permissions: userPermissionsSchema.default({}),
});
export type MediaImportRequest = z.input<typeof mediaImportRequestSchema>;

export const mediaImportResponseSchema = z.object({
  created: z.number().int().nonnegative(),
  updated: z.number().int().nonnegative(),
});
export type MediaImportResponse = z.infer<typeof mediaImportResponseSchema>;

/** Connexion par l'identifiant et le mot de passe du serveur média. */
export const mediaLoginRequestSchema = z.object({
  username: z.string().trim().min(1).max(256),
  // Mot de passe vide accepté : Emby et Jellyfin autorisent un compte sans mot de passe.
  password: z.string().max(4096),
  remember: z.boolean().default(false),
});
export type MediaLoginRequest = z.input<typeof mediaLoginRequestSchema>;

/** Quick Connect (Jellyfin) : code à saisir dans une application Jellyfin déjà connectée. */
export const quickConnectStartResponseSchema = z.object({
  code: z.string(),
  /** Échéance du code (ISO 8601) : au-delà, il faut recommencer. */
  expiresAt: z.string(),
});
export type QuickConnectStartResponse = z.infer<typeof quickConnectStartResponseSchema>;

export const quickConnectCheckRequestSchema = z.object({
  remember: z.boolean().default(false),
});
export type QuickConnectCheckRequest = z.input<typeof quickConnectCheckRequestSchema>;

/** Sondage de Quick Connect : en attente, ou session ouverte. */
export const quickConnectCheckResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }),
  loginResponseSchema.extend({ status: z.literal('done') }),
]);
export type QuickConnectCheckResponse = z.infer<typeof quickConnectCheckResponseSchema>;
