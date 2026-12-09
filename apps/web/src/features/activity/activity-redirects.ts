// SPDX-License-Identifier: AGPL-3.0-or-later
// Anciennes adresses des pages Tracearr, Tautulli, Plex, Emby et Jellyfin
// (avant le lot 9 de la refonte Cinéma) : chacune mène à l'onglet équivalent
// de la page Activité, en gardant ses paramètres de requête. Les anciens
// noms de route restent déclarés (liens enregistrés, dernière page visitée,
// `SERVICE_PAGES`) ; la page ramène ensuite un onglet fermé au compte au
// premier qu'il peut voir (« Mon Plex » pour un compte au niveau `personal`).

import type { RouteLocation, RouteRecordRaw } from 'vue-router';
import {
  ACTIVITY_ROUTES,
  MEDIA_SERVERS,
  SERVER_USER_ROUTE,
  TRACEARR_USER_ROUTE,
  type ActivitySection,
} from './activity-nav';

interface Redirect {
  /** Ancien nom de route, s'il en avait un. */
  name?: string;
  path: string;
  to: (from: RouteLocation) => { name: string; params?: Record<string, string> };
}

const section = (target: ActivitySection) => () => ({ name: ACTIVITY_ROUTES[target].name });
const param = (from: RouteLocation, key: string) => String(from.params[key] ?? '');

const TRACEARR: Redirect[] = [
  { name: 'tracearr', path: 'tracearr', to: section('summary') },
  { name: 'tracearr-now', path: 'tracearr/en-cours', to: section('now') },
  { name: 'tracearr-stats', path: 'tracearr/statistiques', to: section('stats') },
  { name: 'tracearr-history', path: 'tracearr/historique', to: section('history') },
  { name: 'tracearr-users', path: 'tracearr/utilisateurs', to: section('users') },
  { name: 'tracearr-compare', path: 'tracearr/comparaison', to: section('compare') },
  {
    name: 'tracearr-user',
    path: 'tracearr/utilisateurs/:key',
    to: (from) => ({ name: TRACEARR_USER_ROUTE.name, params: { key: param(from, 'key') } }),
  },
];

const TAUTULLI: Redirect[] = [
  { name: 'tautulli', path: 'tautulli', to: section('tautulli') },
  { name: 'tautulli-stats', path: 'tautulli/statistiques', to: section('tautulli') },
];

/** Plex, Emby, Jellyfin : `/<service>` et ses onglets, et l'ancien `/<service>/suivi`. */
function mediaServer(service: (typeof MEDIA_SERVERS)[number]): Redirect[] {
  const user = (from: RouteLocation) => ({
    name: SERVER_USER_ROUTE.name,
    params: { service, user: param(from, 'user') },
  });
  return [
    { name: service, path: service, to: section('summary') },
    { name: `${service}-summary`, path: `${service}/resume`, to: section('summary') },
    { name: `${service}-now`, path: `${service}/en-cours`, to: section('now') },
    { name: `${service}-mine`, path: `${service}/moi`, to: section(`mine-${service}`) },
    { name: `${service}-stats`, path: `${service}/statistiques`, to: section('stats') },
    { name: `${service}-history`, path: `${service}/historique`, to: section('history') },
    { name: `${service}-users`, path: `${service}/utilisateurs`, to: section('users') },
    { name: `${service}-user`, path: `${service}/utilisateurs/:user`, to: user },
    { path: `${service}/suivi`, to: section('users') },
    { path: `${service}/suivi/:user`, to: user },
  ];
}

const REDIRECTS: Redirect[] = [...TRACEARR, ...TAUTULLI, ...MEDIA_SERVERS.flatMap(mediaServer)];

export const ACTIVITY_REDIRECTS: RouteRecordRaw[] = REDIRECTS.map((entry) => ({
  path: entry.path,
  ...(entry.name === undefined ? {} : { name: entry.name }),
  redirect: (from) => ({ ...entry.to(from), query: from.query }),
}));
