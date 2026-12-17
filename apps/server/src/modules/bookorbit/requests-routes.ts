// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Demandes › BookOrbit (#509), sous
// `/api/demandes/bookorbit` (chemin de la page) : file des
// approbateurs de BookOrbit par section (à traiter, en cours, terminées,
// closes) avec ses compteurs, et décisions (approuver, refuser) consignées
// dans le journal d'activité.
//
// Droits : lecture sur BookOrbit pour la liste, écriture pour décider (garde
// de service, jeton CSRF des mutations). Côté BookOrbit, la clé doit porter
// la permission « Manage book requests » ; pour décider, elle doit être en
// écriture (`canDecide`, vérifié par une écriture sans effet gardée une
// minute). Les refus de BookOrbit deviennent des erreurs dont le message est
// une clé i18n (`requests.bookorbit.error.*`).
//
// Option « Demandes de livres » de BookOrbit décochée (#576) : toutes les
// routes répondent 404.

import {
  bookorbitBookParamsSchema,
  bookorbitRequestDecisionSchema,
  bookorbitRequestSchema,
  bookorbitRequestsPageSchema,
  bookorbitRequestsQuerySchema,
  BOOKORBIT_REQUESTS_PAGE_SIZE,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import {
  BookorbitRefusedError,
  type BookorbitRefusal,
} from '../../integrations/bookorbit/requests';
import { auditModule, auditTarget } from '../../plugins/audit';
import { guardServiceModule } from '../../plugins/access';
import { SharedTtlStore } from '../books/library-store';
import { bookorbitClient } from '../services/clients';
import {
  isBookorbitRequestsEnabled,
  isServiceConfigured,
  readServiceConfig,
} from '../services/config';

const BASE = '/api/demandes/bookorbit';
const config = { service: 'bookorbit' as const };

const error = (
  status: number,
  key: string,
  code: 'UPSTREAM_ERROR' | 'NOT_FOUND' = 'UPSTREAM_ERROR',
) =>
  new ApiError(status, code, {
    service: 'bookorbit',
    message: `requests.bookorbit.error.${key}`,
  });

/**
 * Refus de BookOrbit traduit pour le navigateur, `null` s'il n'est pas
 * reconnu (le message de BookOrbit est alors renvoyé tel quel) :
 * - clé en lecture seule (403 `API_KEY_READ_ONLY`) ;
 * - clé sans la permission des demandes (403 « Missing permission ») ;
 * - demande introuvable (404), déjà décidée (`BOOK_REQUEST_NOT_PENDING`,
 *   `BOOK_REQUEST_STALE_TRANSITION`), sans bibliothèque de destination
 *   (`BOOK_REQUEST_DESTINATION_REQUIRED`).
 */
export function refusalError(refusal: BookorbitRefusal): ApiError {
  const { status, errorCode, message } = refusal;
  if (errorCode === 'API_KEY_READ_ONLY') return error(502, 'key_read_only');
  if (status === 403 && (message ?? '').startsWith('Missing permission')) {
    return error(502, 'key_permission');
  }
  if (status === 404) return error(404, 'not_found', 'NOT_FOUND');
  if (errorCode === 'BOOK_REQUEST_NOT_PENDING' || errorCode === 'BOOK_REQUEST_STALE_TRANSITION') {
    return error(409, 'not_pending');
  }
  if (errorCode === 'BOOK_REQUEST_DESTINATION_REQUIRED') return error(400, 'destination_required');
  return new ApiError(502, 'UPSTREAM_ERROR', {
    service: 'bookorbit',
    ...(message === null ? {} : { message }),
    details: { status, ...(errorCode === null ? {} : { errorCode }) },
  });
}

async function translated<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (caught) {
    if (caught instanceof BookorbitRefusedError) throw refusalError(caught.refusal);
    throw caught;
  }
}

export interface BookorbitRequestsRoutesOptions {
  now?: () => number;
}

export const bookorbitRequestsRoutes: FastifyPluginAsync<BookorbitRequestsRoutesOptions> = async (
  instance,
  options,
) => {
  guardServiceModule(instance);
  auditModule(instance, (url) => {
    if (url.endsWith('/approuver')) return { action: 'bookorbit.request_approve' };
    if (url.endsWith('/refuser')) return { action: 'bookorbit.request_reject' };
    return undefined;
  });
  instance.addHook('preHandler', async () => {
    if (isServiceConfigured(instance.db, 'bookorbit') && !isBookorbitRequestsEnabled(instance.db)) {
      throw new ApiError(404, 'NOT_FOUND', { service: 'bookorbit' });
    }
  });
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;
  const client = () => bookorbitClient(instance);
  // Clé en écriture : relu au plus une fois par minute, et dès que l'adresse
  // ou la clé de BookOrbit changent.
  const canWrite = new SharedTtlStore<boolean>(() => client().canWrite(), now);
  let checkedFor: string | null = null;
  const keyCanWrite = (): Promise<boolean> => {
    if (isServiceConfigured(instance.db, 'bookorbit')) {
      const { url, apiKey } = readServiceConfig(instance.db, 'bookorbit');
      const identity = `${url}\n${apiKey}`;
      if (identity !== checkedFor) {
        canWrite.invalidate();
        checkedFor = identity;
      }
    }
    return canWrite.get().catch(() => false);
  };

  app.get(
    BASE,
    {
      config,
      schema: {
        querystring: bookorbitRequestsQuerySchema,
        response: { 200: bookorbitRequestsPageSchema },
      },
    },
    async (request) => {
      const [page, canDecide] = await Promise.all([
        translated(() => client().requests(request.query)),
        keyCanWrite(),
      ]);
      return {
        ...page,
        page: request.query.page,
        perPage: BOOKORBIT_REQUESTS_PAGE_SIZE,
        canDecide,
      };
    },
  );

  for (const [segment, action] of [
    ['approuver', 'approve'],
    ['refuser', 'reject'],
  ] as const) {
    app.post(
      `${BASE}/:id/${segment}`,
      {
        config,
        schema: {
          params: bookorbitBookParamsSchema,
          body: bookorbitRequestDecisionSchema,
          response: { 200: bookorbitRequestSchema },
        },
      },
      async (request) => {
        const decided = await translated(() =>
          client().decide(request.params.id, action, request.body),
        );
        auditTarget(request, { id: decided.id, label: decided.title });
        return decided;
      },
    );
  }
};
