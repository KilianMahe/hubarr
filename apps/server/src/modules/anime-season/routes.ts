// SPDX-License-Identifier: AGPL-3.0-or-later
// Import d'une saison d'animés AniList dans Sonarr (#608), sous Découverte :
//   GET  /api/decouverte/animes/:slug?season=&year=   aperçu de la saison
//   POST /api/decouverte/animes/:slug/import          import des lignes cochées
//   GET  /api/decouverte/animes/cover/:file           affiche d'AniList (proxy)
//   GET    /api/decouverte/animes/:slug/mappings             correspondances mémorisées
//   POST   /api/decouverte/animes/:slug/mappings             mémoriser une correspondance
//   POST   /api/decouverte/animes/:slug/mappings/:anilistId/delete  l'oublier
//   GET    /api/decouverte/animes/:slug/match?source=&q=|tvdbId=|tmdbId=
//          rapprochement manuel (#633) : séries Sonarr ou TMDB
// Droits de Sonarr : lecture de l'instance pour l'aperçu et la liste des
// correspondances, écriture pour l'import et les correspondances (garde de
// service, CSRF sur les mutations) ; l'affiche suit le droit de lecture sur
// une instance Sonarr au moins ; le rapprochement manuel exige en plus la
// lecture de TMDB quand il l'interroge. Les correspondances valent pour toutes les
// instances : `:slug` ne sert qu'à vérifier les droits.

import {
  ANILIST_COVER_FILE,
  animeMappingListSchema,
  animeMappingSaveSchema,
  animeMappingSchema,
  animeMatchQuerySchema,
  animeMatchResultsSchema,
  animeSeasonImportReportSchema,
  animeSeasonImportRequestSchema,
  animeSeasonPreviewSchema,
  animeSeasonQuerySchema,
  okResponseSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { assertServiceAccess, guardServiceModule } from '../../plugins/access';
import { slugParams, sonarrInstance, SONARR_CONFIG } from '../series/common';
import { AnimeSeasonService, type AnimeSeasonServiceOptions } from './service';

export const ANIME_SEASON_BASE = '/api/decouverte/animes';

const coverParams = z.object({ file: z.string().regex(ANILIST_COVER_FILE) });
const mappingParams = slugParams.extend({ anilistId: z.coerce.number().int().positive() });

export const animeSeasonRoutes: FastifyPluginAsync<AnimeSeasonServiceOptions> = async (
  instance,
  options,
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardServiceModule(app);
  const service = new AnimeSeasonService(instance, options);
  const config = SONARR_CONFIG;

  // Le segment fixe `cover` l'emporte sur `:slug` (deux segments ici, un seul pour l'aperçu).
  app.get(
    `${ANIME_SEASON_BASE}/cover/:file`,
    { config, schema: { params: coverParams } },
    async (request, reply) => {
      const image = await service.cover(request.params.file);
      if (image === null) throw new ApiError(404, 'NOT_FOUND', { service: 'anilist' });
      return reply
        .type(image.contentType)
        .header('cache-control', 'private, max-age=86400')
        .send(Buffer.from(image.body));
    },
  );

  app.get(
    `${ANIME_SEASON_BASE}/:slug`,
    {
      config,
      schema: {
        params: slugParams,
        querystring: animeSeasonQuerySchema,
        response: { 200: animeSeasonPreviewSchema },
      },
    },
    async (request, reply) => {
      const { season, year } = request.query;
      void reply.header('cache-control', 'no-store');
      return service.preview(sonarrInstance(request), season, year);
    },
  );

  app.post(
    `${ANIME_SEASON_BASE}/:slug/import`,
    {
      config: { ...config, audit: { action: 'series.season_import', fields: ['season', 'year'] } },
      schema: {
        params: slugParams,
        body: animeSeasonImportRequestSchema,
        response: { 200: animeSeasonImportReportSchema },
      },
    },
    async (request) => service.import(sonarrInstance(request), request.body),
  );

  app.get(
    `${ANIME_SEASON_BASE}/:slug/match`,
    {
      config,
      schema: {
        params: slugParams,
        querystring: animeMatchQuerySchema,
        response: { 200: animeMatchResultsSchema },
      },
    },
    async (request) => {
      const instance = sonarrInstance(request);
      const { source, tmdbId } = request.query;
      if (source === 'tmdb' || tmdbId !== undefined) assertServiceAccess(request, 'tmdb', null);
      return { results: await service.manualMatch(instance, request.query) };
    },
  );

  app.get(
    `${ANIME_SEASON_BASE}/:slug/mappings`,
    { config, schema: { params: slugParams, response: { 200: animeMappingListSchema } } },
    async (request) => {
      sonarrInstance(request);
      return { items: service.mappings() };
    },
  );

  app.post(
    `${ANIME_SEASON_BASE}/:slug/mappings`,
    {
      config: {
        ...config,
        audit: { action: 'series.anime_mapping_save', fields: ['anilistId', 'tvdbId'] },
      },
      schema: {
        params: slugParams,
        body: animeMappingSaveSchema,
        response: { 200: animeMappingSchema },
      },
    },
    async (request) => {
      sonarrInstance(request);
      return service.saveMapping(request.body);
    },
  );

  app.post(
    `${ANIME_SEASON_BASE}/:slug/mappings/:anilistId/delete`,
    {
      config: { ...config, audit: { action: 'series.anime_mapping_forget' } },
      schema: { params: mappingParams, response: { 200: okResponseSchema } },
    },
    async (request) => {
      sonarrInstance(request);
      if (!service.forgetMapping(request.params.anilistId)) throw new ApiError(404, 'NOT_FOUND');
      return { ok: true as const };
    },
  );
};
