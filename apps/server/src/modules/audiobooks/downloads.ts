// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi d'une version au client de téléchargement (chaîne « Livres audio »,
// #531). La version est désignée par son `guid` parmi les résultats de la
// dernière recherche du compte sur ce livre : leurs liens de téléchargement
// (qui portent la clé de Prowlarr) restent sur le serveur, gardés une heure.
//
// Envoi par l'adaptateur de Hubarr, pas par le grab de Prowlarr, pour
// connaître l'identifiant du téléchargement :
// - torrent : `.torrent` récupéré par Prowlarr (hash calculé sur le fichier),
//   ou magnet (lien de la version ou redirection de Prowlarr), envoyé avec la
//   catégorie (ou le label) du réglage ;
// - usenet : `.nzb` récupéré par Prowlarr, `nzo_id` de SABnzbd ou `NZBID` de
//   NZBGet rendu par le client.
// Chaque envoi laisse une ligne `audiobook_download` (`downloading`, ou
// `failed` avec son motif). Une version déjà en téléchargement pour ce livre
// n'est pas renvoyée.

import { isTorrentClientId, type AudiobookClient, type AudiobookDownload } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../http/errors';
import { isUpstreamError } from '../../integrations/http';
import type { ProwlarrReleaseWithLinks } from '../../integrations/prowlarr/client';
import { magnetInfoHash, torrentInfoHash } from '../../integrations/torrents/infohash';
import { prowlarrClient } from '../prowlarr/common';
import { torrentClient } from '../torrents/clients';
import { usenetClient } from '../usenet/routes';
import { insertDownload, latestDownload, toApiDownload, type NewDownload } from './download-store';
import { readAudiobookSettings } from './settings';

/** Durée de vie des liens d'une recherche. */
export const RELEASE_LINKS_TTL_MS = 60 * 60 * 1000;
/** Recherches gardées au plus (les plus anciennes partent d'abord). */
const RELEASE_LINKS_MAX = 200;

/** Motifs d'un envoi en échec (`audiobooks.download_error.<code>`). */
export const DOWNLOAD_ERRORS = [
  /** Plus de liens pour ce `guid` : recherche trop ancienne ou d'un autre compte. */
  'expired',
  /** Protocole que le client choisi ne reçoit pas. */
  'protocol',
  /** Ni lien de téléchargement ni magnet. */
  'no_link',
  /** Prowlarr (ou l'indexeur) n'a pas fourni le fichier. */
  'fetch_failed',
  /** Fichier reçu illisible (pas un `.torrent` ou un `.nzb`). */
  'invalid_release',
  /** Le client a refusé la version ou n'a pas répondu. */
  'client_failed',
  /** Retiré de la file (#539) : plus cherché par la recherche automatique planifiée. */
  'removed',
  /** Retiré de la file et version écartée (#539) : une autre version est cherchée. */
  'rejected',
  /** Supprimé du client hors de Hubarr (#582) : plus cherché par la recherche planifiée. */
  'missing',
] as const;
export type DownloadError = (typeof DOWNLOAD_ERRORS)[number];

interface CachedSearch {
  expires: number;
  releases: Map<string, ProwlarrReleaseWithLinks>;
}

const caches = new WeakMap<FastifyInstance, Map<string, CachedSearch>>();

function cacheOf(app: FastifyInstance): Map<string, CachedSearch> {
  let cache = caches.get(app);
  if (cache === undefined) {
    cache = new Map();
    caches.set(app, cache);
  }
  return cache;
}

/** Clé des liens d'une recherche : compte, marché et ASIN du livre. */
export function searchKey(userId: number, market: string, asin: string): string {
  return `${String(userId)}:${market}:${asin}`;
}

/** Garde les liens des versions trouvées par une recherche. */
export function rememberReleases(
  app: FastifyInstance,
  key: string,
  releases: readonly ProwlarrReleaseWithLinks[],
  now = Date.now(),
): void {
  const cache = cacheOf(app);
  for (const [entry, value] of cache) if (value.expires <= now) cache.delete(entry);
  cache.delete(key);
  while (cache.size >= RELEASE_LINKS_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  cache.set(key, {
    expires: now + RELEASE_LINKS_TTL_MS,
    releases: new Map(releases.map((release) => [release.guid, release])),
  });
}

function findRelease(
  app: FastifyInstance,
  key: string,
  guid: string,
  now = Date.now(),
): ProwlarrReleaseWithLinks | null {
  const entry = cacheOf(app).get(key);
  if (entry === undefined || entry.expires <= now) return null;
  return entry.releases.get(guid) ?? null;
}

function protocolOf(client: AudiobookClient): 'torrent' | 'usenet' {
  return isTorrentClientId(client) ? 'torrent' : 'usenet';
}

/** Nom de fichier sûr tiré du nom de la version. */
function fileName(release: string, extension: string): string {
  const base = release
    .replace(/[^\p{L}\p{N}._ -]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${(base === '' ? 'audiobook' : base).slice(0, 120)}.${extension}`;
}

class SendError extends Error {
  constructor(
    readonly code: DownloadError,
    readonly status: number,
    options?: { cause?: unknown },
  ) {
    super(code, options);
  }
}

/** Envoie la version au client ; renvoie l'identifiant du téléchargement chez lui. */
async function send(
  app: FastifyInstance,
  release: ProwlarrReleaseWithLinks,
  client: AudiobookClient,
  category: string,
): Promise<string | null> {
  const fetchFile = async () => {
    if (release.downloadUrl === null) throw new SendError('no_link', 409);
    try {
      return await prowlarrClient(app).fetchRelease(release.downloadUrl);
    } catch (error) {
      if (isUpstreamError(error)) throw new SendError('fetch_failed', 502, { cause: error });
      throw error;
    }
  };
  const toClient = async <T>(task: () => Promise<T>): Promise<T> => {
    try {
      return await task();
    } catch (error) {
      if (isUpstreamError(error)) throw new SendError('client_failed', 502, { cause: error });
      throw error;
    }
  };

  if (isTorrentClientId(client)) {
    const fetched =
      release.downloadUrl === null && release.magnetUrl !== null
        ? { kind: 'magnet' as const, uri: release.magnetUrl }
        : await fetchFile();
    const target = torrentClient(app, client);
    const options = { category: category === '' ? null : category };
    if (fetched.kind === 'magnet') {
      const hash = magnetInfoHash(fetched.uri);
      if (hash === null) throw new SendError('invalid_release', 502);
      await toClient(() => target.addUrls(fetched.uri, options));
      return hash;
    }
    const hash = torrentInfoHash(fetched.content);
    if (hash === null) throw new SendError('invalid_release', 502);
    await toClient(() =>
      target.addFiles(
        [
          {
            name: fetched.fileName ?? fileName(release.title, 'torrent'),
            content: fetched.content,
          },
        ],
        options,
      ),
    );
    return hash;
  }

  const fetched = await fetchFile();
  if (fetched.kind !== 'file' || !isNzb(fetched.content)) {
    throw new SendError('invalid_release', 502);
  }
  return toClient(() =>
    usenetClient(app, client).addNzb(
      { name: fetched.fileName ?? fileName(release.title, 'nzb'), content: fetched.content },
      category === '' ? null : category,
    ),
  );
}

/** Un `.nzb` est un document XML dont l'élément racine est `<nzb`. */
function isNzb(content: Buffer): boolean {
  return /<nzb[\s>]/i.test(content.subarray(0, 4096).toString('utf8'));
}

/**
 * Envoie la version `guid` de la dernière recherche du compte sur ce livre au
 * client de la chaîne. Lève une `ApiError` (motif `audiobooks.download_error.*`)
 * si l'envoi échoue, après avoir consigné l'échec quand la version est connue.
 * Recherche automatique (#512) : compte `null` et liens gardés sous `linksKey`.
 */
export async function downloadRelease(
  app: FastifyInstance,
  input: {
    userId: number | null;
    market: string;
    asin: string;
    guid: string;
    linksKey?: string | undefined;
  },
): Promise<AudiobookDownload> {
  const settings = readAudiobookSettings(app.db);
  const client = settings.client;
  if (client === null) {
    throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
      message: 'audiobooks.error.not_configured',
    });
  }
  const key =
    input.linksKey ??
    (input.userId === null ? null : searchKey(input.userId, input.market, input.asin));
  const release = key === null ? null : findRelease(app, key, input.guid);
  if (release === null) {
    throw new ApiError(404, 'NOT_FOUND', { message: 'audiobooks.download_error.expired' });
  }
  if (release.protocol !== protocolOf(client)) {
    throw new ApiError(409, 'VALIDATION', {
      service: client,
      message: 'audiobooks.download_error.protocol',
    });
  }

  const current = latestDownload(app.db, input.market, input.asin);
  if (current?.guid === release.guid && current.state === 'downloading') {
    return toApiDownload(current);
  }

  const base: NewDownload = {
    asin: input.asin,
    market: input.market,
    userId: input.userId,
    guid: release.guid,
    release: release.title,
    indexerId: release.indexerId,
    indexer: release.indexer,
    protocol: release.protocol,
    size: release.size,
    client,
    category: settings.category,
    downloadId: null,
    state: 'downloading',
    error: null,
  };
  try {
    const downloadId = await send(app, release, client, settings.category);
    return toApiDownload(insertDownload(app.db, { ...base, downloadId }));
  } catch (error) {
    if (!(error instanceof SendError)) throw error;
    app.log.warn(
      { err: error.cause ?? error, service: client, release: release.title },
      `livres audio : envoi impossible (${error.code})`,
    );
    insertDownload(app.db, { ...base, state: 'failed', error: error.code });
    const service = error.code === 'client_failed' ? client : 'prowlarr';
    throw new ApiError(error.status, 'UPSTREAM_ERROR', {
      service,
      message: `audiobooks.download_error.${error.code}`,
    });
  }
}
