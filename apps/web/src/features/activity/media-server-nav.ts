// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglets des pages Plex et Emby (lots 8.2 et 26.2), sur le modèle de
// Tracearr : résumé, lectures en cours, statistiques, historique et, pour un
// admin, suivi de lecture de tous les utilisateurs (puis la page de l'un
// d'eux). Pilotés par capacités : un onglet sans données pour le serveur est
// masqué (Emby et Jellyfin n'ont pas d'historique sans greffon : ni résumé,
// ni statistiques, ni historique, et `/emby` ou `/jellyfin` ouvre les
// lectures en cours).
// « Mon Plex » / « Mon Emby » (lot 26.3) : suivi de lecture du compte
// connecté, seul onglet d'un compte au niveau `personal`.
// En haut sur grand écran, dans la barre basse sur mobile ; un compte qui
// n'a qu'un onglet n'a ni onglets ni barre.

import type { BottomNavContext, BottomNavItem } from '../../app/navigation';
import {
  msBarChart,
  msBookmark,
  msDashboard,
  msGroup,
  msHistory,
  msPlayCircle,
} from '../../components/symbols';
import { MEDIA_SERVER_CAPABILITIES, type MediaServerId } from './activity-api';

export const MEDIA_SERVER_SECTIONS = [
  'summary',
  'now',
  'mine',
  'stats',
  'history',
  'users',
] as const;
export type MediaServerSection = (typeof MEDIA_SERVER_SECTIONS)[number];

/** Onglets tirés de l'historique du serveur. */
const HISTORY_SECTIONS: readonly MediaServerSection[] = ['summary', 'stats', 'history'];

const ICONS: Record<MediaServerSection, string> = {
  summary: msDashboard,
  now: msPlayCircle,
  mine: msBookmark,
  stats: msBarChart,
  history: msHistory,
  users: msGroup,
};

/** Ce que le compte peut voir du serveur. */
export interface MediaServerViewer {
  isAdmin: boolean;
  /** Lecture du serveur ; sans elle (niveau `personal`), « Mon Plex » seul. */
  canRead: boolean;
}

/** Onglet visible par ce compte (hors capacités du serveur). */
function sectionAllowed(section: MediaServerSection, viewer: MediaServerViewer): boolean {
  if (section === 'users') return viewer.isAdmin;
  return section === 'mine' || viewer.isAdmin || viewer.canRead;
}

/** Onglets du serveur, selon ses capacités et les droits du compte. */
export function mediaServerSections(
  service: MediaServerId,
  viewer: MediaServerViewer,
): MediaServerSection[] {
  const { history } = MEDIA_SERVER_CAPABILITIES[service];
  return MEDIA_SERVER_SECTIONS.filter(
    (section) =>
      (history || !HISTORY_SECTIONS.includes(section)) && sectionAllowed(section, viewer),
  );
}

/** Clé i18n du libellé d'un onglet (« Mon Plex » porte le nom du serveur). */
export function mediaServerSectionLabelKey(
  service: MediaServerId,
  section: MediaServerSection,
): string {
  return section === 'mine' ? `media_server.nav.mine_${service}` : `media_server.nav.${section}`;
}

/**
 * Routes des onglets. La page d'entrée (`/<service>`) est le résumé, ou les
 * lectures en cours pour un serveur sans historique. Les onglets d'un serveur
 * sans historique ont quand même une route (masquée), qui mène à l'entrée.
 */
export function mediaServerRoutes(
  service: MediaServerId,
): Record<MediaServerSection | 'user', { name: string; path: string }> {
  const index = MEDIA_SERVER_CAPABILITIES[service].history ? 'summary' : 'now';
  const route = (section: MediaServerSection, path: string) =>
    section === index
      ? { name: service, path: service }
      : { name: `${service}-${section}`, path: `${service}/${path}` };
  return {
    summary: route('summary', 'resume'),
    now: route('now', 'en-cours'),
    mine: route('mine', 'moi'),
    stats: route('stats', 'statistiques'),
    history: route('history', 'historique'),
    users: route('users', 'utilisateurs'),
    // Page d'un utilisateur : l'onglet « Utilisateurs » reste actif.
    user: { name: `${service}-user`, path: `${service}/utilisateurs/:user` },
  };
}

/** Onglet d'une route du serveur (la page d'un utilisateur relève de « Utilisateurs »). */
export function mediaServerSectionOf(service: MediaServerId, name: unknown): MediaServerSection {
  const routes = mediaServerRoutes(service);
  if (name === routes.user.name) return 'users';
  return (
    MEDIA_SERVER_SECTIONS.find((section) => routes[section].name === name) ??
    (MEDIA_SERVER_CAPABILITIES[service].history ? 'summary' : 'now')
  );
}

const viewerOf = (service: MediaServerId, context: BottomNavContext): MediaServerViewer => ({
  isAdmin: context.isAdmin,
  canRead: context.can(service, null, 'read'),
});

export function mediaServerTabs(service: MediaServerId): BottomNavItem[] {
  const routes = mediaServerRoutes(service);
  return mediaServerSections(service, { isAdmin: true, canRead: true }).map((section) => ({
    labelKey: mediaServerSectionLabelKey(service, section),
    icon: ICONS[section],
    to: { name: routes[section].name },
    visible: (context) => sectionAllowed(section, viewerOf(service, context)),
    ...(section === 'users' ? { matches: (route) => route.name === routes.user.name } : {}),
  }));
}
