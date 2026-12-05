// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration des comptes (`/api/admin/users`) et lignes de l'éditeur de
// droits : une par service configuré, une par instance pour Radarr/Sonarr,
// regroupées par famille comme le tiroir.

import {
  arrOkSchema,
  isInstanceType,
  managedUserSchema,
  mediaAuthSettingsSchema,
  mediaCandidatesResponseSchema,
  mediaImportResponseSchema,
  mediaServerUsersResponseSchema,
  oidcRequestsResponseSchema,
  oidcSettingsSchema,
  permissionKey,
  plexAuthSettingsSchema,
  plexCandidatesResponseSchema,
  plexImportResponseSchema,
  seerrLinksResponseSchema,
  SERVICE_FAMILIES,
  SERVICE_IDS,
  SERVICE_SETTINGS,
  SERVICES,
  tracearrAdminLinkSchema,
  userListResponseSchema,
  type BootstrapServices,
  type MediaAuthService,
  type MediaAuthSettings,
  type MediaImportRequest,
  type OidcApproveRequest,
  type OidcSettingsSave,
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
/** Identité Tracearr d'un compte, choisie par l'admin (PT-BLANC-01). */
export const tracearrLinkKey = (id: number) => ['admin', 'users', id, 'tracearr'] as const;
/** Utilisateurs d'Emby ou de Jellyfin proposés au lien d'un compte. */
export const mediaServerUsersKey = (service: 'emby' | 'jellyfin') =>
  ['admin', 'users', service] as const;

/** Utilisateurs d'Emby ou de Jellyfin importables (lot 29). */
export const mediaCandidatesKey = (service: MediaAuthService) =>
  ['admin', 'users', service, 'import'] as const;
/** Authentification unique (lot 40) : réglage et demandes en attente. */
export const OIDC_SETTINGS_KEY = ['admin', 'users', 'oidc-settings'] as const;
export const OIDC_REQUESTS_KEY = ['admin', 'users', 'oidc-requests'] as const;

/** Réglage de la connexion avec Emby ou Jellyfin. */
export const mediaAuthKey = (service: MediaAuthService) =>
  ['admin', 'users', `${service}-settings`] as const;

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
  tracearrLink: (id: number, signal?: AbortSignal) =>
    api.get(`/api/admin/users/${id}/tracearr`, tracearrAdminLinkSchema, signal),
  setTracearrLink: (id: number, key: string | null) =>
    api.post(`/api/admin/users/${id}/tracearr`, { key }, tracearrAdminLinkSchema),
  seerrLinks: (signal?: AbortSignal) =>
    api.get('/api/admin/users/seerr', seerrLinksResponseSchema, signal),
  mediaCandidates: (service: MediaAuthService, signal?: AbortSignal) =>
    api.get(`/api/admin/users/${service}/import`, mediaCandidatesResponseSchema, signal),
  mediaImport: (service: MediaAuthService, body: MediaImportRequest) =>
    api.post(`/api/admin/users/${service}/import`, body, mediaImportResponseSchema),
  mediaSettings: (service: MediaAuthService, signal?: AbortSignal) =>
    api.get(`/api/admin/users/${service}/settings`, mediaAuthSettingsSchema, signal),
  saveMediaSettings: (service: MediaAuthService, body: MediaAuthSettings) =>
    api.post(`/api/admin/users/${service}/settings`, body, mediaAuthSettingsSchema),
  /** Utilisateurs d'Emby (lot 8.2) ou de Jellyfin (lot 28) proposés au lien d'un compte. */
  mediaServerUsers: (service: 'emby' | 'jellyfin', signal?: AbortSignal) =>
    api.get(`/api/admin/users/${service}`, mediaServerUsersResponseSchema, signal),
  oidcSettings: (signal?: AbortSignal) =>
    api.get('/api/admin/users/oidc/settings', oidcSettingsSchema, signal),
  saveOidcSettings: (body: OidcSettingsSave) =>
    api.post('/api/admin/users/oidc/settings', body, oidcSettingsSchema),
  oidcRequests: (signal?: AbortSignal) =>
    api.get('/api/admin/users/oidc/requests', oidcRequestsResponseSchema, signal),
  approveOidcRequest: (id: number, body: OidcApproveRequest) =>
    api.post(`/api/admin/users/oidc/requests/${id}/approve`, body, managedUserSchema),
  refuseOidcRequest: (id: number) =>
    api.post(`/api/admin/users/oidc/requests/${id}/refuse`, {}, arrOkSchema),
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
    if (isInstanceType(id)) {
      for (const instance of services.instances[id] ?? []) {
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
