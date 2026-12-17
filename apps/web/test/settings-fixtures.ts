// SPDX-License-Identifier: AGPL-3.0-or-later
// Page des paramètres : réponse de l'API, instance, santé des services,
// montage et saisie, partagés par les fichiers de test des paramètres.

import {
  DASHBOARD_SECTIONS,
  DEFAULT_AUDIBLE_SETTINGS,
  DEFAULT_AUDIOBOOK_SETTINGS,
  SERVICE_IDS,
  defaultDisplayValues,
  isInstanceType,
  type FlatServiceId,
  type FlatServiceState,
  type ServiceInstance,
  type ServicesHealthResponse,
  type SettingsResponse,
} from '@hubarr/shared';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

const EMPTY: FlatServiceState = {
  saved: false,
  configured: false,
  enabled: true,
  url: '',
  user: '',
  hasApiKey: false,
  hasPassword: false,
};

export function instance(overrides: Partial<ServiceInstance> = {}): ServiceInstance {
  return {
    id: 1,
    type: 'radarr',
    slug: 'radarr',
    name: 'Radarr',
    url: 'http://radarr:7878',
    hasApiKey: true,
    enabled: true,
    isDefault: true,
    position: 0,
    defaultQualityProfileId: null,
    ...overrides,
  };
}

export function settingsOf(
  services: Partial<Record<FlatServiceId, Partial<FlatServiceState>>> = {},
  instances: Partial<SettingsResponse['instances']> = {},
): SettingsResponse {
  const all = Object.fromEntries(
    SERVICE_IDS.filter((id) => !isInstanceType(id)).map((id) => [
      id,
      { ...EMPTY, ...services[id] },
    ]),
  ) as SettingsResponse['services'];
  return {
    services: all,
    instances: { radarr: [], sonarr: [], lidarr: [], ...instances },
    sidebar: Object.fromEntries([...SERVICE_IDS, 'calendar'].map((id) => [id, true])),
    display: { ...defaultDisplayValues(), display_timezone: '' },
    systemTimezone: 'Europe/Paris',
    timezones: ['Europe/Paris', 'UTC'],
    dashboard: DASHBOARD_SECTIONS.map((key) => ({ key, visible: true })),
    backup: { exportable: 0, skipped: 0 },
    audible: { ...DEFAULT_AUDIBLE_SETTINGS },
    audiobooks: { ...DEFAULT_AUDIOBOOK_SETTINGS, categories: [3030], languages: [] },
  };
}

export const HEALTH: ServicesHealthResponse = {
  services: { prowlarr: true, tmdb: null, radarr: false },
  instances: { radarr: [{ slug: 'radarr', name: 'Radarr', state: false }], sonarr: [] },
  ok: 1,
  total: 2,
  timestamp: '2026-11-18T12:00:00Z',
};

export function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('élément absent');
  return value;
}

export function type(value: string, input: HTMLInputElement): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

/** Laisse passer la pause de l'enregistrement immédiat d'Affichage, puis l'envoi. */
export async function afterSaveDelay(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 450));
  await settle();
}

export async function open(
  settings: SettingsResponse,
  routes: Parameters<typeof fakeFetch>[0] = {},
  hash = '',
) {
  const fake = fakeFetch({
    'GET /api/admin/settings': () => ({ body: settings }),
    'GET /api/health/services': () => ({ body: HEALTH }),
    ...routes,
  });
  const mounted = await mountApp(`/admin/settings${hash}`, bootstrapOf({ user: ADMIN }));
  await settle();
  return { ...mounted, fake };
}
