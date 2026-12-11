// SPDX-License-Identifier: AGPL-3.0-or-later
// URL d'informations des éléments de file d'attente Radarr et Sonarr (#407) :
// la page de la release sur l'indexeur, portée par l'évènement `grabbed` du
// téléchargement (`data.nzbInfoUrl`), que la file elle-même ne donne pas.
//
// Une URL ne change pas pour un `downloadId` : elle est gardée en mémoire par
// instance (2 000 entrées au plus), et une absence 10 minutes. Seuls les
// téléchargements encore inconnus coûtent une lecture : les 100 derniers
// `grabbed` de l'instance en un appel, puis, pour les quelques-uns qui
// manquent encore (téléchargement ancien, bloqué depuis longtemps), leur
// historique propre (5 par passage au plus). Un échec laisse le lien vide,
// sans erreur ni mise en cache : la lecture suivante réessaie.
//
// Page Téléchargements (#428) : un torrent ou un élément SABnzbd dont la
// catégorie est celle de Radarr ou de Sonarr est cherché, par son empreinte
// (le `downloadId` de Radarr/Sonarr), sur chaque instance que le compte peut
// lire. Un téléchargement terminé (en partage, souvent ancien) ne coûte que la
// lecture des grabs récents : absent, il est gardé comme tel 10 minutes, sans
// lecture de son historique propre.

import { torrentPipelineOf } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { safeInfoUrl } from '../../integrations/radarr/normalize-detail';
import type { InstanceRow } from '../instances/instances';
import { radarrClient, sonarrClient } from '../services/clients';
import type { AccessScope } from '../users/access-scope';

export type InfoUrlKind = 'radarr' | 'sonarr';

const MAX_ENTRIES = 2_000;
const MISSING_TTL_MS = 10 * 60_000;
const RECENT_GRABS = 100;
const LOOKUPS_PER_PASS = 5;

interface Entry {
  url: string | null;
  at: number;
}

interface GrabRecord {
  downloadId?: string | null;
  data?: Record<string, string | null> | null;
}

/**
 * Un cache par application, rattaché à sa base : chaque plugin Fastify a sa
 * propre instance (encapsulation), mais toutes partagent `app.db`.
 */
const caches = new WeakMap<object, Map<string, Entry>>();

function cacheOf(app: FastifyInstance): Map<string, Entry> {
  let cache = caches.get(app.db);
  if (cache === undefined) {
    cache = new Map();
    caches.set(app.db, cache);
  }
  return cache;
}

/** Clé d'un téléchargement : instance et `downloadId` (casse ignorée). */
const keyOf = (kind: InfoUrlKind, slug: string, downloadId: string) =>
  `${kind}:${slug}:${downloadId.toUpperCase()}`;

function remember(cache: Map<string, Entry>, key: string, url: string | null, now: number): void {
  cache.delete(key);
  cache.set(key, { url, at: now });
  // Map ordonnée par insertion : la plus ancienne entrée part en premier.
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function fresh(entry: Entry | undefined, now: number): boolean {
  return entry !== undefined && (entry.url !== null || now - entry.at < MISSING_TTL_MS);
}

/**
 * Lit les URL des téléchargements inconnus d'une instance ; ne lève jamais.
 * `deep` : téléchargement dont l'historique propre est lu s'il manque aux
 * grabs récents ; les autres sont gardés absents.
 */
async function fill(
  app: FastifyInstance,
  kind: InfoUrlKind,
  row: InstanceRow,
  ids: string[],
  deep: (id: string) => boolean,
): Promise<void> {
  const cache = cacheOf(app);
  const now = Date.now();
  const missing = [...new Set(ids)].filter(
    (id) => !fresh(cache.get(keyOf(kind, row.slug, id)), now),
  );
  if (missing.length === 0) return;
  const client = kind === 'radarr' ? radarrClient(app, row) : sonarrClient(app, row);
  const record = (grab: GrabRecord) => {
    if (grab.downloadId)
      remember(
        cache,
        keyOf(kind, row.slug, grab.downloadId),
        safeInfoUrl(grab.data?.nzbInfoUrl),
        now,
      );
  };
  try {
    (await client.recentGrabs(RECENT_GRABS)).forEach(record);
    const still = missing.filter((id) => !fresh(cache.get(keyOf(kind, row.slug, id)), now));
    for (const id of still.filter((id) => !deep(id)))
      remember(cache, keyOf(kind, row.slug, id), null, now);
    for (const id of still.filter(deep).slice(0, LOOKUPS_PER_PASS)) {
      const key = keyOf(kind, row.slug, id);
      const before = cache.get(key);
      (await client.grabHistory(id)).forEach(record);
      // Aucun `grabbed` pour ce téléchargement : absence gardée 10 minutes.
      if (cache.get(key) === before) remember(cache, key, null, now);
    }
  } catch {
    // Historique illisible : liens vides cette fois-ci.
  }
}

const urlOf = (app: FastifyInstance, kind: InfoUrlKind, row: InstanceRow, id: string) =>
  cacheOf(app).get(keyOf(kind, row.slug, id))?.url ?? null;

/** Complète `infoUrl` des éléments de file d'attente ; ne lève jamais. */
export async function withInfoUrls<T extends { downloadId: string | null; infoUrl: string | null }>(
  app: FastifyInstance,
  kind: InfoUrlKind,
  row: InstanceRow,
  items: T[],
): Promise<T[]> {
  const ids = items.map((item) => item.downloadId).filter((id): id is string => !!id);
  await fill(app, kind, row, ids, () => true);
  return items.map((item) => ({
    ...item,
    infoUrl: item.downloadId ? urlOf(app, kind, row, item.downloadId) : null,
  }));
}

/** Téléchargement d'un client (torrent, élément SABnzbd) à relier à Radarr/Sonarr. */
export interface DownloadCandidate {
  /** Identifiant dans le client : clé du résultat. */
  id: string;
  /**
   * `downloadId` côté Radarr/Sonarr : empreinte en majuscules pour un torrent
   * (l'historique filtre sur la casse exacte), identifiant SABnzbd tel quel.
   */
  downloadId: string;
  category: string;
  /** Terminé : pas de lecture de son historique propre. */
  done: boolean;
}

/**
 * Page de la release des téléchargements venus de Radarr ou Sonarr (#428),
 * cherchée sur les instances que le compte peut lire ; ne lève jamais.
 */
export async function downloadInfoUrls(
  app: FastifyInstance,
  scope: AccessScope,
  items: DownloadCandidate[],
): Promise<Record<string, string>> {
  const found: Record<string, string> = {};
  for (const kind of ['radarr', 'sonarr'] as const) {
    const wanted = items.filter((item) => torrentPipelineOf(item.category) === kind);
    if (wanted.length === 0) continue;
    const pending = new Set(wanted.filter((item) => !item.done).map((item) => item.downloadId));
    const rows = scope.instances(kind);
    const ids = wanted.map((item) => item.downloadId);
    await Promise.all(rows.map((row) => fill(app, kind, row, ids, (id) => pending.has(id))));
    for (const item of wanted) {
      const url = rows
        .map((row) => urlOf(app, kind, row, item.downloadId))
        .find((value) => value !== null);
      if (url) found[item.id] = url;
    }
  }
  return found;
}

/** Vide le cache (tests). */
export function clearInfoUrls(app: FastifyInstance): void {
  caches.delete(app.db);
}
