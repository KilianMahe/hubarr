// SPDX-License-Identifier: AGPL-3.0-or-later
// Module d'administration Radarr/Sonarr (P3b) : les 97 + 94 routes de
// `RadarrController` et `SonarrController`, servies par un seul module
// paramétré par `kind`. Chaque famille de routes est enregistrée
// une fois par service ; les écarts passent par les capacités
// (`ARR_ADMIN_CAPABILITIES`). Lidarr (lot 35b) et Chaptarr (lot 36b) n'ont que
// la qualité, les profils de métadonnées et les dossiers racine. Réservé aux admins, comme les
// contrôleurs d'origine (`#[IsGranted('ROLE_ADMIN')]`).

import { ARR_KINDS } from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { guardAdminModule } from '../../plugins/access';
import { registerBookMetadataProfileRoutes } from './book-metadata-profile-routes';
import { adminContext } from './common';
import { registerConfigRoutes, registerRootFolderRoutes } from './config-routes';
import { registerMetadataProfileRoutes } from './metadata-profile-routes';
import { registerProfileRoutes, registerQualityRoutes } from './profile-routes';
import { registerProviderRoutes } from './provider-routes';
import { registerSystemRoutes } from './system-routes';

export const arrAdminRoutes: FastifyPluginAsync = async (instance) => {
  guardAdminModule(instance);
  for (const kind of ARR_KINDS) {
    const ctx = adminContext(instance, kind);
    if (!ctx.has('fullAdmin')) {
      registerQualityRoutes(instance, ctx);
      registerRootFolderRoutes(instance, ctx);
      if (ctx.has('metadataProfiles')) registerMetadataProfileRoutes(instance, ctx);
      if (ctx.has('bookFormats')) registerBookMetadataProfileRoutes(instance, ctx);
      continue;
    }
    registerProfileRoutes(instance, ctx);
    registerProviderRoutes(instance, ctx);
    registerConfigRoutes(instance, ctx);
    registerSystemRoutes(instance, ctx);
  }
};
