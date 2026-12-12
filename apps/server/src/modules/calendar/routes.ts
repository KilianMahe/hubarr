// SPDX-License-Identifier: AGPL-3.0-or-later
// Module Calendrier (P4.2, P4.3) : `CalendrierController`, ouvert à tout
// utilisateur connecté (`ROLE_USER`), limité aux instances qu'il peut lire
// (Radarr, Sonarr et, depuis le lot 35c, Lidarr), plus Chaptarr (lot 36c,
// instance unique) s'il est lisible, et les tomes des suivis Audible du compte
// (#460, lus en base : jamais injoignables) si le service est lisible.
//
//   GET /api/calendrier        données de la page `/calendrier` (n° 29) :
//                              ±90 jours, toutes instances, dédoublonnés
//   GET /api/calendrier.ics    flux iCal (n° 30), −30 / +180 jours
//   GET /calendrier.ics        même flux au chemin d'origine, conservé pour
//                              les abonnements existants
//
// La page lit aussi la file de chaque instance (statut « en cours de
// téléchargement ») ; une file illisible ne retire que ce statut.
// Une instance en panne lève le drapeau « injoignable » de son type sans
// masquer les autres ; un type sans instance active n'affiche jamais de
// bannière (l'utilisateur ne s'en sert pas). Le flux exige la session, comme
// l'original.

import {
  CHAPTARR_CALENDAR_SLUG,
  calendarResponseSchema,
  type Book,
  type CalendarEpisode,
  type Movie,
  type MusicAlbum,
} from '@hubarr/shared';
import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { translator } from '../../i18n/translator';
import { localDay } from '../audible/service';
import type { ZodTypeProvider } from '../../http/zod';
import type { InstanceRow } from '../instances/instances';
import { chaptarrClient, lidarrClient, radarrClient, sonarrClient } from '../services/clients';
import { readResolvedPreferences } from '../settings/preferences';
import type { AccessScope } from '../users/access-scope';
import {
  albumEvents,
  audibleEvents,
  bookEvents,
  episodeEvents,
  movieEvents,
  sortEvents,
  type FromInstance,
} from './events';
import { ICAL_DAYS_AHEAD, ICAL_DAYS_BEFORE, buildIcal } from './ical';

export interface CalendarRoutesOptions {
  now?: () => number;
}

interface Fetched<T> {
  sources: FromInstance<T>[];
  failed: boolean;
}

async function fanOut<T>(
  app: FastifyInstance,
  type: 'radarr' | 'sonarr' | 'lidarr' | 'chaptarr',
  rows: InstanceRow[],
  load: (row: InstanceRow) => Promise<T[]>,
  loadQueued?: (row: InstanceRow) => Promise<number[]>,
): Promise<Fetched<T>> {
  let failed = false;
  const queuedOf = async (row: InstanceRow) => {
    if (loadQueued === undefined) return undefined;
    try {
      return new Set(await loadQueued(row));
    } catch (error) {
      app.log.warn({ err: error, instance: row.slug }, `file ${type} illisible pour le calendrier`);
      return undefined;
    }
  };
  const lists = await Promise.all(
    rows.map(async (row) => {
      try {
        const [items, queued] = await Promise.all([load(row), queuedOf(row)]);
        const source: FromInstance<T> = { items, slug: row.slug, name: row.name };
        if (queued !== undefined) source.queued = queued;
        return source;
      } catch (error) {
        failed = true;
        app.log.warn({ err: error, instance: row.slug }, `calendrier ${type} en échec`);
        return null;
      }
    }),
  );
  return { sources: lists.filter((l): l is FromInstance<T> => l !== null), failed };
}

/** Repère de Chaptarr dans les sorties (slug et nom affichés). */
const CHAPTARR_ROW = { slug: CHAPTARR_CALENDAR_SLUG, name: 'Chaptarr' } as InstanceRow;

export const calendarRoutes: FastifyPluginAsync<CalendarRoutesOptions> = async (
  instance,
  options,
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = () => new Date((options.now ?? Date.now)());

  const ids = (values: (number | null)[]) => values.filter((v): v is number => v !== null);
  const fetchAll = (scope: AccessScope, ahead: number, before: number, withQueue = false) => {
    const at = now();
    return Promise.all([
      fanOut<Movie>(
        instance,
        'radarr',
        scope.instances('radarr'),
        (row) => radarrClient(instance, row).calendar(ahead, before, at),
        withQueue
          ? async (row) => ids((await radarrClient(instance, row).queue()).map((q) => q.movieId))
          : undefined,
      ),
      fanOut<CalendarEpisode>(
        instance,
        'sonarr',
        scope.instances('sonarr'),
        (row) => sonarrClient(instance, row).calendar(ahead, before, at),
        withQueue
          ? async (row) => ids((await sonarrClient(instance, row).queue()).map((q) => q.episodeId))
          : undefined,
      ),
      fanOut<MusicAlbum>(
        instance,
        'lidarr',
        scope.instances('lidarr'),
        // Albums non suivis compris, comme Radarr et Sonarr (filtre « Masquer les non suivis »).
        (row) => lidarrClient(instance, row).calendar(ahead, before, at, true),
        withQueue
          ? async (row) =>
              ids((await lidarrClient(instance, row).queue()).items.map((q) => q.albumId))
          : undefined,
      ),
      // Chaptarr : instance unique, sans ligne d'instance (repère fixe).
      fanOut<Book>(
        instance,
        'chaptarr',
        scope.configured('chaptarr') ? [CHAPTARR_ROW] : [],
        () => chaptarrClient(instance).calendar(ahead, before, at, true),
        withQueue
          ? async () => ids((await chaptarrClient(instance).queue()).items.map((q) => q.bookId))
          : undefined,
      ),
    ]);
  };

  /** Tomes Audible du compte entre −`before` et +`ahead` jours ; vide sans accès au service. */
  const audibleOf = (request: FastifyRequest, ahead: number, before: number) => {
    if (request.user === null || !request.access.configured('audible')) return null;
    const at = now().getTime();
    const follows = instance.audible.follows(request.user.id, null);
    if (follows.length === 0) return null;
    return audibleEvents(follows, {
      from: localDay(at - before * 86_400_000),
      to: localDay(at + ahead * 86_400_000),
      today: localDay(at),
    });
  };

  app.get(
    '/api/calendrier',
    { config: { access: 'user' }, schema: { response: { 200: calendarResponseSchema } } },
    async (request) => {
      const scope = request.access;
      const [radarr, sonarr, lidarr, chaptarr] = await fetchAll(scope, 90, 90, true);
      const films = movieEvents(radarr.sources, now());
      const episodes = episodeEvents(sonarr.sources, now());
      const albums = albumEvents(lidarr.sources, now());
      const books = bookEvents(chaptarr.sources, now());
      const audible = audibleOf(request, 90, 90);
      const radarrConfigured = scope.instances('radarr').length > 0;
      const sonarrConfigured = scope.instances('sonarr').length > 0;
      const lidarrConfigured = scope.instances('lidarr').length > 0;
      const chaptarrConfigured = scope.configured('chaptarr');
      return {
        events: sortEvents([...films, ...episodes, ...albums, ...books, ...(audible ?? [])]),
        totalFilms: films.length,
        totalEpisodes: episodes.length,
        totalAlbums: albums.length,
        totalBooks: books.length,
        totalAudible: audible?.length ?? 0,
        radarrFailed: radarrConfigured && radarr.failed,
        sonarrFailed: sonarrConfigured && sonarr.failed,
        lidarrFailed: lidarrConfigured && lidarr.failed,
        chaptarrFailed: chaptarrConfigured && chaptarr.failed,
        radarrConfigured,
        sonarrConfigured,
        lidarrConfigured,
        chaptarrConfigured,
        audibleConfigured: audible !== null,
      };
    },
  );

  const ical = async (request: FastifyRequest, reply: FastifyReply) => {
    const [radarr, sonarr, lidarr, chaptarr] = await fetchAll(
      request.access,
      ICAL_DAYS_AHEAD,
      ICAL_DAYS_BEFORE,
    );
    const prefs = readResolvedPreferences(instance.db);
    const audible = audibleOf(request, ICAL_DAYS_AHEAD, ICAL_DAYS_BEFORE) ?? [];
    const body = buildIcal(
      radarr.sources,
      sonarr.sources,
      lidarr.sources,
      chaptarr.sources,
      audible,
      {
        now: now(),
        timezone: prefs.display_timezone,
        t: await translator(prefs.display_language),
      },
    );
    return reply
      .type('text/calendar; charset=utf-8')
      .header('content-disposition', 'attachment; filename="hubarr.ics"')
      .header('cache-control', 'private, no-cache')
      .send(body);
  };
  app.get('/api/calendrier.ics', { config: { access: 'user' } }, ical);
  app.get('/calendrier.ics', { config: { access: 'user' } }, ical);
};
