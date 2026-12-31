// SPDX-License-Identifier: AGPL-3.0-or-later
// Construction de l'instance Fastify, séparée du démarrage pour être testable
// avec `app.inject()`. La base est ouverte et migrée par l'appelant
// (`main.ts` ou les tests) ; l'application la ferme à l'arrêt.
//
// Ordre des hooks `onRequest` : session (cookie → session et utilisateur), CSRF
// des mutations, garde « installation requise », puis contrôle d'accès. Les
// routes viennent après.

import { join } from 'node:path';
import Fastify, {
  type FastifyInstance,
  type FastifyPluginAsync,
  type FastifyServerOptions,
} from 'fastify';
import type { Dispatcher } from 'undici';
import { createAppCache, type AppCache } from './cache';
import type { AppDatabase, Db } from './db/client';
import { ServiceHealthCache, type HostResolver } from './integrations/http';
import { LiveHub } from './live/hub';
import { LogBuffer } from './logs';
import { startMetricsLog } from './live/metrics';
import { BODY_LIMIT } from './http/body-limit';
import { registerErrorHandling } from './http/errors';
import { createPrefixResolver, stripBasePath } from './http/base-path';
import { registerZod } from './http/zod';
import { activityHubRoutes } from './modules/activity/hub-routes';
import { activityRoutes } from './modules/activity/routes';
import { arrAdminRoutes } from './modules/arr-admin/routes';
import { authRoutes } from './modules/auth/routes';
import { bazarrRoutes } from './modules/bazarr/routes';
import { bookorbitDiscoverRoutes } from './modules/bookorbit/discover-routes';
import { bookorbitLibraryRoutes } from './modules/bookorbit/library-routes';
import { bookorbitRequestsRoutes } from './modules/bookorbit/requests-routes';
import { bookorbitRoutes } from './modules/bookorbit/routes';
import { audiobookshelfLibraryRoutes } from './modules/audiobookshelf/library-routes';
import { audiobookshelfRoutes } from './modules/audiobookshelf/routes';
import { bootstrapRoutes } from './modules/bootstrap/routes';
import { calendarRoutes } from './modules/calendar/routes';
import { dashboardRoutes } from './modules/dashboard/routes';
import { discoverRoutes } from './modules/discover/routes';
import { eventsRoutes, registerSharedInvalidation } from './modules/events/routes';
import { plexAuthRoutes } from './modules/plex-auth/routes';
import { mediaAuthRoutes } from './modules/media-auth/routes';
import { oidcRoutes } from './modules/oidc/routes';
import { seerrRequestRoutes } from './modules/seerr-request/routes';
import { healthRoutes } from './modules/health/routes';
import { ServiceHealthMonitor } from './modules/health/service-health';
import { instanceRoutes } from './modules/instances/routes';
import { auditAdminRoutes, auditProfileRoutes } from './modules/audit/routes';
import { logsRoutes } from './modules/logs/routes';
import { movieAddRoutes } from './modules/movies/add-routes';
import { movieDetailRoutes } from './modules/movies/detail-routes';
import { moviePagesRoutes } from './modules/movies/pages-routes';
import { movieReleaseRoutes } from './modules/movies/release-routes';
import { movieRoutes } from './modules/movies/routes';
import { seriesDetailRoutes } from './modules/series/detail-routes';
import { seriesEpisodeRoutes } from './modules/series/episode-routes';
import { seriesPagesRoutes } from './modules/series/pages-routes';
import { seriesRoutes } from './modules/series/routes';
import { musicRoutes } from './modules/music/routes';
import { booksRoutes } from './modules/books/routes';
import { settingsRoutes } from './modules/settings/routes';
import type { DiagnoseDeps } from './modules/services/diagnose';
import { profileRoutes } from './modules/profile/routes';
import { prowlarrRoutes } from './modules/prowlarr/routes';
import { searchRoutes } from './modules/search/routes';
import { seerrRoutes } from './modules/seerr/routes';
import { setupRoutes } from './modules/setup/routes';
import { themeRoutes } from './modules/theme/routes';
import { torrentRoutes } from './modules/torrents/routes';
import { tracearrWatchRoutes } from './modules/tracearr-watch/routes';
import { watchProgressRoutes } from './modules/watch-progress/routes';
import { watchedRoutes } from './modules/watched/routes';
import { userRoutes } from './modules/users/routes';
import { TracearrWatchSync, WATCH_SYNC_INTERVAL_MS } from './modules/tracearr-watch/sync';
import { ActivityHistoryStore } from './modules/activity/history-store';
import { AppUpdateChecker } from './modules/app-update/checker';
import { appUpdateRoutes } from './modules/app-update/routes';
import { githubReleasesRoutes } from './modules/github-releases/routes';
import { GithubReleaseWatcher } from './modules/github-releases/watcher';
import { monitoringRoutes } from './modules/monitoring/routes';
import { ServiceMonitor } from './modules/monitoring/monitor';
import { notificationRoutes } from './modules/notifications/routes';
import { pushRoutes } from './modules/notifications/push-routes';
import { mediaImportRoutes } from './modules/media-imports/routes';
import { MediaImportWatcher } from './modules/media-imports/watcher';
import { stalledActionRoutes, stalledSettingsRoutes } from './modules/stalled/routes';
import { StalledWatcher } from './modules/stalled/watcher';
import { DownloadCompletionTracker } from './modules/downloads-done/tracker';
import { SeerrRequestWatcher } from './modules/seerr-watch/watcher';
import { BookorbitRequestWatcher } from './modules/bookorbit/requests-watcher';
import { playbackAlertRoutes } from './modules/playback-alerts/routes';
import { PlaybackAlertWatcher } from './modules/playback-alerts/watcher';
import { autoImportRoutes } from './modules/auto-import/routes';
import { AutoImporter } from './modules/auto-import/service';
import { cleanupRoutes } from './modules/cleanup/routes';
import { CleanupService } from './modules/cleanup/service';
import { orphanRoutes } from './modules/orphans/routes';
import {
  plexLanguageAdminRoutes,
  plexLanguageProfileRoutes,
} from './modules/plex-languages/routes';
import { PlexLanguageService } from './modules/plex-languages/service';
import { OrphanService } from './modules/orphans/service';
import { glancesRoutes } from './modules/glances/routes';
import { gpuRoutes } from './modules/gpu/routes';
import { AnimeSeasonProgressStore } from './modules/anime-season/progress';
import { animeSeasonRoutes } from './modules/anime-season/routes';
import { audibleRoutes } from './modules/audible/routes';
import { audiobooksAdminRoutes } from './modules/audiobooks/routes';
import { AudibleService } from './modules/audible/service';
import { AudiobookAutoSearch } from './modules/audiobooks/auto-search';
import { AudiobookImportWatcher } from './modules/audiobooks/watcher';
import { GlancesService } from './modules/glances/service';
import { GpuService } from './modules/gpu/service';
import { hostRoutes } from './modules/host/routes';
import { HostService } from './modules/host/service';
import { trueNasRoutes } from './modules/truenas/routes';
import { TrueNasService } from './modules/truenas/service';
import { StorageForecaster } from './modules/storage/service';
import { weeklyDigestRoutes } from './modules/weekly-digest/routes';
import { WeeklyDigestService } from './modules/weekly-digest/service';
import { Notifier, type Sleep } from './modules/notifications/notifier';
import { taskRoutes } from './modules/tasks/routes';
import { TaskScheduler } from './modules/tasks/scheduler';
import { usenetRoutes } from './modules/usenet/routes';
import { webRoutes } from './modules/web/routes';
import access from './plugins/access';
import audit from './plugins/audit';
import csrf from './plugins/csrf';
import securityHeaders from './plugins/security-headers';
import serviceGuard from './plugins/service-guard';
import sessions from './plugins/sessions';
import setupGuard from './plugins/setup-guard';

declare module 'fastify' {
  interface FastifyInstance {
    /** Client Drizzle de la base de l'application. */
    db: Db;
    /** Dépendances des appels aux services (disjoncteur, agent HTTP, DNS). */
    upstream: DiagnoseDeps & { health: ServiceHealthCache };
    /** État de santé des services, en cache 10 s. */
    serviceHealth: ServiceHealthMonitor;
    /** Cache SWR, file de rafraîchissement et cache des bibliothèques. */
    cache: AppCache;
    /** Lectures partagées et pollers du flux temps réel (P5.1). */
    live: LiveHub;
    /** Avancement des saisons d'animés en cours de chargement (Découvrir). */
    animeSeasonProgress: AnimeSeasonProgressStore;
    /** Dernières entrées du journal (page « Journaux »). */
    logs: LogBuffer;
    /** Synchronisation des lectures Tracearr (« Vu », lot 7). */
    watchSync: TracearrWatchSync;
    /** Historiques de Plex, Tautulli et Tracearr gardés en base (#336). */
    activityHistory: ActivityHistoryStore;
    /** Tâches planifiées (Paramètres › Tâches planifiées). */
    tasks: TaskScheduler;
    /** Notifications ntfy : bus d'événements, historique (Paramètres › Notifications). */
    notifications: Notifier;
    /** Monitoring des services : sondeur de fond, versions, mises à jour. */
    monitoring: ServiceMonitor;
    /** Avis de nouvelle version de Hubarr (vérifiée avec les mises à jour du monitoring). */
    appUpdate: AppUpdateChecker;
    /** Veille des releases GitHub : dépôts suivis, relevé quotidien, notification `github_release` (Vikunja #287). */
    githubReleases: GithubReleaseWatcher;
    /** Téléchargements bloqués : sondeur, liste d'« À traiter », actions. */
    stalled: StalledWatcher;
    /** Fins de téléchargement (torrent et Usenet) : notification `download_completed` (#356). */
    downloadsDone: DownloadCompletionTracker;
    /** Nouvelles demandes Seerr : notification `seerr_request` (#356). */
    seerrWatch: SeerrRequestWatcher;
    /** Demandes de livres BookOrbit : notifications `bookorbit_request` et `bookorbit_request_available` (#509). */
    bookorbitWatch: BookorbitRequestWatcher;
    mediaImports: MediaImportWatcher;
    /** Service Audible : suivis par compte, relevé périodique, notifications (#459). */
    audible: AudibleService;
    /** Surveillance des téléchargements de livres audio et import automatique dans BookOrbit (#541). */
    audiobookImports: AudiobookImportWatcher;
    /** Recherche et téléchargement automatiques des tomes Audible suivis (#512). */
    audiobookSearch: AudiobookAutoSearch;
    /** Alertes de lecture : sondeur des sessions, dernier relevé. */
    playbackAlerts: PlaybackAlertWatcher;
    /** Import automatique des téléchargements non importés (Radarr/Sonarr). */
    autoImport: AutoImporter;
    /** Suggestions de nettoyage : calcul (tâche planifiée) et actions. */
    cleanup: CleanupService;
    /** Fichiers orphelins : calcul (tâche planifiée) et actions. */
    orphans: OrphanService;
    /** Langues audio et sous-titres automatiques de Plex (lot 17). */
    plexLanguages: PlexLanguageService;
    /** TrueNAS : connexion WebSocket, aperçu, mesures et alertes. */
    truenas: TrueNasService;
    /** Machine qui héberge Hubarr : aperçu, mesures et alertes (ticket #397). */
    host: HostService;
    /** Machine lue par Glances : aperçu, conteneurs, mesures (ticket #398). */
    glances: GlancesService;
    /** Cartes graphiques lues par gpu-dashboard : aperçu, mesures, alertes (Vikunja #308). */
    gpu: GpuService;
    /** Prévision du stockage : relevé horaire des volumes, tendance, notification (lot 38). */
    storage: StorageForecaster;
    /** Résumé de la semaine : envoi hebdomadaire de la notification (lot 39). */
    weeklyDigest: WeeklyDigestService;
  }
}

export type BuildAppOptions = Pick<FastifyServerOptions, 'logger' | 'trustProxy'> & {
  database: AppDatabase;
  /** Dossier des données persistantes (`HUBARR_DATA_DIR`) : avatars. */
  dataDir: string;
  frameAncestors?: string;
  /** Front buildé à servir (absent en développement : Vite le sert). */
  webRoot?: string;
  /** Documentation buildée, servie sur `/docs` (absente en développement). */
  docsRoot?: string;
  /** Préfixe de chemin configuré (`HUBARR_BASE_PATH`, normalisé), `''` à la racine. */
  basePath?: string;
  /** Version affichée (`HUBARR_VERSION`). */
  version?: string;
  /** Horloge injectable (sessions, limitation des connexions) pour les tests. */
  now?: () => number;
  /** Agent HTTP des services (`MockAgent` dans les tests). */
  dispatcher?: Dispatcher;
  /** Résolution DNS de la garde SSRF (tests). */
  resolve?: HostResolver;
  /**
   * Tampon alimenté par la sortie du logger (`createLogStream`) ; sans lui
   * (tests), un tampon vide.
   */
  logBuffer?: LogBuffer;
  /**
   * Période de la synchronisation des lectures Tracearr (15 min par défaut) ;
   * `0` la désactive (tests).
   */
  watchSyncIntervalMs?: number;
  /**
   * Démarre le sondeur du monitoring (serveur réel) ; absent dans les tests,
   * qui lancent les passages eux-mêmes (`app.monitoring.tick()`).
   */
  monitoring?: boolean;
  /**
   * Mesures de l'hôte relevées à chaque passage du monitoring (serveur réel) ;
   * les tests appellent `app.host.tick()` sur un `HostService` dédié.
   */
  hostMetrics?: boolean;
  /** Démarre le sondeur des téléchargements bloqués (serveur réel) ; les tests appellent `tick()`. */
  stalledWatch?: boolean;
  /** Démarre le sondeur des demandes Seerr (serveur réel) ; les tests appellent `tick()`. */
  seerrWatch?: boolean;
  /** Démarre le sondeur des demandes BookOrbit (serveur réel) ; les tests appellent `tick()`. */
  bookorbitWatch?: boolean;
  /** Démarre le sondeur des imports des *arr (serveur réel) ; les tests appellent `tick()`. */
  mediaImports?: boolean;
  /** Planifie le relevé des suivis Audible (serveur réel) ; les tests appellent `checkAll()`. */
  audible?: boolean;
  /** Sondeur des téléchargements de livres audio (#541), toutes les 2 min. */
  audiobookImports?: boolean;
  /** Pause entre deux éléments relevés sur Audible (tests : immédiate). */
  audibleSleep?: (ms: number) => Promise<void>;
  /** Attente imposée par la limite de requêtes d'AniList (#608 ; tests : immédiate). */
  anilistSleep?: (ms: number) => Promise<void>;
  /** Démarre le sondeur des alertes de lecture (serveur réel) ; les tests appellent `tick()`. */
  playbackAlerts?: boolean;
  /** Démarre l'écoute de Plex des langues automatiques (serveur réel) ; les tests appellent `tick()`. */
  plexLanguages?: boolean;
  /** Planifie l'envoi du résumé de la semaine (serveur réel) ; les tests appellent `send()`. */
  weeklyDigest?: boolean;
  /** Relecture complète quotidienne des historiques (serveur réel) ; les tests appellent `checkAll()`. */
  activityHistoryCheck?: boolean;
  /** Attente avant un nouvel essai de notification (tests : immédiate). */
  notificationSleep?: Sleep;
  /** Battement des flux temps réel, avec relecture de la session (15 s ; tests : court). */
  eventsHeartbeatMs?: number;
  /**
   * Effacement des erreurs ZFS des disques TrueNAS (`HUBARR_TRUENAS_ZPOOL_CLEAR`,
   * #456) : sans lui, ni réglages ni routes.
   */
  truenasZpoolClear?: boolean;
  /** Routes supplémentaires, enregistrées après les plugins (tests). */
  routes?: FastifyPluginAsync[];
};

export function buildApp(options: BuildAppOptions): FastifyInstance {
  const basePath = options.basePath ?? '';
  const prefixOf = createPrefixResolver(basePath, options.trustProxy ?? false);
  const app = Fastify({
    logger: options.logger ?? false,
    trustProxy: options.trustProxy ?? false,
    bodyLimit: BODY_LIMIT,
    // Le proxy transmet `/hubarr/…` : les routes ne voient que `/…` (sans
    // préfixe configuré, l'URL est rendue telle quelle).
    rewriteUrl: (request) => stripBasePath(request.url ?? '/', basePath),
  });
  app.decorate('db', options.database.db);
  app.decorate('logs', options.logBuffer ?? new LogBuffer());
  const upstream: DiagnoseDeps & { health: ServiceHealthCache } = {
    health: new ServiceHealthCache(options.now ? { now: options.now } : {}),
    ...(options.dispatcher ? { dispatcher: options.dispatcher } : {}),
    ...(options.resolve ? { resolve: options.resolve } : {}),
    // TrueNAS se diagnostique par sa connexion WebSocket (posée une fois le service créé).
    truenas: (overrides) => app.truenas.diagnose(overrides),
  };
  app.decorate('upstream', upstream);
  app.decorate(
    'serviceHealth',
    new ServiceHealthMonitor({
      db: options.database.db,
      deps: upstream,
      pingers: { truenas: () => app.truenas.ping() },
      ...(options.now ? { now: options.now } : {}),
    }),
  );
  app.decorate('cache', createAppCache(app, options.now ? { now: options.now } : {}));
  app.decorate(
    'live',
    new LiveHub({ ...(options.now ? { now: options.now } : {}), logger: app.log }),
  );
  app.decorate('animeSeasonProgress', new AnimeSeasonProgressStore());
  const stopMetrics = startMetricsLog(app);
  app.decorate('watchSync', new TracearrWatchSync(app, options.now));
  const watchSyncInterval = options.watchSyncIntervalMs ?? WATCH_SYNC_INTERVAL_MS;
  const stopWatchSync =
    watchSyncInterval > 0 ? app.watchSync.start(watchSyncInterval) : () => undefined;
  app.decorate('activityHistory', new ActivityHistoryStore(app, options.now));
  const stopActivityHistory =
    options.activityHistoryCheck === true ? app.activityHistory.start() : () => undefined;
  // Tâches désactivées par défaut : rien n'est planifié tant qu'un admin ne les active pas.
  app.decorate('tasks', new TaskScheduler(app, options.now));
  const stopTasks = app.tasks.start();
  app.decorate(
    'notifications',
    new Notifier({
      db: options.database.db,
      dispatcher: options.dispatcher,
      logger: app.log,
      ...(options.notificationSleep ? { sleep: options.notificationSleep } : {}),
      ...(options.now ? { now: options.now } : {}),
    }),
  );
  const stopNotifications = app.notifications.start();
  app.decorate(
    'appUpdate',
    new AppUpdateChecker(app, {
      version: options.version ?? '0.0.0-dev',
      ...(options.now ? { now: options.now } : {}),
    }),
  );
  app.decorate('githubReleases', new GithubReleaseWatcher(app, options.now));
  app.decorate('monitoring', new ServiceMonitor(app, options.now ? { now: options.now } : {}));
  const stopMonitoring = options.monitoring === true ? app.monitoring.start() : () => undefined;
  app.decorate(
    'truenas',
    new TrueNasService(app, {
      ...(options.now ? { now: options.now } : {}),
      resolve: options.resolve,
      zpoolClear: options.truenasZpoolClear === true,
    }),
  );
  app.decorate(
    'host',
    new HostService(app, {
      ...(options.now ? { now: options.now } : {}),
      sampling: options.hostMetrics === true,
    }),
  );
  app.decorate('glances', new GlancesService(app, options.now ? { now: options.now } : {}));
  app.decorate('gpu', new GpuService(app, options.now ? { now: options.now } : {}));
  app.decorate('storage', new StorageForecaster(app, options.now ? { now: options.now } : {}));
  app.decorate('downloadsDone', new DownloadCompletionTracker(app));
  app.decorate('stalled', new StalledWatcher(app, options.now ? { now: options.now } : {}));
  const stopStalled = options.stalledWatch === true ? app.stalled.start() : () => undefined;
  app.decorate('seerrWatch', new SeerrRequestWatcher(app));
  const stopSeerrWatch = options.seerrWatch === true ? app.seerrWatch.start() : () => undefined;
  app.decorate('bookorbitWatch', new BookorbitRequestWatcher(app));
  const stopBookorbitWatch =
    options.bookorbitWatch === true ? app.bookorbitWatch.start() : () => undefined;
  app.decorate(
    'mediaImports',
    new MediaImportWatcher(app, options.now ? { now: options.now } : {}),
  );
  const stopMediaImports =
    options.mediaImports === true ? app.mediaImports.start() : () => undefined;
  app.decorate(
    'audible',
    new AudibleService(app, {
      ...(options.now ? { now: options.now } : {}),
      ...(options.audibleSleep ? { sleep: options.audibleSleep } : {}),
    }),
  );
  const stopAudible = options.audible === true ? app.audible.start() : () => undefined;
  app.decorate('audiobookImports', new AudiobookImportWatcher(app));
  const stopAudiobookImports =
    options.audiobookImports === true ? app.audiobookImports.start() : () => undefined;
  app.decorate(
    'audiobookSearch',
    new AudiobookAutoSearch(app, options.audibleSleep ? { sleep: options.audibleSleep } : {}),
  );
  // Un tome qui vient de sortir est cherché aussitôt après le relevé Audible.
  app.audible.onChecked(() => {
    void app.audiobookSearch.tick().catch((error: unknown) => {
      app.log.warn({ err: error }, 'livres audio : recherche automatique en échec');
    });
  });
  app.decorate(
    'playbackAlerts',
    new PlaybackAlertWatcher(app, options.now ? { now: options.now } : {}),
  );
  const stopPlayback =
    options.playbackAlerts === true ? app.playbackAlerts.start() : () => undefined;
  app.decorate('autoImport', new AutoImporter(app, options.now ? { now: options.now } : {}));
  app.decorate('cleanup', new CleanupService(app, options.now));
  app.decorate('orphans', new OrphanService(app));
  app.decorate(
    'plexLanguages',
    new PlexLanguageService(app, options.now ? { now: options.now } : {}),
  );
  const stopPlexLanguages =
    options.plexLanguages === true ? app.plexLanguages.start() : () => undefined;
  app.decorate('weeklyDigest', new WeeklyDigestService(app, options.now));
  const stopWeeklyDigest =
    options.weeklyDigest === true ? app.weeklyDigest.start() : () => undefined;
  app.addHook('onClose', async () => {
    stopMetrics();
    stopWatchSync();
    stopActivityHistory();
    stopTasks();
    stopNotifications();
    stopMonitoring();
    stopStalled();
    stopSeerrWatch();
    stopBookorbitWatch();
    stopMediaImports();
    stopAudible();
    stopAudiobookImports();
    stopPlayback();
    stopPlexLanguages();
    stopWeeklyDigest();
    await app.monitoring.idle();
    await app.stalled.idle();
    await app.seerrWatch.idle();
    await app.bookorbitWatch.idle();
    await app.mediaImports.idle();
    await app.audible.idle();
    await app.audiobookImports.idle();
    await app.audiobookSearch.idle();
    await app.playbackAlerts.idle();
    await app.autoImport.idle();
    await app.plexLanguages.idle();
    await app.weeklyDigest.idle();
    app.truenas.close();
    app.host.close();
    await app.watchSync.idle();
    await app.activityHistory.idle();
    await app.tasks.idle();
    await app.notifications.idle();
    // Les rafraîchissements en cours se terminent avant la fermeture de la base.
    await app.cache.queue.close();
    options.database.close();
  });

  const now = options.now ? { now: options.now } : {};
  registerZod(app);
  registerErrorHandling(app);
  registerSharedInvalidation(app);
  void app.register(
    securityHeaders,
    options.frameAncestors === undefined ? {} : { frameAncestors: options.frameAncestors },
  );
  void app.register(sessions, { ...now, prefixOf });
  void app.register(audit, now);
  void app.register(csrf);
  void app.register(setupGuard);
  void app.register(access);
  void app.register(serviceGuard);

  void app.register(healthRoutes, now);
  void app.register(bootstrapRoutes, { version: options.version ?? '0.0.0-dev' });
  void app.register(themeRoutes);
  void app.register(setupRoutes, now);
  void app.register(authRoutes, now);
  void app.register(profileRoutes, { avatarsDir: join(options.dataDir, 'avatars'), ...now });
  void app.register(settingsRoutes);
  void app.register(instanceRoutes);
  void app.register(userRoutes);
  void app.register(plexAuthRoutes, { avatarsDir: join(options.dataDir, 'avatars'), ...now });
  void app.register(mediaAuthRoutes, { version: options.version ?? '0.0.0-dev', ...now });
  void app.register(oidcRoutes, { prefixOf, ...now });
  void app.register(seerrRequestRoutes);
  void app.register(taskRoutes);
  void app.register(notificationRoutes);
  void app.register(pushRoutes);
  void app.register(mediaImportRoutes);
  void app.register(monitoringRoutes, now);
  void app.register(appUpdateRoutes);
  void app.register(githubReleasesRoutes);
  void app.register(stalledSettingsRoutes);
  void app.register(stalledActionRoutes);
  void app.register(playbackAlertRoutes);
  void app.register(trueNasRoutes);
  void app.register(hostRoutes);
  void app.register(glancesRoutes);
  void app.register(gpuRoutes);
  void app.register(audibleRoutes);
  void app.register(audiobooksAdminRoutes);
  void app.register(logsRoutes);
  void app.register(auditAdminRoutes);
  void app.register(auditProfileRoutes);
  void app.register(movieRoutes);
  void app.register(movieDetailRoutes);
  void app.register(movieReleaseRoutes);
  void app.register(movieAddRoutes);
  void app.register(moviePagesRoutes);
  void app.register(seriesRoutes);
  void app.register(seriesDetailRoutes, now);
  void app.register(musicRoutes, now);
  void app.register(booksRoutes, now);
  void app.register(seriesEpisodeRoutes);
  void app.register(seriesPagesRoutes);
  void app.register(arrAdminRoutes);
  void app.register(autoImportRoutes);
  void app.register(cleanupRoutes);
  void app.register(orphanRoutes);
  void app.register(plexLanguageAdminRoutes);
  void app.register(plexLanguageProfileRoutes);
  void app.register(prowlarrRoutes);
  void app.register(bazarrRoutes);
  void app.register(bookorbitRoutes, options.now ? { now: options.now } : {});
  void app.register(audiobookshelfRoutes, options.now ? { now: options.now } : {});
  void app.register(audiobookshelfLibraryRoutes, options.now ? { now: options.now } : {});
  void app.register(bookorbitLibraryRoutes, options.now ? { now: options.now } : {});
  void app.register(bookorbitDiscoverRoutes, options.now ? { now: options.now } : {});
  void app.register(bookorbitRequestsRoutes, options.now ? { now: options.now } : {});
  void app.register(torrentRoutes);
  void app.register(usenetRoutes);
  void app.register(activityRoutes);
  void app.register(activityHubRoutes);
  void app.register(tracearrWatchRoutes);
  void app.register(watchProgressRoutes);
  void app.register(watchedRoutes);
  void app.register(seerrRoutes);
  void app.register(discoverRoutes);
  void app.register(animeSeasonRoutes, {
    ...(options.now ? { now: options.now } : {}),
    ...(options.anilistSleep ? { sleep: options.anilistSleep } : {}),
  });
  void app.register(calendarRoutes, now);
  void app.register(searchRoutes);
  void app.register(dashboardRoutes, now);
  void app.register(weeklyDigestRoutes, now);
  void app.register(eventsRoutes, {
    ...(options.eventsHeartbeatMs === undefined ? {} : { heartbeatMs: options.eventsHeartbeatMs }),
  });
  for (const routes of options.routes ?? []) void app.register(routes);
  // En dernier : `GET /*` ne prend que ce qu'aucune autre route ne sert.
  void app.register(webRoutes, {
    webRoot: options.webRoot,
    docsRoot: options.docsRoot,
    frameAncestors: options.frameAncestors,
    prefixOf,
  });
  return app;
}
