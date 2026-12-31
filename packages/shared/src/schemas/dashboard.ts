// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats du tableau de bord (P4.1) : `DashboardController` d'origine, un
// endpoint JSON par carte au lieu des fragments HTML. Chaque
// carte se charge seule ; `available: false` masque la carte (le fragment
// vide de l'original). Les textes (badges, dates relatives) sont composés par
// le front à partir de valeurs brutes.

import { z } from 'zod';
import { hubNowSchema, hubPlaySchema } from './activity-hub';
import { CALENDAR_DOWNLOAD_STATUSES } from './calendar';
import { homeLayoutResponseSchema } from './home-layout';
import { MONITORED_STATUSES } from './monitoring';
import { notificationLogEntrySchema } from './notifications';
import { UPCOMING_SCOPES } from './profile';
import { TORRENT_CLIENTS, torrentSchema, torrentStatsSchema } from './torrents';
import { USENET_CLIENTS } from './usenet';
import { stalledDownloadSchema } from './stalled';

const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();

/**
 * Cible d'un clic : fiche d'une bibliothèque (instance exacte) ou fiche TMDB.
 * Le front en tire le lien et l'aperçu rapide.
 */
export const dashboardRefSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('library'),
    type: z.enum(['movie', 'series']),
    slug: z.string(),
    id: z.number(),
  }),
  z.object({ kind: z.literal('tmdb'), type: z.enum(['movie', 'tv']), id: z.number() }),
]);
export type DashboardRef = z.infer<typeof dashboardRefSchema>;

/**
 * Données de la page (n° 31) : disposition des widgets du compte (lot 9),
 * services utilisables, watchlist (base locale).
 */
export const dashboardPageSchema = z.object({
  home: homeLayoutResponseSchema,
  configured: z.object({
    radarr: z.boolean(),
    sonarr: z.boolean(),
    seerr: z.boolean(),
    tmdb: z.boolean(),
    tautulli: z.boolean(),
    transmission: z.boolean(),
    tracearr: z.boolean(),
    emby: z.boolean(),
    jellyfin: z.boolean(),
    plex: z.boolean(),
    /** Lidarr et Chaptarr : services du widget « Bilan de la semaine » (#378). */
    lidarr: z.boolean(),
    chaptarr: z.boolean(),
    /** Bazarr : widget « Sous-titres manquants » (#379). */
    bazarr: z.boolean(),
    /** Prowlarr : widget « Statistiques des indexeurs » (#383, admins). */
    prowlarr: z.boolean(),
    /**
     * Suivi de lecture du compte sur Plex, Emby ou Jellyfin (widget « Reprendre ») :
     * il suffit du niveau `personal` (lot 26.3).
     */
    resume: z.boolean(),
    truenas: z.boolean(),
    /** Glances (ticket #398) : machine du widget « Charge du serveur » sans TrueNAS. */
    glances: z.boolean().optional(),
    /** gpu-dashboard (Vikunja #308) : widget « Carte graphique ». */
    gpu: z.boolean().optional(),
    /** BookOrbit (#507) : widgets « Livres récents », « Lecture en cours » et tuile des Indicateurs. */
    bookorbit: z.boolean().optional(),
    /**
     * « Mon BookOrbit » (#527) : niveau `personal` au moins et clé personnelle
     * enregistrée (widget des statistiques de lecture du compte).
     */
    myBookorbit: z.boolean().optional(),
    /** Audiobookshelf (#617) : widgets « Livres audio récents », « Écoute en cours » et tuile des Indicateurs. */
    audiobookshelf: z.boolean().optional(),
    /**
     * « Mon Audiobookshelf » (#619) : niveau `personal` au moins et clé
     * personnelle enregistrée (widget des statistiques d'écoute du compte).
     */
    myAudiobookshelf: z.boolean().optional(),
    /** Gluetun (VPN), lisible par le compte. */
    gluetun: z.boolean(),
    /** Au moins un client de téléchargement (torrent ou Usenet) configuré. */
    downloads: z.boolean(),
    /** File d'attente des livres audio lisible par le compte (#539) : widget « Files d'attente ». */
    audiobooks: z.boolean().optional(),
  }),
  watchlist: z.array(
    z.object({
      tmdbId: z.number(),
      mediaType: z.enum(['movie', 'tv']),
      title: z.string(),
      poster: nullableString,
      year: nullableNumber,
      vote: nullableNumber,
    }),
  ),
});
export type DashboardPage = z.infer<typeof dashboardPageSchema>;

export const HERO_BADGES = ['in_library', 'monitored', 'trending'] as const;

export const dashboardHeroSchema = z.object({
  spotlight: z
    .object({
      source: z.enum(['library', 'tmdb']),
      /** Image de fond (fanart Radarr ou backdrop TMDB). */
      url: z.string(),
      title: z.string(),
      overview: nullableString,
      year: nullableNumber,
      runtime: nullableNumber,
      quality: nullableString,
      rating: nullableNumber,
      genres: z.array(z.string()),
      badge: z.enum(HERO_BADGES),
      ref: dashboardRefSchema.nullable(),
    })
    .nullable(),
  stats: z.object({ films: nullableNumber, series: nullableNumber }),
  upcomingCount: z.number(),
});
export type DashboardHero = z.infer<typeof dashboardHeroSchema>;

export const RELEASE_KINDS = ['digital', 'cinema', 'bluray'] as const;

export const upcomingItemSchema = z.object({
  type: z.enum(['movie', 'episode']),
  /** Id du film ou de la série dans l'instance. */
  id: nullableNumber,
  /** Ids externes du film, ou de la série d'un épisode (« Mes séries », ticket #381). */
  tmdbId: nullableNumber,
  tvdbId: nullableNumber,
  title: z.string(),
  year: nullableNumber,
  episodeCode: nullableString,
  episodeTitle: nullableString,
  /** Sortie la plus proche d'un film (badge), `null` pour un épisode. */
  releaseKind: z.enum(RELEASE_KINDS).nullable(),
  network: nullableString,
  poster: nullableString,
  /** Jour de l'événement (« AAAA-MM-JJ »). */
  day: z.string(),
  /** Instant de diffusion d'un épisode (ISO 8601), `null` pour un film. */
  at: nullableString,
  slug: z.string(),
  /**
   * État de téléchargement, comme dans le calendrier (ticket #430) :
   * téléchargé, en cours, manquant, à venir ou non surveillé.
   */
  downloadStatus: z.enum(CALENDAR_DOWNLOAD_STATUSES),
});
export type UpcomingItem = z.infer<typeof upcomingItemSchema>;

export const dashboardUpcomingSchema = z.object({
  available: z.boolean(),
  /**
   * Sorties montrées (ticket #381) : `mine` ne garde que les épisodes des
   * séries regardées par le compte ; demandé sans source de lecture reliée,
   * il revient à `all`.
   */
  scope: z.enum(UPCOMING_SCOPES),
  /** Le compte a une source de lecture reliée (Tracearr, Plex, Emby, Jellyfin). */
  linked: z.boolean(),
  /** Premier jour de la fenêtre de 7 jours (fuseau d'affichage). */
  today: z.string(),
  days: z.number(),
  items: z.array(upcomingItemSchema),
});
export type DashboardUpcoming = z.infer<typeof dashboardUpcomingSchema>;

/**
 * Données supplémentaires du bloc « À traiter » (plan des écarts B1) :
 * manquants surveillés par instance (nombre > 0 seulement) et indexeurs
 * Prowlarr en erreur (`null` : Prowlarr absent, illisible ou injoignable).
 */
export const dashboardAttentionSchema = z.object({
  missing: z.array(
    z.object({
      service: z.enum(['radarr', 'sonarr']),
      slug: z.string(),
      name: z.string(),
      count: z.number().int(),
    }),
  ),
  indexers: z.object({ failing: z.number().int(), names: z.array(z.string()) }).nullable(),
  /** Téléchargements bloqués au-delà du seuil (lot 4), filtrés par droits. */
  stalled: z.array(stalledDownloadSchema),
});
export type DashboardAttention = z.infer<typeof dashboardAttentionSchema>;

export const dashboardRequestsSchema = z.object({
  available: z.boolean(),
  /** Demandes en attente au total (`items` n'en garde que les premières). */
  total: z.number(),
  items: z.array(
    z.object({
      id: z.number(),
      type: z.enum(['movie', 'tv']),
      tmdbId: z.number(),
      title: z.string(),
      poster: nullableString,
      requestedBy: z.string(),
      requestedAt: nullableString,
    }),
  ),
});
export type DashboardRequests = z.infer<typeof dashboardRequestsSchema>;

export const dashboardHealthSchema = z.object({
  chips: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      status: z.enum(MONITORED_STATUSES),
      latencyMs: nullableNumber,
    }),
  ),
});
export type DashboardHealth = z.infer<typeof dashboardHealthSchema>;

/**
 * Statut des services (lot 9.2), lisible par chaque compte : services
 * surveillés qu'il peut lire, statut et disponibilité sur 24 h (`null` sans
 * sonde). La page Monitoring reste réservée aux admins.
 */
export const dashboardStatusSchema = z.object({
  services: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      status: z.enum(MONITORED_STATUSES).nullable(),
      uptimeDay: z.number().min(0).max(1).nullable(),
    }),
  ),
});
export type DashboardStatus = z.infer<typeof dashboardStatusSchema>;

/**
 * État d'une demande Seerr vu par son auteur : en attente, refusée, en échec,
 * puis, une fois approuvée, l'état du média (en cours, partiel, disponible).
 */
export const MY_REQUEST_STATES = [
  'pending',
  'declined',
  'failed',
  'approved',
  'processing',
  'partial',
  'available',
] as const;
export type MyRequestState = (typeof MY_REQUEST_STATES)[number];

/**
 * Mes demandes (lot 9.2) : dernières demandes de l'utilisateur Seerr relié au
 * compte. `linked: false` : aucun utilisateur Seerr relié, donc aucune demande.
 */
export const dashboardMyRequestsSchema = z.object({
  available: z.boolean(),
  linked: z.boolean(),
  items: z.array(
    z.object({
      id: z.number(),
      type: z.enum(['movie', 'tv']),
      tmdbId: z.number(),
      title: z.string(),
      poster: nullableString,
      state: z.enum(MY_REQUEST_STATES),
      requestedAt: nullableString,
    }),
  ),
});
export type DashboardMyRequests = z.infer<typeof dashboardMyRequestsSchema>;

/**
 * Suivi des demandes (#380) : étape réelle d'une demande Seerr, de la demande
 * à la disponibilité sur le serveur média, d'après Seerr, la fiche Radarr ou
 * Sonarr et sa file d'attente. « importing » couvre aussi un fichier importé
 * que le serveur média n'a pas encore vu.
 */
export const REQUEST_TRACK_STAGES = [
  'requested',
  'approved',
  'searching',
  'downloading',
  'importing',
  'available',
] as const;
export type RequestTrackStage = (typeof REQUEST_TRACK_STAGES)[number];

/**
 * Blocages d'une demande : envoi de Seerr en échec, fiche non surveillée,
 * aucune release trouvée (titre sorti), téléchargement en erreur, import bloqué.
 */
export const REQUEST_TRACK_ISSUES = [
  'seerr_failed',
  'not_monitored',
  'no_release',
  'download_error',
  'import_blocked',
] as const;
export type RequestTrackIssue = (typeof REQUEST_TRACK_ISSUES)[number];

/** Demandes détaillées au plus par le widget (le compteur porte sur toutes). */
export const REQUEST_TRACK_MAX_ITEMS = 12;

export const requestTrackItemSchema = z.object({
  id: z.number(),
  type: z.enum(['movie', 'tv']),
  tmdbId: z.number(),
  title: z.string(),
  poster: nullableString,
  /** Demandeur, seulement quand le compte voit les demandes de tous. */
  requestedBy: nullableString,
  requestedAt: nullableString,
  stage: z.enum(REQUEST_TRACK_STAGES),
  issue: z.enum(REQUEST_TRACK_ISSUES).nullable(),
  /** Progression du téléchargement (0 à 100), pendant le téléchargement. */
  progress: nullableNumber,
  /** Fin estimée du téléchargement (ISO 8601). */
  eta: nullableString,
  /** Série : épisodes présents sur le nombre attendu. */
  episodes: z.object({ have: z.number(), total: z.number() }).nullable(),
  /** Fiche Radarr ou Sonarr de la demande (instance, id de la fiche). */
  target: z
    .object({ service: z.enum(['radarr', 'sonarr']), slug: z.string(), id: z.number() })
    .nullable(),
});
export type RequestTrackItem = z.infer<typeof requestTrackItemSchema>;

export const dashboardRequestTrackingSchema = z.object({
  available: z.boolean(),
  /** Le compte voit les demandes de tous (admin) plutôt que les siennes. */
  all: z.boolean(),
  /** `false` : compte sans utilisateur Seerr relié, donc sans demande. */
  linked: z.boolean(),
  /** Demandes en cours (ni refusées, ni disponibles). */
  total: z.number(),
  /** Demandes en cours bloquées. */
  blocked: z.number(),
  /** En cours (bloquées d'abord), puis celles devenues disponibles récemment. */
  items: z.array(requestTrackItemSchema),
});
export type DashboardRequestTracking = z.infer<typeof dashboardRequestTrackingSchema>;

/** Lectures récentes du widget « Activité média en cours ». */
export const DASHBOARD_ACTIVITY_HISTORY = 8;

/**
 * Widget « Activité média en cours » (#603) : lectures en cours fusionnées
 * de toutes les sources lisibles (Tracearr, Tautulli, Plex, Emby, Jellyfin),
 * comme l'onglet « En cours » de la page Activité, et dernières lectures de
 * l'historique fusionné. `available` faux si le compte ne lit aucune source.
 */
export const dashboardActivitySchema = z.object({
  available: z.boolean(),
  now: hubNowSchema,
  history: z.array(hubPlaySchema).max(DASHBOARD_ACTIVITY_HISTORY),
});
export type DashboardActivity = z.infer<typeof dashboardActivitySchema>;

export const dashboardTransmissionSchema = z.object({
  available: z.boolean(),
  error: z.boolean(),
  stats: torrentStatsSchema.nullable(),
  active: z.array(torrentSchema),
});
export type DashboardTransmission = z.infer<typeof dashboardTransmissionSchema>;

export const dashboardRecentSchema = z.object({
  available: z.boolean(),
  items: z.array(
    z.object({
      type: z.enum(['movie', 'series']),
      id: z.number(),
      title: z.string(),
      addedAt: nullableString,
      poster: nullableString,
      downloaded: z.boolean(),
      network: nullableString,
      slug: z.string(),
      /** Correspondance avec les titres vus (Tracearr) : TMDB, TVDB, épisodes. */
      tmdbId: nullableNumber,
      tvdbId: nullableNumber,
      episodeCount: z.number(),
    }),
  ),
});
export type DashboardRecent = z.infer<typeof dashboardRecentSchema>;

export const dashboardTrendingSchema = z.object({
  available: z.boolean(),
  items: z.array(
    z.object({
      id: z.number(),
      type: z.enum(['movie', 'tv']),
      title: z.string(),
      year: nullableNumber,
      poster: nullableString,
      vote: nullableNumber,
    }),
  ),
});
export type DashboardTrending = z.infer<typeof dashboardTrendingSchema>;

export const releaseChipSchema = z.object({
  kind: z.enum(['cinema', 'digital', 'physical', 'first_aired', 'next_episode', 'ended']),
  date: z.string(),
  upcoming: z.boolean(),
});

/** Aperçu rapide (n° 41, 42) : fiche en lecture seule d'un titre TMDB ou d'une bibliothèque. */
export const quickLookDetailSchema = z.object({
  title: z.string(),
  year: nullableNumber,
  poster: nullableString,
  backdrop: nullableString,
  overview: nullableString,
  genres: z.array(z.string()),
  rating: nullableNumber,
  runtime: nullableNumber,
  network: nullableString,
  seasons: nullableNumber,
  status: z.enum(['downloaded', 'monitored', 'missing']).nullable(),
  /** Gérer (fiche de l'instance) si le titre est dans une bibliothèque, sinon Découvrir/Ajouter. */
  action: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('manage'),
      type: z.enum(['movie', 'series']),
      slug: z.string(),
      id: z.number(),
    }),
    z.object({ kind: z.literal('discover'), type: z.enum(['movie', 'tv']), id: z.number() }),
  ]),
  inLibrary: z.boolean(),
  radarrId: nullableNumber,
  sonarrId: nullableNumber,
  airStatus: z.enum(['ended', 'continuing']).nullable(),
  cast: z.array(z.object({ name: z.string(), profile: nullableString })),
  providers: z.array(z.object({ name: z.string(), logo: nullableString })),
  trailerKey: nullableString,
  imdbId: nullableString,
  tmdbId: nullableNumber,
  tmdbType: z.enum(['movie', 'tv']).nullable(),
  posterPath: nullableString,
  releaseDates: z.array(releaseChipSchema),
});
export type QuickLookDetail = z.infer<typeof quickLookDetailSchema>;

// ── Statistiques (lot 13, admins) ────────────────────────────────────────────

/** Jours couverts par le graphique des téléchargements, aujourd'hui compris. */
export const DOWNLOAD_STATS_DAYS = 30;
/** Occupation d'un disque (en %) au-delà de laquelle la carte alerte. */
export const DISK_ALERT_PERCENT = 90;

export const downloadClientIdSchema = z.enum([...TORRENT_CLIENTS, ...USENET_CLIENTS]);
export type DownloadClientId = z.infer<typeof downloadClientIdSchema>;

/**
 * Octets téléchargés par jour de fin (fuseau d'affichage), d'après la liste
 * **actuelle** des clients : rien n'est stocké, un élément retiré d'un client
 * disparaît du graphique.
 */
export const dashboardDownloadsSchema = z.object({
  available: z.boolean(),
  /**
   * `DOWNLOAD_STATS_DAYS` jours, du plus ancien à aujourd'hui (`YYYY-MM-DD`) :
   * octets, éléments terminés et détail par client (du plus gros au plus petit).
   */
  days: z.array(
    z.object({
      day: z.string(),
      bytes: z.number(),
      count: z.number().int(),
      clients: z.array(
        z.object({ id: downloadClientIdSchema, bytes: z.number(), count: z.number().int() }),
      ),
    }),
  ),
  total: z.number(),
  /** Moyenne par jour sur la période. */
  average: z.number(),
  /** Clients lus ; `ok: false` s'il n'a pas répondu (absent du total). */
  clients: z.array(z.object({ id: downloadClientIdSchema, ok: z.boolean() })),
});
export type DashboardDownloads = z.infer<typeof dashboardDownloadsSchema>;

export const diskRootSchema = z.object({
  service: z.enum(['radarr', 'sonarr']),
  instance: z.string(),
  path: z.string(),
});

/**
 * Disques portant les dossiers racines de Radarr et Sonarr, dédoublonnés
 * (même point de montage vu par plusieurs instances).
 */
export const dashboardDisksSchema = z.object({
  available: z.boolean(),
  disks: z.array(
    z.object({
      path: z.string(),
      label: nullableString,
      freeSpace: z.number(),
      totalSpace: z.number(),
      /** 0 à 100, une décimale. */
      usedPercent: z.number(),
      /** Occupation au-delà de `DISK_ALERT_PERCENT`. */
      alert: z.boolean(),
      roots: z.array(diskRootSchema),
    }),
  ),
  /** Instances qui n'ont pas répondu (noms). */
  failed: z.array(z.string()),
});
export type DashboardDisks = z.infer<typeof dashboardDisksSchema>;

/**
 * Débit en direct (lot 9.3) : débits descendant et montant de chaque client
 * de téléchargement lisible par le compte (`ok: false` : injoignable), et
 * état du VPN Gluetun (`null` : Gluetun non configuré ou illisible).
 */
export const dashboardThroughputSchema = z.object({
  clients: z.array(
    z.object({
      id: downloadClientIdSchema,
      ok: z.boolean(),
      /** Octets par seconde. */
      down: z.number(),
      up: z.number(),
      /** Téléchargements en cours. */
      active: z.number().int(),
    }),
  ),
  vpn: z
    .object({
      /** Serveur de contrôle joignable (IP publique lue). */
      ok: z.boolean(),
      /** `running`, `stopped`… tel que rendu par Gluetun. */
      status: nullableString,
      publicIp: nullableString,
      country: nullableString,
      city: nullableString,
      forwardedPort: nullableNumber,
    })
    .nullable(),
});
export type DashboardThroughput = z.infer<typeof dashboardThroughputSchema>;

/** Dernières notifications envoyées (lot 9.3, admins). */
export const DASHBOARD_NOTIFICATIONS_LIMIT = 8;

export const dashboardNotificationsSchema = z.object({
  /** Au moins un canal de notification actif et prêt. */
  enabled: z.boolean(),
  /** Derniers envois, du plus récent au plus ancien. */
  items: z.array(notificationLogEntrySchema).max(DASHBOARD_NOTIFICATIONS_LIMIT),
});
export type DashboardNotifications = z.infer<typeof dashboardNotificationsSchema>;

/** Plus gros titres du widget « Place récupérable » (ticket #377). */
export const DASHBOARD_RECLAIMABLE_TOP = 10;

/** Dernier calcul du Nettoyage ou des Fichiers orphelins, résumé. */
export const reclaimablePartSchema = z.object({
  /** Date du dernier résultat (`null` : jamais calculé). */
  computedAt: z.iso.datetime().nullable(),
  /** Calcul en cours. */
  running: z.boolean(),
  /** Code d'erreur du dernier calcul (`null` : réussi). */
  error: z.string().nullable(),
  /** Titres (Nettoyage) ou entrées (orphelins) du dernier résultat. */
  count: z.number().int().nonnegative(),
  /** Espace qu'ils occupent, en octets. */
  bytes: z.number().nonnegative(),
});
export type ReclaimablePart = z.infer<typeof reclaimablePartSchema>;

/**
 * Widget « Place récupérable » (ticket #377, admins) : synthèse des derniers
 * résultats du Nettoyage (lot 15) et des Fichiers orphelins (lot 16), sans
 * nouveau calcul, et les plus gros titres du Nettoyage.
 */
export const dashboardReclaimableSchema = z.object({
  cleanup: reclaimablePartSchema,
  orphans: reclaimablePartSchema,
  /** Titres du Nettoyage les plus gros, du plus gros au plus petit. */
  top: z
    .array(
      z.object({
        key: z.string(),
        service: z.enum(['radarr', 'sonarr']),
        slug: z.string(),
        id: z.number().int(),
        season: z.number().int().nullable(),
        title: z.string(),
        year: z.number().int().nullable(),
        /** URL distante de l'affiche (TMDB…), jamais une URL de l'instance. */
        poster: z.string().nullable(),
        sizeBytes: z.number().nonnegative(),
        reasons: z.array(z.enum(['unwatched', 'watched_by_all'])),
      }),
    )
    .max(DASHBOARD_RECLAIMABLE_TOP),
});
export type DashboardReclaimable = z.infer<typeof dashboardReclaimableSchema>;

/** Raccourcis du compte (lot 9.3). */
export const HOME_SHORTCUTS_MAX = 12;
export const HOME_SHORTCUT_LABEL_MAX = 40;

/**
 * Cible d'un raccourci : page de Hubarr (chemin relatif à l'application,
 * `/films`, jamais `//…`) ou adresse externe en http(s).
 */
export function isShortcutUrl(value: string): boolean {
  if (/^\/(?![/\\])[^\s]*$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Raccourci interne (page de Hubarr) plutôt qu'externe. */
export const isInternalShortcut = (url: string) => url.startsWith('/');

export const homeShortcutSchema = z.object({
  label: z.string().trim().min(1).max(HOME_SHORTCUT_LABEL_MAX),
  url: z.string().trim().max(2_000).refine(isShortcutUrl),
});
export type HomeShortcut = z.infer<typeof homeShortcutSchema>;

export const homeShortcutsSchema = z.object({
  items: z.array(homeShortcutSchema).max(HOME_SHORTCUTS_MAX),
});
export type HomeShortcuts = z.infer<typeof homeShortcutsSchema>;
