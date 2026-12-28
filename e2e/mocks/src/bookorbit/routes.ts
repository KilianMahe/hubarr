// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux BookOrbit (#507), API `/api/v1` relevée sur BookOrbit 3.12.0 : clé
// `bok_…` en `X-Api-Key` (ou `Authorization: Bearer`), erreurs au format
// NestJS de BookOrbit (`{ statusCode, message, path, timestamp, requestId,
// errorCode? }`). Une clé inconnue donne 401 « Invalid API key » ; une clé en
// lecture qui écrit, 403 `API_KEY_READ_ONLY` (avant la validation du corps) ;
// une clé en écriture, l'erreur de validation (400). `/health` est public.
// Les livres sans couverture répondent 404 sur leur miniature.
// Onglet Lecture (#508) : parcours (`POST books/query` et
// `libraries/{id}/books`, autorisés à une clé en lecture comme dans BookOrbit),
// fiche et progression d'un livre, séries et auteurs (404 s'ils sont inconnus).
// Demandes de livres (#509, `requests.ts`) : file des approbateurs et
// décisions, réservées aux clés portant la permission « Manage book requests »
// (403 « Missing permission » sinon, même en lecture).
// Statistiques de lecture (#527, `stats.ts`) : `user-statistics/summary` et
// les routes « My Reading » de BookOrbit 3.13 (`reading-calendar`, #574 ;
// `reading-year`, `reading-rhythm`, `genre-hours`, `where-you-stop`,
// `session-length`, #578) ; livres du lecteur (#579, `mine.ts`) :
// `user-statistics/nightstand`, `reading-history` et son bilan ; lus par Hubarr avec la clé
// personnelle d'un compte (`BOOKORBIT_PERSONAL_KEY`, utilisateur « Alice »
// d'`auth/me`) ; `user-statistics/activity-*` refusent les clés, comme dans
// BookOrbit.
// Découvrir de BookOrbit 3.14 (Vikunja #298, `discover.ts`), réservé aux clés
// portant la permission `discover_external` ; ses actions (Vikunja #302) exigent
// une clé en écriture, et les demandes la permission `book_request_access`.
// Import de la chaîne « Livres audio » (#511, `uploads.ts`) : API d'upload,
// fiche et ASIN des livres importés ; `GET /bookorbit/__uploads` liste ces
// livres pour les tests.
// `POST /bookorbit/__reset` : remet les demandes dans leur état initial,
// oublie les livres importés et retire les jumeaux des livres de Chaptarr,
// que `POST /bookorbit/__chaptarr-twins` (`{ "on": true }`) ajoute (#528 :
// livre de Chaptarr dans BookOrbit), et ceux des tomes Audible, que
// `POST /bookorbit/__audible-twins` ajoute (#533 : tome présent dans BookOrbit).

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import {
  APP_INFO,
  LIBRARIES,
  audioProgress,
  author,
  authorBooks,
  authorHasImage,
  authorsList,
  bookById,
  bookDetail,
  bookProgress,
  keyAccess,
  keyPermissions,
  libraryStats,
  me,
  queryBooks,
  scroller,
  seriesBooks,
  seriesList,
  setAudibleTwins,
  setChaptarrTwins,
  type BookQueryBody,
  type BookorbitKeyAccess,
  type GroupListParams,
} from './fixtures';
import {
  decide,
  listRequests,
  requestCounts,
  resetRequests,
  type RequestListParams,
} from './requests';
import {
  READING_SUMMARY,
  genreHours,
  readingCalendar,
  readingRhythm,
  readingYear,
  sessionLength,
  whereYouStop,
} from './stats';
import {
  DISCOVER_STATUS,
  availability,
  createRequest,
  discoverBook,
  discoverHasCover,
  discoverLibrary,
  discoverReleases,
  hiddenWorks,
  mutedNames,
  resetDiscover,
  savedWorks,
  setDismissal,
  setMute,
  setSaved,
  type DiscoverParams,
} from './discover';
import { nightstand, readingHistory, readingHistorySummary, type HistoryParams } from './mine';
import {
  UPLOAD_CHUNK_SIZE,
  appendChunk,
  canUpload,
  cancelSession,
  capabilities,
  completeSession,
  createSession,
  getSession,
  multipartFile,
  resetUploads,
  setMetadata,
  uploadedBookDetail,
  uploadedBooks,
  type UploadResult,
} from './uploads';

/** `POST` permis à une clé en lecture (`x-api-key-read-safe` de BookOrbit). */
const READ_SAFE = [/\/api\/v1\/books\/query$/, /\/api\/v1\/libraries\/\d+\/books$/];

/** PNG 1 × 1 (couverture de démonstration). */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

let requestCount = 0;

function error(
  request: FastifyRequest,
  reply: FastifyReply,
  statusCode: number,
  message: string | string[],
  errorCode?: string,
) {
  requestCount += 1;
  return reply.code(statusCode).send({
    statusCode,
    message,
    path: request.url.split('?')[0],
    timestamp: new Date().toISOString(),
    requestId: `req-${requestCount.toString(36)}`,
    ...(errorCode === undefined ? {} : { errorCode }),
  });
}

function keyOf(request: FastifyRequest): string | undefined {
  const header = request.headers['x-api-key'];
  if (typeof header === 'string') return header;
  const authorization = request.headers.authorization;
  return authorization?.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : undefined;
}

export const bookorbitMock: FastifyPluginAsync = async (app) => {
  app.post('/__reset', async () => {
    resetRequests();
    resetUploads();
    resetDiscover();
    setChaptarrTwins(false);
    setAudibleTwins(false);
    return { ok: true };
  });

  app.post<{ Body: { on?: boolean } | undefined }>('/__audible-twins', async (request) => {
    setAudibleTwins(request.body?.on !== false);
    return { ok: true };
  });

  app.get('/__uploads', async () => uploadedBooks());

  app.post<{ Body: { on?: boolean } | undefined }>('/__chaptarr-twins', async (request) => {
    setChaptarrTwins(request.body?.on !== false);
    return { ok: true };
  });

  // Public : sonde de supervision de BookOrbit.
  app.get('/api/v1/health', async () => ({
    status: 'ok',
    info: { database: { status: 'up' } },
    error: {},
    details: { database: { status: 'up' } },
  }));

  // Toutes les autres routes exigent une clé valide.
  const access = new WeakMap<FastifyRequest, BookorbitKeyAccess>();
  app.addHook('preHandler', async (request, reply) => {
    if (
      /^\/bookorbit\/__(reset|chaptarr-twins|audible-twins|uploads)$/.test(request.url) ||
      request.url.endsWith('/api/v1/health')
    )
      return;
    const key = keyOf(request);
    if (key === undefined) return error(request, reply, 401, 'Unauthorized');
    const level = keyAccess(key);
    if (level === null) return error(request, reply, 401, 'Invalid API key');
    const path = request.url.split('?')[0] ?? '';
    const readSafe = request.method === 'POST' && READ_SAFE.some((route) => route.test(path));
    if (request.method !== 'GET' && level === 'read' && !readSafe) {
      return error(request, reply, 403, 'This API key is read-only', 'API_KEY_READ_ONLY');
    }
    access.set(request, level);
  });

  app.get('/api/v1/auth/me', async (request) =>
    me(access.get(request) ?? 'read', keyPermissions(keyOf(request)), keyOf(request)),
  );

  // ── Demandes de livres (#509) : permission `manage_book_requests` ─────────
  const manages = (request: FastifyRequest) => {
    const permissions = keyPermissions(keyOf(request));
    return permissions.includes('*') || permissions.includes('manage_book_requests');
  };
  const missingPermission = (request: FastifyRequest, reply: FastifyReply) =>
    error(request, reply, 403, 'Missing permission: manage_book_requests');

  app.get<{ Querystring: RequestListParams }>(
    '/api/v1/admin/book-requests',
    async (request, reply) =>
      manages(request) ? listRequests(request.query) : missingPermission(request, reply),
  );
  app.get<{ Querystring: RequestListParams }>(
    '/api/v1/admin/book-requests/view-counts',
    async (request, reply) =>
      manages(request) ? requestCounts(request.query) : missingPermission(request, reply),
  );
  for (const action of ['approve', 'reject'] as const) {
    app.post<{
      Params: { id: string };
      Body: { decisionNote?: unknown; targetLibraryId?: unknown } | null;
    }>(`/api/v1/admin/book-requests/:id/${action}`, async (request, reply) => {
      if (!manages(request)) return missingPermission(request, reply);
      const id = Number(request.params.id);
      if (!Number.isInteger(id)) {
        return error(request, reply, 400, 'Validation failed (numeric string is expected)');
      }
      const result = decide(id, action, request.body ?? {});
      if (result.ok) return result.item;
      requestCount += 1;
      return reply.code(result.status).send({
        statusCode: result.status,
        message: result.message,
        path: request.url.split('?')[0],
        timestamp: new Date().toISOString(),
        requestId: `req-${requestCount.toString(36)}`,
        ...(result.errorCode === undefined ? {} : { errorCode: result.errorCode }),
        ...(result.errorMeta === undefined ? {} : { errorMeta: result.errorMeta }),
      });
    });
  }

  // ── Découvrir (Vikunja #298) : permission `discover_external` ────────────
  await app.register(async (discover) => {
    discover.addHook('preHandler', async (request, reply) => {
      const permissions = keyPermissions(keyOf(request));
      if (!permissions.includes('*') && !permissions.includes('discover_external')) {
        return error(request, reply, 403, 'Missing permission: discover_external');
      }
    });
    discover.get('/api/v1/discover/status', async () => DISCOVER_STATUS);
    discover.get<{ Querystring: DiscoverParams }>(
      '/api/v1/discover/library',
      async (request, reply) =>
        discoverLibrary(request.query) ??
        error(request, reply, 409, 'Discover suggestions changed, start again'),
    );
    discover.get('/api/v1/discover/releases', async () => discoverReleases());
    discover.get('/api/v1/discover/saved', async () => savedWorks());
    discover.get('/api/v1/discover/hidden', async () => hiddenWorks());
    discover.get('/api/v1/discover/mutes', async () => mutedNames());
    for (const [path, change] of [
      ['saved', setSaved],
      ['dismissal', setDismissal],
      ['mute', setMute],
    ] as const) {
      discover.put<{ Body: Record<string, unknown> | null }>(
        `/api/v1/discover/${path}`,
        async (request, reply) =>
          change(request.body)
            ? reply.code(204).send()
            : error(request, reply, 400, 'Validation failed'),
      );
    }
    discover.get<{ Params: { id: string } }>(
      '/api/v1/discover/books/:id',
      async (request, reply) => {
        const book = bookById(Number(request.params.id));
        return book === undefined
          ? error(request, reply, 404, `Book ${request.params.id} not found`)
          : discoverBook(book.id, book.title);
      },
    );
    discover.get<{ Params: { source: string; image: string } }>(
      '/api/v1/discover/covers/:source/:image',
      async (request, reply) =>
        discoverHasCover(request.params.image)
          ? reply.type('image/png').send(PIXEL)
          : error(request, reply, 404, 'Cover not found'),
    );
  });

  // Demandes d'un lecteur : permission `book_request_access`.
  await app.register(async (own) => {
    own.addHook('preHandler', async (request, reply) => {
      const permissions = keyPermissions(keyOf(request));
      if (!permissions.includes('*') && !permissions.includes('book_request_access')) {
        return error(request, reply, 403, 'Missing permission: book_request_access');
      }
    });
    own.post<{ Body: { items?: { title?: string; mediaKind?: string }[] } | null }>(
      '/api/v1/book-requests/availability',
      async (request, reply) => reply.code(200).send(availability(request.body?.items ?? [])),
    );
    own.post<{ Body: Record<string, unknown> | null }>(
      '/api/v1/book-requests',
      async (request, reply) => {
        const created = createRequest(request.body);
        return created === null
          ? error(request, reply, 400, 'Validation failed')
          : reply.code(201).send(created);
      },
    );
  });

  app.get('/api/v1/app-info', async () => APP_INFO);

  app.get<{ Params: { type: string }; Querystring: { limit?: string } }>(
    '/api/v1/dashboard/scrollers/:type',
    async (request) => {
      const limit = Math.min(50, Math.max(1, Number(request.query.limit ?? 20) || 20));
      return scroller(request.params.type, limit);
    },
  );

  // Les widgets du tableau de bord de BookOrbit refusent les clés.
  app.get('/api/v1/dashboard/widgets/:widget', async (request, reply) =>
    error(request, reply, 403, 'API keys cannot use this route', 'API_KEY_ROUTE_FORBIDDEN'),
  );

  app.get('/api/v1/user-statistics/summary', async () => READING_SUMMARY);

  // Onglet « My Reading » de BookOrbit 3.13 (#578) : une période par route.
  const myReading: Record<string, (period: string | undefined) => unknown> = {
    'reading-calendar': readingCalendar,
    'reading-year': readingYear,
    'reading-rhythm': readingRhythm,
    'genre-hours': genreHours,
    'where-you-stop': whereYouStop,
    'session-length': sessionLength,
  };
  for (const [route, read] of Object.entries(myReading)) {
    app.get<{ Querystring: { period?: string } }>(
      `/api/v1/user-statistics/${route}`,
      async (request, reply) =>
        read(request.query.period) ?? error(request, reply, 400, 'Bad Request Exception'),
    );
  }

  // Livres du lecteur (#579).
  app.get('/api/v1/user-statistics/nightstand', async () => nightstand());
  app.get<{ Querystring: HistoryParams }>(
    '/api/v1/reading-history',
    async (request, reply) =>
      readingHistory(request.query) ?? error(request, reply, 400, 'Bad Request Exception'),
  );
  app.get<{ Querystring: { year?: string } }>(
    '/api/v1/reading-history/summary',
    async (request, reply) =>
      readingHistorySummary(request.query) ?? error(request, reply, 400, 'Bad Request Exception'),
  );

  // Vue « Activité » de BookOrbit : refusée aux clés.
  app.get('/api/v1/user-statistics/activity-overview', async (request, reply) =>
    error(request, reply, 403, 'API keys cannot use this route', 'API_KEY_ROUTE_FORBIDDEN'),
  );

  app.get('/api/v1/libraries', async () => LIBRARIES);

  app.get<{ Params: { id: string } }>('/api/v1/libraries/:id/stats', async (request, reply) => {
    const id = Number(request.params.id);
    if (!LIBRARIES.some((library) => library.id === id)) {
      return error(request, reply, 404, 'Library not found');
    }
    return libraryStats(id);
  });

  app.get<{ Params: { id: string } }>('/api/v1/books/:id/thumbnail', async (request, reply) => {
    const id = Number(request.params.id);
    const book = bookById(id);
    if (book === undefined) return error(request, reply, 404, `Book ${String(id)} not found`);
    if (!book.hasCover) return error(request, reply, 404, `No thumbnail for book ${String(id)}`);
    return reply.type('image/png').header('cache-control', 'private, max-age=86400').send(PIXEL);
  });

  app.post<{ Body: BookQueryBody | undefined }>('/api/v1/books/query', async (request, reply) =>
    reply.code(201).send(queryBooks(request.body ?? {})),
  );

  app.post<{ Params: { id: string }; Body: BookQueryBody | undefined }>(
    '/api/v1/libraries/:id/books',
    async (request, reply) =>
      reply.code(201).send(queryBooks(request.body ?? {}, Number(request.params.id))),
  );

  // ── Import de la chaîne « Livres audio » (#511) ──────────────────────────
  app.addContentTypeParser('multipart/form-data', { parseAs: 'buffer' }, (_request, body, done) => {
    done(null, body);
  });
  const permitted = (request: FastifyRequest, permission: string) => {
    const permissions = keyPermissions(keyOf(request));
    return permissions.includes('*') || permissions.includes(permission);
  };
  const send = (request: FastifyRequest, reply: FastifyReply, result: UploadResult) =>
    result.ok
      ? reply.code(result.status).send(result.body)
      : error(request, reply, result.status, result.message, result.errorCode);
  const uploadAllowed = (request: FastifyRequest, reply: FastifyReply) =>
    permitted(request, 'library_upload')
      ? null
      : error(request, reply, 403, 'Library upload permission is required');

  app.get('/api/v1/uploads/capabilities', async (request) =>
    capabilities(access.get(request) !== 'read' && canUpload(keyPermissions(keyOf(request)))),
  );
  app.post('/api/v1/uploads', async (request, reply) => {
    return uploadAllowed(request, reply) ?? send(request, reply, createSession(request.body));
  });
  app.post<{ Params: { id: string } }>(
    '/api/v1/uploads/:id/chunks',
    { bodyLimit: UPLOAD_CHUNK_SIZE + 64 * 1024 },
    async (request, reply) => {
      const header = (name: string) => {
        const value = request.headers[name];
        return typeof value === 'string' ? value : undefined;
      };
      const body = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
      const chunk = multipartFile(body, header('content-type') ?? '');
      const offset = header('upload-offset');
      const checksum = header('upload-checksum');
      return send(
        request,
        reply,
        appendChunk(
          request.params.id,
          {
            ...(offset === undefined ? {} : { offset }),
            ...(checksum === undefined ? {} : { checksum }),
          },
          chunk,
        ),
      );
    },
  );
  app.post<{ Params: { id: string } }>('/api/v1/uploads/:id/complete', async (request, reply) =>
    send(request, reply, completeSession(request.params.id)),
  );
  app.get<{ Params: { id: string } }>('/api/v1/uploads/:id', async (request, reply) =>
    send(request, reply, getSession(request.params.id)),
  );
  app.delete<{ Params: { id: string } }>('/api/v1/uploads/:id', async (request, reply) =>
    send(request, reply, cancelSession(request.params.id)),
  );
  app.patch<{ Params: { id: string } }>('/api/v1/books/:id/metadata', async (request, reply) => {
    if (!permitted(request, 'library_edit_metadata')) {
      return error(request, reply, 403, 'Missing permission: library_edit_metadata');
    }
    return send(request, reply, setMetadata(Number(request.params.id), request.body));
  });

  app.get<{ Params: { id: string } }>('/api/v1/books/:id', async (request, reply) => {
    const uploaded = uploadedBookDetail(Number(request.params.id));
    if (uploaded !== undefined) return uploaded;
    const detail = bookDetail(Number(request.params.id));
    if (detail === undefined)
      return error(request, reply, 404, `Book ${request.params.id} not found`);
    return detail;
  });

  app.get<{ Params: { id: string } }>('/api/v1/books/:id/progress', async (request, reply) => {
    if (bookById(Number(request.params.id)) === undefined) {
      return error(request, reply, 404, `Book ${request.params.id} not found`);
    }
    return bookProgress(Number(request.params.id));
  });

  app.get<{ Params: { id: string } }>(
    '/api/v1/books/:id/audio-progress',
    async (request, reply) => {
      if (bookById(Number(request.params.id)) === undefined) {
        return error(request, reply, 404, `Book ${request.params.id} not found`);
      }
      // `null` en JSON, comme BookOrbit sans écoute.
      return reply
        .type('application/json')
        .send(JSON.stringify(audioProgress(Number(request.params.id))));
    },
  );

  app.get<{ Params: { id: string } }>('/api/v1/series/:id/books', async (request, reply) => {
    const books = seriesBooks(Number(request.params.id));
    return books ?? error(request, reply, 404, 'Series not found');
  });

  app.get<{ Querystring: GroupListParams }>('/api/v1/authors', async (request) =>
    authorsList(request.query),
  );

  app.get<{ Querystring: GroupListParams }>('/api/v1/series', async (request) =>
    seriesList(request.query),
  );

  app.get<{ Params: { id: string } }>('/api/v1/authors/:id/thumbnail', async (request, reply) => {
    const id = Number(request.params.id);
    if (!authorHasImage(id))
      return error(request, reply, 404, `No thumbnail for author ${String(id)}`);
    return reply.type('image/png').header('cache-control', 'private, max-age=86400').send(PIXEL);
  });

  app.get<{ Params: { id: string } }>('/api/v1/authors/:id', async (request, reply) => {
    const found = author(Number(request.params.id));
    return found ?? error(request, reply, 404, 'Author not found');
  });

  app.get<{ Params: { id: string } }>('/api/v1/authors/:id/books', async (request, reply) => {
    const books = authorBooks(Number(request.params.id));
    return books ?? error(request, reply, 404, 'Author not found');
  });

  // Écriture : seule la validation du corps est simulée (rien n'est enregistré).
  app.put('/api/v1/reading-progress', async (request, reply) =>
    error(request, reply, 400, [
      'writes must contain at least 1 elements',
      'writes must be an array',
    ]),
  );
};
