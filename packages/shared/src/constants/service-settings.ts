// SPDX-License-Identifier: AGPL-3.0-or-later
// Champs de configuration des services (`AdminSettingsController::FIELDS`,
// `SERVICE_LABELS`, `HealthService::isConfigured` et `TOGGLEABLE_SERVICES`
// d'origine). Source unique : le serveur valide et stocke, le front affiche.

import type { ServiceId } from './services';

/** Champs d'identification d'un service, stockés dans `service_instance`. */
export const SERVICE_FIELD_KEYS = ['url', 'apiKey', 'user', 'password'] as const;
export type ServiceFieldKey = (typeof SERVICE_FIELD_KEYS)[number];

/** Champs secrets : jamais renvoyés au navigateur, une saisie vide vaut « inchangé ». */
export const SECRET_FIELD_KEYS = ['apiKey', 'password'] as const satisfies ServiceFieldKey[];
export type SecretFieldKey = (typeof SECRET_FIELD_KEYS)[number];

export function isSecretField(key: ServiceFieldKey): key is SecretFieldKey {
  return (SECRET_FIELD_KEYS as readonly string[]).includes(key);
}

export interface ServiceFieldSpec {
  key: ServiceFieldKey;
  /** Clé i18n du libellé. */
  labelKey: string;
  placeholder?: string;
  /**
   * Effaçable explicitement (bouton « Effacer ») : identifiants laissés vides
   * derrière un proxy qui authentifie à la place du service (issue #10).
   */
  clearable?: boolean;
}

export interface ServiceSettingsSpec {
  /** Nom affiché (marque, non traduit). */
  label: string;
  fields: readonly ServiceFieldSpec[];
  /** Champs exigés pour que le service soit « configuré ». */
  required: readonly ServiceFieldKey[];
  /** Interrupteur « Activé » propre au service (Radarr/Sonarr : par instance). */
  toggleable: boolean;
  /** Bouton « Tester » (Gluetun n'a pas de sonde dans l'original). */
  testable: boolean;
  /**
   * Options propres au service, en cases à cocher (stockées dans `options`) :
   * `allowSelfSigned` accepte un certificat TLS sans le vérifier (TrueNAS),
   * décochée par défaut ; `requests` affiche les demandes de livres
   * (BookOrbit, #576), cochée par défaut.
   */
  options?: readonly ServiceOptionKey[];
  /**
   * Service sans URL ni identifiant (Audible, #459) : désactivé tant que
   * l'interrupteur « Activé » n'a pas été enregistré, « connecté » une fois activé.
   */
  keyless?: boolean;
}

export const SERVICE_OPTION_KEYS = ['allowSelfSigned', 'requests'] as const;
export type ServiceOptionKey = (typeof SERVICE_OPTION_KEYS)[number];

const URL = (placeholder?: string): ServiceFieldSpec => ({
  key: 'url',
  labelKey: 'admin.field.url',
  ...(placeholder === undefined ? {} : { placeholder }),
});
const API_KEY = (placeholder?: string): ServiceFieldSpec => ({
  key: 'apiKey',
  labelKey: 'admin.field.api_key',
  ...(placeholder === undefined ? {} : { placeholder }),
});
const USER: ServiceFieldSpec = { key: 'user', labelKey: 'admin.field.username', clearable: true };
const PASSWORD: ServiceFieldSpec = {
  key: 'password',
  labelKey: 'admin.field.password',
  clearable: true,
};

export const SERVICE_SETTINGS = {
  tmdb: {
    label: 'TMDb',
    fields: [{ key: 'apiKey', labelKey: 'admin.field.tmdb.api_key', placeholder: '7a2f4…' }],
    required: ['apiKey'],
    toggleable: true,
    testable: true,
  },
  radarr: {
    label: 'Radarr',
    fields: [URL('http://host.docker.internal:7878'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: false,
    testable: true,
  },
  sonarr: {
    label: 'Sonarr',
    fields: [URL('http://host.docker.internal:8989'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: false,
    testable: true,
  },
  lidarr: {
    label: 'Lidarr',
    fields: [URL('http://host.docker.internal:8686'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: false,
    testable: true,
  },
  chaptarr: {
    label: 'Chaptarr',
    fields: [URL('http://host.docker.internal:8789'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  prowlarr: {
    label: 'Prowlarr',
    fields: [URL('http://host.docker.internal:9696'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  seerr: {
    label: 'Seerr',
    fields: [URL('http://host.docker.internal:5055'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  qbittorrent: {
    label: 'qBittorrent',
    fields: [URL('http://host.docker.internal:8080'), USER, PASSWORD],
    required: ['url'],
    toggleable: true,
    testable: true,
  },
  deluge: {
    label: 'Deluge',
    fields: [URL('http://host.docker.internal:8112'), PASSWORD],
    required: ['url'],
    toggleable: true,
    testable: true,
  },
  transmission: {
    label: 'Transmission',
    fields: [URL('http://host.docker.internal:9091'), USER, PASSWORD],
    required: ['url'],
    toggleable: true,
    testable: true,
  },
  sabnzbd: {
    label: 'SABnzbd',
    fields: [URL('http://host.docker.internal:8080'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  nzbget: {
    label: 'NZBGet',
    fields: [URL('http://host.docker.internal:6789'), USER, PASSWORD],
    required: ['url'],
    toggleable: true,
    testable: true,
  },
  gluetun: {
    label: 'Gluetun',
    fields: [URL(), { key: 'apiKey', labelKey: 'admin.field.api_key_if_protected' }],
    required: ['url'],
    toggleable: false,
    testable: false,
  },
  tautulli: {
    label: 'Tautulli',
    fields: [URL('http://host.docker.internal:8181'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  tracearr: {
    label: 'Tracearr',
    fields: [URL('http://host.docker.internal:3000'), API_KEY('trr_pub_…')],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  emby: {
    label: 'Emby',
    fields: [URL('http://host.docker.internal:8096'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  jellyfin: {
    label: 'Jellyfin',
    fields: [URL('http://host.docker.internal:8096'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  plex: {
    label: 'Plex',
    fields: [
      URL('http://host.docker.internal:32400'),
      { key: 'apiKey', labelKey: 'admin.field.plex.token' },
    ],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  bazarr: {
    label: 'Bazarr',
    fields: [URL('http://host.docker.internal:6767'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  // BookOrbit (#507) : clé `bok_…` en lecture seule recommandée (`X-Api-Key`) ;
  // demandes de livres (#509) désactivables (#576).
  bookorbit: {
    label: 'BookOrbit',
    fields: [URL('http://host.docker.internal:3000'), API_KEY('bok_…')],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
    options: ['requests'],
  },
  // Audiobookshelf (#616) : clé d'API (2.26 et après) en `Authorization: Bearer`,
  // d'un utilisateur sans droit d'écriture ni d'administration recommandée.
  audiobookshelf: {
    label: 'Audiobookshelf',
    fields: [URL('http://host.docker.internal:13378'), API_KEY('eyJ…')],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  truenas: {
    label: 'TrueNAS',
    fields: [
      URL('https://truenas.local'),
      API_KEY('1-…'),
      { key: 'user', labelKey: 'admin.field.truenas.user', clearable: true },
    ],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
    options: ['allowSelfSigned'],
  },
  // Glances (ticket #398) : mot de passe facultatif (`glances -w --password`),
  // utilisateur `glances` par défaut.
  glances: {
    label: 'Glances',
    fields: [
      URL('http://192.168.1.10:61208'),
      { key: 'user', labelKey: 'admin.field.glances.user', clearable: true },
      PASSWORD,
    ],
    required: ['url'],
    toggleable: true,
    testable: true,
  },
  // gpu-dashboard (Vikunja #308) : clé d'API de `GPU_DASHBOARD_API_KEY`.
  gpu: {
    label: 'gpu-dashboard',
    fields: [URL('http://192.168.1.10:7090'), API_KEY()],
    required: ['url', 'apiKey'],
    toggleable: true,
    testable: true,
  },
  // Audible (#459) : catalogue public, ni URL ni clé ; marché par défaut et
  // intervalle du relevé dans les réglages propres au service (`audible`).
  audible: {
    label: 'Audible',
    fields: [],
    required: [],
    toggleable: true,
    testable: true,
    keyless: true,
  },
} as const satisfies Record<ServiceId, ServiceSettingsSpec>;

/** Service sans URL ni identifiant (`ServiceSettingsSpec.keyless`). */
export function isKeylessService(id: ServiceId): boolean {
  const spec: ServiceSettingsSpec = SERVICE_SETTINGS[id];
  return spec.keyless === true;
}

/** Services à instances multiples (Radarr, Sonarr, Lidarr) : gérés par `/api/admin/instances`. */
export const INSTANCE_TYPES = ['radarr', 'sonarr', 'lidarr'] as const;
export type InstanceType = (typeof INSTANCE_TYPES)[number];

export function isInstanceType(value: unknown): value is InstanceType {
  return typeof value === 'string' && (INSTANCE_TYPES as readonly string[]).includes(value);
}

/** Services à configuration unique (une ligne `service_instance` chacun). */
export type FlatServiceId = Exclude<ServiceId, InstanceType>;

/** Regroupement de la section « Services externes » des paramètres. */
export const SETTINGS_SERVICE_GROUPS = [
  {
    labelKey: 'admin.services.group.media',
    ids: [
      'tmdb',
      'radarr',
      'sonarr',
      'lidarr',
      'chaptarr',
      'audible',
      'bookorbit',
      'audiobookshelf',
    ],
  },
  { labelKey: 'admin.services.group.indexers', ids: ['prowlarr', 'seerr'] },
  {
    labelKey: 'admin.services.group.downloads',
    ids: ['qbittorrent', 'deluge', 'transmission', 'sabnzbd', 'nzbget', 'gluetun'],
  },
  {
    labelKey: 'admin.services.group.monitoring',
    ids: ['tautulli', 'tracearr', 'emby', 'jellyfin', 'plex', 'bazarr'],
  },
  { labelKey: 'admin.services.group.infrastructure', ids: ['truenas', 'glances', 'gpu'] },
] as const satisfies readonly { labelKey: string; ids: readonly ServiceId[] }[];

/**
 * Pages internes sans service propre, masquables du menu comme les services
 * (`INTERNAL_FEATURES` d'origine).
 */
export const INTERNAL_FEATURES = ['calendar'] as const;
export type InternalFeature = (typeof INTERNAL_FEATURES)[number];

/** Catégories du diagnostic de « Tester la connexion » (`HealthService::diagnose`). */
export const DIAGNOSIS_CATEGORIES = [
  'ok',
  'unconfigured',
  'network',
  'auth',
  'forbidden',
  'not_found',
  'server_error',
  'host_whitelist',
  'unknown',
] as const;
export type DiagnosisCategory = (typeof DIAGNOSIS_CATEGORIES)[number];

/**
 * Avertissements de « Tester la connexion » quand la connexion réussit
 * (`admin.test.warning.*`) : clé BookOrbit en écriture, ou administrateur
 * (#507) ; clé Audiobookshelf d'un utilisateur qui peut modifier, supprimer
 * ou envoyer des livres, ou d'un administrateur (#616). Hubarr ne fait que
 * lire ces services (hors demandes et import de BookOrbit).
 */
export const SERVICE_TEST_WARNINGS = [
  'key_write',
  'key_admin',
  'audiobookshelf_write',
  'audiobookshelf_admin',
] as const;
export type ServiceTestWarning = (typeof SERVICE_TEST_WARNINGS)[number];
