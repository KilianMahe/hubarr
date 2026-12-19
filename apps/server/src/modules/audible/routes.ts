// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible (#459), ouverte à tout compte qui a accès au service : chacun ne
// voit et ne modifie que ses propres suivis.
//   GET  /api/audible                 suivis du compte, tomes, historique
//   GET  /api/audible/recherche       recherche (texte, ASIN ou lien collé),
//        interrompue si le navigateur l'abandonne (#624)
//   POST /api/audible/add             suivre une série ou un livre
//   POST /api/audible/:id/delete      ne plus suivre
//   POST /api/audible/:id/check       vérifier un suivi maintenant (et relire
//        la bibliothèque BookOrbit, #533)
//   POST /api/audible/check           vérifier tous les suivis du compte (idem)
//   POST /api/audible/:id/suivi       suivi actif, suivi des nouveaux tomes (#533)
//   POST /api/audible/suivi           les mêmes, pour plusieurs suivis (#544)
//   POST /api/audible/:id/livres/suivi  suivi d'un tome ou d'une plage (#533)
//   GET  /api/audible/images/:file    couverture (proxy du CDN)
//   GET  /api/audible/chaptarr/livres/:id   livre de Chaptarr sur Audible (#461)
//   GET  /api/audible/chaptarr/auteurs/:id  séries d'un auteur de Chaptarr (#461)
//   GET  /api/audible/:id/livres/:asin  fiche d'un tome dans le catalogue (#532)
//   GET  /api/audible/:id/livres/:asin/versions  versions d'un tome sur les
//        indexeurs du tag « Livres audio » (#510)
//   POST /api/audible/:id/livres/:asin/telecharger  envoi d'une de ces versions
//        au client de la chaîne (#531)
//   POST /api/audible/:id/livres/:asin/chercher  recherche automatique du tome :
//        meilleure version acceptée envoyée au client (#628)
//   POST /api/audible/:id/livres/:asin/importer  import du téléchargement fini
//        dans BookOrbit (#511)
//   POST /api/audible/:id/chercher-manquants  recherche automatique, tout de
//        suite, des tomes suivis, sortis et manquants du suivi (#512)
//   GET  /api/audible/file-d-attente  file d'attente de la chaîne (#539)
//   POST /api/audible/file-d-attente/:id/retirer  retrait d'un téléchargement
//        du client, et au besoin recherche d'une autre version (#539)
// Suivre est personnel : le droit de lecture sur Audible suffit
// (`permission: 'read'`), CSRF compris sur les mutations. Les routes
// `chaptarr/…` exigent en plus la lecture de Chaptarr ; `versions`, l'écriture
// sur Prowlarr (elle interroge les indexeurs en direct, comme la recherche de
// Prowlarr) et une chaîne « Livres audio » prête ; `telecharger`, en plus,
// l'écriture sur le client choisi (consigné au journal d'activité) ;
// `importer`, l'écriture sur BookOrbit et la lecture du client (consigné
// aussi). Chaque tome porte alors son dernier téléchargement (`download`).
// `chercher` et `chercher-manquants` exigent les droits de `telecharger`
// (`chercher` est consigné au journal quand une version part). La file d'attente
// montre toute la chaîne : lecture de Prowlarr et du client de la chaîne
// exigée (`audiobookQueueAllowed`) ; son retrait, l'écriture sur le client du
// téléchargement, et ceux de `telecharger` pour chercher une autre version
// (consigné au journal).
// Chaque tome porte aussi son statut (#533 : présent, en téléchargement,
// manquant, à venir, non suivi ; #512 : en recherche, aucune version
// acceptable) et, si le compte peut lire BookOrbit, le livre de BookOrbit qui
// lui correspond (`bookorbitId`). Avec la chaîne, il porte aussi sa recherche
// automatique restée sans téléchargement (`autoSearch`).

import {
  AUDIBLE_IMAGE_FILE,
  audibleAsinSchema,
  audibleAuthorMatchResponseSchema,
  audiobookAutoSearchResponseSchema,
  audiobookDismissResponseSchema,
  audiobookDownloadRequestSchema,
  audiobookQueueRemoveResponseSchema,
  audiobookQueueRemoveSchema,
  audiobookQueueResponseSchema,
  audiobookDownloadSchema,
  audiobookSearchResponseSchema,
  audibleBookDetailsSchema,
  audibleBookMatchResponseSchema,
  audibleBookStatus,
  audibleBooksMonitorSchema,
  audibleFollowsMonitorSchema,
  audibleFollowCreateSchema,
  audibleFollowMonitorSchema,
  audibleMatchQuerySchema,
  audibleFollowsResponseSchema,
  audibleMissingSearchResponseSchema,
  audibleSearchQuerySchema,
  audibleSearchResponseSchema,
  hasAccess,
  type AudibleFollow,
  type AudibleFollowsResponse,
  type Book,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { clientSignal } from '../../http/abort';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { assertServiceAccess, guardServiceModule } from '../../plugins/access';
import { auditDetails, auditSkip, auditTarget } from '../../plugins/audit';
import { autoSearchActive, searchBookNow } from '../audiobooks/auto-search';
import {
  bookKey,
  dismissFailedDownloads,
  latestDownloads,
  toApiDownload,
} from '../audiobooks/download-store';
import { downloadRelease, searchKey } from '../audiobooks/downloads';
import { importErrorOf, startImport } from '../audiobooks/import';
import {
  audiobookDownloadAllowed,
  audiobookImportAllowed,
  audiobookQueueAllowed,
  audiobooksAvailable,
  searchAudiobook,
} from '../audiobooks/service';
import { audiobookQueue, removeQueued } from '../audiobooks/queue';
import { searchesOf, toApiSearch } from '../audiobooks/search-store';
import { readAudiobookSettings } from '../audiobooks/settings';
import { reach } from '../notifications/reach';
import { isServiceConfigured } from '../services/config';
import type { PresenceIndex } from './bookorbit-presence';
import { readAudibleSettings } from './settings';
import { booksOf, findFollow } from './store';

export const AUDIBLE_BASE = '/api/audible';
const read = { service: 'audible' as const, permission: 'read' as const };
const mutation = { ...read, audit: false as const };
const idParams = z.object({ id: z.coerce.number().int().positive() });
const imageParams = z.object({ file: z.string().regex(AUDIBLE_IMAGE_FILE) });
const bookParams = idParams.extend({ asin: audibleAsinSchema });

export const audibleRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardServiceModule(app);

  const userId = (request: FastifyRequest): number => {
    if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
    return request.user.id;
  };

  /** Livres de Chaptarr, si le compte peut le lire ; `null` sinon (ou injoignable). */
  const chaptarrLibrary = async (request: FastifyRequest): Promise<Book[] | null> => {
    if (
      !isServiceConfigured(app.db, 'chaptarr') ||
      !hasAccess(request.user, 'chaptarr', null, 'read')
    ) {
      return null;
    }
    try {
      return (await app.cache.books.get()).books;
    } catch (error) {
      request.log.warn({ err: error }, 'audible : bibliothèque Chaptarr illisible');
      return null;
    }
  };

  /** Bibliothèque de Chaptarr pour une route `chaptarr/…` : configuré et lisible, sinon refus. */
  const chaptarrRequired = async (request: FastifyRequest) => {
    if (!isServiceConfigured(app.db, 'chaptarr')) {
      throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', { service: 'chaptarr' });
    }
    assertServiceAccess(request, 'chaptarr', null);
    return app.cache.books.get();
  };

  /** Index de la bibliothèque BookOrbit (#533), si le compte peut la lire ; `null` sinon. */
  const bookorbitIndex = async (request: FastifyRequest): Promise<PresenceIndex | null> => {
    if (
      !isServiceConfigured(app.db, 'bookorbit') ||
      !hasAccess(request.user, 'bookorbit', null, 'read')
    ) {
      return null;
    }
    return app.audible.presence.index();
  };

  /**
   * Statut de chaque tome (#533) d'après son suivi, son dernier téléchargement
   * (chaîne « Livres audio », #531) et sa présence dans BookOrbit ; le
   * téléchargement n'est joint que si la chaîne est ouverte au compte.
   */
  const withStatus = (
    follows: AudibleFollow[],
    audiobooks: boolean,
    index: PresenceIndex | null,
    autoSearch: boolean,
  ): AudibleFollow[] => {
    const refs = follows.flatMap((follow) =>
      follow.books.map((book) => ({ market: follow.market, asin: book.asin })),
    );
    const latest = latestDownloads(app.db, refs);
    const searches = searchesOf(app.db, refs);
    return follows.map((follow) => {
      // Un livre de BookOrbit ne marque qu'un seul tome du suivi.
      const matches = index?.matchAll(
        follow.books.map((book) => ({
          asin: book.asin,
          title: book.title,
          authors: follow.authors,
          series:
            follow.kind === 'series' && book.sequence !== null
              ? { name: follow.title, sequence: book.sequence }
              : null,
        })),
      );
      return {
        ...follow,
        books: follow.books.map((book, position) => {
          const key = bookKey(follow.market, book.asin);
          const row = latest.get(key);
          const search = searches.get(key);
          const bookorbitId = matches === undefined ? undefined : (matches[position] ?? null);
          return {
            ...book,
            ...(audiobooks
              ? {
                  download: row === undefined ? null : toApiDownload(row),
                  autoSearch: search === undefined ? null : toApiSearch(search),
                }
              : {}),
            ...(bookorbitId === undefined ? {} : { bookorbitId }),
            status: audibleBookStatus({
              state: book.state,
              monitored: follow.monitored !== false && book.monitored !== false,
              present: bookorbitId != null,
              download: row?.state ?? null,
              auto: search !== undefined ? 'failed' : autoSearch ? 'queued' : null,
            }),
          };
        }),
      };
    });
  };

  const snapshot = async (request: FastifyRequest): Promise<AudibleFollowsResponse> => {
    const id = userId(request);
    const [library, index] = await Promise.all([chaptarrLibrary(request), bookorbitIndex(request)]);
    const audiobooks = audiobooksAvailable(app, request.user);
    const follows = app.audible.follows(id, library);
    // Tomes cherchés seuls (#512) : recherche en service et compte autorisé à télécharger.
    const autoSearch = autoSearchActive(app) && audiobookDownloadAllowed(app, request.user);
    return {
      follows: withStatus(follows, audiobooks, index, autoSearch),
      market: readAudibleSettings(app.db).market,
      chaptarr: library !== null,
      bookorbit: index !== null,
      recipients: reach(app.audible.recipients(id)),
      checking: app.audible.checking,
      audiobooks,
      audiobooksImport: audiobooks && audiobookImportAllowed(app, request.user),
      audiobooksDownload: audiobooks && audiobookDownloadAllowed(app, request.user),
      autoSearching: app.audiobookSearch.searching,
      audiobooksQueue: audiobookQueueAllowed(app, request.user),
    };
  };

  /** File d'attente ouverte au compte (#539), sinon refus. */
  const queueRequired = (request: FastifyRequest): void => {
    if (!audiobookQueueAllowed(app, request.user)) {
      throw new ApiError(403, 'FORBIDDEN', { service: 'prowlarr', details: { level: 'read' } });
    }
  };

  /** Tome d'un suivi du compte, pour la chaîne « Livres audio » (écriture sur Prowlarr exigée). */
  const audiobookTarget = (request: FastifyRequest, followId: number, asin: string) => {
    const id = userId(request);
    if (!hasAccess(request.user, 'prowlarr', null, 'write')) {
      throw new ApiError(403, 'FORBIDDEN', { service: 'prowlarr', details: { level: 'write' } });
    }
    const follow = findFollow(app.db, id, followId);
    if (follow === null) {
      throw new ApiError(404, 'NOT_FOUND', { message: 'audible.error.follow_not_found' });
    }
    const book = booksOf(app.db, [follow.id])
      .get(follow.id)
      ?.find((item) => item.asin === asin);
    if (book === undefined) throw new ApiError(404, 'NOT_FOUND', { service: 'audible' });
    return { userId: id, follow, book };
  };

  app.get(
    AUDIBLE_BASE,
    { config: read, schema: { response: { 200: audibleFollowsResponseSchema } } },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      return snapshot(request);
    },
  );

  app.get(
    `${AUDIBLE_BASE}/recherche`,
    {
      config: read,
      schema: {
        querystring: audibleSearchQuerySchema,
        response: { 200: audibleSearchResponseSchema },
      },
    },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      const market = request.query.market ?? readAudibleSettings(app.db).market;
      return {
        market,
        items: await app.audible.search(
          userId(request),
          request.query.q,
          market,
          clientSignal(reply),
        ),
      };
    },
  );

  app.post(
    `${AUDIBLE_BASE}/add`,
    {
      config: mutation,
      schema: { body: audibleFollowCreateSchema, response: { 200: audibleFollowsResponseSchema } },
    },
    async (request) => {
      await app.audible.add(userId(request), request.body);
      return snapshot(request);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/check`,
    { config: mutation, schema: { response: { 200: audibleFollowsResponseSchema } } },
    async (request) => {
      await app.audible.checkUser(userId(request));
      app.audible.presence.invalidate();
      return snapshot(request);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/delete`,
    {
      config: mutation,
      schema: { params: idParams, response: { 200: audibleFollowsResponseSchema } },
    },
    async (request) => {
      if (!app.audible.remove(userId(request), request.params.id)) {
        throw new ApiError(404, 'NOT_FOUND', { message: 'audible.error.follow_not_found' });
      }
      return snapshot(request);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/check`,
    {
      config: mutation,
      schema: { params: idParams, response: { 200: audibleFollowsResponseSchema } },
    },
    async (request) => {
      await app.audible.checkUser(userId(request), request.params.id);
      app.audible.presence.invalidate();
      return snapshot(request);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/suivi`,
    {
      config: mutation,
      schema: {
        params: idParams,
        body: audibleFollowMonitorSchema,
        response: { 200: audibleFollowsResponseSchema },
      },
    },
    async (request) => {
      app.audible.setMonitoring(userId(request), request.params.id, request.body);
      return snapshot(request);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/suivi`,
    {
      config: mutation,
      schema: {
        body: audibleFollowsMonitorSchema,
        response: { 200: audibleFollowsResponseSchema },
      },
    },
    async (request) => {
      app.audible.setManyMonitoring(userId(request), request.body);
      return snapshot(request);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/livres/suivi`,
    {
      config: mutation,
      schema: {
        params: idParams,
        body: audibleBooksMonitorSchema,
        response: { 200: audibleFollowsResponseSchema },
      },
    },
    async (request) => {
      app.audible.setBooksMonitoring(userId(request), request.params.id, request.body);
      return snapshot(request);
    },
  );

  app.get(
    `${AUDIBLE_BASE}/chaptarr/livres/:id`,
    {
      config: read,
      schema: {
        params: idParams,
        querystring: audibleMatchQuerySchema,
        response: { 200: audibleBookMatchResponseSchema },
      },
    },
    async (request, reply) => {
      const { books } = await chaptarrRequired(request);
      const book = books.find((item) => item.id === request.params.id);
      if (book === undefined) throw new ApiError(404, 'NOT_FOUND', { service: 'chaptarr' });
      void reply.header('cache-control', 'no-store');
      const market = request.query.market ?? readAudibleSettings(app.db).market;
      return app.audible.matchBook(userId(request), book, market);
    },
  );

  app.get(
    `${AUDIBLE_BASE}/chaptarr/auteurs/:id`,
    {
      config: read,
      schema: {
        params: idParams,
        querystring: audibleMatchQuerySchema,
        response: { 200: audibleAuthorMatchResponseSchema },
      },
    },
    async (request, reply) => {
      const { authors } = await chaptarrRequired(request);
      const author = authors.find((item) => item.id === request.params.id);
      if (author === undefined) throw new ApiError(404, 'NOT_FOUND', { service: 'chaptarr' });
      void reply.header('cache-control', 'no-store');
      const market = request.query.market ?? readAudibleSettings(app.db).market;
      return app.audible.matchAuthor(userId(request), author.name, market);
    },
  );

  app.get(
    `${AUDIBLE_BASE}/:id/livres/:asin`,
    { config: read, schema: { params: bookParams, response: { 200: audibleBookDetailsSchema } } },
    async (request, reply) => {
      const { id, asin } = request.params;
      const details = await app.audible.bookDetails(userId(request), id, asin);
      if (details === null) {
        throw new ApiError(404, 'NOT_FOUND', { message: 'audible.error.follow_not_found' });
      }
      void reply.header('cache-control', 'no-store');
      return details;
    },
  );

  app.get(
    `${AUDIBLE_BASE}/:id/livres/:asin/versions`,
    {
      config: read,
      schema: { params: bookParams, response: { 200: audiobookSearchResponseSchema } },
    },
    async (request, reply) => {
      const {
        userId: id,
        follow,
        book,
      } = audiobookTarget(request, request.params.id, request.params.asin);
      void reply.header('cache-control', 'no-store');
      const result = await searchAudiobook(
        app,
        {
          title: book.title,
          sequence: book.sequence,
          authors: book.authors === '' ? follow.authors : book.authors,
        },
        searchKey(id, follow.market, book.asin),
      );
      const client = readAudiobookSettings(app.db).client;
      return {
        ...result,
        ...(client === null ? {} : { client }),
        canDownload: audiobookDownloadAllowed(app, request.user),
      };
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/livres/:asin/telecharger`,
    {
      config: {
        ...read,
        audit: { action: 'audiobook.download' },
      },
      schema: {
        params: bookParams,
        body: audiobookDownloadRequestSchema,
        response: { 200: audiobookDownloadSchema },
      },
    },
    async (request) => {
      const {
        userId: id,
        follow,
        book,
      } = audiobookTarget(request, request.params.id, request.params.asin);
      const client = readAudiobookSettings(app.db).client;
      if (!audiobooksAvailable(app, request.user) || client === null) {
        throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
          message: 'audiobooks.error.not_configured',
        });
      }
      if (!hasAccess(request.user, client, null, 'write')) {
        throw new ApiError(403, 'FORBIDDEN', { service: client, details: { level: 'write' } });
      }
      auditTarget(request, { id: book.asin, label: book.title, service: client });
      return downloadRelease(app, {
        userId: id,
        market: follow.market,
        asin: book.asin,
        guid: request.body.guid,
      });
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/livres/:asin/chercher`,
    {
      config: { ...read, audit: { action: 'audiobook.download' } },
      schema: { params: bookParams, response: { 200: audiobookAutoSearchResponseSchema } },
    },
    async (request) => {
      const {
        userId: id,
        follow,
        book,
      } = audiobookTarget(request, request.params.id, request.params.asin);
      const client = readAudiobookSettings(app.db).client;
      if (!audiobooksAvailable(app, request.user) || client === null) {
        throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
          message: 'audiobooks.error.not_configured',
        });
      }
      if (!hasAccess(request.user, client, null, 'write')) {
        throw new ApiError(403, 'FORBIDDEN', { service: client, details: { level: 'write' } });
      }
      auditTarget(request, { id: book.asin, label: book.title, service: client });
      const result = await searchBookNow(app, {
        userId: id,
        market: follow.market,
        asin: book.asin,
        title: book.title,
        sequence: book.sequence,
        authors: book.authors === '' ? follow.authors : book.authors,
      });
      // Rien d'envoyé : aucune action à consigner.
      if (result.download === null) auditSkip(request);
      else auditDetails(request, { release: result.download.release });
      return result;
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/livres/:asin/importer`,
    {
      config: { ...read, audit: { action: 'audiobook.import' } },
      schema: { params: bookParams, response: { 200: audiobookDownloadSchema } },
    },
    async (request) => {
      const { follow, book } = audiobookTarget(request, request.params.id, request.params.asin);
      const client = readAudiobookSettings(app.db).client;
      if (!audiobooksAvailable(app, request.user) || client === null) {
        throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
          message: 'audiobooks.error.not_configured',
        });
      }
      if (!hasAccess(request.user, 'bookorbit', null, 'write')) {
        throw new ApiError(403, 'FORBIDDEN', {
          service: 'bookorbit',
          details: { level: 'write' },
        });
      }
      if (!hasAccess(request.user, client, null, 'read')) {
        throw new ApiError(403, 'FORBIDDEN', { service: client, details: { level: 'read' } });
      }
      auditTarget(request, { id: book.asin, label: book.title, service: 'bookorbit' });
      try {
        return await startImport(app, {
          market: follow.market,
          asin: book.asin,
          series: follow.kind === 'series' ? { name: follow.title, sequence: book.sequence } : null,
          title: book.title,
          trigger: 'manual',
        });
      } catch (error) {
        // Le motif précis (chemin, clé, client…) reste lisible dans le journal.
        const importError = importErrorOf(error);
        if (importError !== null) auditDetails(request, { importError });
        // Échec du client de téléchargement : c'est lui le service en cause.
        if (error instanceof ApiError && error.extra.service !== undefined) {
          auditTarget(request, { service: error.extra.service });
        }
        throw error;
      }
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/livres/:asin/effacer-echec`,
    {
      config: { ...read, audit: { action: 'audiobook.dismiss' } },
      schema: { params: bookParams, response: { 200: audiobookDismissResponseSchema } },
    },
    async (request) => {
      const { follow, book } = audiobookTarget(request, request.params.id, request.params.asin);
      const client = readAudiobookSettings(app.db).client;
      if (!audiobooksAvailable(app, request.user) || client === null) {
        throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
          message: 'audiobooks.error.not_configured',
        });
      }
      if (!audiobookDownloadAllowed(app, request.user)) {
        throw new ApiError(403, 'FORBIDDEN', { service: client, details: { level: 'write' } });
      }
      const dismissed = dismissFailedDownloads(app.db, follow.market, book.asin);
      auditTarget(request, {
        id: book.asin,
        label: book.title,
        service: dismissed?.client ?? client,
      });
      if (dismissed !== null) auditDetails(request, { release: dismissed.release });
      return { dismissed: dismissed !== null };
    },
  );

  app.post(
    `${AUDIBLE_BASE}/:id/chercher-manquants`,
    {
      config: mutation,
      schema: { params: idParams, response: { 200: audibleMissingSearchResponseSchema } },
    },
    async (request) => {
      const id = userId(request);
      if (findFollow(app.db, id, request.params.id) === null) {
        throw new ApiError(404, 'NOT_FOUND', { message: 'audible.error.follow_not_found' });
      }
      const client = readAudiobookSettings(app.db).client;
      if (!audiobooksAvailable(app, request.user) || client === null) {
        throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
          message: 'audiobooks.error.not_configured',
        });
      }
      if (!audiobookDownloadAllowed(app, request.user)) {
        throw new ApiError(403, 'FORBIDDEN', { service: client, details: { level: 'write' } });
      }
      const queued = await app.audiobookSearch.searchFollow(request.params.id);
      return { ...(await snapshot(request)), queued };
    },
  );

  app.get(
    `${AUDIBLE_BASE}/file-d-attente`,
    { config: read, schema: { response: { 200: audiobookQueueResponseSchema } } },
    async (request, reply) => {
      void reply.header('cache-control', 'no-store');
      queueRequired(request);
      return audiobookQueue(app, request.user);
    },
  );

  app.post(
    `${AUDIBLE_BASE}/file-d-attente/:id/retirer`,
    {
      config: { ...read, audit: { action: 'audiobook.remove' } },
      schema: {
        params: idParams,
        body: audiobookQueueRemoveSchema,
        response: { 200: audiobookQueueRemoveResponseSchema },
      },
    },
    async (request) => {
      queueRequired(request);
      const { row, title, searched } = await removeQueued(
        app,
        request.user,
        request.params.id,
        request.body,
      );
      auditTarget(request, { id: row.asin, label: title, service: row.client });
      auditDetails(request, {
        release: row.release,
        deleteFiles: request.body.deleteFiles,
        search: request.body.search,
      });
      return { searched };
    },
  );

  app.get(
    `${AUDIBLE_BASE}/images/:file`,
    { config: read, schema: { params: imageParams } },
    async (request, reply) => {
      const image = await app.audible.image(request.params.file);
      if (image === null) throw new ApiError(404, 'NOT_FOUND', { service: 'audible' });
      return reply
        .type(image.contentType)
        .header('cache-control', 'private, max-age=86400')
        .send(Buffer.from(image.body));
    },
  );
};
