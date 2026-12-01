// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglets des pages Plex et Emby (lot 8.2) : l'activité (`/plex`, `/emby` :
// suivi de lecture du compte connecté, lectures en cours, derniers ajouts) et,
// pour un admin, le suivi de lecture de tous les utilisateurs (`/<service>/suivi`,
// puis `/<service>/suivi/<utilisateur>`).
// En haut sur grand écran, dans la barre basse sur mobile ; un compte non
// admin n'a qu'un onglet : ni onglets ni barre.

import type { BottomNavItem } from '../../app/navigation';
import { msGroup, msPlayCircle } from '../../components/symbols';
import type { MediaServerId } from './activity-api';

export const MEDIA_SERVER_SECTIONS = ['activity', 'users'] as const;
export type MediaServerSection = (typeof MEDIA_SERVER_SECTIONS)[number];

export function mediaServerRoutes(
  service: MediaServerId,
): Record<MediaServerSection | 'user', { name: string; path: string }> {
  return {
    activity: { name: service, path: service },
    users: { name: `${service}-progress`, path: `${service}/suivi` },
    // Page d'un utilisateur : l'onglet « Suivi des utilisateurs » reste actif.
    user: { name: `${service}-progress-user`, path: `${service}/suivi/:user` },
  };
}

export function mediaServerTabs(service: MediaServerId): BottomNavItem[] {
  const routes = mediaServerRoutes(service);
  return [
    {
      labelKey: 'watch_progress.nav.activity',
      icon: msPlayCircle,
      to: { name: routes.activity.name },
      visible: () => true,
    },
    {
      labelKey: 'watch_progress.nav.users',
      icon: msGroup,
      to: { name: routes.users.name },
      visible: (context) => context.isAdmin,
      matches: (route) => route.name === routes.user.name,
    },
  ];
}
