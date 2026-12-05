// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Musique d'une instance Lidarr (lot 35) : bibliothèque d'artistes
// (filtre, tri, pagination, statistiques), fiche artiste et ses albums, fiche
// album et ses pistes, suivi, recherche, actualisation et suppression,
// recherche et ajout d'un artiste, file d'attente, sorties d'albums, en-tête
// de la bibliothèque et images en cache de l'instance (proxy).
//
// Règle R1 : page `/medias/{slug}/musique/…` → `/api/medias/:slug/musique/…`.
// Droit sur l'instance contrôlé par la garde de service (lecture pour les GET,
// écriture pour les mutations) ; les mutations passent par le jeton CSRF.

import {
  commandStartedResponseSchema,
  libraryInfoSchema,
  movieMonitorRequestSchema,
  movieMonitorResponseSchema,
  MUSIC_IMAGE_FILE,
  MUSIC_RELEASES_FUTURE_DAYS,
  MUSIC_RELEASES_PAST_DAYS,
  musicAddRequestSchema,
  musicAddResponseSchema,
  musicAlbumDetailSchema,
  musicArtistDetailSchema,
  musicLibraryResponseSchema,
  musicLookupQuerySchema,
  musicLookupResponseSchema,
  musicOptionsSchema,
  musicQueueResponseSchema,
  musicReleasesResponseSchema,
  okResponseSchema,
  parseMusicLibraryQuery,
  queueDeleteRequestSchema,
  seriesDeleteRequestSchema,
  type MusicArtist,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { LIDARR_LIBRARY_TIMEOUT_MS, type LidarrClient } from '../../integrations/lidarr/client';
import { guardServiceModule } from '../../plugins/access';
import { auditTarget } from '../../plugins/audit';
import { libraryInfo } from '../arr/library-info';
import type { InstanceRow } from '../instances/instances';
import { defaultQualityProfileIdOf } from '../instances/instances';
import { boundInstance, idParams, orNotFound, rawQuery, slugParams } from '../movies/common';
import { lidarrClient } from '../services/clients';
import { readResolvedPreferences } from '../settings/preferences';
import { applyMusicLibraryFilter, musicStats } from './library-filter';

export const MUSIC_BASE = '/api/medias/:slug/musique';
const config = { service: 'lidarr' as const };

const imageParams = slugParams.extend({
  kind: z.enum(['artist', 'album']),
  id: z.coerce.number().int().positive(),
  file: z.string().regex(MUSIC_IMAGE_FILE),
});

export interface MusicRoutesOptions {
  now?: () => number;
}

export const musicRoutes: FastifyPluginAsync<MusicRoutesOptions> = async (instance, options) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardServiceModule(app);
  const now = options.now ?? Date.now;
  const base = MUSIC_BASE;

  const rowOf = (request: FastifyRequest): InstanceRow => boundInstance(request, 'lidarr');
  const clientOf = (request: FastifyRequest): LidarrClient =>
    lidarrClient(instance, rowOf(request));
  const invalidate = (request: FastifyRequest) => {
    app.cache.library.invalidate('lidarr', rowOf(request).slug);
  };
  /** Ressource absente de l'instance → 404 `NOT_FOUND`. */
  const found = <T>(run: () => Promise<T>) => orNotFound(run, 'lidarr');

  /** Bibliothèque complète (cache SWR par instance, comme Radarr/Sonarr). */
  const library = (request: FastifyRequest): Promise<MusicArtist[]> => {
    const row = rowOf(request);
    return app.cache.library.artists(row.slug, () =>
      lidarrClient(instance, row).artists(LIDARR_LIBRARY_TIMEOUT_MS),
    );
  };
  const defaultPerPage = () => Number(readResolvedPreferences(app.db).display_page_size);

  // ── Bibliothèque ───────────────────────────────────────────────────────────

  app.get(
    base,
    {
      config,
      schema: {
        params: slugParams,
        querystring: rawQuery,
        response: { 200: musicLibraryResponseSchema },
      },
    },
    async (request, reply) => {
      const artists = await library(request);
      const query = parseMusicLibraryQuery(request.query, defaultPerPage());
      void reply.header('cache-control', 'no-store');
      return { ...applyMusicLibraryFilter(artists, query), stats: musicStats(artists) };
    },
  );

  // En-tête de la bibliothèque (version, dossiers racine), comme Radarr/Sonarr.
  app.get(
    `${base}/info`,
    { config, schema: { params: slugParams, response: { 200: libraryInfoSchema } } },
    async (request) => libraryInfo(`lidarr:${request.params.slug}`, clientOf(request)),
  );

  // Profils de qualité et de métadonnées, dossiers racine (dialogue d'ajout).
  app.get(
    `${base}/options`,
    { config, schema: { params: slugParams, response: { 200: musicOptionsSchema } } },
    async (request) => {
      const lidarr = clientOf(request);
      const [quality, metadata, folders] = await Promise.all([
        lidarr.qualityProfiles(),
        lidarr.metadataProfiles(),
        lidarr.rootFolders(),
      ]);
      const named = (items: { id?: number; name?: string | null }[]) =>
        items.flatMap((item) =>
          typeof item.id === 'number' ? [{ id: item.id, name: item.name ?? `#${item.id}` }] : [],
        );
      return {
        qualityProfiles: named(quality),
        metadataProfiles: named(metadata),
        rootFolders: folders.map((folder) => ({
          id: folder.id ?? 0,
          path: folder.path ?? '',
          accessible: folder.accessible ?? false,
          freeSpace: folder.freeSpace ?? null,
        })),
        defaultQualityProfileId: defaultQualityProfileIdOf(rowOf(request)),
      };
    },
  );

  // Recherche d'artistes à ajouter (serveur de métadonnées de Lidarr).
  app.get(
    `${base}/lookup`,
    {
      config,
      schema: {
        params: slugParams,
        querystring: musicLookupQuerySchema,
        response: { 200: musicLookupResponseSchema },
      },
    },
    async (request) => {
      const known = new Map(
        (await library(request)).flatMap((artist) =>
          artist.foreignArtistId === null ? [] : [[artist.foreignArtistId, artist.id] as const],
        ),
      );
      return clientOf(request).lookup(request.query.term, known);
    },
  );

  // Ajout d'un artiste.
  app.post(
    `${base}/add`,
    {
      config: {
        ...config,
        audit: { action: 'artist.add', fields: ['foreignArtistId', 'monitor'] },
      },
      schema: {
        params: slugParams,
        body: musicAddRequestSchema,
        response: { 200: musicAddResponseSchema },
      },
    },
    async (request) => {
      const artist = await clientOf(request).addArtist(request.body);
      auditTarget(request, { label: artist.name });
      invalidate(request);
      return { ok: true as const, id: artist.id };
    },
  );

  // ── File d'attente, sorties ────────────────────────────────────────────────

  app.get(
    `${base}/file-attente`,
    { config, schema: { params: slugParams, response: { 200: musicQueueResponseSchema } } },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      return clientOf(request).queue();
    },
  );

  app.post(
    `${base}/file-attente/:id/delete`,
    {
      config: {
        ...config,
        audit: { action: 'queue.remove', fields: ['removeFromClient', 'blocklist'] },
      },
      schema: {
        params: idParams,
        body: queueDeleteRequestSchema,
        response: { 200: okResponseSchema },
      },
    },
    async (request) => {
      await found(() => clientOf(request).deleteQueueItem(request.params.id, request.body));
      return { ok: true as const };
    },
  );

  app.get(
    `${base}/sorties`,
    { config, schema: { params: slugParams, response: { 200: musicReleasesResponseSchema } } },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      const items = await clientOf(request).calendar(
        MUSIC_RELEASES_FUTURE_DAYS,
        MUSIC_RELEASES_PAST_DAYS,
        new Date(now()),
      );
      items.sort((a, b) => (a.releaseDate ?? '').localeCompare(b.releaseDate ?? ''));
      return { items };
    },
  );

  // ── Images (cache de l'instance) ───────────────────────────────────────────

  app.get(
    `${base}/images/:kind/:id/:file`,
    { config, schema: { params: imageParams } },
    async (request, reply) => {
      const { kind, id, file } = request.params;
      const image = await clientOf(request).image(kind, id, file);
      if (image === null) throw new ApiError(404, 'NOT_FOUND', { service: 'lidarr' });
      return reply
        .type(image.contentType)
        .header('cache-control', 'private, max-age=86400')
        .send(Buffer.from(image.body));
    },
  );

  // ── Albums ─────────────────────────────────────────────────────────────────

  app.get(
    `${base}/albums/:id`,
    { config, schema: { params: idParams, response: { 200: musicAlbumDetailSchema } } },
    async (request, reply) => {
      const lidarr = clientOf(request);
      const album = await found(() => lidarr.album(request.params.id));
      const [artist, tracks] = await Promise.all([
        found(() => lidarr.artist(album.artistId)),
        lidarr.tracks(album.id),
      ]);
      void reply.header('cache-control', 'no-store');
      return {
        album: { ...album, artistName: artist.name },
        artist: { id: artist.id, name: artist.name },
        tracks,
      };
    },
  );

  app.post(
    `${base}/albums/:id/monitor`,
    {
      config: { ...config, audit: { action: 'artist.edit', fields: ['monitored'] } },
      schema: {
        params: idParams,
        body: movieMonitorRequestSchema,
        response: { 200: movieMonitorResponseSchema },
      },
    },
    async (request) => {
      const { monitored } = request.body;
      await found(() => clientOf(request).setAlbumsMonitored([request.params.id], monitored));
      invalidate(request);
      return { ok: true as const, monitored };
    },
  );

  app.post(
    `${base}/albums/:id/search`,
    {
      config: { ...config, audit: { action: 'media.search' } },
      schema: { params: idParams, response: { 200: commandStartedResponseSchema } },
    },
    async (request) => ({
      ok: true as const,
      cmdId: await clientOf(request).searchAlbums([request.params.id]),
    }),
  );

  // ── Artistes ───────────────────────────────────────────────────────────────

  app.get(
    `${base}/:id`,
    { config, schema: { params: idParams, response: { 200: musicArtistDetailSchema } } },
    async (request, reply) => {
      const lidarr = clientOf(request);
      const [artist, albums] = await Promise.all([
        found(() => lidarr.artist(request.params.id)),
        lidarr.albums(request.params.id),
      ]);
      // Plus récents d'abord, albums sans date en dernier.
      albums.sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
      void reply.header('cache-control', 'no-store');
      return { artist, albums };
    },
  );

  app.post(
    `${base}/:id/monitor`,
    {
      config: { ...config, audit: { action: 'artist.edit', fields: ['monitored'] } },
      schema: {
        params: idParams,
        body: movieMonitorRequestSchema,
        response: { 200: movieMonitorResponseSchema },
      },
    },
    async (request) => {
      const { monitored } = request.body;
      await found(() => clientOf(request).setArtistMonitored(request.params.id, monitored));
      invalidate(request);
      return { ok: true as const, monitored };
    },
  );

  app.post(
    `${base}/:id/refresh`,
    { config, schema: { params: idParams, response: { 200: commandStartedResponseSchema } } },
    async (request) => {
      const cmdId = await clientOf(request).refreshArtist(request.params.id);
      invalidate(request);
      return { ok: true as const, cmdId };
    },
  );

  app.post(
    `${base}/:id/search`,
    {
      config: { ...config, audit: { action: 'media.search' } },
      schema: { params: idParams, response: { 200: commandStartedResponseSchema } },
    },
    async (request) => ({
      ok: true as const,
      cmdId: await clientOf(request).searchArtist(request.params.id),
    }),
  );

  app.post(
    `${base}/:id/delete`,
    {
      config: {
        ...config,
        audit: { action: 'artist.delete', fields: ['deleteFiles', 'addImportExclusion'] },
      },
      schema: {
        params: idParams,
        body: seriesDeleteRequestSchema,
        response: { 200: okResponseSchema },
      },
    },
    async (request) => {
      const lidarr = clientOf(request);
      const { deleteFiles, addImportExclusion } = request.body;
      // Nom lu avant la suppression, pour le journal d'activité.
      const name = await lidarr
        .rawArtist(request.params.id)
        .then((artist) => artist.artistName ?? null)
        .catch(() => null);
      await found(() =>
        lidarr.deleteArtist(request.params.id, { deleteFiles, addImportExclusion }),
      );
      auditTarget(request, { label: name });
      invalidate(request);
      return { ok: true as const };
    },
  );
};
