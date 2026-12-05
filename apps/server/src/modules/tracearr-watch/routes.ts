// SPDX-License-Identifier: AGPL-3.0-or-later
// « Vu » via Tracearr (lot 7) :
//   GET  /api/profil/tracearr           association du compte connecté, état de la synchronisation
//   GET  /api/admin/users/:id/tracearr  identités proposées et association d'un compte (admin)
//   POST /api/admin/users/:id/tracearr  associe (ou dissocie) l'identité Tracearr d'un compte (admin)
//   POST /api/admin/tracearr/resync     réimport complet des identités associées (admin)
// Sans garde de service : un Tracearr absent donne une réponse vide, pas une
// erreur (les badges disparaissent simplement). Les identités ne circulent que
// sous forme de jeton (`tracearrUserKey`). Seul l'admin associe un compte, et
// une identité à un seul compte (PT-BLANC-01, #241) : un compte ne lit jamais
// l'historique d'un autre.

import {
  tracearrAdminLinkSchema,
  tracearrLinkRequestSchema,
  tracearrLinkSchema,
  type TracearrAdminLink,
  type TracearrLink,
} from '@hubarr/shared';
import { and, eq, ne } from 'drizzle-orm';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { tracearrUserKey, type TracearrIdentity } from '../../integrations/activity/tracearr';
import { guardAdminModule } from '../../plugins/access';
import { auditDetails, auditTarget } from '../../plugins/audit';
import { findUserById, type UserRow } from '../users/users';
import { forgetIdentityIfUnused, syncStateOf, tracearrClient } from './sync';

const userParams = z.object({ id: z.coerce.number().int().positive() });

export const tracearrWatchRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const sync = instance.watchSync;

  function currentUser(request: FastifyRequest): UserRow {
    const row = request.user === null ? undefined : findUserById(app.db, request.user.id);
    if (row === undefined) throw new ApiError(401, 'UNAUTHENTICATED');
    return row;
  }

  async function identities(): Promise<
    { ok: true; list: TracearrIdentity[] } | { ok: false; reason: TracearrLink['unavailable'] }
  > {
    const client = tracearrClient(instance);
    if (client === null) return { ok: false, reason: 'unconfigured' };
    const list = await client.identities();
    if (list === 'unsupported') return { ok: false, reason: 'unsupported' };
    if (list === null) return { ok: false, reason: 'unreachable' };
    return { ok: true, list };
  }

  /** Association d'un compte, avec les identités proposées (vue de l'admin). */
  async function adminLinkOf(user: UserRow): Promise<TracearrAdminLink> {
    const found = await identities();
    const list = found.ok ? found.list : [];
    const linkedId = user.tracearrUserId;
    const linkedName =
      linkedId === null ? null : (list.find((identity) => identity.id === linkedId)?.name ?? null);
    const linkedKey = tracearrUserKey(linkedId);
    return {
      unavailable: found.ok ? null : found.reason,
      accounts: list
        .flatMap((identity) => {
          const key = tracearrUserKey(identity.id);
          return key === null ? [] : [{ key, name: identity.name }];
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
      linked: linkedKey === null ? null : { key: linkedKey, name: linkedName },
      sync: linkedId === null ? null : syncStateOf(app.db, linkedId),
    };
  }

  /** Association du compte connecté : ni la liste des identités, ni leurs jetons. */
  async function linkOf(user: UserRow): Promise<TracearrLink> {
    const { accounts: _accounts, ...link } = await adminLinkOf(user);
    return link;
  }

  app.get(
    '/api/profil/tracearr',
    { config: { access: 'user' }, schema: { response: { 200: tracearrLinkSchema } } },
    async (request) => linkOf(currentUser(request)),
  );

  void app.register(async (scope) => {
    guardAdminModule(scope);
    const admin = scope.withTypeProvider<ZodTypeProvider>();

    const target = (request: FastifyRequest, id: number): UserRow => {
      const row = findUserById(app.db, id);
      if (row === undefined) throw new ApiError(404, 'NOT_FOUND');
      auditTarget(request, { label: row.displayName ?? row.email });
      auditDetails(request, { changed: ['tracearr'] });
      return row;
    };

    admin.get(
      '/api/admin/users/:id/tracearr',
      { schema: { params: userParams, response: { 200: tracearrAdminLinkSchema } } },
      async (request) => {
        const row = findUserById(app.db, request.params.id);
        if (row === undefined) throw new ApiError(404, 'NOT_FOUND');
        return adminLinkOf(row);
      },
    );

    admin.post(
      '/api/admin/users/:id/tracearr',
      {
        config: { audit: { action: 'user.update' } },
        schema: {
          params: userParams,
          body: tracearrLinkRequestSchema,
          response: { 200: tracearrAdminLinkSchema },
        },
      },
      async (request) => {
        const user = target(request, request.params.id);
        const { key } = request.body;
        let next: string | null = null;
        if (key !== null) {
          const found = await identities();
          if (!found.ok) throw new ApiError(503, 'SERVICE_UNREACHABLE', { service: 'tracearr' });
          const identity = found.list.find((candidate) => tracearrUserKey(candidate.id) === key);
          if (identity === undefined) throw new ApiError(404, 'NOT_FOUND', { service: 'tracearr' });
          next = identity.id;
        }
        const previous = user.tracearrUserId;
        if (next === previous) return adminLinkOf(user);
        if (next !== null) {
          const holder = app.db
            .select({ id: users.id })
            .from(users)
            .where(and(eq(users.tracearrUserId, next), ne(users.id, user.id)))
            .get();
          if (holder !== undefined) throw new ApiError(409, 'TRACEARR_USER_TAKEN');
        }
        const [row] = app.db
          .update(users)
          .set({ tracearrUserId: next })
          .where(eq(users.id, user.id))
          .returning()
          .all();
        if (previous !== null) forgetIdentityIfUnused(app.db, previous);
        // Premier import en arrière-plan : il peut parcourir tout l'historique.
        if (next !== null) {
          sync.sync(next).catch((error: unknown) => {
            app.log.warn({ err: error }, 'synchronisation Tracearr en échec');
          });
        }
        return adminLinkOf(row ?? user);
      },
    );

    admin.post(
      '/api/admin/tracearr/resync',
      { schema: { response: { 200: tracearrLinkSchema } } },
      async (request) => {
        await sync.syncAll({ full: true });
        return linkOf(currentUser(request));
      },
    );
  });
};
