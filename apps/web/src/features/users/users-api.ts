// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration des comptes (`/api/admin/users`) et lignes de l'éditeur de
// droits : une par service configuré, une par instance pour Radarr/Sonarr,
// regroupées par famille comme le tiroir.

import {
  SERVICES,
  SERVICE_FAMILIES,
  SERVICE_IDS,
  SERVICE_SETTINGS,
  arrOkSchema,
  embyUsersResponseSchema,
  managedUserSchema,
  plexAuthSettingsSchema,
  plexCandidatesResponseSchema,
  plexImportResponseSchema,
  permissionKey,
  seerrLinksResponseSchema,
  userListResponseSchema,
  type BootstrapServices,
  type PlexAuthSettings,
  type PlexImportRequest,
  type ServiceFamily,
  type ServiceId,
  type UserCreateRequest,
  type UserPermissions,
  type UserUpdateRequest,
} from '@hubarr/shared';
import { api } from '../../app/api/client';

export const USERS_KEY = ['admin', 'users'] as const;
export const PLEX_CANDIDATES_KEY = ['admin', 'users', 'plex'] as const;
export const PLEX_AUTH_KEY = ['admin', 'users', 'plex-settings'] as const;
export const SEERR_LINKS_KEY = ['admin', 'users', 'seerr'] as const;
export const EMBY_USERS_KEY = ['admin', 'users', 'emby'] as const;

export const usersApi = {
  list: (signal?: AbortSignal) => api.get('/api/admin/users', userListResponseSchema, signal),
  create: (body: UserCreateRequest) => api.post('/api/admin/users/create', body, managedUserSchema),
  save: (id: number, body: UserUpdateRequest) =>
    api.post(`/api/admin/users/${id}/save`, body, managedUserSchema),
  remove: (id: number) => api.post(`/api/admin/users/${id}/delete`, {}, arrOkSchema),
  plexCandidates: (signal?: AbortSignal) =>
    api.get('/api/admin/users/plex', plexCandidatesResponseSchema, signal),
  plexImport: (body: PlexImportRequest) =>
    api.post('/api/admin/users/plex/import', body, plexImportResponseSchema),
  plexSettings: (signal?: AbortSignal) =>
    api.get('/api/admin/users/plex/settings', plexAuthSettingsSchema, signal),
  savePlexSettings: (body: PlexAuthSettings) =>
    api.post('/api/admin/users/plex/settings', body, plexAuthSettingsSchema),
  seerrLinks: (signal?: AbortSignal) =>
    api.get('/api/admin/users/seerr', seerrLinksResponseSchema, signal),
  /** Utilisateurs Emby proposés au lien d'un compte (suivi de lecture, lot 8.2). */
  embyUsers: (signal?: AbortSignal) =>
    api.get('/api/admin/users/emby', embyUsersResponseSchema, signal),
};

export interface PermissionRow {
  /** Clé du droit (`prowlarr`, `radarr:4k`). */
  key: string;
  service: ServiceId;
  label: string;
}

export interface PermissionGroup {
  family: ServiceFamily;
  rows: PermissionRow[];
}

/**
 * Lignes de l'éditeur : services configurés (instances pour Radarr/Sonarr),
 * plus tout droit déjà accordé sur un service qui ne l'est plus, pour pouvoir
 * le retirer.
 */
export function permissionGroups(
  services: BootstrapServices,
  granted: UserPermissions,
): PermissionGroup[] {
  const rows: PermissionRow[] = [];
  for (const id of SERVICE_IDS) {
    const label = SERVICE_SETTINGS[id].label;
    if (id === 'radarr' || id === 'sonarr') {
      for (const instance of services.instances[id]) {
        const key = permissionKey(id, instance.slug);
        rows.push({ key, service: id, label: `${label} · ${instance.name}` });
      }
      continue;
    }
    if (services.states[id]?.configured === true || granted[id] !== undefined)
      rows.push({ key: id, service: id, label });
  }
  return SERVICE_FAMILIES.map((family) => ({
    family,
    rows: rows.filter((row) => SERVICES[row.service].family === family),
  })).filter((group) => group.rows.length > 0);
}
