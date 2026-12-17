// SPDX-License-Identifier: AGPL-3.0-or-later
// Navigation du shell : adresse de la documentation (les entrées de
// service de la barre latérale sont dans `drawer.ts`) et onglets des pages d'un service (`RouteTabs`).

import { LOCALE_INFO, matchLocale } from '@hubarr/shared';
import type { AccessLevel, BootstrapServices, ServiceId } from '@hubarr/shared';
import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router';

/** Contexte d'affichage d'un onglet (services configurés, rôle, droits). */
export interface RouteTabsContext {
  services: BootstrapServices;
  isAdmin: boolean;
  /** Droit du compte sur un service (`useSessionStore().can`). */
  can: (service: ServiceId, slug: string | null, level: AccessLevel) => boolean;
}

/** Onglet des pages d'un service, sous le titre sur mobile (déclaré par la route, `meta.tabs`). */
export interface RouteTab {
  labelKey: string;
  /** Libellé court des onglets en segmenté (« File » pour « File d'attente »). */
  shortLabelKey?: string;
  icon: string;
  /**
   * Page de l'onglet, désignée par le nom de sa route (paramètres de la route
   * courante) et, au besoin, par son fragment (sections des paramètres).
   */
  to: { name: string; hash?: string };
  /** Remplace l'entrée de l'historique au lieu d'en ajouter une (sections d'une même page). */
  replace?: boolean;
  badge?: string | number;
  /** `data-test` de l'onglet ; par défaut `route-tab-<labelKey>`. */
  testId?: string;
  /** Onglet actif sur d'autres pages que la sienne (fiche → bibliothèque, administration → Serveur). */
  matches?: (route: RouteLocationNormalizedLoaded) => boolean;
  /**
   * Pages ouvertes par l'onglet dans un menu, au lieu d'une navigation directe
   * (groupes des paramètres d'un service) ; l'onglet est actif sur chacune.
   */
  menu?: RouteTabMenuItem[];
  /** Onglet affiché seulement si sa page est utilisable (groupe « Accueil »). */
  visible?: (context: RouteTabsContext) => boolean;
}

/** Entrée du menu d'un onglet (groupes des paramètres d'un service). */
export interface RouteTabMenuItem {
  /** Nom de la route (`data-test="admin-link-<id>"`). */
  id: string;
  labelKey: string;
  icon: string;
  to: RouteLocationRaw;
  /** Remplace l'entrée de l'historique (sections d'une même page). */
  replace?: boolean;
  /** `data-test` de l'entrée ; par défaut `admin-link-<id>`. */
  testId?: string;
  /** Entrée active ; par défaut, quand la route courante porte le nom `id`. */
  active?: (route: RouteLocationNormalizedLoaded) => boolean;
}

/** Entrée de menu active sur la route courante. */
export function routeTabMenuActive(
  entry: RouteTabMenuItem,
  route: RouteLocationNormalizedLoaded,
): boolean {
  return entry.active?.(route) ?? route.name === entry.id;
}

/** Onglet actif : sa page, une page de son menu, ou une page qu'il revendique (`matches`). */
export function routeTabActive(item: RouteTab, route: RouteLocationNormalizedLoaded): boolean {
  const own =
    route.name === item.to.name && (item.to.hash === undefined || route.hash === item.to.hash);
  return (
    own ||
    item.menu?.some((entry) => routeTabMenuActive(entry, route)) === true ||
    item.matches?.(route) === true
  );
}

/**
 * Action principale d'un service portée par le FAB (P5b.4, D131) : depuis
 * n'importe quelle page du service, le FAB mène à la page d'index `index`
 * avec `?action=<action>`, que la page exécute (`useFabQueryAction`).
 */
export interface RouteFab {
  icon: string;
  labelKey: string;
  action: string;
  index: string;
  testId: string;
}

/** Page d'une instance Radarr ou Sonarr (onglets `ArrNav`), désignée par le nom de sa route. */
export interface ArrPage {
  name: string;
  labelKey: string;
  icon: string;
  /** Page réservée au droit d'écriture sur le service (onglet masqué sinon). */
  requiresWrite?: boolean;
}

/** Documentation embarquée : anglais à la racine, autres langues sous `<langue>/` (relatif à `<base>`). */
export const DOCS_HREF = 'docs/';

/** Adresse de la documentation dans la langue de l'interface, anglaise par défaut. */
export function docsHref(locale: string): string {
  const found = matchLocale(locale);
  return `${DOCS_HREF}${found === null ? '' : LOCALE_INFO[found].docsPath}`;
}
