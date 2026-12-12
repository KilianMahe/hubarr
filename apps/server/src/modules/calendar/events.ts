// SPDX-License-Identifier: AGPL-3.0-or-later
// Événements du calendrier (`CalendrierController`) : fusion des calendriers
// Radarr, Sonarr, Lidarr (sorties d'albums, lot 35c) et Chaptarr (sorties de
// livres et de livres audio, lot 36c, instance unique) de toutes les instances
// actives, **dédoublonnés** (lot 32 :
// le même film suivi en 1080p et en 4K, ou la même série sur deux Sonarr,
// n'apparaît qu'une fois, avec la liste de ses instances ; l'instance à l'état
// le plus avancé donne l'état affiché, la première en cas d'égalité). Clés stables entre
// instances : id TMDB (repli titre + année) pour les films, id TheTVDB + saison
// + épisode (repli titre de la série) pour les épisodes, id MusicBrainz (repli
// artiste + titre) pour les albums, id du fournisseur et format pour les
// livres. Tomes Audible (#460) : ceux des suivis **du compte**, lus en base
// (aucun appel à Audible), date connue seulement, clé ASIN + marché. Chaque
// sortie porte
// son statut de téléchargement (`downloadStatus`), qui donne sa couleur.
// Fonctions pures.

import {
  AUDIBLE_CALENDAR_SLUG,
  audibleDateKnown,
  audibleReleased,
  bookImagePath,
  calendarStatusRank,
  type AudibleFollow,
  type Book,
  type CalendarDownloadStatus,
  type CalendarEpisode,
  type CalendarEvent,
  type Movie,
  type MusicAlbum,
} from '@hubarr/shared';
import { musicImagePath } from '@hubarr/shared';

export interface FromInstance<T> {
  items: T[];
  slug: string;
  name: string;
  /**
   * Ids présents dans la file de l'instance : films (Radarr), épisodes
   * (Sonarr) ou albums (Lidarr). Absent si la file n'a pas pu être lue : aucune sortie n'est
   * alors « en cours de téléchargement ».
   */
  queued?: ReadonlySet<number>;
}

const DAY_MS = 86_400_000;
/** Délai après la sortie en salle au-delà duquel Radarr tient un film sans date numérique ni physique pour sorti. */
const CINEMA_TO_RELEASE_MS = 90 * DAY_MS;

const reached = (iso: string | null, now: Date) =>
  iso !== null && !Number.isNaN(Date.parse(iso)) && Date.parse(iso) <= now.getTime();

/**
 * Film disponible au sens de Radarr selon sa disponibilité minimale :
 * « annoncé » dès l'ajout, « en salle » à la sortie en salle, « sorti » à la
 * sortie numérique ou physique (à défaut de ces dates, 90 jours après la
 * sortie en salle).
 */
export function movieAvailable(m: Movie, now: Date): boolean {
  const released =
    reached(m.digitalAt, now) ||
    reached(m.physicalAt, now) ||
    (m.digitalAt === null &&
      m.physicalAt === null &&
      m.inCinemasAt !== null &&
      reached(new Date(Date.parse(m.inCinemasAt) + CINEMA_TO_RELEASE_MS).toISOString(), now));
  switch (m.minimumAvailability.toLowerCase()) {
    case 'released':
      return released;
    case 'incinemas':
      return released || reached(m.inCinemasAt, now);
    default:
      // `announced`, `tba`, `preDB` : recherché dès l'ajout.
      return true;
  }
}

/** Statut de téléchargement : fichier, file, suivi, puis sortie atteinte ou non. */
export function downloadStatus(item: {
  hasFile: boolean;
  monitored: boolean;
  queued: boolean;
  available: boolean;
}): CalendarDownloadStatus {
  if (item.hasFile) return 'downloaded';
  if (item.queued) return 'downloading';
  if (!item.monitored) return 'unmonitored';
  return item.available ? 'missing' : 'upcoming';
}

/** Jour (« AAAA-MM-JJ ») d'une date ISO 8601 de Radarr. */
export function dayOf(iso: string | null): string | null {
  return iso !== null && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null;
}

export const movieKey = (m: Movie) => `r:${m.tmdbId ?? `${m.title}|${m.year ?? '?'}`}`;
export const episodeKey = (e: CalendarEpisode) =>
  `s:${e.tvdbId ?? e.seriesTitle}|S${e.season}E${e.episode}`;
export const albumKey = (a: MusicAlbum) =>
  `l:${a.foreignAlbumId ?? `${a.artistName ?? a.artistId}|${a.title}`}`;
export const bookKey = (b: Book) => `c:${b.foreignBookId ?? String(b.id)}|${b.mediaType ?? '?'}`;

/** Événement d'une seule instance, avant fusion. */
type Single = Omit<CalendarEvent, 'instances'>;

/**
 * Fusionne les événements de même clé (ordre de première apparition) :
 * l'événement retenu est celui de l'instance à l'état le plus avancé (la
 * première en cas d'égalité), et porte la liste de toutes ses instances.
 */
export function mergeEvents(keyed: readonly { key: string; event: Single }[]): CalendarEvent[] {
  const groups = new Map<string, Single[]>();
  for (const { key, event } of keyed) {
    const list = groups.get(key);
    if (list === undefined) groups.set(key, [event]);
    // Une même instance ne compte qu'une fois (doublon dans sa propre réponse).
    else if (!list.some((e) => e.instanceSlug === event.instanceSlug)) list.push(event);
  }
  return [...groups.values()].map((list) => {
    // Liste jamais vide ; à égalité, la première instance l'emporte.
    const best = list.reduce((kept, e) =>
      calendarStatusRank(e.downloadStatus) > calendarStatusRank(kept.downloadStatus) ? e : kept,
    );
    return {
      ...best,
      instances: list.map((e) => ({
        slug: e.instanceSlug,
        name: e.instanceName,
        id: e.id,
        downloadStatus: e.downloadStatus,
      })),
    };
  });
}

const RELEASES = [
  ['inCinemasAt', 'cinema'],
  ['digitalAt', 'digital'],
  ['physicalAt', 'physical'],
] as const;

export function movieEvents(sources: FromInstance<Movie>[], now = new Date()): CalendarEvent[] {
  const keyed: { key: string; event: Single }[] = [];
  for (const { items, slug, name, queued } of sources) {
    for (const m of items) {
      const base = {
        type: 'film' as const,
        airDateUtc: null,
        title: m.title,
        seriesTitle: null,
        season: null,
        episode: null,
        year: m.year,
        poster: m.poster,
        fanart: m.fanart,
        overview: m.overview,
        status: m.status,
        hasFile: m.hasFile,
        monitored: m.monitored,
        downloadStatus: downloadStatus({
          hasFile: m.hasFile,
          monitored: m.monitored,
          queued: m.id !== null && queued?.has(m.id) === true,
          available: movieAvailable(m, now),
        }),
        id: m.id,
        tmdbId: m.tmdbId,
        tvdbId: null,
        runtime: m.runtime,
        studio: m.studio,
        network: null,
        genres: m.genres,
        certification: m.certification,
        instanceSlug: slug,
        instanceName: name,
      };
      const candidates: { date: string | null; releaseType: CalendarEvent['releaseType'] }[] = [];
      for (const [field, releaseType] of RELEASES) {
        const date = dayOf(m[field]);
        if (date !== null) candidates.push({ date, releaseType });
      }
      if (candidates.length === 0) candidates.push({ date: null, releaseType: 'unknown' });
      for (const c of candidates) {
        const key = `${movieKey(m)}|${c.releaseType}|${c.date ?? 'none'}`;
        keyed.push({ key, event: { ...base, ...c } });
      }
    }
  }
  return mergeEvents(keyed);
}

export function episodeEvents(
  sources: FromInstance<CalendarEpisode>[],
  now = new Date(),
): CalendarEvent[] {
  const keyed: { key: string; event: Single }[] = [];
  for (const { items, slug, name, queued } of sources) {
    for (const e of items) {
      keyed.push({
        key: episodeKey(e),
        event: {
          type: 'episode',
          releaseType: 'episode',
          date: e.airDate,
          airDateUtc: e.airDateUtc,
          title: e.title,
          seriesTitle: e.seriesTitle,
          season: e.season,
          episode: e.episode,
          year: null,
          poster: e.poster,
          fanart: e.fanart,
          overview: e.overview,
          status: null,
          hasFile: e.hasFile,
          monitored: e.monitored,
          downloadStatus: downloadStatus({
            hasFile: e.hasFile,
            monitored: e.monitored,
            queued: e.id !== null && queued?.has(e.id) === true,
            // Diffusé : instant de diffusion atteint, à défaut le jour (date locale).
            available:
              e.airDateUtc !== null
                ? reached(e.airDateUtc, now)
                : e.airDate !== null && e.airDate <= now.toISOString().slice(0, 10),
          }),
          id: e.seriesId,
          tmdbId: e.tmdbId,
          tvdbId: e.tvdbId,
          runtime: e.runtime,
          studio: null,
          network: e.network,
          genres: e.genres,
          certification: null,
          instanceSlug: slug,
          instanceName: name,
        },
      });
    }
  }
  return mergeEvents(keyed);
}

/** Album complet : toutes ses pistes attendues sont présentes. */
export const albumComplete = (a: MusicAlbum) =>
  a.trackCount > 0 && a.trackFileCount >= a.trackCount;

export function albumEvents(
  sources: FromInstance<MusicAlbum>[],
  now = new Date(),
): CalendarEvent[] {
  const keyed: { key: string; event: Single }[] = [];
  for (const { items, slug, name, queued } of sources) {
    for (const a of items) {
      const hasFile = albumComplete(a);
      keyed.push({
        key: albumKey(a),
        event: {
          type: 'album',
          releaseType: 'album',
          date: dayOf(a.releaseDate),
          airDateUtc: null,
          title: a.title,
          seriesTitle: null,
          artistName: a.artistName,
          season: null,
          episode: null,
          year: a.releaseDate === null ? null : Number(a.releaseDate.slice(0, 4)) || null,
          poster: musicImagePath(slug, 'album', a.id, a.cover, 250),
          fanart: null,
          overview: a.overview,
          status: null,
          hasFile,
          monitored: a.monitored,
          downloadStatus: downloadStatus({
            hasFile,
            monitored: a.monitored,
            queued: queued?.has(a.id) === true,
            available: reached(a.releaseDate, now),
          }),
          id: a.id,
          tmdbId: null,
          tvdbId: null,
          runtime: a.duration > 0 ? Math.round(a.duration / 60_000) : null,
          studio: null,
          network: null,
          genres: a.genres,
          certification: null,
          instanceSlug: slug,
          instanceName: name,
        },
      });
    }
  }
  return mergeEvents(keyed);
}

/** Sorties de livres et de livres audio (Chaptarr, lot 36c). */
export function bookEvents(sources: FromInstance<Book>[], now = new Date()): CalendarEvent[] {
  const keyed: { key: string; event: Single }[] = [];
  for (const { items, slug, name, queued } of sources) {
    for (const b of items) {
      const hasFile = b.bookFileCount > 0;
      keyed.push({
        key: bookKey(b),
        event: {
          type: 'book',
          releaseType: 'book',
          date: dayOf(b.releaseDate),
          airDateUtc: null,
          title: b.title,
          seriesTitle: b.seriesTitle,
          authorName: b.authorName,
          mediaType: b.mediaType,
          season: null,
          episode: null,
          year: b.releaseDate === null ? null : Number(b.releaseDate.slice(0, 4)) || null,
          poster: bookImagePath('book', b.id, b.cover, 250),
          fanart: null,
          overview: b.overview,
          status: null,
          hasFile,
          monitored: b.monitored,
          downloadStatus: downloadStatus({
            hasFile,
            monitored: b.monitored,
            queued: queued?.has(b.id) === true || b.grabbed,
            available: reached(b.releaseDate, now),
          }),
          id: b.id,
          tmdbId: null,
          tvdbId: null,
          runtime: b.durationMinutes > 0 ? b.durationMinutes : null,
          studio: null,
          network: null,
          genres: b.genres,
          certification: null,
          instanceSlug: slug,
          instanceName: name,
        },
      });
    }
  }
  return mergeEvents(keyed);
}

/** Couverture Audible servie par le proxy de Hubarr (chemin relatif). */
const audiblePoster = (file: string | null) =>
  file === null ? null : `api/audible/images/${encodeURIComponent(file)}`;

/**
 * Tomes des suivis Audible du compte (#460) dont la date est connue et comprise
 * entre `from` et `to` (« AAAA-MM-JJ », inclus). Un même tome suivi deux fois
 * (sa série et lui-même) n'apparaît qu'une fois, sous le suivi de sa série
 * (titre de la série et numéro du tome). État :
 * « disponible » (date atteinte, statut `downloaded`) ou « annoncé » (`upcoming`).
 */
export function audibleEvents(
  follows: readonly AudibleFollow[],
  range: { from: string; to: string; today: string },
): CalendarEvent[] {
  const keyed: { key: string; event: Single }[] = [];
  // Séries d'abord (tri stable) : elles gardent un tome suivi aussi seul.
  const ordered = [...follows].sort(
    (a, b) => Number(a.kind !== 'series') - Number(b.kind !== 'series'),
  );
  for (const follow of ordered) {
    for (const book of follow.books) {
      if (!audibleDateKnown(book.releaseDate)) continue;
      const date = book.releaseDate.slice(0, 10);
      if (date < range.from || date > range.to) continue;
      const released = audibleReleased(date, range.today);
      keyed.push({
        key: `a:${follow.market}:${book.asin}`,
        event: {
          type: 'audible',
          releaseType: 'audible',
          date,
          airDateUtc: null,
          title: book.title,
          seriesTitle: follow.kind === 'series' ? follow.title : null,
          authorName: follow.authors === '' ? null : follow.authors,
          asin: book.asin,
          sequence: book.sequence,
          market: follow.market,
          audibleState: released ? 'released' : 'announced',
          season: null,
          episode: null,
          year: Number(date.slice(0, 4)) || null,
          poster: audiblePoster(book.image ?? follow.image),
          fanart: null,
          overview: book.subtitle,
          status: null,
          hasFile: false,
          monitored: true,
          downloadStatus: released ? 'downloaded' : 'upcoming',
          id: follow.id,
          tmdbId: null,
          tvdbId: null,
          runtime: null,
          studio: null,
          network: null,
          genres: [],
          certification: null,
          instanceSlug: AUDIBLE_CALENDAR_SLUG,
          instanceName: 'Audible',
        },
      });
    }
  }
  return mergeEvents(keyed);
}

/** Tri par jour (sans date en dernier), stable. */
export function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
  return events
    .map((event, i) => ({ event, i }))
    .sort(
      (a, b) =>
        (a.event.date ?? '9999-12-31').localeCompare(b.event.date ?? '9999-12-31') || a.i - b.i,
    )
    .map(({ event }) => event);
}
