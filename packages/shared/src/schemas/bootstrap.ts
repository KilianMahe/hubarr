// SPDX-License-Identifier: AGPL-3.0-or-later
// `GET /api/bootstrap` : ce dont le shell a besoin au premier rendu.
// Remplace les variables `window.*` de `base.html.twig`. Complété au fil des
// phases : préférences et services (P1).

import { z } from 'zod';
import { SUPPORTED_LOCALES } from '../constants/i18n';
import { authUserSchema } from './auth';
import { displayValuesSchema } from './preferences';
import { userPreferencesSchema } from './profile';

/** État d'un service pour le shell (tiroir, gardes du routeur). */
export const bootstrapServiceSchema = z.object({
  /** Utilisable : champs requis présents et service activé (Radarr/Sonarr : une instance active). */
  configured: z.boolean(),
  /** Désactivé par son interrupteur. */
  disabled: z.boolean(),
});

export const bootstrapInstanceSchema = z.object({
  slug: z.string(),
  name: z.string(),
  enabled: z.boolean(),
  isDefault: z.boolean(),
  /** Couleur de repère choisie (palette), `null` : couleur par défaut. */
  color: z.string().nullable().optional(),
  /** Affichée dans le menu latéral. */
  inMenu: z.boolean().optional(),
});

export const bootstrapServicesSchema = z.object({
  states: z.record(z.string(), bootstrapServiceSchema),
  instances: z.object({
    radarr: z.array(bootstrapInstanceSchema),
    sonarr: z.array(bootstrapInstanceSchema),
    /** Absente des réponses antérieures à Lidarr (cache du navigateur). */
    lidarr: z.array(bootstrapInstanceSchema).optional(),
  }),
  /** Visibilité dans le menu latéral, par service ou page interne (`calendar`). */
  sidebar: z.record(z.string(), z.boolean()),
  /**
   * Clé BookOrbit personnelle proposée dans le Profil (#527) : BookOrbit
   * configuré et actif, niveau `personal` au moins. Absent d'un serveur plus ancien.
   */
  bookorbitPersonal: z.boolean().optional(),
  /**
   * Onglet « Mon BookOrbit » d'Activité et widget des statistiques de lecture
   * (#527) : BookOrbit configuré et actif, niveau `personal` au moins et clé
   * personnelle enregistrée dans le Profil. Absent d'un serveur plus ancien.
   */
  myBookorbit: z.boolean().optional(),
  /**
   * Clé Audiobookshelf personnelle proposée dans le Profil (#619) :
   * Audiobookshelf configuré et actif, niveau `personal` au moins.
   */
  audiobookshelfPersonal: z.boolean().optional(),
  /**
   * Onglet « Mon Audiobookshelf » d'Activité et widget des statistiques
   * d'écoute (#619) : comme `audiobookshelfPersonal`, avec une clé
   * personnelle enregistrée dans le Profil.
   */
  myAudiobookshelf: z.boolean().optional(),
  /**
   * Demandes de livres de BookOrbit (#576) : option « Demandes de livres » de
   * BookOrbit. Absent d'un serveur plus ancien (demandes affichées).
   */
  bookorbitRequests: z.boolean().optional(),
});
export type BootstrapServices = z.infer<typeof bootstrapServicesSchema>;

export const bootstrapResponseSchema = z.object({
  /** Vrai tant que l'assistant d'installation n'est pas terminé. */
  setupRequired: z.boolean(),
  user: authUserSchema.nullable(),
  /** Jeton CSRF de la session (anonyme au besoin). */
  csrfToken: z.string(),
  /** Langue résolue : session, puis préférence `display_language`, puis `en`. */
  locale: z.enum(SUPPORTED_LOCALES),
  /** Version de l'image (`HUBARR_VERSION`) ; vide sans session. */
  version: z.string(),
  /** Bouton « Se connecter avec Plex » (Plex configuré et connexion activée). */
  plexLogin: z.boolean(),
  /** Bouton « Se connecter avec Emby » (lot 29) ; absent d'un serveur plus ancien. */
  embyLogin: z.boolean().optional(),
  /** Bouton « Se connecter avec Jellyfin » (lot 29). */
  jellyfinLogin: z.boolean().optional(),
  /**
   * Bouton « Se connecter avec … » de l'authentification unique (lot 40) :
   * nom du fournisseur, ou `null` si elle est désactivée.
   */
  oidcLogin: z.string().nullable().optional(),
  /** Services configurés et instances ; vide sans session authentifiée. */
  services: bootstrapServicesSchema,
  /**
   * Préférences d'affichage résolues (fuseau du système si aucun n'est choisi) ;
   * valeurs par défaut sans session.
   */
  preferences: displayValuesSchema,
  /** Préférences du compte connecté (valeurs par défaut sans session). */
  userPreferences: userPreferencesSchema,
});
export type BootstrapResponse = z.infer<typeof bootstrapResponseSchema>;
