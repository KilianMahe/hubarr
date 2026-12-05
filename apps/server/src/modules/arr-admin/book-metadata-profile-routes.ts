// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration *arr, profils de métadonnées des livres (Chaptarr, lot 36b) :
// popularité et nombre de pages minimum, langues, éditions sans date, ISBN ou
// ASIN, omnibus, parties et coffrets, séries secondaires, termes ignorés. Page
// (profils et modèle d'un nouveau profil, `/metadataprofile/schema`), ajout,
// modification et suppression, sur le modèle des profils de Lidarr.

import {
  bookMetadataProfileSaveSchema,
  bookMetadataProfileSchema,
  bookMetadataProfilesPageSchema,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { validItems, type AdminContext } from './common';
import { METADATA_PROFILE_PATH } from './metadata-profile-routes';
import { crudRoutes } from './profile-routes';

export function registerBookMetadataProfileRoutes(
  instance: FastifyInstance,
  ctx: AdminContext,
): void {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const { base, config } = ctx;

  app.get(
    `${base}/profils-metadonnees`,
    { config, schema: { params: ctx.params, response: { 200: bookMetadataProfilesPageSchema } } },
    async (request) => {
      const client = ctx.clientOf(request);
      const [profiles, template] = await Promise.all([
        client.list(METADATA_PROFILE_PATH),
        // Modèle illisible : la page reste utilisable (modification seule).
        client.one(`${METADATA_PROFILE_PATH}/schema`).catch(() => null),
      ]);
      const parsed = template === null ? null : bookMetadataProfileSchema.safeParse(template);
      return {
        profiles: validItems(bookMetadataProfileSchema, profiles),
        template: parsed?.success === true ? parsed.data : null,
      };
    },
  );

  crudRoutes(instance, ctx, {
    segment: 'profils-metadonnees',
    path: METADATA_PROFILE_PATH,
    save: bookMetadataProfileSaveSchema,
    item: bookMetadataProfileSchema,
  });
}
