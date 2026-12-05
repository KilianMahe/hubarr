// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16), réservés aux admins :
// - `GET /api/fichiers-orphelins` : dernier résultat, calcul en cours, erreur ;
// - `POST /api/fichiers-orphelins/refresh` : nouveau calcul (tâche `orphan_files`) ;
// - `POST /api/fichiers-orphelins/<ignore|refresh-media>` : action sur une entrée ;
// - `GET|POST /api/fichiers-orphelins/import/<radarr|sonarr|lidarr|chaptarr>` : import manuel
//   d'une entrée (aperçu limité à ses fichiers, puis import) ;
// - `GET|POST /api/admin/settings/orphans` : correspondances de chemins, exclusions.
// Chaque action est consignée au journal avec le chemin, le service et l'instance.

import {
  commandStartedResponseSchema,
  episodeManualImportPreviewSchema,
  movieManualImportPreviewSchema,
  bookManualImportPreviewSchema,
  musicManualImportPreviewSchema,
  orphanBookImportRequestSchema,
  orphanMusicImportRequestSchema,
  orphanActionRequestSchema,
  orphanActionResponseSchema,
  orphanEpisodeImportRequestSchema,
  orphanImportQuerySchema,
  orphanMovieImportRequestSchema,
  orphanResponseSchema,
  orphanSettingsResponseSchema,
  orphanSettingsSaveSchema,
  type OrphanEntry,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { auditDetails, auditTarget } from '../../plugins/audit';
import { ORPHAN_TASK } from './service';
import { readOrphanSettings, saveOrphanSettings } from './settings';

const BASE = '/api/fichiers-orphelins';

function audit(request: FastifyRequest, item: OrphanEntry): void {
  auditTarget(request, {
    id: item.key,
    label: item.path,
    service: item.service,
    instance: item.instance,
  });
  auditDetails(request, { kind: item.kind, sizeBytes: item.sizeBytes });
}

export const orphanRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  app.get(
    BASE,
    { schema: { response: { 200: orphanResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.orphans.response();
    },
  );

  app.post(
    `${BASE}/refresh`,
    { config: { audit: false }, schema: { response: { 200: orphanResponseSchema } } },
    async () => {
      await app.tasks.run(ORPHAN_TASK);
      return app.orphans.response();
    },
  );

  app.post(
    `${BASE}/ignore`,
    {
      config: { audit: { action: 'orphans.ignore' } },
      schema: { body: orphanActionRequestSchema, response: { 200: orphanActionResponseSchema } },
    },
    async (request) => {
      audit(request, app.orphans.find(request.body.key));
      app.orphans.ignore(request.body.key);
      return { ok: true as const };
    },
  );

  app.post(
    `${BASE}/refresh-media`,
    {
      config: { audit: { action: 'orphans.refresh_media' } },
      schema: { body: orphanActionRequestSchema, response: { 200: orphanActionResponseSchema } },
    },
    async (request) => {
      audit(request, app.orphans.find(request.body.key));
      await app.orphans.refreshMedia(request.body.key);
      return { ok: true as const };
    },
  );

  app.get(
    `${BASE}/import/radarr`,
    {
      schema: {
        querystring: orphanImportQuerySchema,
        response: { 200: movieManualImportPreviewSchema },
      },
    },
    async (request) => {
      const preview = await app.orphans.importPreview(request.query.key);
      return { files: preview.service === 'radarr' ? preview.files : [] };
    },
  );

  app.get(
    `${BASE}/import/sonarr`,
    {
      schema: {
        querystring: orphanImportQuerySchema,
        response: { 200: episodeManualImportPreviewSchema },
      },
    },
    async (request) => {
      const preview = await app.orphans.importPreview(request.query.key);
      return { files: preview.service === 'sonarr' ? preview.files : [] };
    },
  );

  app.post(
    `${BASE}/import/radarr`,
    {
      config: { audit: { action: 'orphans.import' } },
      schema: {
        body: orphanMovieImportRequestSchema,
        response: { 200: commandStartedResponseSchema },
      },
    },
    async (request) => {
      audit(request, app.orphans.find(request.body.key));
      const cmdId = await app.orphans.importMovies(request.body);
      return { ok: true as const, cmdId };
    },
  );

  app.post(
    `${BASE}/import/sonarr`,
    {
      config: { audit: { action: 'orphans.import' } },
      schema: {
        body: orphanEpisodeImportRequestSchema,
        response: { 200: commandStartedResponseSchema },
      },
    },
    async (request) => {
      audit(request, app.orphans.find(request.body.key));
      const cmdId = await app.orphans.importEpisodes(request.body);
      return { ok: true as const, cmdId };
    },
  );

  // Lidarr (lot 35d) : pistes identifiées par Lidarr seulement.
  app.get(
    `${BASE}/import/lidarr`,
    {
      schema: {
        querystring: orphanImportQuerySchema,
        response: { 200: musicManualImportPreviewSchema },
      },
    },
    async (request) => ({ files: await app.orphans.musicImportPreview(request.query.key) }),
  );

  app.post(
    `${BASE}/import/lidarr`,
    {
      config: { audit: { action: 'orphans.import' } },
      schema: {
        body: orphanMusicImportRequestSchema,
        response: { 200: commandStartedResponseSchema },
      },
    },
    async (request) => {
      audit(request, app.orphans.find(request.body.key));
      const cmdId = await app.orphans.importMusic(request.body);
      return { ok: true as const, cmdId };
    },
  );

  // Chaptarr (lot 36d) : livres identifiés par Chaptarr seulement.
  app.get(
    `${BASE}/import/chaptarr`,
    {
      schema: {
        querystring: orphanImportQuerySchema,
        response: { 200: bookManualImportPreviewSchema },
      },
    },
    async (request) => ({ files: await app.orphans.bookImportPreview(request.query.key) }),
  );

  app.post(
    `${BASE}/import/chaptarr`,
    {
      config: { audit: { action: 'orphans.import' } },
      schema: {
        body: orphanBookImportRequestSchema,
        response: { 200: commandStartedResponseSchema },
      },
    },
    async (request) => {
      audit(request, app.orphans.find(request.body.key));
      const cmdId = await app.orphans.importBooks(request.body);
      return { ok: true as const, cmdId };
    },
  );

  app.get(
    '/api/admin/settings/orphans',
    { schema: { response: { 200: orphanSettingsResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return { settings: readOrphanSettings(app.db) };
    },
  );

  app.post(
    '/api/admin/settings/orphans',
    {
      config: { audit: { action: 'settings.update' } },
      schema: {
        body: orphanSettingsSaveSchema,
        response: { 200: orphanSettingsResponseSchema },
      },
    },
    async (request) => ({ settings: saveOrphanSettings(app.db, request.body) }),
  );
};
