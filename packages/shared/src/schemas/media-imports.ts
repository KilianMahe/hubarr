// SPDX-License-Identifier: AGPL-3.0-or-later
// Notifications d'import (#458) : un média importé par Radarr, Sonarr, Lidarr
// ou Chaptarr émet l'événement `media_imported`, réglable à deux niveaux :
//
// - par **source** (instance d'un *arr) : cases cochées sur un canal
//   (Paramètres › Notifications) ou un appareil (Profil › Notifications) ;
// - par **élément suivi** : bouton « Me notifier des sorties » de la page d'un
//   film, d'une série, d'un artiste, d'un album ou d'un livre, propre au compte.
//
// Les deux s'additionnent, sans doublon pour un même import.

import { z } from 'zod';
import { notificationReachSchema } from './notification-reach';
import { permissionKey } from './users';

/** Services dont les imports sont notifiés. */
export const IMPORT_SERVICES = ['radarr', 'sonarr', 'lidarr', 'chaptarr'] as const;
export type ImportService = (typeof IMPORT_SERVICES)[number];
export const importServiceSchema = z.enum(IMPORT_SERVICES);

/** Éléments qu'un compte peut suivre depuis leur page. */
export const IMPORT_FOLLOW_KINDS = ['movie', 'series', 'artist', 'album', 'book'] as const;
export type ImportFollowKind = (typeof IMPORT_FOLLOW_KINDS)[number];
export const importFollowKindSchema = z.enum(IMPORT_FOLLOW_KINDS);

/** Service de chaque type d'élément suivi. */
export const IMPORT_FOLLOW_SERVICE: Record<ImportFollowKind, ImportService> = {
  movie: 'radarr',
  series: 'sonarr',
  artist: 'lidarr',
  album: 'lidarr',
  book: 'chaptarr',
};

/** Éléments suivis au plus, par compte. */
export const IMPORT_FOLLOW_LIMIT = 500;

/** Sources cochées au plus (canal ou appareil). */
export const IMPORT_SOURCE_LIMIT = 100;

/**
 * Identifiant d'une source : la clé de droit de l'instance (`radarr:films`,
 * `chaptarr`), qui sert aussi au contrôle d'accès.
 */
export function importSourceId(service: ImportService, slug: string | null): string {
  return permissionKey(service, slug);
}

export const importSourceIdSchema = z.string().trim().min(1).max(160);
export const importSourceListSchema = z.array(importSourceIdSchema).max(IMPORT_SOURCE_LIMIT);

/** Source proposée au réglage (instance active d'un *arr). */
export const importSourceSchema = z.object({
  id: z.string(),
  service: importServiceSchema,
  /** Nom de l'instance (Radarr « Films 4K »), ou du service s'il est unique. */
  label: z.string(),
});
export type ImportSource = z.infer<typeof importSourceSchema>;

/** Élément visé : type, instance (`null` pour Chaptarr) et identifiant dans le *arr. */
export const importFollowRefSchema = z.object({
  kind: importFollowKindSchema,
  slug: z.string().trim().min(1).max(64).nullable(),
  itemId: z.number().int().positive(),
});
export type ImportFollowRef = z.infer<typeof importFollowRefSchema>;

export const importFollowCreateSchema = importFollowRefSchema.extend({
  /** Titre affiché dans la liste du Profil (relu de la page, gardé tel quel). */
  title: z.string().trim().min(1).max(300),
});
export type ImportFollowCreate = z.infer<typeof importFollowCreateSchema>;

/** Requête d'état d'un élément (paramètres de l'URL). */
export const importFollowQuerySchema = z.object({
  kind: importFollowKindSchema,
  slug: z.string().trim().min(1).max(64).optional(),
  itemId: z.coerce.number().int().positive(),
});
export type ImportFollowQuery = z.infer<typeof importFollowQuerySchema>;

export const importFollowSchema = importFollowRefSchema.extend({
  id: z.number().int().positive(),
  title: z.string(),
  /** Page de l'élément dans Hubarr. */
  path: z.string(),
  createdAt: z.iso.datetime(),
});
export type ImportFollow = z.infer<typeof importFollowSchema>;

export const importFollowStateSchema = z.object({
  following: z.boolean(),
  /**
   * Destinataires des imports de l'élément pour le compte qui le suit :
   * appareils et, pour un administrateur, canaux. Aucun : le suivi n'envoie rien.
   */
  recipients: notificationReachSchema,
});
export type ImportFollowState = z.infer<typeof importFollowStateSchema>;

export const importFollowsResponseSchema = z.object({
  follows: z.array(importFollowSchema),
});
export type ImportFollowsResponse = z.infer<typeof importFollowsResponseSchema>;

/** Page de Hubarr d'un élément suivi (lien de la notification, liste du Profil). */
export function importFollowPath(ref: ImportFollowRef): string {
  const slug = encodeURIComponent(ref.slug ?? '');
  const id = String(ref.itemId);
  switch (ref.kind) {
    case 'movie':
      return `/medias/${slug}/films/${id}`;
    case 'series':
      return `/medias/${slug}/series/${id}`;
    case 'artist':
      return `/medias/${slug}/musique/${id}`;
    case 'album':
      return `/medias/${slug}/musique/albums/${id}`;
    case 'book':
      return `/livres/${id}`;
  }
}

/** Élément qu'un *arr télécharge et importe : film, série, album (Lidarr) ou livre. */
const SERVICE_ITEM_KIND: Record<ImportService, ImportFollowKind> = {
  radarr: 'movie',
  sonarr: 'series',
  lidarr: 'album',
  chaptarr: 'book',
};

/**
 * Page de Hubarr d'un élément de file ou d'import d'un *arr (lien des
 * notifications, #488) : fiche du film, de la série, de l'album ou du livre.
 */
export function arrItemPath(service: ImportService, slug: string | null, itemId: number): string {
  return importFollowPath({ kind: SERVICE_ITEM_KIND[service], slug, itemId });
}
