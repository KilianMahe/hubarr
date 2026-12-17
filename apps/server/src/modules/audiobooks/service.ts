// SPDX-License-Identifier: AGPL-3.0-or-later
// Chaîne « Livres audio » (#510) : disponibilité pour un compte, choix de la
// carte des réglages (tags Prowlarr, clients et leurs catégories) et
// recherche des versions d'un livre sur les indexeurs du tag.
//
// La chaîne est indépendante de Chaptarr : elle ne dépend que de ses
// réglages, de Prowlarr et du client choisi. Chercher interroge les indexeurs
// en direct : réservé au droit d'écriture sur Prowlarr, comme la recherche de
// la page Prowlarr (#417). L'envoi d'une version au client est dans
// `downloads.ts` (#531), l'import dans BookOrbit dans `import.ts` (#511).

import {
  AUDIOBOOK_CLIENTS,
  audiobooksReady,
  hasAccess,
  isTorrentClientId,
  type AccessSubject,
  type AudiobookSearchResponse,
  type AudiobookSettingsOptions,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../http/errors';
import { isUpstreamError } from '../../integrations/http';
import { prowlarrClient } from '../prowlarr/common';
import { bookorbitClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import { torrentClient } from '../torrents/clients';
import { usenetClient } from '../usenet/routes';
import { rememberReleases } from './downloads';
import { importConfigured } from './import';
import { rankReleases, searchQuery, type AudiobookTarget } from './ranking';
import { readAudiobookSettings } from './settings';

/** Réglages complets, Prowlarr et le client choisi configurés et activés. */
export function audiobooksConfigured(app: FastifyInstance): boolean {
  const settings = readAudiobookSettings(app.db);
  return (
    audiobooksReady(settings) &&
    settings.client !== null &&
    isServiceConfigured(app.db, 'prowlarr') &&
    isServiceConfigured(app.db, settings.client)
  );
}

/** Chaîne prête et ouverte au compte (écriture sur Prowlarr). */
export function audiobooksAvailable(
  app: FastifyInstance,
  user: AccessSubject | null | undefined,
): boolean {
  return audiobooksConfigured(app) && hasAccess(user, 'prowlarr', null, 'write');
}

/**
 * « Télécharger » ouvert au compte (#531) : chaîne disponible et écriture sur
 * le client choisi.
 */
export function audiobookDownloadAllowed(
  app: FastifyInstance,
  user: AccessSubject | null | undefined,
): boolean {
  const client = readAudiobookSettings(app.db).client;
  return (
    client !== null && audiobooksAvailable(app, user) && hasAccess(user, client, null, 'write')
  );
}

/**
 * Import dans BookOrbit ouvert au compte (#511) : import réglé, chaîne
 * ouverte, écriture sur BookOrbit et lecture du client de la chaîne.
 */
export function audiobookImportAllowed(
  app: FastifyInstance,
  user: AccessSubject | null | undefined,
): boolean {
  const client = readAudiobookSettings(app.db).client;
  return (
    client !== null &&
    importConfigured(app) &&
    audiobooksAvailable(app, user) &&
    hasAccess(user, 'bookorbit', null, 'write') &&
    hasAccess(user, client, null, 'read')
  );
}

/**
 * File d'attente des livres audio ouverte au compte (#539) : chaîne prête,
 * lecture d'Audible, de Prowlarr et du client de la chaîne.
 */
export function audiobookQueueAllowed(
  app: FastifyInstance,
  user: AccessSubject | null | undefined,
): boolean {
  const client = readAudiobookSettings(app.db).client;
  return (
    client !== null &&
    audiobooksConfigured(app) &&
    isServiceConfigured(app.db, 'audible') &&
    hasAccess(user, 'audible', null, 'read') &&
    hasAccess(user, 'prowlarr', null, 'read') &&
    hasAccess(user, client, null, 'read')
  );
}

/** Choix de la carte des réglages ; un service injoignable ne bloque pas les autres. */
export async function audiobookSettingsOptions(
  app: FastifyInstance,
): Promise<AudiobookSettingsOptions> {
  const prowlarr = isServiceConfigured(app.db, 'prowlarr');
  const tagsTask = prowlarr
    ? (async () => {
        const client = prowlarrClient(app);
        const [tags, indexers] = await Promise.all([client.tags(), client.rawIndexers()]);
        return tags.map((tag) => ({
          ...tag,
          indexers: indexers.filter(
            (indexer) => indexer.enable === true && (indexer.tags ?? []).includes(tag.id),
          ).length,
        }));
      })().catch((error: unknown) => {
        app.log.warn({ err: error }, 'livres audio : tags Prowlarr illisibles');
        return null;
      })
    : Promise.resolve(null);
  const clients = AUDIOBOOK_CLIENTS.filter((id) => isServiceConfigured(app.db, id)).map(
    async (id) => {
      try {
        if (isTorrentClientId(id)) {
          const client = torrentClient(app, id);
          return { id, categories: await client.categories(await client.torrents()) };
        }
        return { id, categories: await usenetClient(app, id).categories() };
      } catch (error) {
        app.log.warn({ err: error, service: id }, 'livres audio : catégories illisibles');
        return { id, categories: [] };
      }
    },
  );
  const bookorbitTask = isServiceConfigured(app.db, 'bookorbit')
    ? bookorbitClient(app)
        .uploadCapabilities()
        .then((capabilities) => ({
          canUpload: capabilities.canUpload,
          libraries: capabilities.libraries.map((library) => ({
            id: library.id,
            name: library.name,
            multiFile: library.organization === 'book_per_folder',
            folders: library.folders,
          })),
        }))
        .catch((error: unknown) => {
          app.log.warn({ err: error }, 'livres audio : bibliothèques BookOrbit illisibles');
          return { canUpload: false, libraries: null };
        })
    : Promise.resolve(null);
  const [tags, bookorbit, ...list] = await Promise.all([tagsTask, bookorbitTask, ...clients]);
  return { prowlarr, tags, clients: list, bookorbit };
}

/**
 * Versions d'un livre sur les indexeurs actifs du tag, classées. Leurs liens
 * de téléchargement restent sur le serveur, sous `linksKey`, pour
 * « Télécharger » (#531).
 */
export async function searchAudiobook(
  app: FastifyInstance,
  target: AudiobookTarget,
  linksKey: string,
): Promise<AudiobookSearchResponse> {
  const settings = readAudiobookSettings(app.db);
  if (!audiobooksConfigured(app) || settings.tagId === null) {
    throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
      message: 'audiobooks.error.not_configured',
    });
  }
  const client = prowlarrClient(app);
  const tagId = settings.tagId;
  const indexers = (await client.rawIndexers()).filter(
    (indexer) =>
      indexer.enable === true &&
      typeof indexer.id === 'number' &&
      (indexer.tags ?? []).includes(tagId),
  );
  if (indexers.length === 0) {
    throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
      service: 'prowlarr',
      message: 'audiobooks.error.no_indexer',
    });
  }
  const query = searchQuery(target);
  const indexerLanguages = new Map(
    indexers.map((indexer) => [indexer.id ?? 0, indexer.language ?? null]),
  );
  try {
    const releases = await client.searchIn(query, {
      indexerIds: [...indexerLanguages.keys()],
      categories: settings.categories,
    });
    rememberReleases(app, linksKey, releases);
    return {
      query,
      indexers: indexers.length,
      releases: rankReleases(releases, target, {
        languages: settings.languages,
        indexerLanguages,
        protocol: isTorrentClientId(settings.client) ? 'torrent' : 'usenet',
      }),
    };
  } catch (error) {
    if (isUpstreamError(error) && error.kind === 'timeout') {
      throw new ApiError(504, 'SEARCH_TIMED_OUT', { service: 'prowlarr' });
    }
    throw error;
  }
}
