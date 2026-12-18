// SPDX-License-Identifier: AGPL-3.0-or-later
// Lecture des sources de l'activité fusionnée (lot 9 Activité) : sources que
// le compte peut lire, noms des serveurs, lectures en cours et historiques
// (365 jours), ramenés aux formes de `hub.ts`. Les historiques sont gardés en
// base et relus par petits bouts (#336, `history-store.ts`). Emby et Jellyfin
// n'ont pas d'historique sans greffon : seulement leurs lectures en cours.

import {
  ACTIVITY_SERVICES,
  type ActivityServer,
  type ActivityServiceId,
  type ActivitySourceState,
  type HubNow,
  type HubPlay,
} from '@hubarr/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { plexPoster, PlexClient } from '../../integrations/activity/plex';
import { TautulliClient, type TautulliPlay } from '../../integrations/activity/tautulli';
import { TracearrClient } from '../../integrations/activity/tracearr';
import type { TracearrStoredRow } from './history-store';
import { canAccess } from '../../plugins/access';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import {
  mergePlays,
  mergeSessions,
  serverKeyOf,
  sessionCounts,
  type ServerKind,
  type SourcePlay,
  type SourceSession,
} from './hub';
import { plexHistoryScan } from './plex-history';
import { embyFamilyClient, httpFor, sharedActivity } from './routes';

/** Fraîcheur des noms de serveur et des alertes. */
export const HUB_SCAN_TTL_MS = 10 * 60_000;
/** Fraîcheur de l'historique fusionné d'un ensemble de sources. */
export const HUB_MERGED_TTL_MS = 60_000;

/** Type du serveur que suit chaque source ; Tracearr en suit plusieurs. */
const KIND: Record<ActivityServiceId, ServerKind | null> = {
  tracearr: null,
  tautulli: 'plex',
  plex: 'plex',
  emby: 'emby',
  jellyfin: 'jellyfin',
};

/** Sources activées, configurées et lisibles par le compte, dans l'ordre de `ACTIVITY_SERVICES`. */
export function readableSources(
  app: FastifyInstance,
  request: FastifyRequest,
): ActivityServiceId[] {
  return ACTIVITY_SERVICES.filter((service) => {
    const config = readServiceConfig(app.db, service);
    return (
      config.enabled &&
      hasRequiredFields(service, config) &&
      canAccess(request, service, null, 'read')
    );
  });
}

/** Nom du serveur suivi par une source (Tautulli, Plex, Emby, Jellyfin), gardé 10 min. */
export async function serverNameOf(
  app: FastifyInstance,
  service: Exclude<ActivityServiceId, 'tracearr'>,
): Promise<string | null> {
  const key = `activity.hub.server.${service}`;
  const name = await app.live.shared(key, HUB_SCAN_TTL_MS, () => {
    if (service === 'tautulli') return new TautulliClient(httpFor(app, service)).serverName();
    if (service === 'plex') return new PlexClient(httpFor(app, service)).serverName();
    return embyFamilyClient(app, service).serverName();
  });
  if (name === null) app.live.invalidate(key);
  return name;
}

/** Serveurs que voit Tracearr (liste de ses utilisateurs), gardés 10 min. */
async function tracearrServers(app: FastifyInstance): Promise<string[]> {
  const key = 'activity.hub.server.tracearr';
  const names = await app.live.shared(key, HUB_SCAN_TTL_MS, async () => {
    const users = await new TracearrClient(httpFor(app, 'tracearr'), app.cache.store).users();
    return [...new Set(users.flatMap((user) => user.serverName ?? []))];
  });
  if (names.length === 0) app.live.invalidate(key);
  return names;
}

/** Serveurs connus des sources, sans doublon ; le type vient d'une source qui le connaît. */
export async function hubServers(
  app: FastifyInstance,
  sources: readonly ActivityServiceId[],
): Promise<ActivityServer[]> {
  const found = new Map<string, ActivityServer>();
  const add = (name: string | null, kind: ServerKind | null) => {
    const key = serverKeyOf(name);
    if (key === null || name === null) return;
    const current = found.get(key);
    if (current === undefined) found.set(key, { key, name: name.trim(), kind });
    else current.kind ??= kind;
  };
  await Promise.all(
    sources.map(async (service) => {
      if (service === 'tracearr') {
        for (const name of await tracearrServers(app)) add(name, null);
      } else add(await serverNameOf(app, service), KIND[service]);
    }),
  );
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Lectures en cours de chaque source (activité partagée), avec le serveur qu'elles désignent. */
export async function hubSessions(
  app: FastifyInstance,
  sources: readonly ActivityServiceId[],
): Promise<{ states: ActivitySourceState[]; sessions: SourceSession[]; bandwidth: number | null }> {
  const results = await Promise.all(
    sources.map(async (service) => {
      const [activity, serverName] = await Promise.all([
        sharedActivity(app, service),
        service === 'tracearr' ? Promise.resolve(null) : serverNameOf(app, service),
      ]);
      return { service, activity, serverName };
    }),
  );
  let bandwidth: number | null = null;
  const sessions: SourceSession[] = [];
  for (const { service, activity, serverName } of results) {
    if (!activity.connected) continue;
    if (activity.bandwidth !== null)
      bandwidth = Math.max(bandwidth ?? 0, activity.bandwidth.totalKbps);
    for (const session of activity.sessions) {
      sessions.push({
        source: service,
        session,
        serverName: session.serverName ?? serverName,
        serverKind: KIND[service],
      });
    }
  }
  return {
    states: results.map(({ service, activity }) => ({
      service,
      available: activity.connected,
    })),
    sessions,
    bandwidth,
  };
}

/**
 * Lectures en cours fusionnées et dédoublonnées des sources, sur un serveur
 * (`key`) ou tous : onglet « En cours » de la page Activité et widget
 * « Activité média en cours » de l'accueil (#603). La bande passante n'est
 * donnée que pour tous les serveurs.
 */
export async function hubNow(
  app: FastifyInstance,
  sources: readonly ActivityServiceId[],
  server?: string,
): Promise<HubNow> {
  const now = await hubSessions(app, sources);
  const sessions = onServer(mergeSessions(now.sessions), server);
  return {
    sources: now.states,
    ...sessionCounts(sessions),
    bandwidthKbps: server === undefined ? now.bandwidth : null,
    sessions,
  };
}

// ── Historiques ──────────────────────────────────────────────────────────────

interface SourceScan {
  plays: SourcePlay[];
  truncated: boolean;
}

/** Épisode Tracearr : « Série — S01E02 · Titre » ramené à la série, au code et au titre. */
export function splitTracearrTitle(
  title: string | null,
  showTitle: string | null,
): { title: string | null; episodeCode: string | null } {
  if (title === null || showTitle === null || !title.startsWith(`${showTitle} — `))
    return { title, episodeCode: null };
  const tail = title.slice(showTitle.length + 3);
  const code = /^(S\d{2,3}E\d{2,4})/.exec(tail)?.[1] ?? null;
  const rest = (code === null ? tail : tail.slice(code.length)).replace(/^\s*·\s*/, '').trim();
  return { title: rest === '' ? null : rest, episodeCode: code };
}

/** Lecture Tracearr gardée, ramenée à la forme de `hub.ts`. */
function tracearrSourcePlay(row: TracearrStoredRow): SourcePlay {
  const split =
    row.mediaType === 'episode'
      ? splitTracearrTitle(row.title, row.showTitle)
      : { title: row.title, episodeCode: null };
  return {
    source: 'tracearr',
    serverKind: null,
    serverName: row.serverName,
    mediaType: row.mediaType,
    title: split.title,
    showTitle: row.showTitle,
    episodeCode: split.episodeCode,
    year: row.year,
    poster: row.poster,
    quickLook: row.quickLook,
    ratingKey: null,
    ratingSource: null,
    userName: row.userDisplayName,
    userKey: row.userKey,
    startedAt: row.watchedAt,
    stoppedAt: row.stoppedAt ?? null,
    watchedMs: row.durationMs,
    totalDurationMs: row.totalDurationMs ?? null,
    percentComplete: row.percentComplete,
    platform: row.platform,
    product: row.product ?? null,
    player: row.player ?? null,
    device: row.device ?? null,
    quality: row.quality ?? null,
    transcodeDecision: row.transcodeDecision ?? null,
    videoDecision: row.videoDecision ?? null,
    audioDecision: row.audioDecision ?? null,
    bitrateKbps: row.bitrateKbps ?? null,
    watched: row.watched,
  };
}

async function tracearrScan(app: FastifyInstance): Promise<SourceScan | null> {
  const history = await app.activityHistory.read('tracearr');
  if (history === null) return null;
  return { truncated: history.truncated, plays: history.rows.map(tracearrSourcePlay) };
}

export function tautulliSourcePlay(play: TautulliPlay, serverName: string | null): SourcePlay {
  return {
    source: 'tautulli',
    serverKind: 'plex',
    serverName,
    mediaType: play.mediaType,
    title: play.title,
    showTitle: play.showTitle,
    episodeCode: play.episodeCode,
    year: play.year,
    poster: play.poster,
    quickLook: null,
    ratingKey: play.ratingKey,
    ratingSource: play.ratingKey === null ? null : 'tautulli',
    userName: play.userName,
    userKey: null,
    startedAt: play.startedAt,
    stoppedAt: play.stoppedAt,
    watchedMs: play.watchedMs,
    totalDurationMs: null,
    percentComplete: play.percentComplete,
    platform: play.platform,
    product: play.product,
    player: play.player,
    device: null,
    quality: null,
    transcodeDecision: play.transcodeDecision,
    videoDecision: null,
    audioDecision: null,
    bitrateKbps: null,
    watched: null,
  };
}

async function tautulliScan(app: FastifyInstance): Promise<SourceScan | null> {
  const [history, serverName] = await Promise.all([
    app.activityHistory.read('tautulli'),
    serverNameOf(app, 'tautulli'),
  ]);
  if (history === null) return null;
  return {
    truncated: history.truncated,
    plays: history.rows.map((play) => tautulliSourcePlay(play, serverName)),
  };
}

async function plexScan(app: FastifyInstance): Promise<SourceScan | null> {
  const [scan, serverName] = await Promise.all([plexHistoryScan(app), serverNameOf(app, 'plex')]);
  if (scan === null) return null;
  return {
    truncated: scan.truncated,
    plays: scan.rows.map((row): SourcePlay => {
      // Plex date la fin de la lecture : le début est estimé par la durée du titre.
      const duration = row.ratingKey === null ? 0 : (scan.durations.get(row.ratingKey) ?? 0);
      return {
        source: 'plex',
        serverKind: 'plex',
        serverName,
        estimatedStart: true,
        mediaType: row.mediaType,
        title: row.title,
        showTitle: row.seriesName,
        episodeCode: row.episodeCode,
        year: null,
        poster: plexPoster(row.seriesKey ?? row.ratingKey),
        quickLook: null,
        ratingKey: row.ratingKey,
        ratingSource: row.ratingKey === null ? null : 'plex',
        userName: scan.names.get(row.accountId) ?? null,
        userKey: null,
        startedAt: row.viewedAt - Math.round(duration / 1000),
        stoppedAt: row.viewedAt,
        watchedMs: duration,
        totalDurationMs: duration > 0 ? duration : null,
        percentComplete: null,
        platform: null,
        product: null,
        player: null,
        device: null,
        quality: null,
        transcodeDecision: null,
        videoDecision: null,
        audioDecision: null,
        bitrateKbps: null,
        watched: true,
      };
    }),
  };
}

/** Historique d'une source, gardé en base. */
async function sourceScan(
  app: FastifyInstance,
  service: ActivityServiceId,
): Promise<SourceScan | null> {
  if (service === 'plex') return plexScan(app);
  if (service === 'tracearr') return tracearrScan(app);
  if (service === 'tautulli') return tautulliScan(app);
  return null;
}

/** Sources qui ont un historique. */
export const HISTORY_SOURCES: readonly ActivityServiceId[] = ['tracearr', 'tautulli', 'plex'];

export interface MergedHistory {
  states: ActivitySourceState[];
  plays: HubPlay[];
  truncated: boolean;
  /** Au moins une source a répondu. */
  available: boolean;
}

/**
 * Historique fusionné et dédoublonné des sources lisibles qui en ont un,
 * le plus récent d'abord ; gardé `HUB_MERGED_TTL_MS` par ensemble de sources.
 */
export async function mergedHistory(
  app: FastifyInstance,
  sources: readonly ActivityServiceId[],
): Promise<MergedHistory> {
  const wanted = sources.filter((service) => HISTORY_SOURCES.includes(service));
  const key = `activity.hub.merged.${wanted.join(',')}`;
  const merged = await app.live.shared(key, HUB_MERGED_TTL_MS, async () => {
    const scans = await Promise.all(
      wanted.map(async (service) => ({ service, scan: await sourceScan(app, service) })),
    );
    return {
      states: scans.map(({ service, scan }) => ({ service, available: scan !== null })),
      plays: mergePlays(scans.flatMap(({ scan }) => scan?.plays ?? [])),
      truncated: scans.some(({ scan }) => scan?.truncated === true),
      available: scans.some(({ scan }) => scan !== null),
    };
  });
  // Une source en panne : la prochaine lecture réessaie.
  if (merged.states.some((state) => !state.available)) app.live.invalidate(key);
  return merged;
}

/** Lectures d'un serveur (`key`), ou toutes. */
export function onServer<T extends { serverKey: string | null }>(
  rows: readonly T[],
  server: string | undefined,
): T[] {
  if (server === undefined) return [...rows];
  const key = serverKeyOf(server);
  return rows.filter((row) => row.serverKey === key);
}
