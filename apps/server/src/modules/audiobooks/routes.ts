// SPDX-License-Identifier: AGPL-3.0-or-later
// Chaîne « Livres audio » (#510), réservée aux admins :
//   GET  /api/admin/settings/audiobooks/options   choix de la carte des réglages
//     (tags de Prowlarr et indexeurs actifs de chacun, clients configurés et
//     leurs catégories, bibliothèques BookOrbit de l'import, #511) ;
//   POST /api/admin/settings/audiobooks/check-path   accès de Hubarr à un
//     dossier monté déclaré dans les correspondances (#511).
// Les réglages eux-mêmes passent par `/api/admin/settings` (champ `audiobooks`),
// et la recherche d'un livre par la page Audible (`modules/audible/routes.ts`).

import {
  audiobookPathCheckRequestSchema,
  audiobookPathCheckResponseSchema,
  audiobookSettingsOptionsSchema,
  type AudiobookPathCheckResponse,
} from '@hubarr/shared';
import { readdir, stat } from 'node:fs/promises';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { recoverInterruptedImports } from './import';
import { audiobookSettingsOptions } from './service';

export const audiobooksAdminRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  // Imports dans BookOrbit coupés par l'arrêt précédent (#511) : en échec.
  const interrupted = recoverInterruptedImports(instance.db);
  if (interrupted > 0) {
    instance.log.warn(
      { count: interrupted },
      'livres audio : imports interrompus marqués en échec',
    );
  }

  app.get(
    '/api/admin/settings/audiobooks/options',
    { schema: { response: { 200: audiobookSettingsOptionsSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return audiobookSettingsOptions(instance);
    },
  );

  app.post(
    '/api/admin/settings/audiobooks/check-path',
    {
      schema: {
        body: audiobookPathCheckRequestSchema,
        response: { 200: audiobookPathCheckResponseSchema },
      },
    },
    async (request) => checkMountedPath(request.body.path),
  );
};

/** Dossier lisible par Hubarr ; le nombre d'entrées seulement, jamais leurs noms. */
export async function checkMountedPath(path: string): Promise<AudiobookPathCheckResponse> {
  try {
    if (!(await stat(path)).isDirectory()) return { status: 'not_directory', entries: null };
    return { status: 'ok', entries: (await readdir(path)).length };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return {
      status: code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'unreadable',
      entries: null,
    };
  }
}
