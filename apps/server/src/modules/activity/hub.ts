// SPDX-License-Identifier: AGPL-3.0-or-later
// Activité fusionnée (refonte Cinéma, lot 9 Activité) : fonctions pures qui
// fusionnent les lectures des sources d'activité (Tracearr, Tautulli, Plex,
// Emby, Jellyfin), les dédoublonnent et recalculent résumé et statistiques.
//
// Règle de dédoublonnage (ticket #326, choix du 07/12/2026) : deux lectures
// sont la même si elles viennent de **sources différentes** (deux lectures
// d'une même source ne sont jamais fusionnées), portent sur le **même média**
// (film : titre ; épisode : série et code `S01E02`, ou titre de l'épisode ;
// comparaison sans casse, accents ni ponctuation), sur le **même serveur**
// quand les deux le nomment, et que leurs **plages de lecture se chevauchent**
// à `MERGE_SLACK_S` près (Plex ne date que la fin d'une lecture : son début
// est estimé par la durée du titre). Les spectateurs doivent porter le même
// nom (sans casse) ; s'ils diffèrent (nom personnalisé dans Tautulli…), la
// fusion n'a lieu que si c'est la seule lecture candidate. Une lecture en
// cours suit la même règle, sans plage horaire : avancement à
// `SESSION_PROGRESS_SLACK` points près.
//
// Champs d'une lecture fusionnée : ceux de la source la plus riche
// (`SOURCE_PRIORITY`), complétés par les suivantes.

import {
  ACTIVITY_PERIOD_DAYS,
  type ActivityPeriod,
  type ActivityServiceId,
  type ActivitySession,
  type Chart,
  type HubPlay,
  type HubSession,
  type HubStats,
  type WatchRankItem,
} from '@hubarr/shared';
import { dailyPlays, localDay, rankItem, topRanked } from '../../integrations/activity/common';

/** Sources de la plus riche à la moins riche (champs, actions). */
export const SOURCE_PRIORITY: readonly ActivityServiceId[] = [
  'tracearr',
  'tautulli',
  'plex',
  'emby',
  'jellyfin',
];
const rankOf = (service: ActivityServiceId) => SOURCE_PRIORITY.indexOf(service);

/** Tolérance du chevauchement de deux plages de lecture (secondes). */
export const MERGE_SLACK_S = 10 * 60;
/** Écart d'avancement toléré entre deux lectures en cours (points de pourcentage). */
export const SESSION_PROGRESS_SLACK = 10;

/** Type de serveur média vu par une source. */
export type ServerKind = 'plex' | 'emby' | 'jellyfin';

/** Lecture lue d'une source, avant fusion. */
export type SourcePlay = Omit<HubPlay, 'id' | 'sources' | 'serverKey'> & {
  source: ActivityServiceId;
  serverKind: ServerKind | null;
  /** Début estimé (Plex) : un autre début connu le remplace. */
  estimatedStart?: boolean;
};

/** Lecture en cours d'une source, avec le serveur qu'elle désigne. */
export interface SourceSession {
  source: ActivityServiceId;
  session: ActivitySession;
  serverName: string | null;
  serverKind: ServerKind | null;
}

/** Clé d'un serveur : son nom en minuscules, `null` s'il est inconnu. */
export function serverKeyOf(name: string | null | undefined): string | null {
  const key = (name ?? '').trim().toLowerCase();
  return key === '' ? null : key;
}

/** Texte comparable : sans casse, accents ni ponctuation. */
export function normText(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

const CODE = /S(\d{1,3})E(\d{1,4})/i;

/** `S1E2` → `S01E02`, `null` sans code. */
function codeOf(value: string | null | undefined): string | null {
  const match = CODE.exec(value ?? '');
  if (match?.[1] === undefined || match[2] === undefined) return null;
  return `S${match[1].padStart(2, '0')}E${match[2].padStart(2, '0')}`;
}

/** Identité d'un média : type, titre ou série et épisode. */
export function mediaKey(media: {
  mediaType: string | null;
  title: string | null;
  showTitle: string | null;
  episodeCode: string | null;
}): string {
  if (media.mediaType === 'episode' || media.showTitle !== null) {
    const show = normText(media.showTitle);
    const code = codeOf(media.episodeCode) ?? codeOf(media.title);
    return `e:${show}:${code ?? normText(media.title)}`;
  }
  return `${media.mediaType === 'movie' ? 'm' : (media.mediaType ?? 'x')}:${normText(media.title)}`;
}

/**
 * Média d'une lecture en cours. Les titres diffèrent selon la source :
 * Tracearr « Série — S01E02 · Épisode », Tautulli « Série - Épisode » avec
 * `grandparentTitle` et `episodeCode`, Plex et Emby le titre de l'épisode.
 */
export function sessionMedia(session: ActivitySession): {
  mediaType: string | null;
  title: string | null;
  showTitle: string | null;
  episodeCode: string | null;
} {
  const title = session.title;
  if (session.mediaType === 'episode' && session.grandparentTitle === null && title !== null) {
    const [show, ...rest] = title.split(' — ');
    const tail = rest.join(' — ');
    if (show !== undefined && tail !== '') {
      const code = codeOf(tail);
      const episode = tail
        .replace(CODE, '')
        .replace(/^\s*·\s*/, '')
        .trim();
      return {
        mediaType: 'episode',
        title: episode === '' ? null : episode,
        showTitle: show,
        episodeCode: code,
      };
    }
  }
  return {
    mediaType: session.mediaType,
    title,
    showTitle: session.grandparentTitle,
    episodeCode: session.episodeCode,
  };
}

const userOf = (name: string | null | undefined) => normText(name);

/** Deux serveurs compatibles : même nom, ou l'un des deux inconnu. */
const sameServer = (a: string | null, b: string | null) => a === null || b === null || a === b;

/** Premier champ non vide, dans l'ordre des sources. */
function pick<T, K extends keyof T>(items: readonly T[], key: K): T[K] | null {
  for (const item of items) {
    const value = item[key];
    if (value !== null && value !== undefined && value !== '') return value;
  }
  return null;
}

/** Empreinte courte et stable (FNV-1a 32 bits). */
export function fingerprint(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

/**
 * Choix du groupe : même spectateur d'abord (le plus proche selon `distance`),
 * sinon le seul candidat.
 */
function choose<G>(
  candidates: G[],
  sameUser: (group: G) => boolean,
  distance: (group: G) => number,
): G | null {
  const mine = candidates.filter(sameUser).sort((a, b) => distance(a) - distance(b));
  if (mine[0] !== undefined) return mine[0];
  return candidates.length === 1 ? (candidates[0] ?? null) : null;
}

// ── Historique ───────────────────────────────────────────────────────────────

interface PlayGroup {
  key: string;
  server: string | null;
  start: number;
  end: number;
  plays: SourcePlay[];
}

const endOf = (play: SourcePlay) =>
  play.stoppedAt ?? play.startedAt + Math.max(0, Math.round(play.watchedMs / 1000));

/** Lectures fusionnées et dédoublonnées, la plus récente d'abord. */
export function mergePlays(plays: readonly SourcePlay[]): HubPlay[] {
  const byMedia = new Map<string, PlayGroup[]>();
  const groups: PlayGroup[] = [];
  const sorted = [...plays].sort(
    (a, b) => a.startedAt - b.startedAt || rankOf(a.source) - rankOf(b.source),
  );
  for (const play of sorted) {
    const key = mediaKey(play);
    const server = serverKeyOf(play.serverName);
    const start = play.startedAt;
    const end = endOf(play);
    const list = byMedia.get(key) ?? [];
    const candidates = list.filter(
      (group) =>
        !group.plays.some((other) => other.source === play.source) &&
        sameServer(group.server, server) &&
        start <= group.end + MERGE_SLACK_S &&
        group.start <= end + MERGE_SLACK_S,
    );
    const user = userOf(play.userName);
    const found = choose(
      candidates,
      (group) => user !== '' && group.plays.some((other) => userOf(other.userName) === user),
      (group) => Math.abs(group.start - start),
    );
    if (found === null) {
      const group = { key, server, start, end, plays: [play] };
      list.push(group);
      byMedia.set(key, list);
      groups.push(group);
    } else {
      found.plays.push(play);
      found.server ??= server;
      found.start = Math.min(found.start, start);
      found.end = Math.max(found.end, end);
    }
  }
  return uniqueIds(groups.map(toHubPlay)).sort(
    (a, b) => b.startedAt - a.startedAt || (a.id < b.id ? -1 : 1),
  );
}

/**
 * Identifiants distincts : deux lectures d'une même source au même début, du
 * même spectateur et sur le même titre (jamais fusionnées) reçoivent un
 * suffixe, pour rester des clés de liste et des curseurs uniques.
 */
function uniqueIds(plays: HubPlay[]): HubPlay[] {
  const seen = new Map<string, number>();
  return plays.map((play) => {
    const count = seen.get(play.id) ?? 0;
    seen.set(play.id, count + 1);
    return count === 0 ? play : { ...play, id: `${play.id}-${String(count + 1)}` };
  });
}

function toHubPlay(group: PlayGroup): HubPlay {
  const plays = [...group.plays].sort((a, b) => rankOf(a.source) - rankOf(b.source));
  const primary = plays[0];
  if (primary === undefined) throw new Error('groupe vide');
  // Début réel d'abord : celui d'une source qui l'estime passe après.
  const timed = [...plays.filter((p) => p.estimatedStart !== true), ...plays];
  const started = timed[0]?.startedAt ?? primary.startedAt;
  const rated = plays.find((play) => play.ratingKey !== null);
  const watched = plays.find((play) => play.watchedMs > 0 && play.estimatedStart !== true);
  const user = pick(plays, 'userName');
  return {
    id: `${primary.source}-${String(started)}-${fingerprint(`${group.key}|${userOf(user)}`)}`,
    sources: plays.map((play) => play.source).filter((s, i, all) => all.indexOf(s) === i),
    serverKey: group.server,
    serverName: pick(plays, 'serverName'),
    mediaType: pick(plays, 'mediaType'),
    title: pick(plays, 'title'),
    showTitle: pick(plays, 'showTitle'),
    episodeCode: pick(plays, 'episodeCode'),
    year: pick(plays, 'year'),
    poster: pick(plays, 'poster'),
    quickLook: pick(plays, 'quickLook'),
    ratingKey: rated?.ratingKey ?? null,
    ratingSource: rated?.ratingSource ?? null,
    userName: user,
    userKey: pick(plays, 'userKey'),
    startedAt: started,
    stoppedAt:
      pick(
        plays.filter((p) => p.estimatedStart !== true),
        'stoppedAt',
      ) ?? pick(plays, 'stoppedAt'),
    watchedMs: (watched ?? primary).watchedMs,
    totalDurationMs: pick(plays, 'totalDurationMs'),
    percentComplete: pick(plays, 'percentComplete'),
    platform: pick(plays, 'platform'),
    product: pick(plays, 'product'),
    player: pick(plays, 'player'),
    device: pick(plays, 'device'),
    quality: pick(plays, 'quality'),
    transcodeDecision: pick(plays, 'transcodeDecision'),
    videoDecision: pick(plays, 'videoDecision'),
    audioDecision: pick(plays, 'audioDecision'),
    bitrateKbps: pick(plays, 'bitrateKbps'),
    watched: pick(plays, 'watched'),
  };
}

// ── Lectures en cours ────────────────────────────────────────────────────────

interface SessionGroup {
  key: string;
  server: string | null;
  progress: number;
  entries: SourceSession[];
}

/** Lectures en cours fusionnées, dans l'ordre de la source la plus riche. */
export function mergeSessions(entries: readonly SourceSession[]): HubSession[] {
  const groups: SessionGroup[] = [];
  const sorted = [...entries].sort((a, b) => rankOf(a.source) - rankOf(b.source));
  for (const entry of sorted) {
    const key = mediaKey(sessionMedia(entry.session));
    const server = serverKeyOf(entry.serverName ?? entry.session.serverName);
    const progress = entry.session.progressPercent;
    const candidates = groups.filter(
      (group) =>
        group.key === key &&
        !group.entries.some((other) => other.source === entry.source) &&
        sameServer(group.server, server) &&
        (progress <= 0 ||
          group.progress <= 0 ||
          Math.abs(group.progress - progress) <= SESSION_PROGRESS_SLACK),
    );
    const user = userOf(entry.session.userDisplayName);
    const found = choose(
      candidates,
      (group) =>
        user !== '' && group.entries.some((o) => userOf(o.session.userDisplayName) === user),
      (group) => Math.abs(group.progress - progress),
    );
    if (found === null) groups.push({ key, server, progress, entries: [entry] });
    else {
      found.entries.push(entry);
      found.server ??= server;
    }
  }
  return groups.map(toHubSession);
}

function toHubSession(group: SessionGroup): HubSession {
  const entries = group.entries;
  const sessions = entries.map((entry) => entry.session);
  const primary = sessions[0];
  if (primary === undefined) throw new Error('groupe vide');
  const filled = Object.fromEntries(
    (Object.keys(primary) as (keyof ActivitySession)[]).map((field) => [
      field,
      pick(sessions, field) ?? primary[field],
    ]),
  ) as ActivitySession;
  const rated = entries.find((entry) => entry.source !== 'tracearr' && entry.session.ratingKey);
  const tracearr = entries.find((entry) => entry.source === 'tracearr');
  const serverName = pick(
    entries.map((entry) => ({ name: entry.serverName ?? entry.session.serverName })),
    'name',
  );
  const user = userOf(primary.userDisplayName);
  return {
    ...filled,
    // Débit : la plus forte valeur vue (Tracearr ne donne pas toujours le flux).
    bandwidthKbps: Math.max(...sessions.map((s) => s.bandwidthKbps)),
    serverName,
    id: `${entries[0]?.source ?? 'x'}-${fingerprint(`${group.key}|${user}|${primary.sessionKey ?? ''}`)}`,
    sources: entries.map((entry) => entry.source),
    serverKey: group.server,
    terminateId: tracearr?.session.sessionKey ?? null,
    ratingKey: rated?.session.ratingKey ?? null,
    ratingSource: rated?.source ?? null,
  };
}

/** Compteurs des lectures en cours fusionnées, par mode de lecture. */
export function sessionCounts(sessions: readonly HubSession[]) {
  return {
    streamCount: sessions.length,
    directPlayCount: sessions.filter((s) => s.transcodeDecision === 'direct play').length,
    directStreamCount: sessions.filter((s) => s.transcodeDecision === 'copy').length,
    transcodeCount: sessions.filter((s) => s.transcodeDecision === 'transcode').length,
  };
}

// ── Résumé et statistiques ───────────────────────────────────────────────────

/** Lectures depuis `sinceUnix`. */
export const playsSince = (plays: readonly HubPlay[], sinceUnix: number) =>
  plays.filter((play) => play.startedAt >= sinceUnix);

/** Identifiant d'un spectateur : nom sans casse. */
export const viewerId = (play: Pick<HubPlay, 'userName'>) =>
  play.userName === null || userOf(play.userName) === '' ? null : `user:${userOf(play.userName)}`;

/** Classements des spectateurs, films, séries et clients ; totaux. */
export function rankPlays(plays: readonly HubPlay[]) {
  const users = new Map<string, WatchRankItem>();
  const movies = new Map<string, WatchRankItem>();
  const shows = new Map<string, WatchRankItem>();
  const clients = new Map<string, WatchRankItem>();
  const add = (
    map: Map<string, WatchRankItem>,
    id: string,
    make: () => WatchRankItem,
    ms: number,
  ) => {
    const item = map.get(id) ?? make();
    item.plays += 1;
    item.watchTimeMs += ms;
    map.set(id, item);
  };
  let watchTimeMs = 0;
  let known = 0;
  let transcoded = 0;
  const quality = { directPlay: 0, directStream: 0, transcode: 0 };
  for (const play of plays) {
    const ms = play.watchedMs;
    watchTimeMs += ms;
    if (play.transcodeDecision !== null) {
      known += 1;
      if (play.transcodeDecision === 'transcode') {
        transcoded += 1;
        quality.transcode += 1;
      } else if (play.transcodeDecision === 'copy') quality.directStream += 1;
      else quality.directPlay += 1;
    }
    const user = viewerId(play);
    if (user !== null)
      add(
        users,
        user,
        () => ({ ...rankItem(user, play.userName ?? '—', 0, 0), userKey: play.userKey }),
        ms,
      );
    if (play.mediaType === 'movie' && play.title !== null) {
      const title = play.title;
      const id = `movie:${normText(title)}`;
      add(movies, id, () => ({ ...rankItem(id, title, 0, 0), poster: play.poster }), ms);
    }
    if (play.showTitle !== null) {
      const show = play.showTitle;
      const id = `show:${normText(show)}`;
      add(shows, id, () => ({ ...rankItem(id, show, 0, 0), poster: play.poster }), ms);
    }
    const client = play.platform ?? play.product;
    if (client !== null)
      add(clients, `client:${client}`, () => rankItem(`client:${client}`, client, 0, 0), ms);
  }
  return {
    users,
    movies,
    shows,
    clients,
    watchTimeMs,
    quality,
    transcodePercent: known === 0 ? null : Math.round((transcoded / known) * 100),
  };
}

/** Totaux d'aujourd'hui (fuseau du serveur). */
export function todayTotals(plays: readonly HubPlay[], nowUnix: number) {
  const today = localDay(nowUnix);
  const rows = plays.filter((play) => localDay(play.startedAt) === today);
  return {
    plays: rows.length,
    watchTimeMs: rows.reduce((sum, play) => sum + play.watchedMs, 0),
    viewers: new Set(rows.map(viewerId).filter((id) => id !== null)).size,
  };
}

/** Lectures et spectateurs des 30 derniers jours. */
export function monthTotals(plays: readonly HubPlay[], nowUnix: number) {
  const rows = playsSince(plays, nowUnix - ACTIVITY_PERIOD_DAYS.month * 86_400);
  return {
    plays: rows.length,
    viewers: new Set(rows.map(viewerId).filter((id) => id !== null)).size,
  };
}

/** Résumé du visionnage de la période (forme `WatchSummary`). */
export function hubWatchSummary(
  plays: readonly HubPlay[],
  period: ActivityPeriod,
  truncated: boolean,
  nowUnix: number,
) {
  const days = ACTIVITY_PERIOD_DAYS[period];
  const rows = playsSince(plays, nowUnix - days * 86_400);
  const ranked = rankPlays(rows);
  return {
    range: days,
    available: true,
    totals: {
      plays: rows.length,
      watchTimeMs: ranked.watchTimeMs,
      viewers: ranked.users.size,
      transcodePercent: ranked.transcodePercent,
    },
    topUsers: topRanked(ranked.users.values()),
    topMovies: topRanked(ranked.movies.values()),
    topShows: topRanked(ranked.shows.values()),
    topClients: topRanked(ranked.clients.values()),
    daily: dailyPlays(
      plays.map((play) => play.startedAt),
      nowUnix * 1000,
    ),
    truncated,
  };
}

/** Catégorie d'un jour : la date, ou le début de sa semaine glissante (année). */
function bucketsOf(period: ActivityPeriod, nowUnix: number): { days: string[]; step: number } {
  const step = period === 'year' ? 7 : 1;
  const count = Math.ceil(ACTIVITY_PERIOD_DAYS[period] / step);
  const days: string[] = [];
  for (let i = count - 1; i >= 0; i--)
    days.push(localDay(nowUnix - (i * step + step - 1) * 86_400));
  return { days, step };
}

const SPLIT = ['movies', 'episodes', 'other'] as const;
const splitOf = (play: HubPlay): (typeof SPLIT)[number] =>
  play.mediaType === 'movie' ? 'movies' : play.mediaType === 'episode' ? 'episodes' : 'other';

/** Graphique films / épisodes (autres si présents) sur des catégories fixes. */
function splitChart(
  categories: string[],
  plays: readonly HubPlay[],
  categoryOf: (play: HubPlay) => number | undefined,
): Chart {
  const data = Object.fromEntries(SPLIT.map((name) => [name, categories.map(() => 0)])) as Record<
    (typeof SPLIT)[number],
    number[]
  >;
  for (const play of plays) {
    const i = categoryOf(play);
    if (i === undefined) continue;
    const serie = data[splitOf(play)];
    serie[i] = (serie[i] ?? 0) + 1;
  }
  return {
    categories,
    series: SPLIT.filter((name) => name !== 'other' || data.other.some((n) => n > 0)).map(
      (name) => ({ name, data: data[name] }),
    ),
  };
}

/** Pic de lectures simultanées parmi `plays` (balayage des plages). */
export function peakConcurrent(plays: readonly HubPlay[]): number {
  const events: [number, number][] = [];
  for (const play of plays) {
    const end = play.stoppedAt ?? play.startedAt + Math.round(play.watchedMs / 1000);
    events.push([play.startedAt, 1], [Math.max(end, play.startedAt + 1), -1]);
  }
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let current = 0;
  let peak = 0;
  for (const [, delta] of events) {
    current += delta;
    peak = Math.max(peak, current);
  }
  return peak;
}

const BAR_LIMIT = 10;

/** Statistiques de la période, d'un spectateur (`user` : `viewerId`) ou de tous. */
export function hubStats(
  plays: readonly HubPlay[],
  period: ActivityPeriod,
  user: string | undefined,
  truncated: boolean,
  nowUnix: number,
): Omit<HubStats, 'sources'> {
  const period_ = playsSince(plays, nowUnix - ACTIVITY_PERIOD_DAYS[period] * 86_400);
  const users = new Map<string, string>();
  for (const play of period_) {
    const id = viewerId(play);
    if (id !== null && !users.has(id)) users.set(id, play.userName ?? '—');
  }
  const rows = user === undefined ? period_ : period_.filter((play) => viewerId(play) === user);
  const ranked = rankPlays(rows);

  const { days, step } = bucketsOf(period, nowUnix);
  const dayIndex = new Map<string, number>();
  days.forEach((first, i) => {
    // Chaque jour du seau pointe vers lui (seau d'une semaine pour l'année).
    const base = new Date(`${first}T12:00:00`);
    for (let d = 0; d < step; d++) {
      const date = new Date(base.getTime() + d * 86_400_000);
      dayIndex.set(localDay(Math.floor(date.getTime() / 1000)), i);
    }
  });
  const bucketOf = (play: HubPlay) => dayIndex.get(localDay(play.startedAt));
  const daily = splitChart(days, rows, bucketOf);
  const perBucket = days.map((_, i) =>
    daily.series.reduce((sum, serie) => sum + (serie.data[i] ?? 0), 0),
  );
  let busiestDay: HubStats['busiestDay'] = null;
  if (step === 1) {
    days.forEach((date, i) => {
      const count = perBucket[i] ?? 0;
      if (count > 0 && (busiestDay === null || count > busiestDay.plays))
        busiestDay = { date, plays: count };
    });
  }
  const grouped = days.map(() => [] as HubPlay[]);
  for (const play of rows) {
    const i = bucketOf(play);
    if (i !== undefined) grouped[i]?.push(play);
  }
  const peaks = grouped.map(peakConcurrent);

  const bars = (items: Iterable<WatchRankItem>): Chart => {
    const top = [...items]
      .sort((a, b) => b.plays - a.plays || a.label.localeCompare(b.label))
      .slice(0, BAR_LIMIT);
    return {
      categories: top.map((item) => item.label),
      series: [{ name: 'plays', data: top.map((item) => item.plays) }],
    };
  };
  return {
    period,
    available: true,
    truncated,
    users: [...users]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    totals: {
      plays: rows.length,
      watchTimeMs: ranked.watchTimeMs,
      viewers: ranked.users.size,
      transcodePercent: ranked.transcodePercent,
      peakConcurrent: Math.max(0, ...peaks),
    },
    topUsers: topRanked(ranked.users.values()),
    topMovies: topRanked(ranked.movies.values()),
    topShows: topRanked(ranked.shows.values()),
    topClients: topRanked(ranked.clients.values()),
    busiestDay,
    quality: ranked.quality,
    daily,
    weekdays: splitChart(['1', '2', '3', '4', '5', '6', '7'], rows, (play) => {
      return (new Date(play.startedAt * 1000).getDay() + 6) % 7;
    }),
    hours: splitChart(
      Array.from({ length: 24 }, (_, hour) => String(hour)),
      rows,
      (play) => new Date(play.startedAt * 1000).getHours(),
    ),
    concurrent: { categories: days, series: [{ name: 'peak', data: peaks }] },
    platforms: bars(ranked.clients.values()),
    byUser: bars(ranked.users.values()),
  };
}

/** Statistiques vides (aucune source n'a répondu). */
export function emptyHubStats(period: ActivityPeriod): Omit<HubStats, 'sources'> {
  const empty: Chart = { categories: [], series: [] };
  return {
    period,
    available: false,
    truncated: false,
    users: [],
    totals: { plays: 0, watchTimeMs: 0, viewers: 0, transcodePercent: null, peakConcurrent: 0 },
    topUsers: [],
    topMovies: [],
    topShows: [],
    topClients: [],
    busiestDay: null,
    quality: { directPlay: 0, directStream: 0, transcode: 0 },
    daily: empty,
    weekdays: empty,
    hours: empty,
    concurrent: empty,
    platforms: empty,
    byUser: empty,
  };
}
