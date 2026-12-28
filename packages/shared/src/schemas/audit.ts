// SPDX-License-Identifier: AGPL-3.0-or-later
// Journal d'activité (lot 11) : qui a fait quoi dans Hubarr. Chaque mutation de
// l'API y laisse une entrée (action déclarée par la route, sinon `other`), ainsi
// que les actions automatiques de Hubarr (compte « système »).
//   GET  /api/admin/audit          liste filtrée et paginée (admins)
//   GET  /api/admin/audit/export   la même liste en CSV (admins)
//   GET|POST /api/admin/audit/settings  rétention (admins)
//   GET  /api/profil/activite      mes dernières actions

import { z } from 'zod';

/**
 * Catalogue des actions. Libellé : `audit.action.<clé>` (points remplacés par
 * `_` dans la clé i18n, voir `auditActionKey`).
 */
export const AUDIT_ACTIONS = [
  // Compte
  'auth.login',
  'auth.logout',
  'auth.plex_login',
  'auth.emby_login',
  'auth.jellyfin_login',
  'auth.oidc_login',
  'setup.admin',
  'profile.update',
  'profile.password',
  'profile.oidc_link',
  // Bibliothèque Radarr/Sonarr
  'movie.add',
  'movie.edit',
  'movie.delete',
  'series.add',
  'series.edit',
  'series.delete',
  'series.rematch',
  // Import d'une saison d'animés AniList (#608)
  'series.season_import',
  'series.anime_mapping_save',
  'series.anime_mapping_forget',
  // Bibliothèque Lidarr (lot 35)
  'artist.add',
  'artist.edit',
  'artist.delete',
  // Bibliothèque Chaptarr (lot 36)
  'book.add',
  'book.edit',
  'book.delete',
  'author.edit',
  'author.delete',
  'media.file_delete',
  'media.search',
  'media.grab',
  'media.manual_import',
  'queue.remove',
  // Clients de téléchargement
  'torrent.add',
  'torrent.action',
  'torrent.delete',
  'usenet.add',
  'usenet.action',
  'usenet.delete',
  // Chaîne « Livres audio » : version envoyée au client (#531)
  'audiobook.download',
  'audiobook.import',
  // File d'attente des livres audio : retrait d'un téléchargement (#539)
  'audiobook.remove',
  // Échec du téléchargement d'un tome effacé (#582)
  'audiobook.dismiss',
  // Seerr
  'seerr.request',
  'seerr.approve',
  'seerr.decline',
  'seerr.request_delete',
  // Demandes de livres BookOrbit (#509)
  'bookorbit.request_approve',
  'bookorbit.request_reject',
  // Découvrir de BookOrbit (Vikunja #302) : demande, livre enregistré ou masqué
  'bookorbit.request_create',
  'bookorbit.discover_update',
  // Téléchargements bloqués
  'stalled.retry',
  'stalled.remove',
  'stalled.ignore',
  'stalled.auto',
  // Suggestions de nettoyage (lot 15)
  'cleanup.delete',
  'cleanup.unmonitor',
  'cleanup.exclude',
  // Fichiers orphelins (lot 16)
  'orphans.ignore',
  'orphans.refresh_media',
  'orphans.import',
  // Import automatique (lot 12)
  'auto_import.run',
  'auto_import.import',
  // TrueNAS (#409)
  'truenas.alert_dismiss',
  'truenas.alert_restore',
  // TrueNAS : erreurs ZFS d'un disque effacées (#456)
  'truenas.disk_clear',
  // Administration de Hubarr
  'settings.update',
  'settings.import',
  'service.create',
  'service.update',
  'service.delete',
  'user.create',
  'user.update',
  'user.delete',
  'user.import_plex',
  'user.import_emby',
  'user.import_jellyfin',
  'user.oidc_approve',
  'user.oidc_refuse',
  'task.run',
  // Toute autre mutation (route sans action déclarée)
  'other',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export const auditActionSchema = z.enum(AUDIT_ACTIONS);

/** Clé i18n du libellé d'une action. */
export function auditActionKey(action: AuditAction): string {
  return `audit.action.${action.replace('.', '_')}`;
}

/** Rôle de l'auteur : compte connecté, tentative anonyme (connexion) ou Hubarr lui-même. */
export const AUDIT_ACTOR_ROLES = ['admin', 'user', 'anonymous', 'system'] as const;
export type AuditActorRole = (typeof AUDIT_ACTOR_ROLES)[number];

export const AUDIT_RESULTS = ['success', 'failure'] as const;
export type AuditResult = (typeof AUDIT_RESULTS)[number];

export const auditEntrySchema = z.object({
  id: z.number().int().positive(),
  at: z.iso.datetime(),
  /** Compte auteur, `null` pour Hubarr ou une tentative anonyme (ou un compte supprimé). */
  userId: z.number().int().positive().nullable(),
  /** Nom affiché de l'auteur au moment de l'action. */
  actor: z.string(),
  role: z.enum(AUDIT_ACTOR_ROLES),
  action: auditActionSchema,
  /** Service visé (`radarr`…), sinon `null`. */
  service: z.string().nullable(),
  /** Instance visée (nom affiché), sinon `null`. */
  instance: z.string().nullable(),
  targetId: z.string().nullable(),
  targetLabel: z.string().nullable(),
  result: z.enum(AUDIT_RESULTS),
  /** Code d'erreur de l'API (`ApiErrorCode`) d'un échec. */
  errorCode: z.string().nullable(),
  /** Méthode et chemin déclaré de la route (`POST /api/…/:id/delete`), `null` hors requête. */
  route: z.string().nullable(),
  ip: z.string().nullable(),
  /** Champs consignés (liste blanche de la route), jamais de secret. */
  details: z.record(z.string(), z.unknown()).nullable(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const AUDIT_PAGE_SIZE = 50;
export const AUDIT_PAGE_MAX = 200;
/** Lignes au plus dans un export CSV. */
export const AUDIT_EXPORT_MAX = 50_000;

/** Filtres communs à la liste et à l'export. */
export const auditFilterSchema = z.object({
  userId: z.coerce.number().int().positive().optional(),
  /** `system` : actions de Hubarr ; `anonymous` : tentatives sans compte. */
  role: z.enum(AUDIT_ACTOR_ROLES).optional(),
  action: auditActionSchema.optional(),
  service: z.string().trim().max(64).optional(),
  result: z.enum(AUDIT_RESULTS).optional(),
  /** Bornes de la période (ISO 8601). */
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  /** Recherche dans l'auteur, la cible, l'instance et l'adresse IP, sans casse. */
  q: z.string().trim().max(200).optional(),
});
export type AuditFilter = z.infer<typeof auditFilterSchema>;

export const auditQuerySchema = auditFilterSchema.extend({
  /** Entrées plus anciennes que cet id (page suivante). */
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(AUDIT_PAGE_MAX).default(AUDIT_PAGE_SIZE),
});
export type AuditQuery = z.input<typeof auditQuerySchema>;

export const auditActorSchema = z.object({
  userId: z.number().int().positive(),
  name: z.string(),
});

export const auditResponseSchema = z.object({
  /** Plus récentes d'abord. */
  entries: z.array(auditEntrySchema),
  /** Entrées correspondant aux filtres. */
  total: z.number().int().nonnegative(),
  nextBefore: z.number().int().positive().nullable(),
  /** Comptes présents dans le journal (filtre « Compte »). */
  actors: z.array(auditActorSchema),
  /** Services présents dans le journal (filtre « Service »). */
  services: z.array(z.string()),
});
export type AuditResponse = z.infer<typeof auditResponseSchema>;

/** Durées de conservation proposées (jours). */
export const AUDIT_RETENTION_DAYS = [7, 30, 90, 180, 365] as const;
export const DEFAULT_AUDIT_RETENTION_DAYS = 90;

export const auditSettingsSchema = z.object({
  retentionDays: z.literal(AUDIT_RETENTION_DAYS),
});
export type AuditSettings = z.infer<typeof auditSettingsSchema>;

export const auditSettingsResponseSchema = z.object({ settings: auditSettingsSchema });

/** Dernières actions du compte connecté (page Profil). */
export const PROFILE_AUDIT_LIMIT = 20;
export const profileAuditResponseSchema = z.object({
  entries: z.array(auditEntrySchema),
});
export type ProfileAuditResponse = z.infer<typeof profileAuditResponseSchema>;
