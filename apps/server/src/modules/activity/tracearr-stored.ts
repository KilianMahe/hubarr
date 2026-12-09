// SPDX-License-Identifier: AGPL-3.0-or-later
// Comparaison et résumé du visionnage de Tracearr (#338) calculés sur
// l'historique gardé en base (#336, `history-store.ts`) plutôt que sur une
// relecture complète de Tracearr. Seule la période « depuis le début », plus
// longue que la copie (365 jours), relit encore Tracearr (cache de 10 min).

import type {
  TracearrComparison,
  TracearrComparisonPeriod,
  WatchSummary,
  WatchSummaryRange,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { emptyWatchSummary } from '../../integrations/activity/common';
import {
  COMPARISON_DAYS,
  TracearrClient,
  tracearrComparison,
  tracearrSummary,
} from '../../integrations/activity/tracearr';
import type { TracearrStoredRow } from './history-store';
import { httpFor } from './routes';

/** Fraîcheur des noms des utilisateurs. */
export const TRACEARR_NAMES_TTL_MS = 10 * 60_000;

const client = (app: FastifyInstance) =>
  new TracearrClient(httpFor(app, 'tracearr'), app.cache.store);

/** Noms affichés des utilisateurs, lecture partagée (une liste vide n'est pas gardée). */
async function userNames(app: FastifyInstance): Promise<Map<string, string>> {
  const key = 'tracearr.user-names';
  const names = await app.live.shared(key, TRACEARR_NAMES_TTL_MS, () => client(app).userNames());
  if (names.size === 0) app.live.invalidate(key);
  return names;
}

interface PeriodRows {
  rows: TracearrStoredRow[];
  /** Lectures gardées en tout (fenêtre de la copie). */
  stored: number;
  /** La copie s'arrête avant le début de la période. */
  truncated: boolean;
}

/** Lectures de la copie depuis `days` jours ; `null` si Tracearr n'a jamais pu être lu. */
async function storedSince(
  app: FastifyInstance,
  days: number,
  nowMs: number,
): Promise<PeriodRows | null> {
  const history = await app.activityHistory.read('tracearr');
  if (history === null) return null;
  const sinceSec = Math.floor(nowMs / 1000) - days * 86_400;
  const oldest = history.rows.at(-1)?.watchedAt;
  return {
    rows: history.rows.filter((row) => row.watchedAt >= sinceSec),
    stored: history.rows.length,
    truncated: history.truncated && oldest !== undefined && oldest >= sinceSec,
  };
}

/** Comparaison des utilisateurs sur une période ; vide si Tracearr n'a jamais pu être lu. */
export async function storedTracearrComparison(
  app: FastifyInstance,
  period: TracearrComparisonPeriod,
  nowMs = Date.now(),
): Promise<TracearrComparison> {
  const days = COMPARISON_DAYS[period];
  if (days === null) return client(app).comparison(period, nowMs);
  const found = await storedSince(app, days, nowMs);
  if (found === null) {
    return tracearrComparison([], period, new Map(), { scannedRows: 0, truncated: false });
  }
  return tracearrComparison(found.rows, period, await userNames(app), {
    scannedRows: found.stored,
    truncated: found.truncated,
  });
}

/** Résumé du visionnage des `range` derniers jours ; `available: false` si jamais lu. */
export async function storedTracearrSummary(
  app: FastifyInstance,
  range: WatchSummaryRange,
  nowMs = Date.now(),
): Promise<WatchSummary> {
  const found = await storedSince(app, range, nowMs);
  if (found === null) return emptyWatchSummary(range);
  return tracearrSummary(found.rows, range, await userNames(app), found.truncated, nowMs);
}
