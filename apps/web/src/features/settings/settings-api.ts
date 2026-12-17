// SPDX-License-Identifier: AGPL-3.0-or-later
// Accès aux routes des paramètres et clés de cache TanStack Query partagées par
// les sections de la page.

import {
  INSTANCE_TYPES,
  SERVICE_SETTINGS,
  audiobookPathCheckResponseSchema,
  audiobookSettingsOptionsSchema,
  instanceListResponseSchema,
  instanceTestResponseSchema,
  serviceTestResponseSchema,
  settingsResponseSchema,
  type AudiobookPathCheckRequest,
  type BootstrapServices,
  type FlatServiceId,
  type InstanceCreateRequest,
  type InstanceListResponse,
  type InstanceType,
  type InstanceUpdateRequest,
  type ServiceTestRequest,
  type SettingsResponse,
  type SettingsSaveRequest,
} from '@hubarr/shared';
import type { QueryClient } from '@tanstack/vue-query';
import { api } from '../../app/api/client';

export const SETTINGS_KEY = ['admin', 'settings'] as const;

export const fetchSettings = (signal?: AbortSignal) =>
  api.get('/api/admin/settings', settingsResponseSchema, signal);

export const saveSettings = (body: SettingsSaveRequest) =>
  api.post('/api/admin/settings', body, settingsResponseSchema);

/** Choix de la carte « Livres audio » (#510) : tags Prowlarr, clients et leurs catégories. */
export const AUDIOBOOK_OPTIONS_KEY = [...SETTINGS_KEY, 'audiobooks-options'] as const;
export const fetchAudiobookOptions = (signal?: AbortSignal) =>
  api.get('/api/admin/settings/audiobooks/options', audiobookSettingsOptionsSchema, signal);

/** « Tester l'accès » d'un chemin monté dans le conteneur (import dans BookOrbit, #511). */
export const checkAudiobookPath = (path: string) =>
  api.post(
    '/api/admin/settings/audiobooks/check-path',
    { path } satisfies AudiobookPathCheckRequest,
    audiobookPathCheckResponseSchema,
  );

export const testService = (service: string, body: ServiceTestRequest) =>
  api.post(
    `/api/admin/settings/test/${encodeURIComponent(service)}`,
    body,
    serviceTestResponseSchema,
  );

export const instanceActions = {
  add: (type: string, body: InstanceCreateRequest) =>
    api.post(`/api/admin/instances/${type}/add`, body, instanceListResponseSchema),
  edit: (id: number, body: InstanceUpdateRequest) =>
    api.post(`/api/admin/instances/${id}/edit`, body, instanceListResponseSchema),
  remove: (id: number) =>
    api.post(`/api/admin/instances/${id}/delete`, undefined, instanceListResponseSchema),
  menu: (id: number, visible: boolean) =>
    api.post(`/api/admin/instances/${id}/menu`, { visible }, instanceListResponseSchema),
  setDefault: (id: number) =>
    api.post(`/api/admin/instances/${id}/set-default`, undefined, instanceListResponseSchema),
  toggle: (id: number) =>
    api.post(`/api/admin/instances/${id}/toggle-enabled`, undefined, instanceListResponseSchema),
  test: (id: number) =>
    api.post(`/api/admin/instances/${id}/test`, undefined, instanceTestResponseSchema),
};

/** Range la liste d'instances renvoyée par une mutation dans le cache de la page. */
export function storeInstances(queryClient: QueryClient, list: InstanceListResponse): void {
  queryClient.setQueryData<SettingsResponse>(SETTINGS_KEY, (current) =>
    current === undefined
      ? current
      : { ...current, instances: { ...current.instances, [list.type]: list.instances } },
  );
}

/** État des services du shell (tiroir, gardes) déduit de la page des paramètres. */
export function servicesFromSettings(settings: SettingsResponse): BootstrapServices {
  const states: BootstrapServices['states'] = {};
  for (const [id, state] of Object.entries(settings.services)) {
    states[id] = {
      configured: state.configured,
      disabled: SERVICE_SETTINGS[id as FlatServiceId].toggleable && !state.enabled,
    };
  }
  for (const type of INSTANCE_TYPES) {
    states[type] = {
      configured: settings.instances[type].some((row) => row.enabled),
      disabled: false,
    };
  }
  const instances = (type: InstanceType) =>
    settings.instances[type].map(({ slug, name, enabled, isDefault, color, inMenu }) => ({
      slug,
      name,
      enabled,
      isDefault,
      color: color ?? null,
      inMenu: inMenu !== false,
    }));
  // Services à instances : dans le menu dès qu'une instance y est (réglage par instance).
  const inMenu = (type: InstanceType) =>
    settings.instances[type].length === 0 ||
    settings.instances[type].some((row) => row.inMenu !== false);
  return {
    states,
    instances: {
      radarr: instances('radarr'),
      sonarr: instances('sonarr'),
      lidarr: instances('lidarr'),
    },
    sidebar: {
      ...settings.sidebar,
      radarr: inMenu('radarr'),
      sonarr: inMenu('sonarr'),
      lidarr: inMenu('lidarr'),
    },
  };
}
