// SPDX-License-Identifier: AGPL-3.0-or-later
// Schéma de la base SQLite. Toute modification passe par `make db-generate`, qui
// écrit une nouvelle migration SQL dans `db/migrations` ; un test vérifie que
// schéma et migrations restent synchronisés.
//
// Conventions : horodatages en millisecondes (`timestamp_ms`), valeurs libres en
// JSON validé par zod côté application, e-mails stockés en minuscules.

import {
  ACCESS_LEVELS,
  ANIME_SEASONS,
  MEDIA_TYPES,
  STORAGE_SOURCES,
  USER_ROLES,
} from '@hubarr/shared';
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

const createdAt = () =>
  integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date());

const updatedAt = () =>
  integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date());

/**
 * Comptes : l'admin créé par l'assistant, puis ceux qu'ajoute un admin ou
 * qu'il importe de Plex (lot 7).
 */
export const users = sqliteTable(
  'user',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    email: text('email').notNull().unique(),
    /** Hash argon2id ; vide pour un compte importé de Plex sans mot de passe local. */
    passwordHash: text('password_hash').notNull(),
    role: text('role', { enum: USER_ROLES }).notNull().default('user'),
    displayName: text('display_name'),
    /** Nom du fichier dans `<data>/avatars`, jamais un chemin. */
    avatarFile: text('avatar_file'),
    /** Identité Tracearr associée (lectures « Vu »), jamais envoyée au navigateur. */
    tracearrUserId: text('tracearr_user_id'),
    /** Préférences du compte (`UserPreferences`), relues avec `parseUserPreferences`. */
    preferences: text('preferences', { mode: 'json' }).$type<unknown>(),
    createdAt: createdAt(),
    lastLoginAt: integer('last_login_at', { mode: 'timestamp_ms' }),
    /** Identifiant du compte plex.tv (import et connexion avec Plex). */
    plexId: text('plex_id'),
    plexUsername: text('plex_username'),
    /**
     * Image plex.tv d'où vient l'avatar actuel, jamais envoyée au navigateur ;
     * `null` si l'avatar n'en vient pas (un avatar choisi dans le profil n'est
     * pas remplacé par un nouvel import).
     */
    plexThumb: text('plex_thumb'),
    /** Utilisateur Seerr des demandes choisi par l'admin ; `null` : lien automatique. */
    seerrUserId: integer('seerr_user_id'),
    /** Utilisateur Emby relié par l'admin (suivi de lecture, lot 8.2). */
    embyUserId: text('emby_user_id'),
    /** Utilisateur Jellyfin relié par l'admin (suivi de lecture, lot 28). */
    jellyfinUserId: text('jellyfin_user_id'),
    /** Émetteur et identifiant (`sub`) du compte chez le fournisseur OpenID Connect (lot 40). */
    oidcIssuer: text('oidc_issuer'),
    oidcSubject: text('oidc_subject'),
    /**
     * Clé d'API BookOrbit personnelle (#527), saisie dans le Profil : statistiques
     * de lecture de son propriétaire (« Mon BookOrbit »). Jamais envoyée au navigateur.
     */
    bookorbitApiKey: text('bookorbit_api_key'),
    /**
     * Clé d'API Audiobookshelf personnelle (#619), saisie dans le Profil :
     * statistiques d'écoute de son utilisateur (« Mon Audiobookshelf »). Jamais
     * envoyée au navigateur.
     */
    audiobookshelfApiKey: text('audiobookshelf_api_key'),
  },
  (table) => [
    uniqueIndex('user_plex_id_uq').on(table.plexId),
    uniqueIndex('user_oidc_uq').on(table.oidcIssuer, table.oidcSubject),
  ],
);

/**
 * Comptes inconnus venus du fournisseur OpenID Connect (lot 40), en attente de
 * la validation d'un admin : aucun compte n'existe avant la validation.
 */
export const oidcRequests = sqliteTable(
  'oidc_request',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    issuer: text('issuer').notNull(),
    subject: text('subject').notNull(),
    name: text('name').notNull(),
    email: text('email'),
    emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
    username: text('username'),
    createdAt: createdAt(),
    lastAttemptAt: integer('last_attempt_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [uniqueIndex('oidc_request_subject_uq').on(table.issuer, table.subject)],
);

/** Sessions HTTP (store de `@fastify/session`, P0.6). */
export const sessions = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    /** Nul tant que la session n'est pas authentifiée. */
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
    data: text('data', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('session_expires_at_idx').on(table.expiresAt),
    index('session_user_id_idx').on(table.userId),
  ],
);

/** Réglages clé-valeur (préférences d'affichage, dashboard, thème, état de l'installation). */
export const settings = sqliteTable('setting', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).$type<unknown>(),
  updatedAt: updatedAt(),
});

/**
 * Instances de **tous** les services (et plus seulement Radarr/Sonarr comme dans
 * l'original). Le multi-instances reste limité à Radarr/Sonarr dans l'UI.
 */
export const serviceInstances = sqliteTable(
  'service_instance',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    type: text('type').notNull(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    url: text('url').notNull(),
    /** Clé d'API, ou utilisateur et mot de passe selon le service. En clair. */
    credentials: text('credentials', { mode: 'json' })
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    /** Options propres au service (`defaultQualityProfileId`…). */
    options: text('options', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
    enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
    position: integer('position').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('service_instance_type_slug_uq').on(table.type, table.slug),
    index('service_instance_type_position_idx').on(table.type, table.position),
  ],
);

/**
 * Droits d'un compte non admin sur un service : par instance pour
 * Radarr/Sonarr (`instance_id`), par service sinon (`instance_id` nul).
 * Supprimés avec le compte ou l'instance.
 */
export const userPermissions = sqliteTable(
  'user_permission',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    service: text('service').notNull(),
    instanceId: integer('instance_id').references(() => serviceInstances.id, {
      onDelete: 'cascade',
    }),
    level: text('level', { enum: ACCESS_LEVELS }).notNull(),
  },
  (table) => [
    index('user_permission_user_idx').on(table.userId),
    uniqueIndex('user_permission_scope_uq').on(table.userId, table.service, table.instanceId),
  ],
);

/** Watchlist TMDB, globale (sans lien avec un utilisateur, comme l'original). */
export const watchlistItems = sqliteTable(
  'watchlist_item',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tmdbId: integer('tmdb_id').notNull(),
    mediaType: text('media_type', { enum: MEDIA_TYPES }).notNull(),
    title: text('title').notNull(),
    posterPath: text('poster_path'),
    vote: real('vote'),
    year: integer('year'),
    addedAt: integer('added_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    notes: text('notes'),
  },
  (table) => [uniqueIndex('watchlist_item_tmdb_media_uq').on(table.tmdbId, table.mediaType)],
);

/**
 * Correspondances AniList → TVDB mémorisées depuis l'écran « Saison d'animés »
 * (#610) : choix manuel d'une ligne « à vérifier », repris à chaque aperçu
 * avant la table AniList → TVDB et la recherche par titre. Globales (toutes
 * les instances Sonarr) ; titres et saison gardés pour la liste.
 */
export const animeMappings = sqliteTable('anime_mapping', {
  anilistId: integer('anilist_id').primaryKey(),
  tvdbId: integer('tvdb_id').notNull(),
  /** Titre affiché de l'animé sur AniList. */
  title: text('title').notNull(),
  tvdbTitle: text('tvdb_title').notNull(),
  tvdbYear: integer('tvdb_year'),
  season: text('season', { enum: ANIME_SEASONS }),
  year: integer('year'),
  createdAt: createdAt(),
});

/**
 * Lectures Tracearr synchronisées (lot 7, « Vu ») : une ligne par lecture
 * (chaîne de reprises), pour les seules identités associées à un compte.
 * Films : `tmdbId` du film ; épisodes : `tmdbId`/`tvdbId` de la série.
 */
export const tracearrWatch = sqliteTable(
  'tracearr_watch',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tracearrUserId: text('tracearr_user_id').notNull(),
    /** Identifiant de la lecture côté Tracearr (unique). */
    recordId: text('record_id').notNull(),
    mediaType: text('media_type', { enum: ['movie', 'episode'] }).notNull(),
    tmdbId: integer('tmdb_id'),
    tvdbId: integer('tvdb_id'),
    season: integer('season'),
    episode: integer('episode'),
    watchedAt: integer('watched_at', { mode: 'timestamp_ms' }).notNull(),
    /** Progression en pourcentage (0-100). */
    percent: integer('percent').notNull().default(0),
    watched: integer('watched', { mode: 'boolean' }).notNull().default(false),
  },
  (table) => [
    uniqueIndex('tracearr_watch_record_uq').on(table.recordId),
    index('tracearr_watch_user_idx').on(table.tracearrUserId, table.mediaType),
  ],
);

/** État de la synchronisation, par identité Tracearr. */
export const tracearrSync = sqliteTable('tracearr_sync', {
  tracearrUserId: text('tracearr_user_id').primaryKey(),
  /** Début de la lecture la plus récente importée (curseur incrémental). */
  cursorAt: integer('cursor_at', { mode: 'timestamp_ms' }),
  lastRunAt: integer('last_run_at', { mode: 'timestamp_ms' }),
  /** Code d'erreur du dernier passage (`null` : réussi). */
  lastError: text('last_error'),
});

/**
 * Canaux de notification (lot 14) : ntfy, Discord, Pushover, webhook. La
 * configuration (JSON validé par zod) garde les secrets : jamais renvoyée telle
 * quelle au navigateur, ni exportée.
 */
export const notificationChannel = sqliteTable('notification_channel', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** `NotificationChannelType`, fixe après la création. */
  type: text('type').notNull(),
  name: text('name').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  config: text('config', { mode: 'json' }).$type<unknown>().notNull(),
  /** Types d'événements cochés et leur priorité (`NotificationEventConfigs`). */
  events: text('events', { mode: 'json' }).$type<unknown>().notNull(),
  /** Sources dont les imports sont envoyés (`media_imported`, #458), `string[]`. */
  importSources: text('import_sources', { mode: 'json' }).$type<unknown>().notNull().default([]),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/**
 * Abonnements web push (lot 14.2) : un par navigateur, rattaché à un compte
 * (supprimé avec lui). Les clés de chiffrement (`p256dh`, `auth`) ne sortent
 * jamais du serveur.
 */
export const pushSubscription = sqliteTable(
  'push_subscription',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Adresse du service de push (FCM, Mozilla, Apple…), unique. */
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    /** Nom de l'appareil proposé par le navigateur. */
    label: text('label').notNull().default(''),
    /** Types d'événements choisis (`NotificationEvent[]`). */
    events: text('events', { mode: 'json' }).$type<unknown>().notNull(),
    /** Sources dont les imports sont reçus (`media_imported`, #458), `string[]`. */
    importSources: text('import_sources', { mode: 'json' }).$type<unknown>().notNull().default([]),
    lastSuccessAt: integer('last_success_at', { mode: 'timestamp_ms' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('push_subscription_endpoint_uq').on(table.endpoint),
    index('push_subscription_user_idx').on(table.userId),
  ],
);

/**
 * Envois de notifications (lots 2 et 14) : historique des 30 derniers jours
 * (purge planifiée) et anti-répétition (dernier envoi réussi d'une même clé sur
 * un même canal).
 */
export const notificationLog = sqliteTable(
  'notification_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    /** Type d'événement (`NotificationEvent`) ou `test`. */
    event: text('event').notNull(),
    /**
     * Canal de l'envoi, sans clé étrangère : l'historique d'un canal supprimé
     * reste lisible (nom et type copiés).
     */
    channelId: integer('channel_id'),
    channelName: text('channel_name'),
    channelType: text('channel_type'),
    /** Clé de déduplication de l'émetteur, nulle pour un test. */
    dedupKey: text('dedup_key'),
    title: text('title').notNull(),
    status: text('status', { enum: ['sent', 'failed'] }).notNull(),
    /** Motif d'échec (`NotificationErrorCode`). */
    error: text('error'),
    httpStatus: integer('http_status'),
  },
  (table) => [
    index('notification_log_created_idx').on(table.createdAt),
    index('notification_log_dedup_idx').on(table.channelId, table.dedupKey, table.createdAt),
  ],
);

/**
 * Éléments suivis pour leurs imports (#458) : bouton « Me notifier des
 * sorties » d'un film, d'une série, d'un artiste, d'un album ou d'un livre,
 * propre à chaque compte (supprimé avec lui). Une ligne dont l'instance ou
 * l'élément a disparu est supprimée par le nettoyage quotidien.
 */
export const mediaFollow = sqliteTable(
  'media_follow',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** `ImportFollowKind`. */
    kind: text('kind').notNull(),
    /** Source (`radarr:films`, `chaptarr`) : clé de droit de l'instance. */
    source: text('source').notNull(),
    /** Instance (`null` pour Chaptarr, service unique). */
    slug: text('slug'),
    /** Identifiant de l'élément dans le *arr. */
    itemId: integer('item_id').notNull(),
    /** Titre affiché dans le Profil, copié au moment du suivi. */
    title: text('title').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('media_follow_uq').on(table.userId, table.kind, table.source, table.itemId),
    index('media_follow_source_idx').on(table.source, table.kind, table.itemId),
  ],
);

/**
 * Suivis Audible (#459) : une série ou un livre du catalogue d'Audible suivi
 * par un compte, sur un marché. Dernier relevé et son motif d'échec.
 */
export const audibleFollow = sqliteTable(
  'audible_follow',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** `series` ou `book`. */
    kind: text('kind').notNull(),
    asin: text('asin').notNull(),
    /** Marché (`us`, `fr`…). */
    market: text('market').notNull(),
    title: text('title').notNull(),
    authors: text('authors').notNull().default(''),
    /** Fichier de la couverture (proxy), `null` sans image. */
    image: text('image'),
    lastCheckedAt: integer('last_checked_at', { mode: 'timestamp_ms' }),
    /** Motif du dernier relevé en échec (`audible.error.<code>`). */
    lastError: text('last_error'),
    /** Suivi actif (#533), comme une série suivie dans Sonarr. */
    monitored: integer('monitored', { mode: 'boolean' }).notNull().default(true),
    /** Tomes découverts par un relevé suivis d'office (#533). */
    monitorNew: integer('monitor_new', { mode: 'boolean' }).notNull().default(true),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('audible_follow_uq').on(table.userId, table.kind, table.asin, table.market),
    index('audible_follow_item_idx').on(table.kind, table.asin, table.market),
  ],
);

/** Tomes connus d'un suivi Audible (#459) : date, numéro, sortie déjà notifiée, suivi (#533). */
export const audibleBook = sqliteTable(
  'audible_book',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    followId: integer('follow_id')
      .notNull()
      .references(() => audibleFollow.id, { onDelete: 'cascade' }),
    asin: text('asin').notNull(),
    title: text('title').notNull(),
    subtitle: text('subtitle'),
    sequence: text('sequence'),
    /** `AAAA-MM-JJ` ; `2200-01-01` : date inconnue. */
    releaseDate: text('release_date'),
    image: text('image'),
    authors: text('authors').notNull().default(''),
    /** Sortie déjà notifiée (ou déjà sortie au premier relevé). */
    releasedNotified: integer('released_notified', { mode: 'boolean' }).notNull().default(false),
    /** Tome suivi (#533) : cherché et téléchargé par la chaîne « Livres audio ». */
    monitored: integer('monitored', { mode: 'boolean' }).notNull().default(true),
  },
  (table) => [uniqueIndex('audible_book_uq').on(table.followId, table.asin)],
);

/**
 * Téléchargements de la chaîne « Livres audio » (#531) : version d'un livre
 * Audible (ASIN, marché) envoyée à un client, identifiant du téléchargement
 * chez ce client (hash du torrent, `nzo_id` de SABnzbd, `NZBID` de NZBGet) et
 * état. Partagés entre les comptes qui suivent le livre : le dernier en date
 * est l'état du livre. L'import dans BookOrbit (#511) s'en sert.
 */
export const audiobookDownloads = sqliteTable(
  'audiobook_download',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    asin: text('asin').notNull(),
    market: text('market').notNull(),
    /** Compte qui l'a lancé ; `null` : automatique (#512) ou compte supprimé. */
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    /** Version choisie (résultat de Prowlarr). */
    guid: text('guid').notNull(),
    release: text('release').notNull(),
    indexerId: integer('indexer_id'),
    indexer: text('indexer').notNull(),
    protocol: text('protocol').notNull(),
    size: integer('size').notNull().default(0),
    /** Client de téléchargement (`qbittorrent`, `sabnzbd`…) et catégorie donnée. */
    client: text('client').notNull(),
    category: text('category').notNull().default(''),
    /** Identifiant chez le client ; `null` si l'envoi a échoué avant. */
    downloadId: text('download_id'),
    /** `AUDIOBOOK_DOWNLOAD_STATES`. */
    state: text('state').notNull(),
    /** Motif d'un échec (`audiobooks.download_error.<code>`). */
    error: text('error'),
    /** Livre créé dans BookOrbit par l'import (#511). */
    bookorbitBookId: integer('bookorbit_book_id'),
    /** Fichiers envoyés à BookOrbit par l'import (#511). */
    importedFiles: integer('imported_files'),
    /** Motif du dernier import en échec (`AUDIOBOOK_IMPORT_ERRORS`, #511). */
    importError: text('import_error'),
    createdAt: createdAt(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('audiobook_download_book_idx').on(table.asin, table.market),
    index('audiobook_download_state_idx').on(table.state),
  ],
);

/**
 * Recherches automatiques de la chaîne « Livres audio » restées sans
 * téléchargement (#512) : une ligne par livre Audible (ASIN, marché), avec le
 * nombre d'essais, le dernier motif et le prochain essai (`null` : abandon
 * après 30 jours). La ligne disparaît dès qu'une version est envoyée au client,
 * ou quand « Chercher les manquants » relance le livre.
 */
export const audiobookSearches = sqliteTable(
  'audiobook_search',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    asin: text('asin').notNull(),
    market: text('market').notNull(),
    attempts: integer('attempts').notNull().default(1),
    /** `AUDIOBOOK_SEARCH_FAILURES`. */
    reason: text('reason').notNull(),
    firstAttemptAt: integer('first_attempt_at', { mode: 'timestamp_ms' }).notNull(),
    lastAttemptAt: integer('last_attempt_at', { mode: 'timestamp_ms' }).notNull(),
    nextAttemptAt: integer('next_attempt_at', { mode: 'timestamp_ms' }),
  },
  (table) => [uniqueIndex('audiobook_search_book_uq').on(table.asin, table.market)],
);

/**
 * Sondes du monitoring (lot 3) : une ligne par sonde d'une cible (`radarr:films`,
 * `prowlarr`…). Gardées 48 h, puis cumulées par heure dans `service_sample_hourly`.
 */
export const serviceSamples = sqliteTable(
  'service_sample',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    at: integer('at', { mode: 'timestamp_ms' }).notNull(),
    target: text('target').notNull(),
    ok: integer('ok', { mode: 'boolean' }).notNull(),
    /** Temps de réponse d'une sonde réussie (ms). */
    latencyMs: integer('latency_ms'),
  },
  (table) => [index('service_sample_target_at_idx').on(table.target, table.at)],
);

/** Cumul horaire des sondes de plus de 48 h, gardé 90 jours. */
export const serviceSamplesHourly = sqliteTable(
  'service_sample_hourly',
  {
    target: text('target').notNull(),
    /** Début de l'heure. */
    hour: integer('hour', { mode: 'timestamp_ms' }).notNull(),
    samples: integer('samples').notNull(),
    okCount: integer('ok_count').notNull(),
    /** Somme et nombre des latences des sondes réussies. */
    latencySum: integer('latency_sum').notNull(),
    latencyCount: integer('latency_count').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.target, table.hour] }),
    index('service_sample_hourly_hour_idx').on(table.hour),
  ],
);

/**
 * Téléchargements vus bloqués (lot 4) : premier constat (le seuil part de là,
 * même après un redémarrage), notification envoyée, masqué par « Ignorer »,
 * action automatique faite. Une ligne disparaît dès que le téléchargement
 * n'est plus bloqué.
 */
export const stalledDownloads = sqliteTable('stalled_download', {
  key: text('key').primaryKey(),
  firstSeen: integer('first_seen', { mode: 'timestamp_ms' }).notNull(),
  lastSeen: integer('last_seen', { mode: 'timestamp_ms' }).notNull(),
  notified: integer('notified', { mode: 'boolean' }).notNull().default(false),
  ignored: integer('ignored', { mode: 'boolean' }).notNull().default(false),
  autoDone: integer('auto_done', { mode: 'boolean' }).notNull().default(false),
});

/**
 * Mesures de TrueNAS (lot 5), une par passage du monitoring : processeur (%),
 * mémoire utilisée et totale (octets), température du processeur (°C),
 * débits réseau entrant et sortant (octets/s, toutes interfaces).
 * Gardées 7 jours (courbes de la page TrueNAS).
 */
export const truenasMetrics = sqliteTable(
  'truenas_metric',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    at: integer('at', { mode: 'timestamp_ms' }).notNull(),
    cpu: real('cpu'),
    memoryUsed: integer('memory_used'),
    memoryTotal: integer('memory_total'),
    /** Ventilation de la mémoire occupée (octets) : cache ZFS (ARC) et services ; null avant le ticket #192. */
    memoryZfsCache: integer('memory_zfs_cache'),
    memoryServices: integer('memory_services'),
    temperature: real('temperature'),
    /** Débits entrant et sortant cumulés des interfaces (octets/s). */
    netIn: real('net_in'),
    netOut: real('net_out'),
    /** Lecture et écriture cumulées de tous les disques (octets/s) ; null avant leur relevé. */
    diskRead: real('disk_read'),
    diskWrite: real('disk_write'),
  },
  (table) => [index('truenas_metric_at_idx').on(table.at)],
);

/**
 * Mesures de l'hôte (ticket #397), une par passage du monitoring : processeur
 * (%), charge sur 1 min, mémoire occupée par les programmes et swap (octets),
 * température du processeur (°C), débits réseau cumulés (octets/s), processeur
 * (%) et mémoire (octets) du conteneur de Hubarr. Gardées 48 h, puis cumulées
 * par heure (`host_metric_hourly`).
 */
const hostMetricColumns = {
  cpu: real('cpu'),
  load: real('load'),
  memoryUsed: integer('memory_used'),
  memoryTotal: integer('memory_total'),
  swapUsed: integer('swap_used'),
  temperature: real('temperature'),
  netIn: real('net_in'),
  netOut: real('net_out'),
  hubarrCpu: real('hubarr_cpu'),
  hubarrMemory: integer('hubarr_memory'),
};

export const hostMetrics = sqliteTable(
  'host_metric',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    at: integer('at', { mode: 'timestamp_ms' }).notNull(),
    ...hostMetricColumns,
  },
  (table) => [index('host_metric_at_idx').on(table.at)],
);

/**
 * Moyennes horaires des mesures de l'hôte (début de l'heure en ms, nombre de
 * mesures cumulées), gardées 30 jours.
 */
export const hostMetricsHourly = sqliteTable('host_metric_hourly', {
  hour: integer('hour').primaryKey(),
  samples: integer('samples').notNull(),
  ...hostMetricColumns,
});

/**
 * Mesures de la machine lue par Glances (ticket #398), une par passage du
 * monitoring : processeur (%), charge sur 1 min, mémoire occupée par les
 * programmes et swap (octets), température du processeur (°C), débits réseau
 * cumulés (octets/s), processeur (%, 100 = un cœur) et mémoire (octets)
 * cumulés des conteneurs. Gardées 48 h, puis cumulées par heure
 * (`glances_metric_hourly`), gardées 30 jours.
 */
const glancesMetricColumns = {
  cpu: real('cpu'),
  load: real('load'),
  memoryUsed: integer('memory_used'),
  memoryTotal: integer('memory_total'),
  swapUsed: integer('swap_used'),
  temperature: real('temperature'),
  netIn: real('net_in'),
  netOut: real('net_out'),
  containersCpu: real('containers_cpu'),
  containersMemory: integer('containers_memory'),
};

export const glancesMetrics = sqliteTable(
  'glances_metric',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    at: integer('at', { mode: 'timestamp_ms' }).notNull(),
    ...glancesMetricColumns,
  },
  (table) => [index('glances_metric_at_idx').on(table.at)],
);

export const glancesMetricsHourly = sqliteTable('glances_metric_hourly', {
  hour: integer('hour').primaryKey(),
  samples: integer('samples').notNull(),
  ...glancesMetricColumns,
});

/**
 * Mesures des cartes graphiques lues par gpu-dashboard (Vikunja #308), une par
 * carte (adresse PCI) et par passage du monitoring : utilisation, encodage,
 * décodage et moteur vidéo (%), mémoire (octets), température (°C),
 * consommation (W). Gardées 48 h, puis cumulées par heure
 * (`gpu_metric_hourly`), gardées 30 jours.
 */
const gpuMetricColumns = {
  utilization: real('utilization'),
  encoder: real('encoder'),
  decoder: real('decoder'),
  video: real('video'),
  memoryUsed: integer('memory_used'),
  temperature: real('temperature'),
  power: real('power'),
};

export const gpuMetrics = sqliteTable(
  'gpu_metric',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    at: integer('at', { mode: 'timestamp_ms' }).notNull(),
    gpu: text('gpu').notNull(),
    ...gpuMetricColumns,
  },
  (table) => [index('gpu_metric_at_idx').on(table.at)],
);

export const gpuMetricsHourly = sqliteTable(
  'gpu_metric_hourly',
  {
    gpu: text('gpu').notNull(),
    hour: integer('hour').notNull(),
    samples: integer('samples').notNull(),
    ...gpuMetricColumns,
  },
  (table) => [primaryKey({ columns: [table.gpu, table.hour] })],
);

/**
 * Occupation des volumes (lot 38) : une mesure par heure et par volume
 * (`arr:<point de montage>`, `truenas:<pool>`), gardée 90 jours.
 */
export const storageSamples = sqliteTable(
  'storage_sample',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    at: integer('at', { mode: 'timestamp_ms' }).notNull(),
    volume: text('volume').notNull(),
    /** Point de montage ou nom du pool, au moment de la mesure. */
    name: text('name').notNull(),
    source: text('source', { enum: STORAGE_SOURCES }).notNull(),
    /** Octets utilisés et taille totale. */
    used: integer('used').notNull(),
    total: integer('total').notNull(),
  },
  (table) => [index('storage_sample_volume_at_idx').on(table.volume, table.at)],
);

/**
 * Disposition de l'accueil de chaque compte (lot 9) : widgets, ordre et
 * tailles (`HomeLayout`, relue avec `normalizeHomeLayout`). Sans ligne, le
 * compte a la disposition par défaut. Supprimée avec le compte.
 */
export const userHomeLayouts = sqliteTable('user_home_layout', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  layout: text('layout', { mode: 'json' }).$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});

/** Raccourcis du widget « Raccourcis » de l'accueil, par compte (lot 9.3). */
export const userHomeShortcuts = sqliteTable('user_home_shortcuts', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  items: text('items', { mode: 'json' }).$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});

/**
 * Historiques de lecture de Plex, Tautulli et Tracearr recopiés (#336) : la
 * page Activité, les résumés et la liste des utilisateurs les lisent ici, et
 * seules les lectures récentes sont redemandées aux services. `data` garde la
 * ligne normalisée de la source (forme propre à chaque source, versionnée par
 * `activity_history_sync.identity`).
 */
export const activityHistory = sqliteTable(
  'activity_history',
  {
    source: text('source', { enum: ['plex', 'tautulli', 'tracearr'] }).notNull(),
    /** Identifiant de la lecture dans la source. */
    recordId: text('record_id').notNull(),
    /** Date de la lecture (secondes Unix) : tri, période et purge. */
    at: integer('at').notNull(),
    /** Clé du média dans la source (Plex : `ratingKey`, pour réutiliser sa durée). */
    mediaKey: text('media_key'),
    data: text('data', { mode: 'json' }).$type<unknown>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.source, table.recordId] }),
    index('activity_history_at_idx').on(table.source, table.at),
    index('activity_history_media_idx').on(table.source, table.mediaKey),
  ],
);

/** État de la recopie, par source. */
export const activityHistorySync = sqliteTable('activity_history_sync', {
  source: text('source', { enum: ['plex', 'tautulli', 'tracearr'] }).primaryKey(),
  /** Serveur suivi et version du format de `data` : un changement vide la copie. */
  identity: text('identity').notNull(),
  /** Date (secondes Unix) de la lecture la plus récente recopiée. */
  cursorAt: integer('cursor_at'),
  /** Dernière relecture complète réussie (`null` : à faire). */
  lastFullAt: integer('last_full_at', { mode: 'timestamp_ms' }),
  /** La dernière relecture complète s'est arrêtée avant le début de la période. */
  truncated: integer('truncated', { mode: 'boolean' }).notNull().default(false),
  lastRunAt: integer('last_run_at', { mode: 'timestamp_ms' }),
  /** Le dernier passage a échoué (service injoignable). */
  failed: integer('failed', { mode: 'boolean' }).notNull().default(false),
});

/**
 * Journal d'activité (lot 11) : une ligne par mutation de l'API ou action
 * automatique de Hubarr. Le nom de l'auteur est figé au moment de l'action ;
 * `user_id` passe à `null` si le compte est supprimé. Purgé selon la rétention
 * (`audit` dans `setting`, 90 jours par défaut).
 */
export const auditLog = sqliteTable(
  'audit_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    at: integer('at', { mode: 'timestamp_ms' }).notNull(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    actor: text('actor').notNull(),
    role: text('role', { enum: ['admin', 'user', 'anonymous', 'system'] }).notNull(),
    action: text('action').notNull(),
    service: text('service'),
    instance: text('instance'),
    targetId: text('target_id'),
    targetLabel: text('target_label'),
    success: integer('success', { mode: 'boolean' }).notNull(),
    errorCode: text('error_code'),
    route: text('route'),
    ip: text('ip'),
    details: text('details', { mode: 'json' }).$type<Record<string, unknown>>(),
  },
  (table) => [
    index('audit_log_at_idx').on(table.at),
    index('audit_log_user_idx').on(table.userId, table.id),
    index('audit_log_action_idx').on(table.action, table.id),
  ],
);
