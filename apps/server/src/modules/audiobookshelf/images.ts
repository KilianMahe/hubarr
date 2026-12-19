// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi d'une image d'Audiobookshelf proxifiée par Hubarr (couverture d'un
// livre, portrait d'un auteur) : aucune URL Audiobookshelf dans le navigateur.

import type { FastifyReply } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ProxiedImage } from '../../integrations/activity/common';

/** Image proxifiée ; 404 si Audiobookshelf n'en a pas. */
export function sendImage(
  reply: FastifyReply,
  image: ProxiedImage | null,
  version: string | undefined,
) {
  if (image === null) throw new ApiError(404, 'NOT_FOUND', { service: 'audiobookshelf' });
  return (
    reply
      .type(image.contentType)
      // Avec la version de l'image dans l'URL, l'image ne change jamais.
      .header(
        'cache-control',
        version === undefined ? 'private, max-age=86400' : 'private, max-age=31536000, immutable',
      )
      .send(Buffer.from(image.body))
  );
}
