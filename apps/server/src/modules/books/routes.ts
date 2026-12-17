// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Livres de Chaptarr (lot 36, instance unique) : bibliothèque de livres
// et de livres audio (filtre par type de média, tri, pagination,
// statistiques), auteurs, fiche auteur et ses livres, séries et fiche série
// (#500, livres reliés à la bibliothèque en mémoire), fiche livre et ses
// fichiers, suivi, recherche, actualisation et suppression, recherche et ajout
// d'un livre, file d'attente, sorties, en-tête de la bibliothèque et images en
// cache de l'instance (proxy) ; livre retrouvé dans BookOrbit (#528).
//
// Règle R1 : page `/livres/…` → `/api/livres/…`. Droit sur Chaptarr contrôlé
// par la garde de service (lecture pour les GET, écriture pour les
// mutations) ; les mutations passent par le jeton CSRF.

import {
  BOOK_IMAGE_FILE,
  BOOK_RELEASES_FUTURE_DAYS,
  BOOK_RELEASES_PAST_DAYS,
  bookAddRequestSchema,
  bookAddResponseSchema,
  bookAuthorDetailSchema,
  bookAuthorMonitorRequestSchema,
  bookAuthorsResponseSchema,
  bookDetailSchema,
  bookLibraryResponseSchema,
  bookLookupQuerySchema,
  bookLookupResponseSchema,
  bookOptionsQuerySchema,
  bookOptionsSchema,
  bookQueueResponseSchema,
  bookReleasesResponseSchema,
  bookSeriesDetailSchema,
  bookSeriesListResponseSchema,
  bookorbitMatchResponseSchema,
  commandStartedResponseSchema,
  libraryInfoSchema,
  movieMonitorRequestSchema,
  movieMonitorResponseSchema,
  okResponseSchema,
  parseBookLibraryQuery,
  queueDeleteRequestSchema,
  seriesDeleteRequestSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { type ChaptarrClient } from '../../integrations/chaptarr/client';
import { bookIdentifiers, normalizeBook } from '../../integrations/chaptarr/normalize';
import { isUpstreamError } from '../../integrations/http';
import { assertServiceAccess, guardServiceModule } from '../../plugins/access';
import { auditTarget } from '../../plugins/audit';
import { libraryInfo } from '../arr/library-info';
import { orNotFound, rawQuery } from '../movies/common';
import { bookorbitClient, chaptarrClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import { readResolvedPreferences } from '../settings/preferences';
import { BookorbitMatchCache, findBookorbitMatch } from './bookorbit-match';
import { applyBookLibraryFilter, bookStats } from './library-filter';
import { normalizeSeries, seriesEntries } from './series';

export const BOOKS_BASE = '/api/livres';
const config = { service: 'chaptarr' as const };

const idParams = z.object({ id: z.coerce.number().int().positive() });
const imageParams = z.object({
  kind: z.enum(['author', 'book']),
  id: z.coerce.number().int().positive(),
  file: z.string().regex(BOOK_IMAGE_FILE),
});

/**
 * Panne temporaire du serveur de métadonnées de Chaptarr (503) →
 * `METADATA_UNAVAILABLE` (réessayer plus tard), distincte d'un Chaptarr
 * injoignable.
 */
async function metadataCall<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (isUpstreamError(error) && error.kind === 'http' && error.info.status === 503) {
      throw new ApiError(503, 'METADATA_UNAVAILABLE', {
        service: 'chaptarr',
        ...(error.info.message === undefined ? {} : { message: error.info.message }),
      });
    }
    throw error;
  }
}

export interface BooksRoutesOptions {
  now?: () => number;
}

export const booksRoutes: FastifyPluginAsync<BooksRoutesOptions> = async (instance, options) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardServiceModule(app);
  const now = options.now ?? Date.now;
  const base = BOOKS_BASE;

  const client = (): ChaptarrClient => chaptarrClient(instance);
  /** Ressource absente de l'instance → 404 `NOT_FOUND`. */
  const found = <T>(run: () => Promise<T>) => orNotFound(run, 'chaptarr');

  /** Livres et auteurs (gardés une minute, partagés avec la recherche globale). */
  const store = instance.cache.books;
  /** Séries, lues auteur par auteur (#500), gardées comme la bibliothèque. */
  const seriesStore = instance.cache.bookSeries;
  const invalidate = () => {
    store.invalidate();
    seriesStore.invalidate();
  };
  /** Livres retrouvés dans BookOrbit (#528), gardés dix minutes. */
  const bookorbitMatches = new BookorbitMatchCache(now);
  const defaultPerPage = () => Number(readResolvedPreferences(app.db).display_page_size);

  // ── Bibliothèque ───────────────────────────────────────────────────────────

  app.get(
    base,
    { config, schema: { querystring: rawQuery, response: { 200: bookLibraryResponseSchema } } },
    async (request, reply) => {
      const { books } = await store.get();
      const query = parseBookLibraryQuery(request.query, defaultPerPage());
      void reply.header('cache-control', 'no-store');
      return { ...applyBookLibraryFilter(books, query), stats: bookStats(books) };
    },
  );

  // En-tête de la bibliothèque (version, dossiers racine), comme les *arr.
  app.get(`${base}/info`, { config, schema: { response: { 200: libraryInfoSchema } } }, async () =>
    libraryInfo('chaptarr', client(), now),
  );

  // Profils de qualité et de métadonnées, dossiers racine d'un type de média (ajout).
  app.get(
    `${base}/options`,
    {
      config,
      schema: { querystring: bookOptionsQuerySchema, response: { 200: bookOptionsSchema } },
    },
    async (request) => {
      const chaptarr = client();
      const { mediaType } = request.query;
      const [quality, metadata, folders] = await Promise.all([
        chaptarr.qualityProfilesFor(mediaType),
        chaptarr.metadataProfilesFor(mediaType),
        chaptarr.rootFoldersFor(mediaType),
      ]);
      const named = (items: { id?: number; name?: string | null }[]) =>
        items.flatMap((item) =>
          typeof item.id === 'number' ? [{ id: item.id, name: item.name ?? `#${item.id}` }] : [],
        );
      return {
        qualityProfiles: named(quality),
        metadataProfiles: named(metadata),
        rootFolders: folders.map((folder) => ({
          id: folder.id ?? 0,
          path: folder.path ?? '',
          accessible: folder.accessible ?? false,
          freeSpace: folder.freeSpace ?? null,
        })),
      };
    },
  );

  // Recherche de livres à ajouter (serveur de métadonnées de Chaptarr).
  app.get(
    `${base}/lookup`,
    {
      config,
      schema: { querystring: bookLookupQuerySchema, response: { 200: bookLookupResponseSchema } },
    },
    async (request) =>
      metadataCall(() => client().lookup(request.query.term, request.query.mediaType)),
  );

  // Ajout d'un livre (un type de média) ; issue `added`, `pending`, `ambiguous` ou `refused`.
  app.post(
    `${base}/add`,
    {
      config: {
        ...config,
        audit: { action: 'book.add', fields: ['foreignBookId', 'mediaType', 'monitored'] },
      },
      schema: { body: bookAddRequestSchema, response: { 200: bookAddResponseSchema } },
    },
    async (request) => {
      const result = await metadataCall(() => client().addBook(request.body));
      if (result.status === 'added') auditTarget(request, { label: result.title });
      if (result.status === 'added' || result.status === 'pending') invalidate();
      return result;
    },
  );

  // ── File d'attente, sorties ────────────────────────────────────────────────

  app.get(
    `${base}/file-attente`,
    { config, schema: { response: { 200: bookQueueResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return client().queue();
    },
  );

  app.post(
    `${base}/file-attente/:id/delete`,
    {
      config: {
        ...config,
        audit: { action: 'queue.remove', fields: ['removeFromClient', 'blocklist'] },
      },
      schema: {
        params: idParams,
        body: queueDeleteRequestSchema,
        response: { 200: okResponseSchema },
      },
    },
    async (request) => {
      await found(() => client().deleteQueueItem(request.params.id, request.body));
      return { ok: true as const };
    },
  );

  app.get(
    `${base}/sorties`,
    { config, schema: { response: { 200: bookReleasesResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      const items = await client().calendar(
        BOOK_RELEASES_FUTURE_DAYS,
        BOOK_RELEASES_PAST_DAYS,
        new Date(now()),
      );
      items.sort((a, b) => (a.releaseDate ?? '').localeCompare(b.releaseDate ?? ''));
      return { items };
    },
  );

  // ── Images (cache de l'instance) ───────────────────────────────────────────

  app.get(
    `${base}/images/:kind/:id/:file`,
    { config, schema: { params: imageParams } },
    async (request, reply) => {
      const { kind, id, file } = request.params;
      const image = await client().image(kind, id, file);
      if (image === null) throw new ApiError(404, 'NOT_FOUND', { service: 'chaptarr' });
      return reply
        .type(image.contentType)
        .header('cache-control', 'private, max-age=86400')
        .send(Buffer.from(image.body));
    },
  );

  // ── Séries (#500) ──────────────────────────────────────────────────────────

  app.get(
    `${base}/series`,
    { config, schema: { response: { 200: bookSeriesListResponseSchema } } },
    async (_request, reply) => {
      const [raw, { books }] = await Promise.all([seriesStore.get(), store.get()]);
      void reply.header('cache-control', 'no-store');
      return {
        items: raw
          .filter((series) => (series.id ?? 0) > 0)
          .map((series) => normalizeSeries(series, seriesEntries(series, books)))
          .sort((a, b) => a.title.localeCompare(b.title)),
      };
    },
  );

  app.get(
    `${base}/series/:id`,
    { config, schema: { params: idParams, response: { 200: bookSeriesDetailSchema } } },
    async (request, reply) => {
      const { id } = request.params;
      const [list, { books }] = await Promise.all([seriesStore.get(), store.get()]);
      // Série déjà lue avec la liste ; sinon (ajoutée depuis), lue directement.
      const raw =
        list.find((series) => series.id === id) ?? (await found(() => client().rawSeries(id)));
      const entries = seriesEntries(raw, books);
      void reply.header('cache-control', 'no-store');
      return { series: normalizeSeries(raw, entries), books: entries };
    },
  );

  // ── Auteurs ────────────────────────────────────────────────────────────────

  app.get(
    `${base}/auteurs`,
    { config, schema: { response: { 200: bookAuthorsResponseSchema } } },
    async (_request, reply) => {
      const { authors } = await store.get();
      void reply.header('cache-control', 'no-store');
      return {
        items: [...authors].sort((a, b) => a.sortName.localeCompare(b.sortName)),
      };
    },
  );

  app.get(
    `${base}/auteurs/:id`,
    { config, schema: { params: idParams, response: { 200: bookAuthorDetailSchema } } },
    async (request, reply) => {
      const chaptarr = client();
      const author = await found(() => chaptarr.author(request.params.id));
      const books = await chaptarr.books(
        { authorId: author.id },
        new Map([[author.id, author.name]]),
      );
      // Plus récents d'abord, livres sans date en dernier.
      books.sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
      void reply.header('cache-control', 'no-store');
      return { author, books };
    },
  );

  app.post(
    `${base}/auteurs/:id/monitor`,
    {
      config: { ...config, audit: { action: 'author.edit', fields: ['mediaType', 'monitored'] } },
      schema: {
        params: idParams,
        body: bookAuthorMonitorRequestSchema,
        response: { 200: movieMonitorResponseSchema },
      },
    },
    async (request) => {
      const { mediaType, monitored } = request.body;
      await found(() => client().setAuthorMonitored(request.params.id, mediaType, monitored));
      invalidate();
      return { ok: true as const, monitored };
    },
  );

  app.post(
    `${base}/auteurs/:id/refresh`,
    { config, schema: { params: idParams, response: { 200: commandStartedResponseSchema } } },
    async (request) => {
      const cmdId = await client().refreshAuthor(request.params.id);
      invalidate();
      return { ok: true as const, cmdId };
    },
  );

  app.post(
    `${base}/auteurs/:id/search`,
    {
      config: { ...config, audit: { action: 'media.search' } },
      schema: { params: idParams, response: { 200: commandStartedResponseSchema } },
    },
    async (request) => ({
      ok: true as const,
      cmdId: await client().searchAuthor(request.params.id),
    }),
  );

  app.post(
    `${base}/auteurs/:id/delete`,
    {
      config: {
        ...config,
        audit: { action: 'author.delete', fields: ['deleteFiles', 'addImportExclusion'] },
      },
      schema: {
        params: idParams,
        body: seriesDeleteRequestSchema,
        response: { 200: okResponseSchema },
      },
    },
    async (request) => {
      const chaptarr = client();
      const { deleteFiles, addImportExclusion } = request.body;
      // Nom lu avant la suppression, pour le journal d'activité.
      const name = await chaptarr
        .rawAuthor(request.params.id)
        .then((author) => author.authorName ?? null)
        .catch(() => null);
      await found(() =>
        chaptarr.deleteAuthor(request.params.id, { deleteFiles, addImportExclusion }),
      );
      auditTarget(request, { label: name });
      invalidate();
      return { ok: true as const };
    },
  );

  // ── Livres ─────────────────────────────────────────────────────────────────

  app.get(
    `${base}/:id`,
    { config, schema: { params: idParams, response: { 200: bookDetailSchema } } },
    async (request, reply) => {
      const chaptarr = client();
      const book = await found(() => chaptarr.book(request.params.id));
      const [author, files] = await Promise.all([
        found(() => chaptarr.author(book.authorId)),
        chaptarr.bookFiles(book.id),
      ]);
      void reply.header('cache-control', 'no-store');
      return {
        book: { ...book, authorName: author.name },
        author: { id: author.id, name: author.name },
        files,
      };
    },
  );

  // Le livre dans BookOrbit (#528) : exige aussi la lecture de BookOrbit.
  app.get(
    `${base}/:id/bookorbit`,
    { config, schema: { params: idParams, response: { 200: bookorbitMatchResponseSchema } } },
    async (request) => {
      if (!isServiceConfigured(app.db, 'bookorbit')) {
        throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', { service: 'bookorbit' });
      }
      assertServiceAccess(request, 'bookorbit', null);
      const match = await bookorbitMatches.get(request.params.id, async () => {
        const chaptarr = client();
        const raw = await found(() => chaptarr.rawBook(request.params.id));
        const book = normalizeBook(raw);
        const authorName =
          book.authorName ?? (await found(() => chaptarr.author(book.authorId))).name;
        return findBookorbitMatch(bookorbitClient(instance), {
          title: book.title,
          authors: [authorName],
          kind: book.mediaType,
          ...bookIdentifiers(raw),
        });
      });
      return { match };
    },
  );

  app.post(
    `${base}/:id/monitor`,
    {
      config: { ...config, audit: { action: 'book.edit', fields: ['monitored'] } },
      schema: {
        params: idParams,
        body: movieMonitorRequestSchema,
        response: { 200: movieMonitorResponseSchema },
      },
    },
    async (request) => {
      const { monitored } = request.body;
      await found(() => client().setBooksMonitored([request.params.id], monitored));
      invalidate();
      return { ok: true as const, monitored };
    },
  );

  app.post(
    `${base}/:id/search`,
    {
      config: { ...config, audit: { action: 'media.search' } },
      schema: { params: idParams, response: { 200: commandStartedResponseSchema } },
    },
    async (request) => ({
      ok: true as const,
      cmdId: await client().searchBooks([request.params.id]),
    }),
  );

  app.post(
    `${base}/:id/delete`,
    {
      config: {
        ...config,
        audit: { action: 'book.delete', fields: ['deleteFiles', 'addImportExclusion'] },
      },
      schema: {
        params: idParams,
        body: seriesDeleteRequestSchema,
        response: { 200: okResponseSchema },
      },
    },
    async (request) => {
      const chaptarr = client();
      const { deleteFiles, addImportExclusion } = request.body;
      const title = await chaptarr
        .rawBook(request.params.id)
        .then((book) => book.title ?? null)
        .catch(() => null);
      await found(() =>
        chaptarr.deleteBook(request.params.id, { deleteFiles, addImportExclusion }),
      );
      auditTarget(request, { label: title });
      invalidate();
      return { ok: true as const };
    },
  );
};
