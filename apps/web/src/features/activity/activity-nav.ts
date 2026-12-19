// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglets de la page « Activité » unique (refonte Cinéma, lot 9 Activité) :
// les onglets communs (Résumé, En cours, Statistiques, Historique) fusionnent
// les sources que le compte peut lire ; les onglets propres à une
// application n'apparaissent que si elle est là : « Mon Plex » / « Mon Emby »
// / « Mon Jellyfin » (suivi de lecture du compte, #490 ; seuls onglets d'un
// compte au niveau `personal`, qui n'a alors aucun accès à Tracearr ni à
// Tautulli, #418) puis « Mon BookOrbit » (statistiques de lecture du compte,
// lues avec sa clé BookOrbit personnelle, #527 ; la page s'affiche aussi avec
// cet onglet seul) et « Mon Audiobookshelf » (statistiques d'écoute, clé
// Audiobookshelf personnelle, #619), juste après « En cours » ; « Utilisateurs » (fiches
// Tracearr et suivi de tous les utilisateurs d'un serveur média, réservés au
// droit d'écriture sur la source, #418), « Comparaison » (Tracearr),
// « Tautulli » (statistiques détaillées et bibliothèques).
// Sans historique (Emby ou
// Jellyfin seuls), ni résumé, ni statistiques, ni historique : `/activite`
// ouvre les lectures en cours. En haut sur grand écran, en segmenté sous le
// titre sur mobile ; un compte qui n'a qu'un onglet n'en voit aucun.

import type { BootstrapServices, ServiceId } from '@hubarr/shared';
import type { RouteTabsContext, RouteTab } from '../../app/navigation';
import { isConfigured } from '../../app/services';
import type { MediaServerId } from './activity-api';

export const MEDIA_SERVERS: readonly MediaServerId[] = ['plex', 'emby', 'jellyfin'];

export const ACTIVITY_SECTIONS = [
  'summary',
  'now',
  'mine-plex',
  'mine-emby',
  'mine-jellyfin',
  'mine-bookorbit',
  'mine-audiobookshelf',
  'stats',
  'history',
  'users',
  'compare',
  'tautulli',
] as const;
export type ActivitySection = (typeof ACTIVITY_SECTIONS)[number];

/** Onglets communs, qui fusionnent les sources (filtre par serveur ; pas dans l'ordre des onglets). */
export const MERGED_SECTIONS: readonly ActivitySection[] = ['summary', 'now', 'stats', 'history'];

export const ACTIVITY_ROUTES: Record<ActivitySection, { name: string; path: string }> = {
  summary: { name: 'activity', path: 'activite' },
  now: { name: 'activity-now', path: 'activite/en-cours' },
  stats: { name: 'activity-stats', path: 'activite/statistiques' },
  history: { name: 'activity-history', path: 'activite/historique' },
  'mine-plex': { name: 'activity-mine-plex', path: 'activite/mon-plex' },
  'mine-emby': { name: 'activity-mine-emby', path: 'activite/mon-emby' },
  'mine-jellyfin': { name: 'activity-mine-jellyfin', path: 'activite/mon-jellyfin' },
  users: { name: 'activity-users', path: 'activite/utilisateurs' },
  compare: { name: 'activity-compare', path: 'activite/comparaison' },
  tautulli: { name: 'activity-tautulli', path: 'activite/tautulli' },
  'mine-bookorbit': { name: 'activity-mine-bookorbit', path: 'activite/mon-bookorbit' },
  'mine-audiobookshelf': {
    name: 'activity-mine-audiobookshelf',
    path: 'activite/mon-audiobookshelf',
  },
};

/** Fiche d'un utilisateur Tracearr, sous l'onglet « Utilisateurs ». */
export const TRACEARR_USER_ROUTE = {
  name: 'activity-tracearr-user',
  path: 'activite/utilisateurs/tracearr/:key',
};
/** Suivi de lecture d'un utilisateur de Plex, d'Emby ou de Jellyfin (admins). */
export const SERVER_USER_ROUTE = {
  name: 'activity-server-user',
  path: 'activite/utilisateurs/:service(plex|emby|jellyfin)/:user',
};

/** Toutes les routes de la page (entrée « Activité » du menu active). */
export const ACTIVITY_ROUTE_NAMES: ReadonlySet<string> = new Set([
  ...ACTIVITY_SECTIONS.map((section) => ACTIVITY_ROUTES[section].name),
  TRACEARR_USER_ROUTE.name,
  SERVER_USER_ROUTE.name,
]);

/** Sources d'activité. */
export const ACTIVITY_SOURCE_IDS: readonly ServiceId[] = [
  'tracearr',
  'tautulli',
  'plex',
  'emby',
  'jellyfin',
];
const HISTORY_SOURCES: readonly ServiceId[] = ['tracearr', 'tautulli', 'plex'];

/**
 * « Mon BookOrbit » (#527) : BookOrbit configuré et actif, niveau `personal`
 * au moins et clé personnelle enregistrée dans le Profil (calculé par le serveur).
 */
export const myBookorbitVisible = (services: BootstrapServices) => services.myBookorbit === true;

/** « Mon Audiobookshelf » (#619) : même règle, avec la clé Audiobookshelf personnelle. */
export const myAudiobookshelfVisible = (services: BootstrapServices) =>
  services.myAudiobookshelf === true;

/** Ce que le compte peut voir. */
export type ActivityViewer = Pick<RouteTabsContext, 'services' | 'isAdmin' | 'can'>;

const readable = (viewer: ActivityViewer, id: ServiceId) =>
  isConfigured(viewer.services, id) && viewer.can(id, null, 'read');

/** Fiches utilisateur de Tracearr : droit d'écriture sur Tracearr (#418). */
export const tracearrUsersVisible = (viewer: ActivityViewer) =>
  isConfigured(viewer.services, 'tracearr') && viewer.can('tracearr', null, 'write');

/** Serveurs média dont le compte voit le suivi de tous les utilisateurs : écriture (#418). */
export const serverUsersVisible = (viewer: ActivityViewer): MediaServerId[] =>
  MEDIA_SERVERS.filter((id) => isConfigured(viewer.services, id) && viewer.can(id, null, 'write'));

/** Onglet visible par ce compte. */
export function sectionVisible(section: ActivitySection, viewer: ActivityViewer): boolean {
  switch (section) {
    case 'summary':
    case 'stats':
    case 'history':
      return HISTORY_SOURCES.some((id) => readable(viewer, id));
    case 'now':
      return ACTIVITY_SOURCE_IDS.some((id) => readable(viewer, id));
    case 'mine-plex':
    case 'mine-emby':
    case 'mine-jellyfin': {
      // Suivi du compte : niveau `personal` au moins.
      const id = MEDIA_SERVERS.find((server) => section === `mine-${server}`) ?? 'plex';
      return isConfigured(viewer.services, id) && viewer.can(id, null, 'personal');
    }
    case 'users':
      return tracearrUsersVisible(viewer) || serverUsersVisible(viewer).length > 0;
    case 'compare':
      return readable(viewer, 'tracearr');
    case 'tautulli':
      return readable(viewer, 'tautulli');
    case 'mine-bookorbit':
      return myBookorbitVisible(viewer.services);
    case 'mine-audiobookshelf':
      return myAudiobookshelfVisible(viewer.services);
  }
}

export function activitySections(viewer: ActivityViewer): ActivitySection[] {
  return ACTIVITY_SECTIONS.filter((section) => sectionVisible(section, viewer));
}

/** Page « Activité » proposée : au moins un onglet. */
export function activityVisible(viewer: ActivityViewer): boolean {
  return activitySections(viewer).length > 0;
}

/**
 * Une source d'activité est configurée, ou « Mon BookOrbit » ou « Mon
 * Audiobookshelf » proposé (garde de la page).
 */
export function hasActivitySource(services: BootstrapServices): boolean {
  return (
    ACTIVITY_SOURCE_IDS.some((id) => isConfigured(services, id)) ||
    myBookorbitVisible(services) ||
    myAudiobookshelfVisible(services)
  );
}

/** Clé i18n du libellé d'un onglet. */
export function sectionLabelKey(section: ActivitySection): string {
  if (section === 'mine-bookorbit') return 'activity.nav.mine_bookorbit';
  if (section === 'mine-audiobookshelf') return 'activity.nav.mine_audiobookshelf';
  return section.startsWith('mine-')
    ? `media_server.nav.mine_${section.slice('mine-'.length)}`
    : `activity.nav.${section}`;
}

/** Onglet d'une route de la page (les fiches utilisateur relèvent de « Utilisateurs »). */
export function activitySectionOf(name: unknown): ActivitySection | null {
  if (name === TRACEARR_USER_ROUTE.name || name === SERVER_USER_ROUTE.name) return 'users';
  return ACTIVITY_SECTIONS.find((section) => ACTIVITY_ROUTES[section].name === name) ?? null;
}

/** Onglets de la page (mobile), chacun selon les droits du compte. */
export const ACTIVITY_TABS: RouteTab[] = ACTIVITY_SECTIONS.map((section) => ({
  labelKey: sectionLabelKey(section),
  icon: '',
  to: { name: ACTIVITY_ROUTES[section].name },
  testId: `activity-tab-${section}`,
  visible: (context) => sectionVisible(section, context),
  ...(section === 'users'
    ? {
        matches: (route) =>
          route.name === TRACEARR_USER_ROUTE.name || route.name === SERVER_USER_ROUTE.name,
      }
    : {}),
}));
