// SPDX-License-Identifier: AGPL-3.0-or-later
// Veille des releases GitHub (Paramètres › Automatisations › Releases GitHub,
// Vikunja #287), réservée aux admins :
// - `GET /api/admin/settings/github-releases` : dépôts suivis, jeton enregistré ou non ;
// - `POST …/repos/add` : ajout (relevé de référence, sans notification) ;
// - `POST …/repos/:owner/:name/edit` : activation ;
// - `POST …/repos/:owner/:name/delete` : retrait ;
// - `POST …/token` : jeton GitHub (vide : effacé), jamais renvoyé ;
// - `POST …/check` : relevé immédiat (passage de la tâche planifiée) ;
// - `POST …/test` : notification d'exemple.

import {
  githubReleaseTestResponseSchema,
  githubReleasesResponseSchema,
  githubRepoAddRequestSchema,
  githubRepoParamsSchema,
  githubRepoUpdateRequestSchema,
  githubTokenRequestSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { GITHUB_RELEASES_TASK } from './watcher';

const BASE = '/api/admin/settings/github-releases';

export const githubReleasesRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);
  const response = { 200: githubReleasesResponseSchema };
  const repoOf = (params: { owner: string; name: string }) => `${params.owner}/${params.name}`;

  app.get(BASE, { schema: { response } }, async (_request, reply) => {
    void reply.header('cache-control', 'no-store');
    return app.githubReleases.snapshot();
  });

  app.post(
    `${BASE}/repos/add`,
    {
      config: { audit: { action: 'settings.update', fields: ['repo'] } },
      schema: { body: githubRepoAddRequestSchema, response },
    },
    async (request) => {
      await app.githubReleases.add(request.body.repo);
      return app.githubReleases.snapshot();
    },
  );

  app.post(
    `${BASE}/repos/:owner/:name/edit`,
    {
      config: { audit: { action: 'settings.update', fields: ['enabled'] } },
      schema: { params: githubRepoParamsSchema, body: githubRepoUpdateRequestSchema, response },
    },
    async (request) => {
      app.githubReleases.setEnabled(repoOf(request.params), request.body.enabled);
      return app.githubReleases.snapshot();
    },
  );

  app.post(
    `${BASE}/repos/:owner/:name/delete`,
    {
      config: { audit: { action: 'settings.update' } },
      schema: { params: githubRepoParamsSchema, response },
    },
    async (request) => {
      app.githubReleases.remove(repoOf(request.params));
      return app.githubReleases.snapshot();
    },
  );

  app.post(
    `${BASE}/token`,
    {
      config: { audit: { action: 'settings.update' } },
      schema: { body: githubTokenRequestSchema, response },
    },
    async (request) => {
      app.githubReleases.setToken(request.body.token);
      return app.githubReleases.snapshot();
    },
  );

  // « Vérifier maintenant » : passage de la tâche planifiée (ou celui en cours).
  app.post(
    `${BASE}/check`,
    { config: { audit: { action: 'task.run' } }, schema: { response } },
    async () => {
      await app.tasks.run(GITHUB_RELEASES_TASK);
      return app.githubReleases.snapshot();
    },
  );

  app.post(
    `${BASE}/test`,
    { config: { audit: false }, schema: { response: { 200: githubReleaseTestResponseSchema } } },
    async () => ({ outcome: await app.githubReleases.test() }),
  );
};
