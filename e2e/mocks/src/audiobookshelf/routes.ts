// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux Audiobookshelf (#616), relevé sur Audiobookshelf 2.39.0 : clé d'API en
// `Authorization: Bearer`, refus en texte brut (401 « Unauthorized » pour une
// clé absente, inconnue ou désactivée). `/status` et les couvertures sont
// publics ; un livre sans couverture répond 404 sur `cover`, comme un livre
// inconnu. Widgets de l'accueil (#617) : bibliothèques, livres d'une
// bibliothèque (tri par date d'ajout) et écoutes en cours de l'utilisateur.
// Pages de la famille Livres (#618) : livres filtrés sur une série, rayons
// personnalisés, auteurs et séries d'une bibliothèque, fiches d'un livre,
// d'une série et d'un auteur, portraits (publics, comme les couvertures).
// « Mon Audiobookshelf » (#619) : sessions d'écoute du simple utilisateur
// (`listening.ts`) et livres terminés (`filter=progress.<base64>`).
// `POST /audiobookshelf/__reset` : aucun état modifiable, sans effet.

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import {
  LIBRARIES,
  STATUS,
  authorById,
  authorHasImage,
  expandedItem,
  itemById,
  itemsInProgress,
  keyUser,
  libraryAuthors,
  libraryItems,
  librarySeries,
  me,
  personalized,
  seriesById,
  type AudiobookshelfKeyUser,
} from './fixtures';
import { listeningSessionsPage } from './listening';

/** PNG 1 × 1 (couverture de démonstration). */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

function notFound(reply: FastifyReply) {
  return reply.code(404).type('text/plain').send('Not Found');
}

function keyOf(request: FastifyRequest): string | undefined {
  const authorization = request.headers.authorization;
  return authorization?.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : undefined;
}

export const audiobookshelfMock: FastifyPluginAsync = async (app) => {
  app.post('/__reset', async () => ({ ok: true }));

  // Public : état du serveur, version comprise.
  app.get('/status', async () => STATUS);
  app.get('/ping', async () => ({ success: true }));

  const users = new WeakMap<FastifyRequest, AudiobookshelfKeyUser>();
  app.addHook('preHandler', async (request, reply) => {
    const path = request.url.split('?')[0] ?? '';
    if (!request.url.includes('/api/') || path.endsWith('/cover') || path.endsWith('/image'))
      return;
    const user = keyUser(keyOf(request) ?? '');
    if (user === null) return reply.code(401).type('text/plain').send('Unauthorized');
    users.set(request, user);
  });

  app.get('/api/me', async (request) => me(users.get(request) ?? 'read'));
  app.get('/api/me/items-in-progress', async (request) =>
    itemsInProgress(users.get(request) ?? 'read'),
  );
  app.get<{ Querystring: { itemsPerPage?: string; page?: string } }>(
    '/api/me/listening-sessions',
    async (request) =>
      listeningSessionsPage(
        users.get(request) ?? 'read',
        Number(request.query.itemsPerPage ?? 10) || 10,
        Number(request.query.page ?? 0) || 0,
      ),
  );
  app.get('/api/libraries', async () => LIBRARIES);
  app.get<{ Params: { id: string }; Querystring: { limit?: string; filter?: string } }>(
    '/api/libraries/:id/items',
    async (request, reply) => {
      const page = libraryItems(
        request.params.id,
        Number(request.query.limit ?? 0) || 0,
        request.query.filter,
      );
      return page ?? notFound(reply);
    },
  );
  app.get<{ Params: { id: string } }>(
    '/api/libraries/:id/personalized',
    async (request, reply) =>
      personalized(request.params.id, users.get(request) ?? 'read') ?? notFound(reply),
  );
  app.get<{ Params: { id: string } }>(
    '/api/libraries/:id/authors',
    async (request, reply) => libraryAuthors(request.params.id) ?? notFound(reply),
  );
  app.get<{ Params: { id: string }; Querystring: { limit?: string; page?: string } }>(
    '/api/libraries/:id/series',
    async (request, reply) =>
      librarySeries(
        request.params.id,
        Number(request.query.limit ?? 0) || 0,
        Number(request.query.page ?? 0) || 0,
      ) ?? notFound(reply),
  );
  app.get<{ Params: { id: string } }>(
    '/api/items/:id',
    async (request, reply) =>
      expandedItem(request.params.id, users.get(request) ?? 'read') ?? notFound(reply),
  );
  app.get<{ Params: { id: string } }>(
    '/api/series/:id',
    async (request, reply) => seriesById(request.params.id) ?? notFound(reply),
  );
  app.get<{ Params: { id: string }; Querystring: { include?: string } }>(
    '/api/authors/:id',
    async (request, reply) =>
      authorById(request.params.id, request.query.include?.split(',').includes('items') === true) ??
      notFound(reply),
  );
  app.get<{ Params: { id: string } }>('/api/authors/:id/image', async (request, reply) => {
    if (!authorHasImage(request.params.id)) return notFound(reply);
    return reply.type('image/png').send(PIXEL);
  });

  app.get<{ Params: { id: string } }>('/api/items/:id/cover', async (request, reply) => {
    const item = itemById(request.params.id);
    if (item?.hasCover !== true) return notFound(reply);
    return reply.type('image/png').send(PIXEL);
  });
};
