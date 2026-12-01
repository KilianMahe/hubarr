// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Plex (lot 7) : import des utilisateurs du serveur Plex configuré
// (`/api/admin/users/plex*`, admins) et connexion par le flux PIN de plex.tv
// (`/api/auth/plex/*`, publiques). Seul un compte importé peut se connecter
// avec Plex, et seulement s'il a toujours accès au serveur.

import { z } from 'zod';
import { USER_ROLES } from '../constants/domain';
import { loginResponseSchema } from './auth';
import { userPermissionsSchema } from './users';

/** Réglage de la connexion avec Plex (section « Utilisateurs »). */
export const plexAuthSettingsSchema = z.object({
  /** Bouton « Se connecter avec Plex » sur l'écran de connexion. */
  loginEnabled: z.boolean(),
});
export type PlexAuthSettings = z.infer<typeof plexAuthSettingsSchema>;

/** État d'un utilisateur Plex au regard des comptes de Hubarr. */
export const PLEX_CANDIDATE_STATES = [
  /** Aucun compte : l'import le crée. */
  'new',
  /** Déjà importé (compte lié par l'identifiant Plex) : l'import met à jour nom et avatar. */
  'imported',
  /** Un compte local a la même adresse : l'import le lie, sans toucher à ses droits. */
  'linkable',
] as const;
export type PlexCandidateState = (typeof PLEX_CANDIDATE_STATES)[number];

/** Utilisateur Plex ayant accès au serveur (propriétaire compris). */
export const plexCandidateSchema = z.object({
  plexId: z.string(),
  username: z.string(),
  /** Nom affiché sur Plex (le nom d'utilisateur à défaut). */
  title: z.string(),
  email: z.string().nullable(),
  /** Propriétaire du serveur. */
  owner: z.boolean(),
  state: z.enum(PLEX_CANDIDATE_STATES),
  /** Compte de Hubarr lié ou à lier (`imported`, `linkable`). */
  accountId: z.number().int().nullable(),
});
export type PlexCandidate = z.infer<typeof plexCandidateSchema>;

export const plexCandidatesResponseSchema = z.object({
  users: z.array(plexCandidateSchema),
});
export type PlexCandidatesResponse = z.infer<typeof plexCandidatesResponseSchema>;

export const plexImportRequestSchema = z.object({
  plexIds: z
    .array(z.string().regex(/^\d{1,20}$/))
    .min(1)
    .max(1000),
  /** Rôle et droits des comptes créés ; les comptes existants gardent les leurs. */
  role: z.enum(USER_ROLES).default('user'),
  permissions: userPermissionsSchema.default({}),
});
export type PlexImportRequest = z.input<typeof plexImportRequestSchema>;

export const plexImportResponseSchema = z.object({
  created: z.number().int().nonnegative(),
  updated: z.number().int().nonnegative(),
  linked: z.number().int().nonnegative(),
});
export type PlexImportResponse = z.infer<typeof plexImportResponseSchema>;

/** PIN plex.tv créé : page d'autorisation à ouvrir dans une fenêtre. */
export const plexPinResponseSchema = z.object({
  authUrl: z.string(),
  /** Échéance du PIN (ISO 8601) : au-delà, il faut recommencer. */
  expiresAt: z.string(),
});
export type PlexPinResponse = z.infer<typeof plexPinResponseSchema>;

export const plexCheckRequestSchema = z.object({
  remember: z.boolean().default(false),
});
export type PlexCheckRequest = z.input<typeof plexCheckRequestSchema>;

/** Sondage du PIN : en attente, ou session ouverte. */
export const plexCheckResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }),
  loginResponseSchema.extend({ status: z.literal('done') }),
]);
export type PlexCheckResponse = z.infer<typeof plexCheckResponseSchema>;

// ── Configuration du service Plex par le compte Plex (lot 7.4, admins) ──────
// `POST /api/admin/settings/plex/pin` puis `POST /api/admin/settings/plex/servers`
// (sondage) : une fois le PIN autorisé, les serveurs dont le compte est
// propriétaire, avec leur jeton et leurs adresses. Le jeton du compte n'est
// jamais renvoyé ni conservé.

/** Adresse d'un serveur Plex annoncée par plex.tv. */
export const plexServerConnectionSchema = z.object({
  uri: z.string(),
  /** Adresse du réseau local du serveur. */
  local: z.boolean(),
  /** Relais de Plex (débit limité). */
  relay: z.boolean(),
});
export type PlexServerConnection = z.infer<typeof plexServerConnectionSchema>;

/** Serveur dont le compte est propriétaire. */
export const plexOwnedServerSchema = z.object({
  /** `machineIdentifier` du serveur. */
  id: z.string(),
  name: z.string(),
  /** Jeton du serveur, à enregistrer comme jeton du service Plex. */
  accessToken: z.string(),
  /** Adresses locales d'abord, relais en dernier. */
  connections: z.array(plexServerConnectionSchema),
});
export type PlexOwnedServer = z.infer<typeof plexOwnedServerSchema>;

export const plexServersResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }),
  z.object({
    status: z.literal('done'),
    servers: z.array(plexOwnedServerSchema),
    /** Serveurs partagés avec le compte, jamais proposés. */
    shared: z.number().int().nonnegative(),
  }),
]);
export type PlexServersResponse = z.infer<typeof plexServersResponseSchema>;
