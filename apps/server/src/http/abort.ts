// SPDX-License-Identifier: AGPL-3.0-or-later
// Abandon d'une requête par le navigateur (#624) : le signal se déclenche
// quand la connexion se ferme avant l'envoi complet de la réponse (recherche
// annulée, boîte fermée, page quittée). Passé aux appels upstream
// (`RequestOptions.signal`), il interrompt ceux qui sont encore en cours.

import type { FastifyReply } from 'fastify';

export function clientSignal(reply: FastifyReply): AbortSignal {
  const controller = new AbortController();
  reply.raw.once('close', () => {
    if (!reply.raw.writableFinished) controller.abort();
  });
  return controller.signal;
}
