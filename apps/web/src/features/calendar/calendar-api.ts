// SPDX-License-Identifier: AGPL-3.0-or-later
// Calendrier (`/api/calendrier`) : appel et logique d'affichage testée hors
// composants (design/cinema/DESIGN.md §4
// Calendrier) : filtres (type, statuts, instances, non suivis, sous-types de
// sortie) mémorisés dans le navigateur, grille du mois, résumé d'un jour
// (points films / épisodes / albums / livres / tomes Audible, nouvelle saison) et ordre de la liste du jour.

import {
  CALENDAR_DOWNLOAD_STATUSES,
  addDays,
  calendarResponseSchema,
  calendarStatusRank,
  type CalendarDownloadStatus,
  type CalendarEvent,
} from '@hubarr/shared';
import { api } from '../../app/api/client';
import { browserStorage, storeChoice } from '../../app/view-mode';

export const calendarApi = {
  events: (signal?: AbortSignal) => api.get('/api/calendrier', calendarResponseSchema, signal),
};

/** Filtre de type de l'en-tête (segmenté). */
export const KIND_FILTERS = ['all', 'film', 'episode', 'album', 'book', 'audible'] as const;
export type KindFilter = (typeof KIND_FILTERS)[number];

/** Sous-types de sortie d'un film (panneau Filtres). */
export const RELEASE_FILTERS = ['cinema', 'digital', 'physical'] as const;
export type ReleaseFilter = (typeof RELEASE_FILTERS)[number];

/**
 * Filtres du calendrier. Une liste vide ne filtre pas (tous les statuts,
 * toutes les instances, tous les sous-types).
 */
export interface CalendarFilters {
  kind: KindFilter;
  statuses: CalendarDownloadStatus[];
  instances: string[];
  releases: ReleaseFilter[];
  hideUnmonitored: boolean;
}

export const defaultFilters = (): CalendarFilters => ({
  kind: 'all',
  statuses: [],
  instances: [],
  releases: [],
  hideUnmonitored: true,
});

export const FILTERS_STORAGE_KEY = 'hubarr.calendar-filters';

const pick = <T extends string>(value: unknown, allowed: readonly T[]): T[] =>
  Array.isArray(value) ? allowed.filter((item) => value.includes(item)) : [];

/** Filtres mémorisés ; valeur absente, illisible ou inconnue → défauts. */
export function readStoredFilters(store: Storage | null = browserStorage()): CalendarFilters {
  const fallback = defaultFilters();
  let raw: unknown;
  try {
    raw = JSON.parse(store?.getItem(FILTERS_STORAGE_KEY) ?? 'null');
  } catch {
    return fallback;
  }
  if (typeof raw !== 'object' || raw === null) return fallback;
  const value = raw as Record<string, unknown>;
  return {
    kind: KIND_FILTERS.find((k) => k === value.kind) ?? fallback.kind,
    statuses: pick(value.statuses, CALENDAR_DOWNLOAD_STATUSES),
    instances: Array.isArray(value.instances)
      ? value.instances.filter((slug): slug is string => typeof slug === 'string')
      : [],
    releases: pick(value.releases, RELEASE_FILTERS),
    hideUnmonitored:
      typeof value.hideUnmonitored === 'boolean' ? value.hideUnmonitored : fallback.hideUnmonitored,
  };
}

export function storeFilters(filters: CalendarFilters, store: Storage | null = browserStorage()) {
  storeChoice(FILTERS_STORAGE_KEY, JSON.stringify(filters), store);
}

/**
 * Nombre de groupes actifs du panneau Filtres (compteur du bouton) : statuts,
 * instances, sous-types, « Masquer les non suivis ». Le type a son segmenté.
 */
export function activeFilterCount(f: CalendarFilters): number {
  return (
    Number(f.statuses.length > 0) +
    Number(f.instances.length > 0) +
    Number(f.releases.length > 0) +
    Number(f.hideUnmonitored)
  );
}

/**
 * Sortie vue depuis certaines instances seulement (filtre « Instances », page
 * d'une instance) : elle ne garde que ces instances, et prend l'état et la
 * fiche de la plus avancée d'entre elles ; `null` si aucune ne la suit. Liste
 * vide : la sortie telle quelle.
 */
export function forInstances(ev: CalendarEvent, slugs: readonly string[]): CalendarEvent | null {
  if (slugs.length === 0) return ev;
  const kept = ev.instances.filter((i) => slugs.includes(i.slug));
  const [first] = kept;
  if (first === undefined) return null;
  // L'instance retenue par le serveur est la plus avancée de toutes.
  if (slugs.includes(ev.instanceSlug)) return { ...ev, instances: kept };
  let best = first;
  for (const i of kept) {
    if (calendarStatusRank(i.downloadStatus) > calendarStatusRank(best.downloadStatus)) best = i;
  }
  return {
    ...ev,
    instanceSlug: best.slug,
    instanceName: best.name,
    id: best.id,
    downloadStatus: best.downloadStatus,
    hasFile: best.downloadStatus === 'downloaded',
    monitored: best.downloadStatus !== 'unmonitored',
    instances: kept,
  };
}

/** Sorties retenues par les filtres, vues depuis les instances choisies. */
export function filterEvents(
  events: readonly CalendarEvent[],
  f: CalendarFilters,
): CalendarEvent[] {
  return events.flatMap((ev) => {
    const view = forInstances(ev, f.instances);
    return view !== null && matchEvent(view, f) ? [view] : [];
  });
}

export function matchEvent(ev: CalendarEvent, f: CalendarFilters): boolean {
  if (f.kind !== 'all' && ev.type !== f.kind) return false;
  // Le statut « Non suivi » coché explicitement l'emporte sur « Masquer les non suivis ».
  if (
    f.hideUnmonitored &&
    ev.downloadStatus === 'unmonitored' &&
    !f.statuses.includes('unmonitored')
  )
    return false;
  if (f.statuses.length > 0 && !f.statuses.includes(ev.downloadStatus)) return false;
  if (f.instances.length > 0 && !ev.instances.some((i) => f.instances.includes(i.slug)))
    return false;
  if (f.releases.length > 0 && ev.type === 'film') {
    return (f.releases as string[]).includes(ev.releaseType);
  }
  return true;
}

/** Première diffusion d'une saison (hors épisodes spéciaux, saison 0). */
export const isSeasonPremiere = (ev: CalendarEvent) =>
  ev.type === 'episode' && ev.episode === 1 && (ev.season ?? 0) > 0;

/** Code d'épisode « 1x08 ». */
export const episodeCode = (ev: CalendarEvent) =>
  `${ev.season ?? 0}x${String(ev.episode ?? 0).padStart(2, '0')}`;

export interface DaySummary {
  films: number;
  episodes: number;
  albums: number;
  books: number;
  /** Tomes des suivis Audible du compte (#460). */
  audible: number;
  premiere: boolean;
}

/** Couleurs de repère des types de sortie (points, barres). */
export interface CalendarColors {
  film: string;
  episode: string;
  album: string;
  book: string;
  audible: string;
}

export function summarize(events: readonly CalendarEvent[]): DaySummary {
  let films = 0;
  let episodes = 0;
  let albums = 0;
  let books = 0;
  let audible = 0;
  let premiere = false;
  for (const ev of events) {
    if (ev.type === 'film') films += 1;
    else if (ev.type === 'album') albums += 1;
    else if (ev.type === 'book') books += 1;
    else if (ev.type === 'audible') audible += 1;
    else episodes += 1;
    premiere ||= isSeasonPremiere(ev);
  }
  return { films, episodes, albums, books, audible, premiere };
}

const timeFormatters = new Map<string, Intl.DateTimeFormat>();

/** Minutes depuis minuit d'un instant dans le fuseau d'affichage (−1 sans heure). */
export function minutesInZone(iso: string | null, timezone: string): number {
  const date = iso === null ? null : new Date(iso);
  if (date === null || Number.isNaN(date.getTime())) return -1;
  let formatter = timeFormatters.get(timezone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
      timeZone: timezone,
    });
    timeFormatters.set(timezone, formatter);
  }
  let minutes = 0;
  for (const part of formatter.formatToParts(date)) {
    if (part.type === 'hour') minutes += Number(part.value) * 60;
    if (part.type === 'minute') minutes += Number(part.value);
  }
  return minutes;
}

/** Ordre des types dans la liste d'un jour : films, albums, livres, tomes Audible, puis épisodes. */
const TYPE_ORDER: Record<CalendarEvent['type'], number> = {
  film: 0,
  album: 1,
  book: 2,
  audible: 3,
  episode: 4,
};

/**
 * Liste d'un jour : films d'abord, puis albums, livres, tomes Audible, puis épisodes par heure de diffusion
 * **affichée** (fuseau d'affichage) : le jour d'un épisode est sa date de
 * diffusion locale de Sonarr, l'instant UTC ne suit donc pas l'ordre des heures.
 */
export function sortDay(events: readonly CalendarEvent[], timezone = 'UTC'): CalendarEvent[] {
  return events
    .map((ev, i) => ({ ev, i, time: minutesInZone(ev.airDateUtc, timezone) }))
    .sort((a, b) => {
      if (a.ev.type !== b.ev.type) return TYPE_ORDER[a.ev.type] - TYPE_ORDER[b.ev.type];
      return a.time - b.time || a.i - b.i;
    })
    .map(({ ev }) => ev);
}

/** Ligne de la liste du jour : une sortie seule, ou les épisodes d'une série. */
export type DayItem =
  | { kind: 'single'; key: string; event: CalendarEvent }
  | { kind: 'group'; key: string; events: CalendarEvent[] };

/**
 * Regroupe les épisodes d'une même série (même id TheTVDB, à défaut même
 * instance et même id : les épisodes d'une série suivie par deux instances
 * peuvent avoir chacun leur instance retenue) d'une liste déjà
 * triée : le groupe prend la place de son premier épisode, ses épisodes sont
 * classés par saison et numéro. Un épisode seul reste une sortie simple.
 */
export function groupDay(sorted: readonly CalendarEvent[]): DayItem[] {
  const groups = new Map<string, CalendarEvent[]>();
  const order: (string | CalendarEvent)[] = [];
  for (const ev of sorted) {
    if (ev.type !== 'episode' || ev.id === null) {
      order.push(ev);
      continue;
    }
    const key =
      ev.tvdbId !== null ? `series-tvdb-${ev.tvdbId}` : `series-${ev.instanceSlug}-${ev.id}`;
    const list = groups.get(key);
    if (list) list.push(ev);
    else {
      groups.set(key, [ev]);
      order.push(key);
    }
  }
  return order.map((entry): DayItem => {
    if (typeof entry !== 'string') return { kind: 'single', key: eventKey(entry), event: entry };
    const events = groups.get(entry) ?? [];
    const [first] = events;
    if (events.length === 1 && first) return { kind: 'single', key: eventKey(first), event: first };
    const byNumber = [...events].sort(
      (a, b) => (a.season ?? 0) - (b.season ?? 0) || (a.episode ?? 0) - (b.episode ?? 0),
    );
    return { kind: 'group', key: entry, events: byNumber };
  });
}

/** Codes extrêmes d'un groupe : « 3x01 – 3x04 ». */
export function episodeRange(events: readonly CalendarEvent[]): string {
  const first = events[0];
  const last = events[events.length - 1];
  if (!first || !last) return '';
  return first === last ? episodeCode(first) : `${episodeCode(first)} – ${episodeCode(last)}`;
}

/** Clé stable d'un événement (liste et tests). */
export const eventKey = (ev: CalendarEvent) =>
  `${ev.type}-${ev.instanceSlug}-${ev.id}-${ev.releaseType}-${ev.season}-${ev.episode}${ev.asin ? `-${ev.asin}` : ''}`;

/** Lundi de la semaine d'un jour « AAAA-MM-JJ ». */
export function startOfWeek(day: string): string {
  const dow = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(day, -dow);
}

export interface MonthCell {
  day: string;
  inMonth: boolean;
}

/** Grille du mois (semaines complètes, lundi en tête). */
export function monthGrid(year: number, month: number): MonthCell[] {
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const start = startOfWeek(first);
  const next = new Date(Date.UTC(year, month + 1, 1)).toISOString().slice(0, 10);
  const cells: MonthCell[] = [];
  let day = start;
  while (day < next || cells.length % 7 !== 0) {
    cells.push({ day, inMonth: day.slice(0, 7) === first.slice(0, 7) });
    day = addDays(day, 1);
  }
  return cells;
}

/** Événements par jour. */
export function byDay(events: readonly CalendarEvent[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  for (const ev of events) {
    if (ev.date === null) continue;
    const list = map.get(ev.date) ?? [];
    list.push(ev);
    map.set(ev.date, list);
  }
  return map;
}

/** Libellé d'un jour dans la langue de l'interface : « Vendredi 27 novembre ». */
export function dayHeading(day: string, locale: string, short = false): string {
  const text = new Intl.DateTimeFormat(locale, {
    weekday: short ? 'short' : 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}
