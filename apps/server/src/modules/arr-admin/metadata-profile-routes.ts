// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration *arr, profils de métadonnées (Lidarr, lot 35b) : types
// d'album principaux et secondaires, statuts de sortie retenus. Page (profils
// et modèle d'un nouveau profil, `/metadataprofile/schema`), ajout,
// modification et suppression sur le modèle des profils de qualité.

import {
  metadataProfileSaveSchema,
  metadataProfileSchema,
  metadataProfilesPageSchema,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { validItems, type AdminContext } from './common';
import { crudRoutes } from './profile-routes';

/** Chemin commun écrit en v3, servi en v1 par Lidarr (`arrClient`). */
export const METADATA_PROFILE_PATH = '/api/v3/metadataprofile';

export function registerMetadataProfileRoutes(instance: FastifyInstance, ctx: AdminContext): void {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const { base, config } = ctx;

  app.get(
    `${base}/profils-metadonnees`,
    { config, schema: { params: ctx.params, response: { 200: metadataProfilesPageSchema } } },
    async (request) => {
      const client = ctx.clientOf(request);
      const [profiles, template] = await Promise.all([
        client.list(METADATA_PROFILE_PATH),
        // Modèle illisible : la page reste utilisable (modification seule).
        client.one(`${METADATA_PROFILE_PATH}/schema`).catch(() => null),
      ]);
      const parsed = template === null ? null : metadataProfileSchema.safeParse(template);
      return {
        profiles: validItems(metadataProfileSchema, profiles),
        template: parsed?.success === true ? parsed.data : null,
      };
    },
  );

  crudRoutes(instance, ctx, {
    segment: 'profils-metadonnees',
    path: METADATA_PROFILE_PATH,
    save: metadataProfileSaveSchema,
    item: metadataProfileSchema,
  });
}
