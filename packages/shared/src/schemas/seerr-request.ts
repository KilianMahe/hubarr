// SPDX-License-Identifier: AGPL-3.0-or-later
// Demandes Seerr depuis Découvrir (lot 7) : état du titre et des saisons dans
// Seerr, utilisateur Seerr au nom duquel part la demande et son quota, puis la
// demande elle-même. Lien des comptes Hubarr avec les utilisateurs Seerr
// (automatique par compte Plex puis par adresse, ou choisi par l'admin).

import { z } from 'zod';
import { tmdbMediaTypeSchema } from './discover';

/** État d'un titre ou d'une saison dans Seerr. */
export const SEERR_MEDIA_STATES = ['none', 'requested', 'partial', 'available'] as const;
export type SeerrMediaState = (typeof SEERR_MEDIA_STATES)[number];

const quotaSchema = z.object({
  /** 0 : sans limite. */
  limit: z.number().int(),
  remaining: z.number().int(),
  days: z.number().int(),
  restricted: z.boolean(),
});

/**
 * Serveur Radarr/Sonarr de Seerr (hors 4K) proposé à une demande : profils de
 * qualité, dossiers racine et étiquettes, avec ses valeurs par défaut.
 */
export const seerrRequestServerSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  isDefault: z.boolean(),
  profiles: z.array(z.object({ id: z.number().int(), name: z.string() })),
  rootFolders: z.array(z.string()),
  tags: z.array(z.object({ id: z.number().int(), label: z.string() })),
  profileId: z.number().int().nullable(),
  rootFolder: z.string().nullable(),
  tagIds: z.array(z.number().int()),
});
export type SeerrRequestServer = z.infer<typeof seerrRequestServerSchema>;

/** Options d'une demande : serveurs de Seerr pour ce type, celui par défaut en premier. */
export const seerrRequestOptionsSchema = z.object({
  /**
   * Seerr ne retient ces choix que si l'utilisateur des demandes a la
   * permission « Demandes avancées » (ou « Gérer les demandes ») ; sinon il
   * applique ses propres réglages.
   */
  advanced: z.boolean(),
  servers: z.array(seerrRequestServerSchema).min(1),
});
export type SeerrRequestOptions = z.infer<typeof seerrRequestOptionsSchema>;

/** `GET /api/decouverte/demande/:type/:id`. */
export const seerrRequestInfoSchema = z.object({
  state: z.enum(SEERR_MEDIA_STATES),
  /** Utilisateur Seerr des demandes ; `null` : clé d'API de Seerr (administrateur). */
  requester: z.object({ id: z.number().int(), name: z.string() }).nullable(),
  /** Quota du type demandé, si l'utilisateur Seerr en a un. */
  quota: quotaSchema.nullable(),
  /** Saisons d'une série (hors épisodes spéciaux) ; vide pour un film. */
  seasons: z.array(
    z.object({
      number: z.number().int(),
      episodeCount: z.number().int(),
      state: z.enum(SEERR_MEDIA_STATES),
    }),
  ),
  /** `null` : aucun serveur Radarr/Sonarr dans Seerr pour ce type. */
  options: seerrRequestOptionsSchema.nullable(),
});
export type SeerrRequestInfo = z.infer<typeof seerrRequestInfoSchema>;

/** `POST /api/decouverte/demande`. */
export const seerrNewRequestSchema = z.object({
  type: tmdbMediaTypeSchema,
  id: z.number().int().positive(),
  /** Saisons d'une série (obligatoires) ; ignorées pour un film. */
  seasons: z.array(z.number().int().positive()).max(200).optional(),
  /** Choix avancés (serveur, profil, dossier, étiquettes). */
  serverId: z.number().int().nonnegative().optional(),
  profileId: z.number().int().nonnegative().optional(),
  rootFolder: z.string().trim().min(1).max(1000).optional(),
  tags: z.array(z.number().int().nonnegative()).max(100).optional(),
});
export type SeerrNewRequest = z.infer<typeof seerrNewRequestSchema>;

export const seerrNewRequestResponseSchema = z.object({
  /** Approuvée d'office (droits de l'utilisateur Seerr) ou en attente. */
  status: z.enum(['pending', 'approved']),
});
export type SeerrNewRequestResponse = z.infer<typeof seerrNewRequestResponseSchema>;

/** `GET /api/admin/users/seerr` : utilisateurs Seerr et lien de chaque compte. */
export const seerrLinksResponseSchema = z.object({
  users: z.array(
    z.object({ id: z.number().int(), name: z.string(), email: z.string().nullable() }),
  ),
  links: z.array(
    z.object({
      accountId: z.number().int(),
      /** Utilisateur Seerr retenu ; `null` : aucun (repli sur la clé d'API). */
      seerrUserId: z.number().int().nullable(),
      /** Lien trouvé automatiquement (compte Plex ou adresse). */
      automatic: z.boolean(),
    }),
  ),
});
export type SeerrLinksResponse = z.infer<typeof seerrLinksResponseSchema>;
