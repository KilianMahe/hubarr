// SPDX-License-Identifier: AGPL-3.0-or-later
// Accès à la table clé-valeur `setting` (`SettingRepository` d'origine). Les
// valeurs sont stockées en JSON ; leur forme est validée par l'appelant.

import { eq } from 'drizzle-orm';
import type { Db, DbExecutor } from '../../db/client';
import { settings } from '../../db/schema';

/** Clés connues. Les autres préférences d'affichage et la mise en page arrivent en P1.5. */
export const SETTING_KEYS = {
  /** `true` une fois l'assistant terminé (`setup_completed` d'origine). */
  setupCompleted: 'setup_completed',
  /** Langue de l'interface (`en` ou `fr`). */
  displayLanguage: 'display_language',
  /** Notifications (`modules/notifications`) : adresse publique ; jamais exporté. */
  notifications: 'notifications',
  /** Monitoring des services (`modules/monitoring`) : intervalle, seuil, GitHub. */
  monitoring: 'monitoring',
  /** Téléchargements bloqués (`modules/stalled`) : seuil, action automatique. */
  stalled: 'stalled',
  /** Suggestions de nettoyage (`modules/cleanup`) : règles et exclusions. */
  cleanup: 'cleanup',
  /** Fichiers orphelins (`modules/orphans`) : correspondances de chemins et exclusions. */
  orphans: 'orphans',
  /** Langues automatiques de Plex (`modules/plex-languages`) : réglages. */
  plexLanguages: 'plex_languages',
  /** Langues automatiques de Plex : dernières propagations. */
  plexLanguagesHistory: 'plex_languages_history',
  /** Alertes de lecture (`modules/playback-alerts`) : règles et seuils. */
  playbackAlerts: 'playback_alerts',
  /** Seuils des alertes TrueNAS (`modules/truenas`). */
  truenas: 'truenas',
  /** Seuils des alertes de l'hôte et interfaces masquées (`modules/host`). */
  host: 'host',
  /** Page Glances (`modules/glances`) : nom affiché, interfaces masquées. */
  glances: 'glances',
  /** Seuil des alertes des cartes graphiques (`modules/gpu`). */
  gpu: 'gpu',
  /** Service Audible (`modules/audible`, #459) : marché par défaut, intervalle du relevé. */
  audible: 'audible',
  /** Chaîne « Livres audio » (`modules/audiobooks`, #510) : tag Prowlarr, client, catégories, langues. */
  audiobooks: 'audiobooks',
  /** Connexion avec Plex (`modules/plex-auth`). */
  plexAuth: 'plex_auth',
  /** Identifiant client de Hubarr auprès de plex.tv, tiré une fois. */
  plexClientId: 'plex_client_id',
  /** Connexion avec Emby et Jellyfin (`modules/media-auth`). */
  embyAuth: 'emby_auth',
  jellyfinAuth: 'jellyfin_auth',
  /** Identifiant d'appareil de Hubarr auprès d'Emby et de Jellyfin, tiré une fois. */
  mediaDeviceId: 'media_device_id',
  /** Authentification unique OpenID Connect (`modules/oidc`) : secret du client compris ; jamais exporté. */
  oidc: 'oidc',
  /** Journal d'activité (`modules/audit`) : rétention. */
  audit: 'audit',
  /** Clés VAPID du web push (`modules/notifications/web-push`), tirées une fois ; jamais exporté. */
  webPushVapid: 'web_push_vapid',
  /** Dernière demande Seerr vue par le sondeur des notifications (`modules/seerr-watch`) ; jamais exporté. */
  seerrRequestsSeen: 'seerr_requests_seen',
  /** Demandes BookOrbit déjà vues par le sondeur des notifications (`modules/bookorbit/requests-watcher`) ; jamais exporté. */
  bookorbitRequestsSeen: 'bookorbit_requests_seen',
  /** État connu des téléchargements, pour leur fin (`modules/downloads-done`) ; jamais exporté. */
  downloadsCompleted: 'downloads_completed',
  /** Dernier événement vu de l'historique de chaque *arr, pour les imports (`modules/media-imports`) ; jamais exporté. */
  mediaImportsSeen: 'media_imports_seen',
  /** Alertes TrueNAS et pools dégradés déjà notifiés (`modules/truenas`) ; jamais exporté. */
  truenasNotified: 'truenas_notified',
  /**
   * API d'effacement des erreurs ZFS (`modules/truenas`, #456) : adresse et
   * token ; jamais exporté.
   */
  truenasClearApi: 'truenas_clear_api',
  /**
   * Veille des releases GitHub (`modules/github-releases`, Vikunja #287) : dépôts
   * suivis, dernière release vue et jeton GitHub ; jamais exporté.
   */
  githubReleases: 'github_releases',
} as const;

/** Clés construites : visibilité dans le menu, mise en page du dashboard (P1.5). */
export type DynamicSettingKey =
  | `sidebar_hide_${string}`
  | `dashboard_${string}`
  | `display_${string}`
  /** Réglages et dernier passage d'une tâche planifiée (`modules/tasks`). */
  | `task_${string}`;
export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS] | DynamicSettingKey;

/** Clé de masquage d'un service ou d'une page interne dans le menu latéral. */
export function sidebarHideKey(id: string): `sidebar_hide_${string}` {
  return `sidebar_hide_${id}`;
}

/** Valeur brute d'un réglage, `undefined` s'il est absent. */
export function getSetting(db: DbExecutor, key: SettingKey): unknown {
  return db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).get()
    ?.value;
}

/** Supprime un réglage : la lecture suivante retombe sur la valeur par défaut. */
export function deleteSetting(db: DbExecutor, key: SettingKey): void {
  db.delete(settings).where(eq(settings.key, key)).run();
}

/** Tous les réglages (export, P1.6). */
export function listSettings(db: Db): { key: string; value: unknown }[] {
  return db.select({ key: settings.key, value: settings.value }).from(settings).all();
}

export function setSetting(db: DbExecutor, key: SettingKey, value: unknown): void {
  db.insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } })
    .run();
}
