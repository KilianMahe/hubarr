// SPDX-License-Identifier: AGPL-3.0-or-later
// Routes de la SPA. Les URL des pages restent celles de l'original (CLAUDE.md,
// Annexe A) ; le serveur répond `index.html` sur chacune.

import type { BootstrapServices, ServiceId } from '@hubarr/shared';
import { msAdd } from '../../components/symbols';
import type { Pinia } from 'pinia';
import {
  createRouter,
  createWebHistory,
  type RouteLocationRaw,
  type RouteRecordRaw,
  type RouteRecordSingleView,
  type RouterHistory,
} from 'vue-router';
import { adminRoutes } from '../../features/arr-admin/admin-pages';
import { RADARR_ROUTE_TABS, RADARR_FAB } from '../../features/movies/radarr-pages';
import {
  PROWLARR_ROUTE_TABS,
  PROWLARR_FAB,
  PROWLARR_PAGES,
  PROWLARR_SUBPAGES,
} from '../../features/prowlarr/prowlarr-pages';
import { basePath } from '../base-path';
import { installScrollReset } from './scroll';
import { SETTINGS_SERVICES_LOCATION } from '../service-admin';
import { bookorbitRequestsEnabled } from '../services';
import { BAZARR_TABS } from '../../features/bazarr/bazarr-nav';
import {
  ACTIVITY_ROUTES,
  ACTIVITY_SECTIONS,
  ACTIVITY_SOURCE_IDS,
  ACTIVITY_TABS,
  SERVER_USER_ROUTE,
  TRACEARR_USER_ROUTE,
  myBookorbitVisible,
  sectionLabelKey,
} from '../../features/activity/activity-nav';
import { ACTIVITY_REDIRECTS } from '../../features/activity/activity-redirects';
import { MAINTENANCE_TABS } from '../../features/maintenance/maintenance-nav';
import { SEERR_ROUTE_TABS } from '../../features/seerr/seerr-nav';
import {
  SETTINGS_SECTIONS,
  sectionFromHash,
  settingsLocation,
  settingsRouteName,
  settingsSectionPath,
  type SettingsSection,
} from '../../features/settings/sections';
import { DISCOVER_TABS, WEEKLY_DIGEST_SERVICES } from '../home-tabs';
import { SONARR_ROUTE_TABS, SONARR_FAB } from '../../features/series/sonarr-pages';
import { CHAPTARR_ROUTE_TABS, CHAPTARR_FAB } from '../../features/books/chaptarr-pages';
import { AUDIBLE_FAB } from '../../features/audible/audible-pages';
import { AUDIOBOOKSHELF_ROUTE_TABS } from '../../features/audiobookshelf/audiobookshelf-pages';
import { BOOKORBIT_ROUTE_TABS } from '../../features/bookorbit/bookorbit-pages';
import { LIDARR_ROUTE_TABS, LIDARR_FAB } from '../../features/music/lidarr-pages';
import { USENET_ROUTE_TABS, USENET_FAB } from '../../features/usenet/usenet-nav';
import type { RouteTab, RouteFab } from '../navigation';
import { installGuards, type GuardOptions } from './guards';

declare module 'vue-router' {
  interface RouteMeta {
    /** Accessible sans session (l'assistant et la connexion le sont aussi). */
    public?: boolean;
    /** Réservé aux visiteurs non connectés : un utilisateur connecté repart vers l'accueil. */
    guestOnly?: boolean;
    /** Écran de l'assistant d'installation. */
    setup?: boolean;
    /**
     * Réservé aux admins : administration de Hubarr et pages d'administration
     * d'un service (réglages, système, utilisateurs Seerr). Les autres pages
     * d'un service suivent les droits du compte (bootstrap filtré).
     */
    requiresAdmin?: boolean;
    /** Clé i18n du titre (onglet du navigateur et barre du haut). */
    titleKey?: string;
    /** Service affiché : accent par service et onglets de ses pages. */
    service?: ServiceId;
    /** Onglets des pages du service, sous le titre sur mobile (`RouteTabs`). */
    tabs?: RouteTab[];
    /** Action principale du service, en bouton flottant au-dessus de la barre du bas (mobile). */
    fab?: RouteFab;
    /** Paramètre du chemin qui désigne le service (`/usenet/:client`). */
    serviceParam?: string;
    /** Page d'index du service : elle affiche sa bannière au lieu d'être redirigée. */
    serviceIndex?: boolean;
    /**
     * Page réservée au droit d'écriture sur son service (recherche Prowlarr,
     * #417) : sans ce droit, retour à l'index du service.
     */
    requiresWrite?: boolean;
    /** Exige au moins l'un de ces services (calendrier : Radarr ou Sonarr). */
    requiresAnyService?: ServiceId[];
    /** Page ouverte aussi sans les services de `requiresAnyService` (« Mon BookOrbit », #527). */
    availableWhen?: (services: BootstrapServices) => boolean;
    /** Fonction du service désactivable (demandes de BookOrbit, #576) : sinon page introuvable. */
    enabledWhen?: (services: BootstrapServices) => boolean;
    /** Page d'administration Radarr/Sonarr (P3b, `admin-pages.ts`). */
    adminPage?: string;
    /** Section d'une vue Seerr partagée entre plusieurs pages (P3f). */
    seerrSection?: string;
    /**
     * Page d'administration d'un service, ouverte depuis les paramètres de
     * Hubarr (P5c.4, D140) : pas de FAB, lien « Retour aux paramètres » ; sur
     * mobile, onglets des groupes du service (`serviceSettingsTabs`).
     */
    serviceSettings?: boolean;
    /** Section des paramètres affichée (lot 13). */
    settingsSection?: SettingsSection;
    /** Retour de la page sur mobile quand l'historique ne le permet pas. */
    backTo?: RouteLocationRaw;
  }
}

/** Paramètres : une même vue pour la liste et chaque section (instance gardée entre sections). */
const SettingsView = () => import('../../features/settings/SettingsView.vue');

/** Page d'une instance Radarr (droit de lecture sur l'instance, onglets du service). */
function radarrPage(
  path: string,
  name: string,
  titleKey: string,
  component: RouteRecordSingleView['component'],
): RouteRecordRaw {
  return {
    path,
    name,
    component,
    meta: {
      service: 'radarr',
      titleKey,
      tabs: RADARR_ROUTE_TABS,
      fab: RADARR_FAB,
    },
  };
}

/** Page d'administration ouverte depuis les paramètres : admins, sans onglets du service ni FAB (D140). */
function settingsPage(record: RouteRecordRaw): RouteRecordRaw {
  const { tabs: _tabs, fab: _fab, ...meta } = record.meta ?? {};
  return { ...record, meta: { ...meta, requiresAdmin: true, serviceSettings: true } };
}

/** Page d'une instance Sonarr (droit de lecture sur l'instance, onglets du service). */
function sonarrPage(
  path: string,
  name: string,
  titleKey: string,
  component: RouteRecordSingleView['component'],
): RouteRecordRaw {
  return {
    path,
    name,
    component,
    meta: {
      service: 'sonarr',
      titleKey,
      tabs: SONARR_ROUTE_TABS,
      fab: SONARR_FAB,
    },
  };
}

/** Page d'une instance Lidarr (droit de lecture sur l'instance, onglets du service). */
function lidarrPage(
  path: string,
  name: string,
  titleKey: string,
  component: RouteRecordSingleView['component'],
  extra: { serviceIndex?: true } = {},
): RouteRecordRaw {
  return {
    path,
    name,
    component,
    meta: {
      ...extra,
      service: 'lidarr',
      titleKey,
      tabs: LIDARR_ROUTE_TABS,
      fab: LIDARR_FAB,
    },
  };
}

/** Page de Chaptarr (instance unique : droit de lecture sur le service, onglets du service). */
function chaptarrPage(
  path: string,
  name: string,
  titleKey: string,
  component: RouteRecordSingleView['component'],
  extra: { serviceIndex?: true } = {},
): RouteRecordRaw {
  return {
    path,
    name,
    component,
    meta: {
      ...extra,
      service: 'chaptarr',
      titleKey,
      tabs: CHAPTARR_ROUTE_TABS,
      fab: CHAPTARR_FAB,
    },
  };
}

/**
 * Page d'une bibliothèque de lecture de la famille Livres, BookOrbit (#508) ou
 * Audiobookshelf (#618), à côté de Chaptarr comme une instance de Radarr : ses
 * propres onglets, sans FAB (lecture seule).
 */
function readingPage(
  service: 'bookorbit' | 'audiobookshelf',
  path: string,
  name: string,
  component: RouteRecordSingleView['component'],
  extra: { serviceIndex?: true; props?: Record<string, unknown> } = {},
): RouteRecordRaw {
  const { props, ...meta } = extra;
  return {
    path,
    name,
    component,
    ...(props === undefined ? {} : { props }),
    meta: {
      ...meta,
      service,
      titleKey: 'sidebar.nav.books',
      tabs: service === 'bookorbit' ? BOOKORBIT_ROUTE_TABS : AUDIOBOOKSHELF_ROUTE_TABS,
    },
  };
}

export const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../../features/auth/LoginView.vue'),
    meta: { public: true, guestOnly: true, titleKey: 'login.title' },
  },
  {
    // Assistant de premier démarrage : Bienvenue et Compte tant qu'aucun admin
    // n'existe (publics), puis Services, Préférences et Terminé pour l'admin
    // connecté (pages d'administration ordinaires, rouvrables ensuite).
    path: '/setup',
    component: () => import('../../layouts/SetupLayout.vue'),
    children: [
      { path: '', redirect: { name: 'setup-welcome' } },
      {
        path: 'welcome',
        name: 'setup-welcome',
        component: () => import('../../features/setup/SetupWelcome.vue'),
        meta: { public: true, setup: true, titleKey: 'setup.step.welcome.title' },
      },
      {
        path: 'admin',
        name: 'setup-admin',
        component: () => import('../../features/setup/SetupAdmin.vue'),
        meta: { public: true, setup: true, titleKey: 'setup.stepper.admin' },
      },
      {
        path: 'services',
        name: 'setup-services',
        component: () => import('../../features/setup/SetupServices.vue'),
        meta: { requiresAdmin: true, titleKey: 'setup.stepper.services' },
      },
      {
        path: 'preferences',
        name: 'setup-preferences',
        component: () => import('../../features/setup/SetupPreferences.vue'),
        meta: { requiresAdmin: true, titleKey: 'setup.stepper.preferences' },
      },
      {
        path: 'fin',
        name: 'setup-done',
        component: () => import('../../features/setup/SetupDone.vue'),
        meta: { requiresAdmin: true, titleKey: 'setup.stepper.done' },
      },
    ],
  },
  {
    path: '/',
    component: () => import('../../layouts/AppShell.vue'),
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('../../features/home/HomeView.vue'),
        meta: { titleKey: 'common.labels.welcome' },
      },
      // Page « Plus » de la barre du bas mobile (refonte, étape 3b).
      {
        path: 'plus',
        name: 'more',
        component: () => import('../../features/more/MoreView.vue'),
        meta: { titleKey: 'sidebar.mobile.more' },
      },
      {
        path: 'profil',
        name: 'profile',
        component: () => import('../../features/profile/ProfileView.vue'),
        meta: { titleKey: 'profile.title' },
      },
      {
        // Page « À propos » (lot 22) : ouverte à tous les comptes.
        path: 'a-propos',
        name: 'about',
        component: () => import('../../features/about/AboutView.vue'),
        meta: { titleKey: 'about.title' },
      },
      // Ancienne section « À propos » des paramètres, remplacée par la page.
      { path: 'admin/settings/system/about', redirect: { name: 'about' } },
      {
        // Paramètres (lot 13) : liste des sections sur mobile, première section sur
        // desktop ; les anciennes adresses `#section-<id>` mènent à leur section.
        path: 'admin/settings',
        name: 'settings',
        component: SettingsView,
        meta: { titleKey: 'admin.page.title', requiresAdmin: true },
        beforeEnter: (to) => {
          const section = sectionFromHash(to.hash);
          return section === null ? true : settingsLocation(section);
        },
      },
      ...SETTINGS_SECTIONS.map((section): RouteRecordRaw => ({
        path: `admin/settings/${settingsSectionPath(section.id)}`,
        name: settingsRouteName(section.id),
        component: SettingsView,
        meta: {
          titleKey: section.labelKey,
          requiresAdmin: true,
          settingsSection: section.id,
          backTo: { name: 'settings' },
        },
      })),
      {
        // Monitoring des services (lot 3) : sondes de fond, versions, mises à jour.
        path: 'monitoring',
        name: 'monitoring',
        component: () => import('../../features/monitoring/MonitoringView.vue'),
        meta: { titleKey: 'monitoring.title', requiresAdmin: true },
      },
      {
        // Machine qui héberge Hubarr (ticket #397) : ressources lues depuis le conteneur.
        path: 'hote',
        name: 'host',
        component: () => import('../../features/host/HostView.vue'),
        meta: { titleKey: 'host.title', requiresAdmin: true },
      },
      // Maintenance : onglets Nettoyage (lot 15, titres non regardés ou vus par
      // tous) et Fichiers orphelins (lot 16, fichiers qu'aucune application
      // n'utilise) ; chacun garde son adresse.
      { path: 'maintenance', name: 'maintenance', redirect: { name: 'cleanup' } },
      {
        path: 'nettoyage',
        name: 'cleanup',
        component: () => import('../../features/cleanup/CleanupView.vue'),
        meta: { titleKey: 'cleanup.title', requiresAdmin: true, tabs: MAINTENANCE_TABS },
      },
      {
        path: 'fichiers-orphelins',
        name: 'orphans',
        component: () => import('../../features/orphans/OrphansView.vue'),
        meta: { titleKey: 'orphans.title', requiresAdmin: true, tabs: MAINTENANCE_TABS },
      },
      {
        // Journaux : section des paramètres (lot 9) ; l'adresse reste valide.
        path: 'admin/logs',
        name: 'logs',
        redirect: settingsLocation('logs'),
      },
      {
        path: 'tableau-de-bord',
        name: 'dashboard',
        component: () => import('../../features/dashboard/DashboardView.vue'),
        meta: { titleKey: 'dashboard.title' },
      },
      {
        // Route n° 70 : les admins vont aux services des paramètres, les autres à l'accueil.
        path: 'services/configurer',
        name: 'configure-services',
        // Jamais affichée : la garde redirige selon le rôle (`resolveNavigation`).
        component: () => import('../../features/home/HomeView.vue'),
      },
      {
        path: 'decouverte',
        name: 'tmdb',
        component: () => import('../../features/discover/DiscoverView.vue'),
        meta: {
          serviceIndex: true,
          service: 'tmdb',
          titleKey: 'sidebar.nav.discovery',
          tabs: DISCOVER_TABS,
        },
      },
      {
        path: 'decouverte/explorer',
        name: 'tmdb-explorer',
        component: () => import('../../features/discover/ExplorerView.vue'),
        meta: { service: 'tmdb', titleKey: 'decouverte.explorer.title', tabs: DISCOVER_TABS },
      },
      {
        path: 'decouverte/section/:section',
        name: 'tmdb-section',
        component: () => import('../../features/discover/SectionView.vue'),
        meta: { service: 'tmdb', titleKey: 'sidebar.nav.discovery', tabs: DISCOVER_TABS },
      },
      {
        // Lot 31 : toutes les recommandations personnelles, filtres et tri.
        path: 'decouverte/recommandations',
        name: 'tmdb-recommendations',
        component: () => import('../../features/discover/RecommendationsView.vue'),
        meta: {
          service: 'tmdb',
          titleKey: 'decouverte.section.watched.title',
          tabs: DISCOVER_TABS,
        },
      },
      {
        path: 'decouverte/collections',
        name: 'tmdb-collections',
        component: () => import('../../features/discover/CollectionsView.vue'),
        meta: {
          service: 'tmdb',
          titleKey: 'decouverte.collections.title',
          tabs: DISCOVER_TABS,
        },
      },
      {
        path: 'decouverte/watchlist',
        name: 'tmdb-watchlist',
        component: () => import('../../features/discover/WatchlistView.vue'),
        meta: { service: 'tmdb', titleKey: 'decouverte.watchlist.title', tabs: DISCOVER_TABS },
      },
      {
        // #610 : import d'une saison d'animés AniList dans Sonarr ; saison,
        // année et instance dans la requête (`?season=&year=&instance=`).
        path: 'decouverte/animes',
        name: 'tmdb-anime-season',
        component: () => import('../../features/discover/AnimeSeasonView.vue'),
        meta: {
          titleKey: 'decouverte.anime_season.title',
          requiresAnyService: ['sonarr'],
          tabs: DISCOVER_TABS,
        },
      },
      {
        path: 'calendrier',
        name: 'calendar',
        component: () => import('../../features/calendar/CalendarView.vue'),
        meta: {
          titleKey: 'sidebar.nav.calendar',
          requiresAnyService: ['radarr', 'sonarr'],
        },
      },
      {
        // Résumé de la semaine (lot 39) : ajouts et titres les plus regardés.
        path: 'resume-semaine',
        name: 'weekly-digest',
        component: () => import('../../features/weekly-digest/WeeklyDigestView.vue'),
        meta: {
          titleKey: 'weekly_digest.title',
          requiresAnyService: WEEKLY_DIGEST_SERVICES,
        },
      },
      {
        path: 'medias/:slug/films',
        name: 'radarr',
        component: () => import('../../features/movies/MoviesView.vue'),
        // Ancien lien profond de la fiche (`?open=<id>`, D88) → page du film (D130).
        beforeEnter: (to) => {
          const open = typeof to.query.open === 'string' ? to.query.open : '';
          if (!/^\d+$/.test(open)) return true;
          return {
            name: 'radarr-movie',
            params: { slug: to.params.slug, id: open },
            replace: true,
          };
        },
        meta: {
          serviceIndex: true,
          service: 'radarr',
          titleKey: 'sidebar.nav.films',
          tabs: RADARR_ROUTE_TABS,
          fab: RADARR_FAB,
        },
      },
      // Fiche d'un film en page (P5b.3, D130).
      radarrPage(
        'medias/:slug/films/:id(\\d+)',
        'radarr-movie',
        'sidebar.nav.films',
        () => import('../../features/movies/MovieDetailView.vue'),
      ),
      // Onglet « File d'attente » (P5c.6, V18, D143) : URL propre à Hubarr.
      radarrPage(
        'medias/:slug/films/file-attente',
        'radarr-queue',
        'media.queue_page.title',
        () => import('../../features/movies/MoviesQueueView.vue'),
      ),
      // Pages de l'instance Radarr (P2.7), aux URL de l'original.
      radarrPage(
        'medias/:slug/films/manquants',
        'radarr-missing',
        'media.films_missing.title',
        () => import('../../features/movies/MoviesMissingView.vue'),
      ),
      radarrPage(
        'medias/:slug/films/cutoff',
        'radarr-cutoff',
        'media.films_cutoff.empty_title',
        () => import('../../features/movies/MoviesCutoffView.vue'),
      ),
      radarrPage(
        'medias/:slug/films/historique',
        'radarr-history',
        'media.films_history.title',
        () => import('../../features/movies/MoviesHistoryView.vue'),
      ),
      radarrPage(
        'medias/:slug/films/blocklist',
        'radarr-blocklist',
        'media.films_blocklist.title',
        () => import('../../features/movies/MoviesBlocklistView.vue'),
      ),
      radarrPage(
        'medias/:slug/films/collections',
        'radarr-collections',
        'media.films_collections.title',
        () => import('../../features/movies/MoviesCollectionsView.vue'),
      ),
      // Onglet « Serveur » (P5b.4, D138) : URL propre à Hubarr.
      {
        ...radarrPage(
          'medias/:slug/radarr/serveur',
          'radarr-server',
          'server.tab',
          () => import('../../features/arr-admin/ArrServerView.vue'),
        ),
        props: { kind: 'radarr' },
      } as RouteRecordRaw,
      // État du système : administration, ouverte depuis les paramètres (D140).
      settingsPage(
        radarrPage(
          'medias/:slug/radarr/systeme',
          'radarr-system',
          'media.arr_system.title_radarr',
          () => import('../../features/movies/RadarrSystemView.vue'),
        ),
      ),
      {
        path: 'medias/:slug/series',
        name: 'sonarr',
        component: () => import('../../features/series/SeriesView.vue'),
        // Ancien lien profond de la fiche (`?open=<id>`, D94) → page de la série (D130).
        beforeEnter: (to) => {
          const open = typeof to.query.open === 'string' ? to.query.open : '';
          if (!/^\d+$/.test(open)) return true;
          return {
            name: 'sonarr-series',
            params: { slug: to.params.slug, id: open },
            replace: true,
          };
        },
        meta: {
          serviceIndex: true,
          service: 'sonarr',
          titleKey: 'sidebar.nav.series',
          tabs: SONARR_ROUTE_TABS,
          fab: SONARR_FAB,
        },
      },
      // Onglets « Prochains épisodes » et « File d'attente » (P5c.6, V17, V18,
      // D143) : URL propres à Hubarr.
      sonarrPage(
        'medias/:slug/series/prochains',
        'sonarr-upcoming',
        'media.upcoming.title',
        () => import('../../features/series/SeriesUpcomingView.vue'),
      ),
      sonarrPage(
        'medias/:slug/series/file-attente',
        'sonarr-queue',
        'media.queue_page.title',
        () => import('../../features/series/SeriesQueueView.vue'),
      ),
      // Pages de l'instance Sonarr (P3a.3), aux URL de l'original.
      sonarrPage(
        'medias/:slug/series/manquants',
        'sonarr-missing',
        'media.series_missing.title',
        () => import('../../features/series/SeriesMissingView.vue'),
      ),
      sonarrPage(
        'medias/:slug/series/cutoff',
        'sonarr-cutoff',
        'media.series_cutoff.title',
        () => import('../../features/series/SeriesCutoffView.vue'),
      ),
      sonarrPage(
        'medias/:slug/series/historique',
        'sonarr-history',
        'media.series_history.title',
        () => import('../../features/series/SeriesHistoryView.vue'),
      ),
      sonarrPage(
        'medias/:slug/series/blocklist',
        'sonarr-blocklist',
        'media.series_blocklist.title',
        () => import('../../features/series/SeriesBlocklistView.vue'),
      ),
      {
        ...sonarrPage(
          'medias/:slug/sonarr/serveur',
          'sonarr-server',
          'server.tab',
          () => import('../../features/arr-admin/ArrServerView.vue'),
        ),
        props: { kind: 'sonarr' },
      } as RouteRecordRaw,
      settingsPage(
        sonarrPage(
          'medias/:slug/series/systeme',
          'sonarr-system',
          'media.arr_system.title_sonarr',
          () => import('../../features/series/SonarrSystemView.vue'),
        ),
      ),
      // Administration Radarr/Sonarr (P3b), aux URL de l'original, Lidarr (lot 35b)
      // et Chaptarr (lot 36b, sous `/livres`).
      ...adminRoutes((kind, settings) =>
        settings
          ? { service: kind, requiresAdmin: true, serviceSettings: true }
          : {
              service: kind,
              requiresAdmin: true,
              tabs: {
                radarr: RADARR_ROUTE_TABS,
                sonarr: SONARR_ROUTE_TABS,
                lidarr: LIDARR_ROUTE_TABS,
                chaptarr: CHAPTARR_ROUTE_TABS,
              }[kind],
              fab: {
                radarr: RADARR_FAB,
                sonarr: SONARR_FAB,
                lidarr: LIDARR_FAB,
                chaptarr: CHAPTARR_FAB,
              }[kind],
            },
      ),
      // Routes n° 526 à 529 : l'original rendait ces pages Sonarr avec le gabarit
      // des commandes (bug) ; elles mènent aux pages de P3a.
      ...(
        [
          ['historique', 'sonarr-history'],
          ['blocklist', 'sonarr-blocklist'],
          ['manquants', 'sonarr-missing'],
          ['cutoff', 'sonarr-cutoff'],
        ] as const
      ).map(([segment, name]): RouteRecordRaw => ({
        path: `medias/:slug/sonarr/${segment}`,
        name: `sonarr-legacy-${segment}`,
        redirect: (to) => ({ name, params: { slug: to.params.slug }, query: to.query }),
      })),
      // Page n° 195 de l'original : fiche de la série en page (P5b.3, D130).
      sonarrPage(
        'medias/:slug/series/:id(\\d+)',
        'sonarr-series',
        'sidebar.nav.series',
        () => import('../../features/series/SeriesDetailView.vue'),
      ),
      // Musique : instance Lidarr (lot 35), URL propres à Hubarr.
      lidarrPage(
        'medias/:slug/musique',
        'lidarr',
        'sidebar.nav.music',
        () => import('../../features/music/MusicView.vue'),
        { serviceIndex: true },
      ),
      lidarrPage(
        'medias/:slug/musique/sorties',
        'lidarr-releases',
        'music.releases.title',
        () => import('../../features/music/MusicReleasesView.vue'),
      ),
      lidarrPage(
        'medias/:slug/musique/file-attente',
        'lidarr-queue',
        'media.queue_page.title',
        () => import('../../features/music/MusicQueueView.vue'),
      ),
      lidarrPage(
        'medias/:slug/musique/albums/:id(\\d+)',
        'lidarr-album',
        'sidebar.nav.music',
        () => import('../../features/music/AlbumDetailView.vue'),
      ),
      lidarrPage(
        'medias/:slug/musique/:id(\\d+)',
        'lidarr-artist',
        'sidebar.nav.music',
        () => import('../../features/music/ArtistDetailView.vue'),
      ),
      // Livres : Chaptarr (lot 36), instance unique, URL propres à Hubarr.
      chaptarrPage(
        'livres',
        'chaptarr',
        'sidebar.nav.books',
        () => import('../../features/books/BooksView.vue'),
        { serviceIndex: true },
      ),
      chaptarrPage(
        'livres/auteurs',
        'chaptarr-authors',
        'books.nav.authors',
        () => import('../../features/books/AuthorsView.vue'),
      ),
      chaptarrPage(
        'livres/auteurs/:id(\\d+)',
        'chaptarr-author',
        'sidebar.nav.books',
        () => import('../../features/books/AuthorDetailView.vue'),
      ),
      chaptarrPage(
        'livres/series',
        'chaptarr-series',
        'books.nav.series',
        () => import('../../features/books/BookSeriesView.vue'),
      ),
      chaptarrPage(
        'livres/series/:id(\\d+)',
        'chaptarr-serie',
        'sidebar.nav.books',
        () => import('../../features/books/BookSeriesDetailView.vue'),
      ),
      chaptarrPage(
        'livres/sorties',
        'chaptarr-releases',
        'books.releases.title',
        () => import('../../features/books/BooksReleasesView.vue'),
      ),
      chaptarrPage(
        'livres/file-attente',
        'chaptarr-queue',
        'media.queue_page.title',
        () => import('../../features/books/BooksQueueView.vue'),
      ),
      chaptarrPage(
        'livres/:id(\\d+)',
        'chaptarr-book',
        'sidebar.nav.books',
        () => import('../../features/books/BookDetailView.vue'),
      ),
      // Livres, BookOrbit : bibliothèque, fiches livre, série et auteur (#508).
      readingPage(
        'bookorbit',
        'livres/bookorbit',
        'bookorbit',
        () => import('../../features/bookorbit/BookorbitLibraryView.vue'),
        { serviceIndex: true },
      ),
      readingPage(
        'bookorbit',
        'livres/bookorbit/lecture',
        'bookorbit-reading',
        () => import('../../features/bookorbit/BookorbitShelvesView.vue'),
      ),
      readingPage(
        'bookorbit',
        'livres/bookorbit/auteurs',
        'bookorbit-authors',
        () => import('../../features/bookorbit/BookorbitGroupsView.vue'),
        { props: { kind: 'authors' } },
      ),
      readingPage(
        'bookorbit',
        'livres/bookorbit/series',
        'bookorbit-series',
        () => import('../../features/bookorbit/BookorbitGroupsView.vue'),
        { props: { kind: 'series' } },
      ),
      readingPage(
        'bookorbit',
        'livres/bookorbit/decouvrir',
        'bookorbit-discover',
        () => import('../../features/bookorbit/BookorbitDiscoverView.vue'),
      ),
      readingPage(
        'bookorbit',
        'livres/bookorbit/:id(\\d+)',
        'bookorbit-book',
        () => import('../../features/bookorbit/BookorbitBookView.vue'),
      ),
      readingPage(
        'bookorbit',
        'livres/bookorbit/series/:id(\\d+)',
        'bookorbit-serie',
        () => import('../../features/bookorbit/BookorbitSeriesView.vue'),
      ),
      readingPage(
        'bookorbit',
        'livres/bookorbit/auteurs/:id(\\d+)',
        'bookorbit-author',
        () => import('../../features/bookorbit/BookorbitAuthorView.vue'),
      ),
      // Livres, Audiobookshelf : bibliothèque, écoute, fiches livre, série et
      // auteur (#618). Identifiants d'Audiobookshelf (UUID ou ancien `li_…`).
      readingPage(
        'audiobookshelf',
        'livres/audiobookshelf',
        'audiobookshelf',
        () => import('../../features/audiobookshelf/AudiobookshelfLibraryView.vue'),
        { serviceIndex: true },
      ),
      readingPage(
        'audiobookshelf',
        'livres/audiobookshelf/ecoute',
        'audiobookshelf-listening',
        () => import('../../features/audiobookshelf/AudiobookshelfListeningView.vue'),
      ),
      readingPage(
        'audiobookshelf',
        'livres/audiobookshelf/auteurs',
        'audiobookshelf-authors',
        () => import('../../features/audiobookshelf/AudiobookshelfGroupsView.vue'),
        { props: { kind: 'authors' } },
      ),
      readingPage(
        'audiobookshelf',
        'livres/audiobookshelf/series',
        'audiobookshelf-series',
        () => import('../../features/audiobookshelf/AudiobookshelfGroupsView.vue'),
        { props: { kind: 'series' } },
      ),
      readingPage(
        'audiobookshelf',
        'livres/audiobookshelf/:id([A-Za-z0-9_-]+)',
        'audiobookshelf-book',
        () => import('../../features/audiobookshelf/AudiobookshelfBookView.vue'),
      ),
      readingPage(
        'audiobookshelf',
        'livres/audiobookshelf/series/:id([A-Za-z0-9_-]+)',
        'audiobookshelf-serie',
        () => import('../../features/audiobookshelf/AudiobookshelfSeriesView.vue'),
      ),
      readingPage(
        'audiobookshelf',
        'livres/audiobookshelf/auteurs/:id([A-Za-z0-9_-]+)',
        'audiobookshelf-author',
        () => import('../../features/audiobookshelf/AudiobookshelfAuthorView.vue'),
      ),
      // Demandes de livres de BookOrbit (#509), dans la famille Demandes à
      // côté de Seerr (une page par service, comme les instances d'un Radarr).
      {
        path: 'demandes/bookorbit',
        name: 'bookorbit-requests',
        component: () => import('../../features/bookorbit/BookorbitRequestsView.vue'),
        meta: {
          service: 'bookorbit',
          titleKey: 'sidebar.nav.requests',
          enabledWhen: bookorbitRequestsEnabled,
        },
      },
      // Prowlarr (P3c), aux URL de l'original.
      {
        path: 'prowlarr',
        name: 'prowlarr',
        component: () => import('../../features/prowlarr/ProwlarrIndexersView.vue'),
        meta: {
          serviceIndex: true,
          service: 'prowlarr',
          titleKey: 'sidebar.nav.prowlarr',
          tabs: PROWLARR_ROUTE_TABS,
          fab: PROWLARR_FAB,
        },
      },
      ...PROWLARR_SUBPAGES.map((page): RouteRecordRaw => ({
        path: page.path,
        name: page.name,
        component: page.component,
        meta: PROWLARR_PAGES.some((tab) => tab.name === page.name)
          ? {
              service: 'prowlarr',
              titleKey: page.titleKey,
              requiresWrite: PROWLARR_PAGES.some(
                (tab) => tab.name === page.name && tab.requiresWrite === true,
              ),
              tabs: PROWLARR_ROUTE_TABS,
              fab: PROWLARR_FAB,
            }
          : // Menus « Paramètres » et « Système » : administration (D140).
            {
              service: 'prowlarr',
              titleKey: page.titleKey,
              requiresAdmin: true,
              serviceSettings: true,
            },
      })),
      // Ancien onglet « Serveur » (P5b.4, URL propre à Hubarr) : tout y était
      // administration, désormais dans les paramètres (D140).
      { path: 'prowlarr/serveur', name: 'prowlarr-server', redirect: SETTINGS_SERVICES_LOCATION },
      { path: 'jellyseerr/serveur', name: 'seerr-server', redirect: SETTINGS_SERVICES_LOCATION },
      // Seerr (P3f), aux URL de l'original.
      ...(
        [
          [
            'jellyseerr',
            'seerr',
            'sidebar.nav.jellyseerr',
            () => import('../../features/seerr/views/SeerrRequestsView.vue'),
            undefined,
            true,
          ],
          [
            'jellyseerr/utilisateurs',
            'seerr-users',
            'jellyseerr.users.page_title',
            () => import('../../features/seerr/views/SeerrUsersView.vue'),
            undefined,
            false,
          ],
          [
            'jellyseerr/utilisateurs/:id(\\d+)',
            'seerr-user',
            'jellyseerr.users.page_title',
            () => import('../../features/seerr/views/SeerrUserView.vue'),
            undefined,
            false,
          ],
          [
            'jellyseerr/parametres',
            'seerr-settings',
            'jellyseerr.nav.general',
            () => import('../../features/seerr/views/SeerrSettingsGeneralView.vue'),
            'general',
            false,
          ],
          [
            'jellyseerr/parametres/utilisateurs',
            'seerr-settings-users',
            'jellyseerr.nav.default_users',
            () => import('../../features/seerr/views/SeerrSettingsGeneralView.vue'),
            'users',
            false,
          ],
          [
            'jellyseerr/parametres/jellyfin',
            'seerr-settings-jellyfin',
            'jellyseerr.nav.jellyfin',
            () => import('../../features/seerr/views/SeerrSettingsJellyfinView.vue'),
            undefined,
            false,
          ],
          [
            'jellyseerr/parametres/services',
            'seerr-settings-services',
            'jellyseerr.nav.services',
            () => import('../../features/seerr/views/SeerrSettingsServicesView.vue'),
            undefined,
            false,
          ],
          [
            'jellyseerr/parametres/taches-cache',
            'seerr-settings-tasks',
            'jellyseerr.nav.tasks_cache',
            () => import('../../features/seerr/views/SeerrSystemView.vue'),
            'tasks',
            false,
          ],
          [
            'jellyseerr/parametres/logs',
            'seerr-settings-logs',
            'jellyseerr.nav.logs',
            () => import('../../features/seerr/views/SeerrSystemView.vue'),
            'logs',
            false,
          ],
          [
            'jellyseerr/parametres/a-propos',
            'seerr-settings-about',
            'jellyseerr.nav.about',
            () => import('../../features/seerr/views/SeerrSystemView.vue'),
            'about',
            false,
          ],
          [
            'jellyseerr/parametres/mises-a-jour',
            'seerr-settings-updates',
            'jellyseerr.nav.updates',
            () => import('../../features/seerr/views/SeerrSystemView.vue'),
            'updates',
            false,
          ],
        ] as const
      ).map(([path, name, titleKey, component, seerrSection, serviceIndex]): RouteRecordRaw => ({
        path,
        name,
        component,
        meta: {
          service: 'seerr',
          titleKey,
          // Utilisateurs, réglages et système de Seerr : admins ; les demandes suivent les droits.
          ...(name === 'seerr' ? {} : { requiresAdmin: true }),
          // Réglages et système : administration, ouverte depuis les paramètres (D140).
          ...(name.startsWith('seerr-settings')
            ? { serviceSettings: true }
            : { tabs: SEERR_ROUTE_TABS }),
          ...(serviceIndex ? { serviceIndex: true } : {}),
          ...(seerrSection ? { seerrSection } : {}),
        },
      })),
      // Clients torrent (P3d) : une seule vue, pilotée par les capacités du client.
      ...(['qbittorrent', 'deluge', 'transmission'] as const).map((client): RouteRecordRaw => ({
        path: client,
        name: client,
        component: () => import('../../features/downloads/TorrentsView.vue'),
        props: { client },
        meta: {
          serviceIndex: true,
          service: client,
          titleKey: `sidebar.nav.${client}`,
          // Pas d'onglets : FAB flottant d'ajout (mobile, P5b.4).
          fab: {
            icon: msAdd,
            labelKey: 'qbittorrent.toolbar.add_title',
            action: 'add',
            index: client,
            testId: 'torrent-add-open',
          },
        },
      })),
      // Usenet (P3d.5) : file et historique, `:client` = SABnzbd ou NZBGet.
      {
        path: 'usenet/:client(sabnzbd|nzbget)',
        name: 'usenet',
        component: () => import('../../features/usenet/UsenetView.vue'),
        meta: {
          serviceIndex: true,
          serviceParam: 'client',
          tabs: USENET_ROUTE_TABS,
          fab: USENET_FAB,
        },
      },
      {
        path: 'usenet/:client(sabnzbd|nzbget)/history',
        name: 'usenet-history',
        component: () => import('../../features/usenet/UsenetHistoryView.vue'),
        meta: {
          serviceParam: 'client',
          titleKey: 'usenet.history.title',
          tabs: USENET_ROUTE_TABS,
          fab: USENET_FAB,
        },
      },
      // Route n° 231 : page Téléchargements agrégée (l'original redirigeait vers qBittorrent).
      {
        path: 'telechargements',
        name: 'downloads',
        component: () => import('../../features/downloads/DownloadsView.vue'),
        meta: { titleKey: 'qbittorrent.page_title' },
      },
      // Ancienne adresse de la page agrégée (route n° 231) : la page unifiée.
      { path: 'medias/:slug/telechargements', redirect: { name: 'downloads' } },
      // Bazarr (P3c.4), aux URL de l'original.
      {
        path: 'bazarr',
        name: 'bazarr',
        component: () => import('../../features/bazarr/views/BazarrIndexView.vue'),
        meta: {
          serviceIndex: true,
          service: 'bazarr',
          titleKey: 'sidebar.nav.bazarr',
          tabs: BAZARR_TABS,
        },
      },
      ...(
        [
          [
            'bazarr/movies',
            'bazarr-movies',
            'bazarr.nav.movies',
            () => import('../../features/bazarr/views/BazarrMoviesView.vue'),
          ],
          [
            'bazarr/series',
            'bazarr-series',
            'bazarr.nav.series',
            () => import('../../features/bazarr/views/BazarrSeriesView.vue'),
          ],
          [
            'bazarr/history',
            'bazarr-history',
            'bazarr.nav.history',
            () => import('../../features/bazarr/views/BazarrHistoryView.vue'),
          ],
          [
            'bazarr/series/:seriesId(\\d+)',
            'bazarr-series-detail',
            'bazarr.series_detail.title',
            () => import('../../features/bazarr/views/BazarrSeriesDetailView.vue'),
          ],
        ] as const
      ).map(([path, name, titleKey, component]): RouteRecordRaw => ({
        path,
        name,
        component,
        meta: { service: 'bazarr', titleKey, tabs: BAZARR_TABS },
      })),
      // TrueNAS (lot 5) : système, processeur, mémoire, pools, alertes.
      {
        path: 'truenas',
        name: 'truenas',
        component: () => import('../../features/truenas/TrueNasView.vue'),
        meta: { serviceIndex: true, service: 'truenas', titleKey: 'truenas.title' },
      },
      // Audible (#459) : séries et livres audio suivis par le compte.
      {
        path: 'audible',
        name: 'audible',
        component: () => import('../../features/audible/AudibleView.vue'),
        meta: {
          serviceIndex: true,
          service: 'audible',
          titleKey: 'audible.title',
          fab: AUDIBLE_FAB,
        },
      },
      // Fiche d'un suivi Audible en page (#532).
      {
        path: 'audible/:id(\\d+)',
        name: 'audible-follow',
        component: () => import('../../features/audible/AudibleFollowView.vue'),
        meta: { service: 'audible', titleKey: 'audible.title', fab: AUDIBLE_FAB },
      },
      // Fiche d'un tome d'un suivi Audible, comme celle d'un film (#532).
      {
        path: 'audible/:id(\\d+)/livres/:asin',
        name: 'audible-book',
        component: () => import('../../features/audible/AudibleBookView.vue'),
        meta: { service: 'audible', titleKey: 'audible.title', fab: AUDIBLE_FAB },
      },
      // Glances (ticket #398, admins) : ressources et conteneurs d'une machine.
      {
        path: 'glances',
        name: 'glances',
        component: () => import('../../features/glances/GlancesView.vue'),
        meta: {
          serviceIndex: true,
          service: 'glances',
          requiresAdmin: true,
          titleKey: 'glances.title',
        },
      },
      // Carte graphique (Vikunja #308, admins) : cartes lues par gpu-dashboard.
      {
        path: 'gpu',
        name: 'gpu',
        component: () => import('../../features/gpu/GpuView.vue'),
        meta: { serviceIndex: true, service: 'gpu', requiresAdmin: true, titleKey: 'gpu.title' },
      },
      // Activité (lot 9 de la refonte Cinéma) : une seule page à onglets pour
      // Tracearr, Tautulli, Plex, Emby et Jellyfin, et « Mon BookOrbit »
      // (#527) (`activity-nav.ts`) ; la vue ramène un onglet fermé au compte au premier qu'il peut voir.
      ...ACTIVITY_SECTIONS.map((section): RouteRecordRaw => ({
        path: ACTIVITY_ROUTES[section].path,
        name: ACTIVITY_ROUTES[section].name,
        component: () => import('../../features/activity/ActivityView.vue'),
        meta: {
          titleKey: section === 'summary' ? 'activity.title' : sectionLabelKey(section),
          requiresAnyService: [...ACTIVITY_SOURCE_IDS],
          // « Mon BookOrbit » suffit (clé personnelle, sans les pages de BookOrbit).
          availableWhen: myBookorbitVisible,
          tabs: ACTIVITY_TABS,
        },
      })),
      // Fiche d'un utilisateur Tracearr (P5d.2, V23), sous l'onglet Utilisateurs :
      // droit d'écriture sur Tracearr (#418).
      {
        path: TRACEARR_USER_ROUTE.path,
        name: TRACEARR_USER_ROUTE.name,
        component: () => import('../../features/activity/TracearrUserView.vue'),
        meta: {
          service: 'tracearr',
          requiresWrite: true,
          titleKey: 'tracearr.user.title',
          tabs: ACTIVITY_TABS,
        },
      },
      // Suivi d'un utilisateur de Plex, d'Emby ou de Jellyfin (lot 8.2) : droit
      // d'écriture sur ce serveur (#418).
      {
        path: SERVER_USER_ROUTE.path,
        name: SERVER_USER_ROUTE.name,
        component: () => import('../../features/activity/WatchProgressUserView.vue'),
        props: (to) => ({ service: String(to.params.service), user: String(to.params.user) }),
        meta: {
          serviceParam: 'service',
          requiresWrite: true,
          titleKey: 'media_server.nav.users',
          requiresAnyService: ['plex', 'emby', 'jellyfin'],
          tabs: ACTIVITY_TABS,
        },
      },
      // Anciennes adresses de Tracearr, de Tautulli, de Plex, d'Emby et de
      // Jellyfin : l'onglet équivalent de la page Activité (leurs noms de
      // route restent valables pour les liens enregistrés).
      ...ACTIVITY_REDIRECTS,
      {
        path: ':pathMatch(.*)*',
        name: 'not-found',
        component: () => import('../../features/errors/NotFoundView.vue'),
        meta: { titleKey: 'error.404.title' },
      },
    ],
  },
];

export function createHubarrRouter(
  pinia: Pinia,
  history: RouterHistory = createWebHistory(basePath()),
  options: GuardOptions = {},
) {
  const router = createRouter({ history, routes });
  installGuards(router, pinia, options);
  installScrollReset(router);
  return router;
}
