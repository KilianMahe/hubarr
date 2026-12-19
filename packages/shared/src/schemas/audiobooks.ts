// SPDX-License-Identifier: AGPL-3.0-or-later
// Chaîne « Livres audio » de Hubarr (#510), en parallèle de Chaptarr : un
// livre suivi sur Audible est cherché par Prowlarr sur les seuls indexeurs
// qui portent un tag dédié, et les versions trouvées sont classées par
// Hubarr. La version choisie est envoyée au client de téléchargement, et
// Hubarr garde de quoi suivre ce téléchargement (#531).
//
// Réglages (carte « Livres audio » de Réglages → Services) : interrupteur,
// tag Prowlarr, client cible, catégorie du client, catégories Newznab/Torznab
// et langues acceptées. La chaîne n'est proposée que si elle est prête
// (`audiobooksReady`). Import dans BookOrbit (#511) : bibliothèque et dossier
// cibles, correspondances de chemins entre le client et Hubarr
// (`audiobookImportReady`).

import { z } from 'zod';
import { TORRENT_CLIENTS } from './torrents';
import { USENET_CLIENTS } from './usenet';

/** Clients de téléchargement possibles : torrent ou usenet configuré dans Hubarr. */
export const AUDIOBOOK_CLIENTS = [...TORRENT_CLIENTS, ...USENET_CLIENTS] as const;
export const audiobookClientSchema = z.enum(AUDIOBOOK_CLIENTS);
export type AudiobookClient = z.infer<typeof audiobookClientSchema>;

export function isAudiobookClient(value: string): value is AudiobookClient {
  return (AUDIOBOOK_CLIENTS as readonly string[]).includes(value);
}

/** Catégorie Newznab/Torznab « Audio/Audiobook ». */
export const AUDIOBOOK_DEFAULT_CATEGORY = 3030;

/**
 * Langues proposées (ISO 639-1), reconnues dans le nom d'une version
 * (`FRENCH`, `German`…) ou tirées de la langue de l'indexeur.
 */
export const AUDIOBOOK_LANGUAGES = [
  'en',
  'fr',
  'de',
  'es',
  'it',
  'nl',
  'pt',
  'sv',
  'pl',
  'ja',
] as const;
export const audiobookLanguageSchema = z.enum(AUDIOBOOK_LANGUAGES);
export type AudiobookLanguage = z.infer<typeof audiobookLanguageSchema>;

/**
 * Correspondance de préfixes : chemin vu par le client de téléchargement →
 * chemin du même dossier dans le conteneur Hubarr (monté en lecture seule).
 * Seuls les dossiers `to` déclarés ici sont lus par l'import.
 */
export const audiobookPathMappingSchema = z.object({
  /** Préfixe côté client (`/downloads`). */
  from: z.string().trim().min(1).max(1_024),
  /** Préfixe côté Hubarr (`/media/downloads`), chemin absolu. */
  to: z.string().trim().min(1).max(1_024).startsWith('/'),
});
export type AudiobookPathMapping = z.infer<typeof audiobookPathMappingSchema>;

export const audiobookSettingsSchema = z.object({
  /** Chaîne activée (interrupteur de la carte). */
  enabled: z.boolean(),
  /** Tag Prowlarr des indexeurs interrogés ; `null` : pas encore choisi. */
  tagId: z.number().int().positive().nullable(),
  /** Client qui recevra les versions (#531) ; `null` : pas encore choisi. */
  client: audiobookClientSchema.nullable(),
  /** Catégorie (ou label) du client ; vide : aucune. */
  category: z.string().trim().max(100),
  /** Catégories Newznab/Torznab cherchées (au moins une). */
  categories: z.array(z.number().int().positive()).min(1).max(20),
  /** Langues acceptées ; vide : toutes. */
  languages: z.array(audiobookLanguageSchema).max(AUDIOBOOK_LANGUAGES.length),
  /** Bibliothèque BookOrbit de l'import (#511) ; `null` : pas d'import. */
  bookorbitLibraryId: z.number().int().positive().nullable(),
  /** Dossier de cette bibliothèque ; `null` : le premier. */
  bookorbitFolderId: z.number().int().positive().nullable(),
  /** Correspondances de chemins client → Hubarr (#511). */
  pathMappings: z.array(audiobookPathMappingSchema).max(20),
});
export type AudiobookSettings = z.infer<typeof audiobookSettingsSchema>;

export const DEFAULT_AUDIOBOOK_SETTINGS: AudiobookSettings = {
  enabled: false,
  tagId: null,
  client: null,
  category: 'audiobooks',
  categories: [AUDIOBOOK_DEFAULT_CATEGORY],
  languages: [],
  bookorbitLibraryId: null,
  bookorbitFolderId: null,
  pathMappings: [],
};

/** Réglages complets : activée, tag et client choisis. */
export function audiobooksReady(settings: AudiobookSettings): boolean {
  return settings.enabled && settings.tagId !== null && settings.client !== null;
}

/** Import dans BookOrbit réglé : bibliothèque choisie et au moins une correspondance de chemins. */
export function audiobookImportReady(settings: AudiobookSettings): boolean {
  return (
    audiobooksReady(settings) &&
    settings.bookorbitLibraryId !== null &&
    settings.pathMappings.length > 0
  );
}

/** Bibliothèque BookOrbit proposée à l'import. */
export const audiobookLibraryOptionSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  /** Un livre par dossier : seul mode qui accepte un livre en plusieurs fichiers. */
  multiFile: z.boolean(),
  folders: z.array(z.object({ id: z.number().int().positive(), name: z.string() })),
});
export type AudiobookLibraryOption = z.infer<typeof audiobookLibraryOptionSchema>;

/** Choix de la carte des réglages : tags de Prowlarr, clients configurés et leurs catégories. */
export const audiobookSettingsOptionsSchema = z.object({
  /** Prowlarr configuré et activé. */
  prowlarr: z.boolean(),
  /**
   * Tags de Prowlarr et nombre d'indexeurs actifs qui portent chacun ;
   * `null` si Prowlarr n'est pas configuré ou n'a pas répondu.
   */
  tags: z
    .array(
      z.object({
        id: z.number().int(),
        label: z.string(),
        indexers: z.number().int().nonnegative(),
      }),
    )
    .nullable(),
  /** Clients configurés et activés ; `categories` vide s'il n'a pas répondu. */
  clients: z.array(
    z.object({
      id: audiobookClientSchema,
      categories: z.array(z.string()),
    }),
  ),
  /**
   * Import dans BookOrbit (#511) : `null` si BookOrbit n'est pas configuré.
   * `libraries` : `null` si BookOrbit n'a pas répondu ; `canUpload` : la clé
   * est en écriture et porte la permission « Upload » (`library_upload`).
   */
  bookorbit: z
    .object({
      canUpload: z.boolean(),
      libraries: z.array(audiobookLibraryOptionSchema).nullable(),
    })
    .nullable()
    .optional(),
});
export type AudiobookSettingsOptions = z.infer<typeof audiobookSettingsOptionsSchema>;

/** Test d'accès à un dossier monté (côté Hubarr) d'une correspondance (#511). */
export const audiobookPathCheckRequestSchema = z.object({
  path: audiobookPathMappingSchema.shape.to,
});
export type AudiobookPathCheckRequest = z.infer<typeof audiobookPathCheckRequestSchema>;

/**
 * `ok` : dossier lisible ; `missing` : introuvable (volume non monté ?) ;
 * `not_directory` : un fichier ; `unreadable` : droits insuffisants.
 */
export const AUDIOBOOK_PATH_STATUSES = ['ok', 'missing', 'not_directory', 'unreadable'] as const;
export const audiobookPathCheckResponseSchema = z.object({
  status: z.enum(AUDIOBOOK_PATH_STATUSES),
  /** Entrées du dossier (`ok` seulement), sans leurs noms. */
  entries: z.number().int().nonnegative().nullable(),
});
export type AudiobookPathCheckResponse = z.infer<typeof audiobookPathCheckResponseSchema>;

// ── Versions trouvées ────────────────────────────────────────────────────────

/** Formats reconnus dans le nom d'une version. */
export const AUDIOBOOK_FORMATS = ['m4b', 'm4a', 'mp3', 'flac', 'opus', 'aac', 'ogg'] as const;
export type AudiobookFormat = (typeof AUDIOBOOK_FORMATS)[number];

/** Motifs de rejet d'une version, affichés à côté d'elle (`audiobooks.rejection.<code>`). */
export const AUDIOBOOK_REJECTIONS = [
  /** Titre du livre absent du nom. */
  'title',
  /** Autre numéro de tome que celui du livre. */
  'sequence',
  /** Mot exclu (`sample`, `abridged`, `extrait`…). */
  'excluded',
  /** Livre numérique (epub, pdf…), pas un livre audio. */
  'ebook',
  /** Trop petit pour un livre audio. */
  'size_small',
  /** Trop gros (lot de plusieurs livres probable). */
  'size_large',
  /** Torrent sans source. */
  'no_seeders',
  /** Langue hors de celles acceptées. */
  'language',
  /** Protocole que le client choisi ne reçoit pas (torrent pour un client usenet…). */
  'protocol',
] as const;
export type AudiobookRejection = (typeof AUDIOBOOK_REJECTIONS)[number];

export const audiobookReleaseSchema = z.object({
  guid: z.string(),
  title: z.string(),
  indexerId: z.number().int().nullable(),
  indexer: z.string(),
  /** `torrent` ou `usenet`. */
  protocol: z.string(),
  size: z.number(),
  ageHours: z.number(),
  seeders: z.number().nullable(),
  leechers: z.number().nullable(),
  format: z.enum(AUDIOBOOK_FORMATS).nullable(),
  /** Langue reconnue dans le nom, sinon celle de l'indexeur ; `null` : inconnue. */
  language: z.string().nullable(),
  /** Auteur trouvé dans le nom. */
  authorMatch: z.boolean(),
  /** Version intégrale (`unabridged`). */
  unabridged: z.boolean(),
  /** Score du classement (plus haut = meilleur). */
  score: z.number(),
  /** Motifs de rejet ; vide : version acceptée. */
  rejections: z.array(z.enum(AUDIOBOOK_REJECTIONS)),
  /** Mot exclu trouvé (avec le motif `excluded`). */
  excludedWord: z.string().nullable(),
});
export type AudiobookRelease = z.infer<typeof audiobookReleaseSchema>;

export const audiobookSearchResponseSchema = z.object({
  /** Texte envoyé à Prowlarr. */
  query: z.string(),
  /** Indexeurs interrogés (actifs et porteurs du tag). */
  indexers: z.number().int().nonnegative(),
  /** Versions acceptées d'abord (meilleur score en tête), puis les rejetées. */
  releases: z.array(audiobookReleaseSchema),
  /** Client qui recevra une version (#531). */
  client: audiobookClientSchema.optional(),
  /** Le compte peut envoyer une version au client (écriture sur le client). */
  canDownload: z.boolean().optional(),
});
export type AudiobookSearchResponse = z.infer<typeof audiobookSearchResponseSchema>;

// ── Téléchargements (#531) ───────────────────────────────────────────────────

/**
 * États d'un téléchargement suivi : `searched` (réservé, aucune ligne ne le
 * porte : les recherches automatiques sans résultat de #512 sont dans
 * `audiobook_search`), `downloading` (envoyé au client), `completed`
 * (fini sur le client), `importing` (envoi à BookOrbit en cours, #511),
 * `imported` (dans BookOrbit), `failed`.
 */
export const AUDIOBOOK_DOWNLOAD_STATES = [
  'searched',
  'downloading',
  'completed',
  'importing',
  'imported',
  'failed',
] as const;
export const audiobookDownloadStateSchema = z.enum(AUDIOBOOK_DOWNLOAD_STATES);
export type AudiobookDownloadState = z.infer<typeof audiobookDownloadStateSchema>;

export function isAudiobookDownloadState(value: string): value is AudiobookDownloadState {
  return (AUDIOBOOK_DOWNLOAD_STATES as readonly string[]).includes(value);
}

// ── Recherche automatique (#512) ─────────────────────────────────────────────

/**
 * Motifs d'une recherche automatique sans téléchargement
 * (`audiobooks.auto_search.reason.<code>`) : aucune version trouvée, aucune
 * version acceptable (rejetée ou score trop bas), ou envoi au client en échec.
 */
export const AUDIOBOOK_SEARCH_FAILURES = ['no_result', 'no_acceptable', 'send_failed'] as const;
export const audiobookSearchFailureSchema = z.enum(AUDIOBOOK_SEARCH_FAILURES);
export type AudiobookSearchFailure = z.infer<typeof audiobookSearchFailureSchema>;

export function isAudiobookSearchFailure(value: string): value is AudiobookSearchFailure {
  return (AUDIOBOOK_SEARCH_FAILURES as readonly string[]).includes(value);
}

/** Score minimal d'une version sans rejet pour un téléchargement automatique (titre complet + auteur). */
export const AUDIOBOOK_AUTO_MIN_SCORE = 60;

/**
 * Recherche automatique d'un tome restée sans téléchargement (#512) : essais,
 * dernier motif, prochain essai (`null` : abandon après 30 jours, « Chercher »
 * à la main reste possible).
 */
export const audiobookAutoSearchSchema = z.object({
  attempts: z.number().int().positive(),
  reason: audiobookSearchFailureSchema,
  lastAttemptAt: z.iso.datetime(),
  nextAttemptAt: z.iso.datetime().nullable(),
});
export type AudiobookAutoSearch = z.infer<typeof audiobookAutoSearchSchema>;

/**
 * Motifs d'un import dans BookOrbit en échec (`audiobooks.import_error.<code>`,
 * #511), gardés sur le téléchargement.
 */
export const AUDIOBOOK_IMPORT_ERRORS = [
  /** Import non réglé (bibliothèque, correspondances) ou BookOrbit non configuré. */
  'not_configured',
  /** Clé BookOrbit en lecture seule (`API_KEY_READ_ONLY`). */
  'key_read_only',
  /** Clé sans la permission « Upload » (`library_upload`), ou bibliothèque hors de sa portée. */
  'key_permission',
  /** Bibliothèque choisie introuvable (supprimée, ou hors de la portée de la clé). */
  'library_missing',
  /** Livre en plusieurs fichiers vers une bibliothèque « un livre par fichier ». */
  'library_single_file',
  /** Le client ne connaît plus ce téléchargement. */
  'download_missing',
  /** Téléchargement pas encore fini. */
  'not_finished',
  /** Téléchargement en échec chez le client. */
  'download_failed',
  /** Client injoignable. */
  'client_failed',
  /** Chemin du client hors des correspondances réglées. */
  'path_unmapped',
  /** Dossier introuvable ou illisible dans le conteneur Hubarr (volume non monté). */
  'path_unreadable',
  /** Archives (`.rar`, `.zip`…) : Hubarr ne les décompresse pas. */
  'archive',
  /** Aucun fichier de livre (audio ou numérique) reconnu. */
  'no_files',
  /** Format ou taille refusés par BookOrbit. */
  'file_refused',
  /** Livre déjà présent dans la bibliothèque (`UPLOAD_DESTINATION_CONFLICT`). */
  'already_exists',
  /** Envoi ou import refusé par BookOrbit, ou BookOrbit injoignable. */
  'upload_failed',
  /** Livre absent de BookOrbit après l'import. */
  'not_found',
] as const;
export const audiobookImportErrorSchema = z.enum(AUDIOBOOK_IMPORT_ERRORS);
export type AudiobookImportError = z.infer<typeof audiobookImportErrorSchema>;

export function isAudiobookImportError(value: string): value is AudiobookImportError {
  return (AUDIOBOOK_IMPORT_ERRORS as readonly string[]).includes(value);
}

/** Dernier téléchargement d'un livre, montré sur le tome (sans identifiant ni URL du client). */
export const audiobookDownloadSchema = z.object({
  id: z.number().int().positive(),
  state: audiobookDownloadStateSchema,
  client: audiobookClientSchema,
  /** Nom de la version envoyée. */
  release: z.string(),
  indexer: z.string(),
  size: z.number().nonnegative(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  /** Motif d'un échec (`audiobooks.download_error.<code>`), sinon `null`. */
  error: z.string().nullable(),
  /** Motif du dernier import en échec (#511), sinon `null`. */
  importError: audiobookImportErrorSchema.nullable().optional(),
  /** Fichiers envoyés à BookOrbit par l'import (#511). */
  importedFiles: z.number().int().nonnegative().nullable().optional(),
});
export type AudiobookDownload = z.infer<typeof audiobookDownloadSchema>;

/** « Télécharger » une version de la dernière recherche du livre (désignée par son `guid`). */
export const audiobookDownloadRequestSchema = z.object({
  guid: z.string().min(1).max(2048),
});
export type AudiobookDownloadRequest = z.infer<typeof audiobookDownloadRequestSchema>;

/**
 * Recherche automatique d'un tome à la demande (#628) : `sent` (meilleure
 * version acceptée envoyée au client), `no_result` (aucune version trouvée) ou
 * `no_acceptable` (aucune version acceptable, mêmes règles que #512).
 */
export const AUDIOBOOK_AUTO_SEARCH_RESULTS = ['sent', 'no_result', 'no_acceptable'] as const;
export const audiobookAutoSearchResponseSchema = z.object({
  result: z.enum(AUDIOBOOK_AUTO_SEARCH_RESULTS),
  /** Téléchargement créé (`sent`), sinon `null`. */
  download: audiobookDownloadSchema.nullable(),
});
export type AudiobookAutoSearchResponse = z.infer<typeof audiobookAutoSearchResponseSchema>;

// ── File d'attente (#539) ────────────────────────────────────────────────────

/**
 * État d'un élément de la file des livres audio, lu chez le client pendant le
 * téléchargement : `downloading`, `queued`, `paused`, `stalled` ; puis
 * `completed` (fini, en attente de l'import dans BookOrbit), `importing`.
 * Problèmes : `failed` (téléchargement en échec ou disparu du client, envoi
 * refusé) et `import_failed` (import dans BookOrbit en échec).
 */
export const AUDIOBOOK_QUEUE_STATES = [
  'downloading',
  'queued',
  'paused',
  'stalled',
  'completed',
  'importing',
  'import_failed',
] as const;
export const audiobookQueueStateSchema = z.enum(AUDIOBOOK_QUEUE_STATES);
export type AudiobookQueueState = z.infer<typeof audiobookQueueStateSchema>;

/** États à problème : motif affiché, actions mises en avant. */
export const AUDIOBOOK_QUEUE_PROBLEMS: readonly AudiobookQueueState[] = ['import_failed'];

export const audiobookQueueItemSchema = z.object({
  /** Téléchargement suivi (`audiobook_download`). */
  id: z.number().int().positive(),
  market: z.string(),
  asin: z.string(),
  /** Titre du tome (suivi Audible), sinon nom de la version. */
  title: z.string(),
  /** Série et numéro du tome, quand un suivi de série le connaît. */
  series: z.object({ name: z.string(), sequence: z.string().nullable() }).nullable(),
  /** Suivi du compte qui contient ce tome (lien vers sa fiche), sinon `null`. */
  followId: z.number().int().positive().nullable(),
  /** Couverture du tome (fichier du proxy Audible), sinon `null`. */
  image: z.string().nullable(),
  release: z.string(),
  indexer: z.string(),
  client: audiobookClientSchema,
  /** Octets. */
  size: z.number().nonnegative(),
  state: audiobookQueueStateSchema,
  /** 0 à 100 ; `null` : inconnue (client injoignable). */
  progress: z.number().min(0).max(100).nullable(),
  /** Octets/s ; `null` : inconnue (SABnzbd ne la donne pas par élément). */
  speed: z.number().nonnegative().nullable(),
  /** Secondes restantes ; `null` : inconnu. */
  eta: z.number().nonnegative().nullable(),
  /** Motif d'un import en échec (état `import_failed`). */
  importError: audiobookImportErrorSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type AudiobookQueueItem = z.infer<typeof audiobookQueueItemSchema>;

export const audiobookQueueResponseSchema = z.object({
  /** Problèmes d'abord, puis import, puis téléchargements du plus avancé au moins avancé. */
  items: z.array(audiobookQueueItemSchema),
  /** Clients injoignables pendant cette lecture (progression inconnue). */
  unreachable: z.array(audiobookClientSchema),
  /** « Retirer et chercher une autre version » ouvert au compte (envoi au client, #531). */
  canSearch: z.boolean(),
});
export type AudiobookQueueResponse = z.infer<typeof audiobookQueueResponseSchema>;

/**
 * Retrait d'un élément de la file : du client (avec ou sans ses fichiers),
 * puis, avec `search`, version écartée et autre version cherchée (#512).
 */
export const audiobookQueueRemoveSchema = z.object({
  deleteFiles: z.boolean(),
  search: z.boolean(),
});
export type AudiobookQueueRemove = z.infer<typeof audiobookQueueRemoveSchema>;

export const audiobookQueueRemoveResponseSchema = z.object({
  /** Tomes mis en recherche (0 : tome plus suivi, ou déjà présent). */
  searched: z.number().int().nonnegative(),
});
export type AudiobookQueueRemoveResponse = z.infer<typeof audiobookQueueRemoveResponseSchema>;

/**
 * « Effacer l'échec » d'un tome (#582) : ses téléchargements en échec sont
 * supprimés ; le tome redevient manquant (et cherché de nouveau par la
 * recherche automatique s'il est surveillé).
 */
export const audiobookDismissResponseSchema = z.object({
  /** Un échec a été effacé (`false` : le dernier téléchargement n'était pas en échec). */
  dismissed: z.boolean(),
});
export type AudiobookDismissResponse = z.infer<typeof audiobookDismissResponseSchema>;
