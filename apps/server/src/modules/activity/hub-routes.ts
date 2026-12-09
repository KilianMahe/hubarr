// SPDX-License-Identifier: AGPL-3.0-or-later
// Routes de la page « Activité » unique (lot 9 Activité), sous `/api/activite`
// (chemin de la page) : sources et serveurs, lectures en cours, résumé,
// statistiques et historique **fusionnés**. Politique `user` : chaque route
// ne lit que les sources que le compte peut lire (`readableSources`), y
// compris dans les agrégats ; un compte sans aucune source reçoit des formes
// vides. Filtre par serveur (`server`, clé de `servers`).

import {
  ACTIVITY_HISTORY_PAGE_SIZE,
  activityHistoryQuerySchema,
  activityHubPeriodQuerySchema,
  activityHubQuerySchema,
  activityHubSchema,
  activityStatsQuerySchema,
  hubHistorySchema,
  hubNowSchema,
  hubStatsSchema,
  hubSummarySchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { emptyWatchSummary } from '../../integrations/activity/common';
import { TracearrClient } from '../../integrations/activity/tracearr';
import type { ZodTypeProvider } from '../../http/zod';
import {
  emptyHubStats,
  hubStats,
  hubWatchSummary,
  mergeSessions,
  monthTotals,
  sessionCounts,
  todayTotals,
} from './hub';
import {
  HUB_SCAN_TTL_MS,
  hubServers,
  hubSessions,
  mergedHistory,
  onServer,
  readableSources,
} from './hub-sources';
import { httpFor } from './routes';

/** Lectures récentes du résumé. */
const RECENT_PLAYS = 5;

export const activityHubRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const config = { access: 'user' as const };
  const nowUnix = () => Math.floor(Date.now() / 1000);

  app.get(
    '/api/activite',
    { config, schema: { response: { 200: activityHubSchema } } },
    async (request) => {
      const sources = readableSources(instance, request);
      return { sources, servers: await hubServers(instance, sources) };
    },
  );

  app.get(
    '/api/activite/en-cours',
    { config, schema: { querystring: activityHubQuerySchema, response: { 200: hubNowSchema } } },
    async (request) => {
      const sources = readableSources(instance, request);
      const now = await hubSessions(instance, sources);
      const sessions = onServer(mergeSessions(now.sessions), request.query.server);
      return {
        sources: now.states,
        ...sessionCounts(sessions),
        bandwidthKbps: request.query.server === undefined ? now.bandwidth : null,
        sessions,
      };
    },
  );

  app.get(
    '/api/activite/resume',
    {
      config,
      schema: { querystring: activityHubPeriodQuerySchema, response: { 200: hubSummarySchema } },
    },
    async (request) => {
      const { period, server } = request.query;
      const sources = readableSources(instance, request);
      const [history, alerts] = await Promise.all([
        mergedHistory(instance, sources),
        sources.includes('tracearr')
          ? instance.live.shared('activity.hub.alerts', HUB_SCAN_TTL_MS, async () => {
              const stats = await new TracearrClient(
                httpFor(instance, 'tracearr'),
                instance.cache.store,
              ).stats();
              return stats.violations7d;
            })
          : Promise.resolve(null),
      ]);
      const plays = onServer(history.plays, server);
      const now = nowUnix();
      const summary = history.available
        ? hubWatchSummary(plays, period, history.truncated, now)
        : emptyWatchSummary(0);
      return {
        ...summary,
        period,
        sources: history.states,
        today: todayTotals(plays, now),
        month: monthTotals(plays, now),
        alerts7d: alerts,
        recent: plays.slice(0, RECENT_PLAYS),
      };
    },
  );

  app.get(
    '/api/activite/statistiques',
    {
      config,
      schema: { querystring: activityStatsQuerySchema, response: { 200: hubStatsSchema } },
    },
    async (request) => {
      const { period, server, user } = request.query;
      const history = await mergedHistory(instance, readableSources(instance, request));
      const stats = history.available
        ? hubStats(onServer(history.plays, server), period, user, history.truncated, nowUnix())
        : emptyHubStats(period);
      return { ...stats, sources: history.states };
    },
  );

  app.get(
    '/api/activite/historique',
    {
      config,
      schema: { querystring: activityHistoryQuerySchema, response: { 200: hubHistorySchema } },
    },
    async (request) => {
      const { cursor, server } = request.query;
      const history = await mergedHistory(instance, readableSources(instance, request));
      const plays = onServer(history.plays, server);
      const end = cursor + ACTIVITY_HISTORY_PAGE_SIZE;
      return {
        sources: history.states,
        rows: plays.slice(cursor, end),
        nextCursor: end < plays.length ? end : null,
        truncated: history.truncated,
      };
    },
  );
};
