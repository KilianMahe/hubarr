// SPDX-License-Identifier: AGPL-3.0-or-later
// Authentification unique OpenID Connect (lot 40) : Authentik, Authelia,
// Keycloak, Pocket ID… Flux « authorization code » avec PKCE et découverte
// `.well-known/openid-configuration`.
//
// Connexion (publiques) :
//   POST /api/auth/oidc/start     page d'autorisation du fournisseur (transaction gardée en session)
//   GET  /api/auth/oidc/callback  retour du fournisseur : code gardé en session, retour à `login?oidc=1`
//   POST /api/auth/oidc/complete  échange du code, session ouverte ou refus
// Administration (admins) :
//   GET|POST /api/admin/users/oidc/settings             réglage (secret jamais renvoyé)
//   GET      /api/admin/users/oidc/requests             comptes en attente de validation
//   POST     /api/admin/users/oidc/requests/:id/approve validation, avec rôle et droits
//   POST     /api/admin/users/oidc/requests/:id/refuse  refus (demande supprimée)
//
// Un compte se retrouve par l'identifiant du fournisseur (`sub`), puis par une
// adresse e-mail vérifiée ; sinon une demande attend la validation d'un admin.

import { z } from 'zod';
import { USER_ROLES } from '../constants/domain';
import { loginResponseSchema } from './auth';
import { userPermissionsSchema } from './users';

/** Nom du fournisseur affiché sur le bouton « Se connecter avec … ». */
export const OIDC_PROVIDER_NAME_MAX = 60;
/** Nom proposé par défaut. */
export const OIDC_DEFAULT_PROVIDER_NAME = 'SSO';

/** Réglage tel que l'API le renvoie : jamais le secret du client. */
export const oidcSettingsSchema = z.object({
  /** Bouton sur l'écran de connexion. */
  enabled: z.boolean(),
  providerName: z.string(),
  /** URL de l'émetteur (`issuer`), dont `/.well-known/openid-configuration` est lu. */
  issuerUrl: z.string(),
  clientId: z.string(),
  /** Secret du client enregistré (client confidentiel) ; faux : client public (PKCE seul). */
  hasClientSecret: z.boolean(),
  /** URL de retour à déclarer chez le fournisseur. */
  redirectUri: z.string(),
});
export type OidcSettings = z.infer<typeof oidcSettingsSchema>;

const issuerUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => value === '' || /^https?:\/\/[^\s/]+/i.test(value), {
    message: 'users.oidc.issuer_invalid',
  });

/**
 * Enregistrement : secret vide ou absent conservé, `clearClientSecret` l'efface.
 * Activée, la connexion demande l'émetteur et l'identifiant du client.
 */
export const oidcSettingsSaveSchema = z
  .object({
    enabled: z.boolean(),
    providerName: z.string().trim().max(OIDC_PROVIDER_NAME_MAX),
    issuerUrl,
    clientId: z.string().trim().max(512),
    clientSecret: z.string().trim().max(1024).optional(),
    clearClientSecret: z.boolean().optional(),
  })
  .refine((value) => !value.enabled || (value.issuerUrl !== '' && value.clientId !== ''), {
    message: 'users.oidc.required',
    path: ['issuerUrl'],
  });
export type OidcSettingsSave = z.input<typeof oidcSettingsSaveSchema>;

export const oidcStartRequestSchema = z.object({
  /** « Se souvenir de moi », appliqué à la session ouverte au retour. */
  remember: z.boolean().default(false),
});
export type OidcStartRequest = z.input<typeof oidcStartRequestSchema>;

export const oidcStartResponseSchema = z.object({
  /** Page d'autorisation du fournisseur, à ouvrir dans l'onglet courant. */
  authUrl: z.string(),
});
export type OidcStartResponse = z.infer<typeof oidcStartResponseSchema>;

export const oidcCompleteResponseSchema = loginResponseSchema;
export type OidcCompleteResponse = z.infer<typeof oidcCompleteResponseSchema>;

/** Liaison du compte connecté au fournisseur (profil, #237). */
export const oidcProfileLinkSchema = z.object({
  /** Nom du fournisseur, `null` si l'authentification unique est désactivée. */
  provider: z.string().nullable(),
  /** Compte relié à une identité du fournisseur. */
  linked: z.boolean(),
});
export type OidcProfileLink = z.infer<typeof oidcProfileLinkSchema>;

/** Compte inconnu en attente de la validation d'un admin. */
export const oidcRequestSchema = z.object({
  id: z.number().int(),
  /** Nom affiché transmis par le fournisseur (`name`, sinon `preferred_username`). */
  name: z.string(),
  /** Adresse transmise par le fournisseur, vérifiée ou non. */
  email: z.string().nullable(),
  emailVerified: z.boolean(),
  /** Nom d'utilisateur chez le fournisseur (`preferred_username`). */
  username: z.string().nullable(),
  createdAt: z.string(),
  /** Dernière tentative de connexion. */
  lastAttemptAt: z.string(),
});
export type OidcRequest = z.infer<typeof oidcRequestSchema>;

export const oidcRequestsResponseSchema = z.object({ requests: z.array(oidcRequestSchema) });
export type OidcRequestsResponse = z.infer<typeof oidcRequestsResponseSchema>;

export const oidcRequestParamsSchema = z.object({ id: z.coerce.number().int().positive() });

/** Validation : rôle et droits du compte créé. */
export const oidcApproveRequestSchema = z.object({
  role: z.enum(USER_ROLES).default('user'),
  permissions: userPermissionsSchema.default({}),
});
export type OidcApproveRequest = z.input<typeof oidcApproveRequestSchema>;
