// SPDX-License-Identifier: AGPL-3.0-or-later
// Flux temps réel `GET /api/events?topics=a,b` (P5.1) : Server-Sent
// Events multiplexés, utilisateur connecté requis (session et droits relus à
// chaque battement, #249). Chaque sujet accepté (droits
// et service configuré, `topics.ts`) abonne la connexion au poller partagé du
// sujet ; chaque relecture est envoyée en `data: {"topic","data"}`. Les sujets
// refusés sont annoncés dans l'événement `ready` (le navigateur garde alors le
// polling pour eux). Battement toutes les 15 s, `retry` de 3 s ; la connexion
// se ferme à l'arrêt du serveur, dès `preClose` : Fastify attend la fin de
// toutes les connexions avant ses hooks `onClose`, un flux encore ouvert
// bloquerait l'arrêt (ticket 173). `rate` : cadence de
// rafraîchissement du compte (lot 25), appliquée aux sujets qui ont une
// famille ; le navigateur rouvre le flux quand elle change.
//
// Toute mutation (`POST`) sur un jeu de données partagé (torrents, file
// Usenet, file d'attente d'une instance) invalide sa lecture partagée : la
// relecture suivante montre aussitôt l'effet de l'action.

import {
  REFRESH_RATES,
  refreshInterval,
  type AuthUser,
  type LibraryCounts,
  type ServicesHealthResponse,
} from '@hubarr/shared';
import type { FastifyInstance, FastifyPluginAsync, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { scopeLibraryCounts } from '../media/library-counts';
import { scopeHealth } from '../health/routes';
import { resolveTopic, sharedKeysFor } from './topics';

/**
 * Invalidation des lectures partagées après une mutation, posée à la racine de
 * l'application (un hook de plugin ne verrait que ses propres routes).
 */
export function registerSharedInvalidation(app: FastifyInstance): void {
  app.addHook('onResponse', async (request, reply) => {
    if (request.method !== 'POST' || reply.statusCode >= 400) return;
    const keys = sharedKeysFor(request.url);
    if (keys === 'all') app.live.invalidateAll();
    else for (const key of keys) app.live.invalidate(key);
  });
}

export const HEARTBEAT_MS = 15_000;
const MAX_TOPICS = 32;

const querySchema = z.object({
  topics: z.string().max(2_000).catch(''),
  rate: z.enum(REFRESH_RATES).catch('normal'),
});

/** Rôle et droits d'un compte, pour voir s'ils ont changé depuis l'ouverture du flux. */
function rightsOf(user: AuthUser): string {
  const permissions = Object.entries(user.permissions)
    .map(([key, level]) => `${key}=${level}`)
    .sort();
  return `${user.id}:${user.role}:${permissions.join(',')}`;
}

function write(reply: FastifyReply, chunk: string): void {
  if (!reply.raw.writableEnded && !reply.raw.destroyed) reply.raw.write(chunk);
}

export interface EventsRoutesOptions {
  /** Battement (15 s par défaut). */
  heartbeatMs?: number;
}

export const eventsRoutes: FastifyPluginAsync<EventsRoutesOptions> = async (instance, options) => {
  const heartbeatMs = options.heartbeatMs ?? HEARTBEAT_MS;
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const open = new Set<FastifyReply>();

  // Avant la fermeture du serveur HTTP : sinon `server.close()` attend des flux
  // qui ne finissent jamais, et l'arrêt du conteneur va jusqu'au SIGKILL.
  instance.addHook('preClose', async () => {
    for (const reply of open) reply.raw.end();
    open.clear();
  });
  instance.addHook('onClose', async () => {
    instance.live.close();
  });

  app.get(
    '/api/events',
    { config: { access: 'user' }, schema: { querystring: querySchema } },
    async (request, reply) => {
      const user = request.user;
      if (user === null) throw new ApiError(401, 'UNAUTHENTICATED');
      const names = [
        ...new Set(
          request.query.topics
            .split(',')
            .map((t) => t.trim())
            .filter((t) => t !== ''),
        ),
      ].slice(0, MAX_TOPICS);
      const accepted: string[] = [];
      const rejected: string[] = [];
      const specs = names.flatMap((name) => {
        const spec = resolveTopic(instance, name, user);
        (spec === null ? rejected : accepted).push(name);
        return spec === null ? [] : [spec];
      });

      // Réponse prise en main : les en-têtes posés jusqu'ici (cookie de session
      // glissante) sont repris, plus ceux d'un flux SSE.
      reply.hijack();
      const headers: Record<string, string | string[] | number> = {};
      for (const [name, value] of Object.entries(reply.getHeaders())) {
        if (value !== undefined) headers[name] = value;
      }
      reply.raw.writeHead(200, {
        ...headers,
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store',
        connection: 'keep-alive',
        'x-accel-buffering': 'no',
        'x-content-type-options': 'nosniff',
      });
      open.add(reply);
      write(
        reply,
        `retry: 3000\nevent: ready\ndata: ${JSON.stringify({ accepted, rejected })}\n\n`,
      );

      // Le sujet `health` est commun à tous : chacun n'en reçoit que ce qu'il peut lire.
      const scope = request.access;
      const view = (name: string, data: unknown) =>
        name === 'health'
          ? scopeHealth(data as ServicesHealthResponse, scope)
          : name === 'library.counts'
            ? scopeLibraryCounts(data as LibraryCounts, scope)
            : data;
      const { rate } = request.query;
      const unsubscribe = specs.map((spec) =>
        instance.live.subscribe(
          spec,
          (data) => {
            write(
              reply,
              `data: ${JSON.stringify({ topic: spec.name, data: view(spec.name, data) })}\n\n`,
            );
          },
          spec.family === undefined
            ? spec.intervalMs
            : refreshInterval(spec.family, spec.intervalMs, rate),
        ),
      );
      // Au battement, session et droits relus (#249) : session fermée ou
      // révoquée, compte supprimé ou droits changés → flux fermé ; le
      // navigateur se reconnecte et redemande ses sujets avec ses droits du
      // moment (ou retombe sur une erreur 401).
      const sessionId = request.session?.id;
      const signature = rightsOf(user);
      const heartbeat = setInterval(() => {
        const current = sessionId === undefined ? null : instance.sessions.currentUser(sessionId);
        if (current === null || rightsOf(current) !== signature) {
          reply.raw.end();
          return;
        }
        write(reply, ': ping\n\n');
      }, heartbeatMs);
      const cleanup = () => {
        clearInterval(heartbeat);
        for (const stop of unsubscribe) stop();
        open.delete(reply);
      };
      request.raw.on('close', cleanup);
      reply.raw.on('close', cleanup);
    },
  );
};
