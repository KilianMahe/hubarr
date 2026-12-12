// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages d'index des services (URL de l'original) et règles d'accès côté
// client, d'après l'état des services du bootstrap. Le serveur reste
// l'autorité (`plugins/service-guard.ts`) ; pour un compte non admin, le
// bootstrap ne présente comme configurés que les services qu'il peut lire.

import {
  SERVICE_SETTINGS,
  isInstanceType,
  type BootstrapServices,
  type InstanceType,
  type ServiceId,
} from '@hubarr/shared';
import type { RouteLocationRaw } from 'vue-router';

export interface ServicePage {
  /** Nom de la route Vue de l'index du service. */
  route: string;
  /** Clé i18n du libellé dans le tiroir ; à défaut, le nom du service. */
  labelKey?: string;
}

/** Services qui ont des pages (Gluetun n'en a pas : widget seulement). */
export const SERVICE_PAGES: Partial<Record<ServiceId, ServicePage>> = {
  tmdb: { route: 'tmdb', labelKey: 'sidebar.nav.discovery' },
  radarr: { route: 'radarr' },
  sonarr: { route: 'sonarr' },
  lidarr: { route: 'lidarr', labelKey: 'sidebar.nav.music' },
  chaptarr: { route: 'chaptarr', labelKey: 'sidebar.nav.books' },
  prowlarr: { route: 'prowlarr' },
  bazarr: { route: 'bazarr', labelKey: 'sidebar.nav.bazarr' },
  qbittorrent: { route: 'qbittorrent', labelKey: 'sidebar.nav.qbittorrent' },
  deluge: { route: 'deluge', labelKey: 'sidebar.nav.deluge' },
  transmission: { route: 'transmission', labelKey: 'sidebar.nav.transmission' },
  sabnzbd: { route: 'usenet' },
  nzbget: { route: 'usenet' },
  tautulli: { route: 'tautulli' },
  tracearr: { route: 'tracearr' },
  emby: { route: 'emby' },
  jellyfin: { route: 'jellyfin' },
  plex: { route: 'plex' },
  seerr: { route: 'seerr', labelKey: 'sidebar.nav.jellyseerr' },
  truenas: { route: 'truenas' },
  glances: { route: 'glances' },
  audible: { route: 'audible' },
};

export function serviceLabel(id: ServiceId): string {
  return SERVICE_SETTINGS[id].label;
}

export function isConfigured(services: BootstrapServices, id: ServiceId): boolean {
  return services.states[id]?.configured === true;
}

export function isVisibleInSidebar(services: BootstrapServices, id: string): boolean {
  return services.sidebar[id] !== false;
}

/** Instances d'un service (Lidarr absent des réponses antérieures : liste vide). */
export function instancesOf(services: BootstrapServices, type: InstanceType) {
  return services.instances[type] ?? [];
}

/** Instance par défaut active (`getDefault`), ou `null`. */
export function defaultInstance(services: BootstrapServices, type: InstanceType) {
  const enabled = instancesOf(services, type).filter((row) => row.enabled);
  return enabled.find((row) => row.isDefault) ?? enabled[0] ?? null;
}

/** Lien vers l'index d'un service (instance par défaut pour Radarr/Sonarr/Lidarr). */
export function serviceIndexLocation(
  services: BootstrapServices,
  id: ServiceId,
  slug?: string,
): RouteLocationRaw | null {
  const page = SERVICE_PAGES[id];
  if (page === undefined) return null;
  if (isInstanceType(id)) {
    const target = slug ?? defaultInstance(services, id)?.slug;
    return target === undefined ? null : { name: page.route, params: { slug: target } };
  }
  if (id === 'sabnzbd' || id === 'nzbget') return { name: 'usenet', params: { client: id } };
  return { name: page.route };
}
