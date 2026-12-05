// SPDX-License-Identifier: AGPL-3.0-or-later
// Prévision du stockage (lot 38) : fonctions pures, testées.
//
// - Tendance : régression linéaire (moindres carrés) de l'espace utilisé en
//   fonction du temps, sur les mesures des 30 derniers jours ; il faut au
//   moins 24 h entre la première et la dernière mesure.
// - Saturation : espace libre de la dernière mesure divisé par la croissance ;
//   une tendance nulle ou en baisse, ou une saturation à plus de 5 ans, laisse
//   le volume « stable ».
// - Courbe : occupation moyenne (%) par jour et tendance aux mêmes jours.

import {
  STORAGE_FORECAST_MAX_DAYS,
  STORAGE_FORECAST_MIN_HOURS,
  type StorageForecast,
} from '@hubarr/shared';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export interface StoragePoint {
  at: number;
  used: number;
  total: number;
}

/** Droite `used = slope × (at − origin) + intercept` (pente en octets par ms). */
export interface Trend {
  origin: number;
  slope: number;
  intercept: number;
}

/** Tendance des mesures, `null` sous 24 h de recul. */
export function linearTrend(points: readonly StoragePoint[]): Trend | null {
  if (points.length < 2) return null;
  let first = Infinity;
  let last = -Infinity;
  for (const point of points) {
    first = Math.min(first, point.at);
    last = Math.max(last, point.at);
  }
  if (last - first < STORAGE_FORECAST_MIN_HOURS * HOUR) return null;
  // Temps relatifs à la première mesure : évite la perte de précision des grands nombres.
  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  for (const point of points) {
    sumX += point.at - first;
    sumY += point.used;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let covariance = 0;
  let variance = 0;
  for (const point of points) {
    const dx = point.at - first - meanX;
    covariance += dx * (point.used - meanY);
    variance += dx * dx;
  }
  if (variance === 0) return null;
  const slope = covariance / variance;
  return { origin: first, slope, intercept: meanY - slope * meanX };
}

export const trendAt = (trend: Trend, at: number): number =>
  trend.slope * (at - trend.origin) + trend.intercept;

/** Prévision à partir de la tendance et de la dernière mesure. */
export function forecastOf(
  trend: Trend | null,
  latest: StoragePoint,
  now: number,
): StorageForecast {
  if (trend === null)
    return { status: 'insufficient', growthPerDay: null, fullAt: null, daysLeft: null };
  const growthPerDay = trend.slope * DAY;
  const free = Math.max(0, latest.total - latest.used);
  const days = growthPerDay > 0 ? free / growthPerDay : Infinity;
  if (!(days <= STORAGE_FORECAST_MAX_DAYS)) {
    return {
      status: 'stable',
      growthPerDay: Math.round(growthPerDay),
      fullAt: null,
      daysLeft: null,
    };
  }
  const fullAt = latest.at + days * DAY;
  return {
    status: 'filling',
    growthPerDay: Math.round(growthPerDay),
    fullAt: new Date(fullAt).toISOString(),
    // Jours entiers restants à partir de maintenant (0 : saturation aujourd'hui ou dépassée).
    daysLeft: Math.max(0, Math.floor((fullAt - now) / DAY)),
  };
}

const percent = (used: number, total: number) =>
  total > 0 ? Math.min(100, Math.max(0, Math.round((used / total) * 1000) / 10)) : null;

/**
 * Occupation moyenne (%) de chaque jour, de `start` à `start + days` jours, et
 * tendance (%) au milieu de chaque jour couvert par les mesures (rapportée à la
 * taille de la dernière mesure).
 */
export function dailySeries(
  points: readonly StoragePoint[],
  trend: Trend | null,
  start: number,
  days: number,
): { history: (number | null)[]; trend: (number | null)[] } {
  const sums = Array.from({ length: days }, () => ({ sum: 0, count: 0 }));
  let first = Infinity;
  let latest: StoragePoint | null = null;
  for (const point of points) {
    const index = Math.floor((point.at - start) / DAY);
    const cell = sums[index];
    const value = percent(point.used, point.total);
    if (cell === undefined || value === null) continue;
    cell.sum += value;
    cell.count += 1;
    first = Math.min(first, point.at);
    if (latest === null || point.at > latest.at) latest = point;
  }
  const history = sums.map((cell) =>
    cell.count === 0 ? null : Math.round((cell.sum / cell.count) * 10) / 10,
  );
  const total = latest?.total ?? 0;
  const firstDay = Math.floor((first - start) / DAY);
  const trendSeries = history.map((_value, index) => {
    if (trend === null || total <= 0 || index < firstDay) return null;
    return percent(trendAt(trend, start + (index + 0.5) * DAY), total);
  });
  return { history, trend: trendSeries };
}
