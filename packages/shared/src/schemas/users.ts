// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes et droits d'accès par service.
//
// Un admin a tous les droits. Un utilisateur n'a que ceux qui lui sont
// accordés, service par service (`prowlarr`) et, pour Radarr/Sonarr, instance
// par instance (`radarr:4k`) : lecture seule, ou lecture et écriture. Seerr a
// un niveau de plus entre les deux (lot 7) : `request`, lecture et demandes
// depuis Découvrir, la page Seerr restant en lecture. Plex, Emby et Jellyfin en ont un
// de moins (lot 26.3) : `personal`, le suivi de lecture du compte seul (onglet
// « Mon Plex »), sans les lectures, statistiques ni utilisateurs du serveur.
// BookOrbit aussi (#527) : `personal` n'ouvre que l'onglet « Mon BookOrbit »
// d'Activité, avec la clé d'API personnelle du compte, sans ses pages ;
// Audiobookshelf de même (#619) avec l'onglet « Mon Audiobookshelf ».
// Côté serveur, une requête `GET` demande la lecture, toute autre l'écriture.

import { z } from 'zod';
import { PASSWORD_MIN_LENGTH } from '../constants/auth';
import { USER_ROLES } from '../constants/domain';
import { DISPLAY_NAME_MAX_LENGTH } from '../constants/profile';
import { SERVICES, isServiceId, type ServiceId } from '../constants/services';
import { WATCH_PROGRESS_SERVICES, embyUserIdSchema } from './watch-progress';

/** Niveaux, du plus faible au plus fort. */
export const ACCESS_LEVELS = ['personal', 'read', 'request', 'write'] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];

/**
 * Services dont le niveau `personal` n'ouvre qu'un onglet de statistiques
 * personnelles d'Activité, lues avec la clé du compte : BookOrbit (#527) et
 * Audiobookshelf (#619).
 */
const PERSONAL_KEY_SERVICES: readonly ServiceId[] = ['bookorbit', 'audiobookshelf'];

/** Services qui ont un niveau `personal` : serveurs média et services à clé personnelle. */
const PERSONAL_SERVICES: readonly ServiceId[] = [
  ...WATCH_PROGRESS_SERVICES,
  ...PERSONAL_KEY_SERVICES,
];

/**
 * Niveaux qu'on peut accorder sur un service : `request` n'existe que pour
 * Seerr, `personal` que pour les serveurs média qui ont un suivi de lecture
 * et pour BookOrbit et Audiobookshelf (statistiques du compte, #527, #619).
 */
export function accessLevelsFor(service: ServiceId): readonly AccessLevel[] {
  if (service === 'seerr') return ['read', 'request', 'write'];
  if (PERSONAL_SERVICES.includes(service)) return ['personal', 'read', 'write'];
  return ['read', 'write'];
}

/**
 * Niveau qui ouvre les pages du service (menu, gardes du routeur) : le plus
 * faible, sauf pour BookOrbit et Audiobookshelf, dont le niveau `personal`
 * n'ouvre que l'onglet « Mon BookOrbit » ou « Mon Audiobookshelf » d'Activité
 * (#527, #619), pas les pages Livres ni Demandes.
 */
export function pagesAccessLevel(service: ServiceId): AccessLevel {
  return PERSONAL_KEY_SERVICES.includes(service) ? 'read' : (accessLevelsFor(service)[0] ?? 'read');
}

/** Droits d'un compte : clé `service` ou `service:slug` (Radarr/Sonarr) → niveau. */
export const userPermissionsSchema = z.record(z.string().max(120), z.enum(ACCESS_LEVELS)).refine(
  (permissions) =>
    Object.entries(permissions).every(([key, level]) => {
      if (level === 'read' || level === 'write') return true;
      const parsed = parsePermissionKey(key);
      return parsed !== null && accessLevelsFor(parsed.service).includes(level);
    }),
  { error: 'users.error.permission_level' },
);
export type UserPermissions = z.infer<typeof userPermissionsSchema>;

/** Clé d'un droit : par instance pour les services multi-instances, par service sinon. */
export function permissionKey(service: ServiceId, slug?: string | null): string {
  return SERVICES[service].multiInstance ? `${service}:${slug ?? ''}` : service;
}

/** Décompose une clé de droit ; `null` si elle ne désigne aucun service connu. */
export function parsePermissionKey(
  key: string,
): { service: ServiceId; slug: string | null } | null {
  const [service, slug, extra] = key.split(':');
  if (!isServiceId(service) || extra !== undefined) return null;
  if (SERVICES[service].multiInstance) {
    return slug === undefined || slug === '' ? null : { service, slug };
  }
  return slug === undefined ? { service, slug: null } : null;
}

/** Ce qu'il faut d'un compte pour décider d'un accès. */
export interface AccessSubject {
  role: (typeof USER_ROLES)[number];
  permissions: UserPermissions;
}

function satisfies(granted: AccessLevel | undefined, level: AccessLevel): boolean {
  return granted !== undefined && ACCESS_LEVELS.indexOf(granted) >= ACCESS_LEVELS.indexOf(level);
}

/** Services qui observent les lectures des serveurs média (tous leurs utilisateurs). */
const WATCHERS: readonly ServiceId[] = ['tracearr', 'tautulli'];

/**
 * Compte au niveau `personal` sur un serveur média (Plex, Emby, Jellyfin) :
 * il ne voit que son propre suivi de lecture (#418).
 */
export function personalOnMediaServer(subject: AccessSubject): boolean {
  return (
    subject.role !== 'admin' &&
    WATCH_PROGRESS_SERVICES.some((service) => subject.permissions[service] === 'personal')
  );
}

/**
 * Le compte a-t-il ce niveau d'accès au service ? Pour Radarr/Sonarr sans
 * instance précisée : sur au moins une instance. Un compte au niveau
 * `personal` sur un serveur média n'a aucun accès à Tracearr ni à Tautulli,
 * quels que soient ses droits sur eux : « Personnel » l'emporte (#418).
 */
export function hasAccess(
  subject: AccessSubject | null | undefined,
  service: ServiceId,
  slug: string | null | undefined,
  level: AccessLevel,
): boolean {
  if (subject === null || subject === undefined) return false;
  if (subject.role === 'admin') return true;
  if (WATCHERS.includes(service) && personalOnMediaServer(subject)) return false;
  if (SERVICES[service].multiInstance && (slug === null || slug === undefined)) {
    const prefix = `${service}:`;
    return Object.entries(subject.permissions).some(
      ([key, granted]) => key.startsWith(prefix) && satisfies(granted, level),
    );
  }
  return satisfies(subject.permissions[permissionKey(service, slug)], level);
}

/**
 * Niveau « Demande » sur Seerr (sans écriture) : le compte ne voit que ses
 * propres demandes, celles de l'utilisateur Seerr qui lui est lié.
 */
export function ownSeerrRequestsOnly(subject: AccessSubject | null | undefined): boolean {
  return (
    subject !== null &&
    subject !== undefined &&
    subject.role !== 'admin' &&
    subject.permissions.seerr === 'request'
  );
}

// ── Administration des comptes (`/api/admin/users`) ─────────────────────────

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(180)
  .pipe(z.email({ error: 'users.error.email_invalid' }));
const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, { error: 'users.error.password_too_short' })
  .max(4096);
const displayNameSchema = z.string().trim().max(DISPLAY_NAME_MAX_LENGTH);

/** Compte tel que l'administration le liste. */
export const managedUserSchema = z.object({
  id: z.number().int(),
  email: z.string(),
  displayName: z.string(),
  role: z.enum(USER_ROLES),
  avatarUrl: z.string().nullable(),
  permissions: userPermissionsSchema,
  createdAt: z.string(),
  lastLoginAt: z.string().nullable(),
  /** Nom d'utilisateur Plex d'un compte importé (lot 7), sinon `null`. */
  plexUsername: z.string().nullable(),
  /** Mot de passe local défini (faux : connexion avec Plex seulement). */
  hasPassword: z.boolean(),
  /** Utilisateur Seerr choisi par l'admin (lot 7) ; `null` : lien automatique. */
  seerrUserId: z.number().int().nullable(),
  /** Utilisateur Emby relié par l'admin (suivi de lecture, lot 8.2), sinon `null`. */
  embyUserId: z.string().nullable(),
  /** Utilisateur Jellyfin relié par l'admin (suivi de lecture, lot 28), sinon `null`. */
  jellyfinUserId: z.string().nullable(),
  /** Compte relié au fournisseur d'authentification unique (lot 40). */
  oidcLinked: z.boolean(),
});
export type ManagedUser = z.infer<typeof managedUserSchema>;

export const userListResponseSchema = z.object({ users: z.array(managedUserSchema) });
export type UserListResponse = z.infer<typeof userListResponseSchema>;

export const userCreateRequestSchema = z.object({
  email: emailSchema,
  displayName: displayNameSchema.default(''),
  password: passwordSchema,
  role: z.enum(USER_ROLES).default('user'),
  permissions: userPermissionsSchema.default({}),
});
export type UserCreateRequest = z.input<typeof userCreateRequestSchema>;

export const userUpdateRequestSchema = z.object({
  email: emailSchema.optional(),
  displayName: displayNameSchema.optional(),
  /** Nouveau mot de passe provisoire ; absent : inchangé. */
  password: passwordSchema.optional(),
  role: z.enum(USER_ROLES).optional(),
  permissions: userPermissionsSchema.optional(),
  /** Utilisateur Seerr des demandes ; `null` : lien automatique. */
  seerrUserId: z.number().int().positive().nullable().optional(),
  /** Utilisateur Emby relié ; `null` : aucun. */
  embyUserId: embyUserIdSchema.nullable().optional(),
  /** Utilisateur Jellyfin relié ; `null` : aucun. */
  jellyfinUserId: embyUserIdSchema.nullable().optional(),
});
export type UserUpdateRequest = z.input<typeof userUpdateRequestSchema>;
