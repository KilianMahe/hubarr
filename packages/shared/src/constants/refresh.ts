// SPDX-License-Identifier: AGPL-3.0-or-later
// Cadence de rafraîchissement réglable par compte (lot 25).
//
// Chaque relecture périodique appartient à une famille ; son intervalle
// « Normal » est celui du code (3 s pour les torrents, 10 s pour TrueNAS…).
// La préférence du compte l'adapte :
//   - Économe : intervalle Normal × 3 ;
//   - Rapide : intervalle Normal divisé par le diviseur de la famille, sans
//     descendre sous son plancher (ni dépasser l'intervalle Normal).
// Le résultat est arrondi à la seconde. Le serveur applique la même règle aux
// pollers du flux temps réel, et ses lectures partagées (une par service et
// par seconde au plus) protègent les services de plusieurs onglets en Rapide.

export const REFRESH_RATES = ['eco', 'normal', 'fast'] as const;
export type RefreshRate = (typeof REFRESH_RATES)[number];

/**
 * Familles : vitesses et files de téléchargement, système (TrueNAS),
 * lectures en cours, monitoring et santé des services.
 */
export const REFRESH_FAMILIES = ['downloads', 'system', 'playback', 'monitoring'] as const;
export type RefreshFamily = (typeof REFRESH_FAMILIES)[number];

/** Multiplicateur du mode Économe. */
export const ECO_REFRESH_FACTOR = 3;

/** Mode Rapide : diviseur de l'intervalle Normal et plancher, par famille. */
export const FAST_REFRESH: Readonly<Record<RefreshFamily, { divisor: number; floorMs: number }>> = {
  downloads: { divisor: 3, floorMs: 1_000 },
  system: { divisor: 5, floorMs: 2_000 },
  playback: { divisor: 2, floorMs: 5_000 },
  monitoring: { divisor: 2, floorMs: 15_000 },
};

/** Intervalle minimal de toute relecture, et fraîcheur des lectures partagées du serveur. */
export const MIN_REFRESH_MS = 1_000;

const roundToSecond = (ms: number) => Math.max(MIN_REFRESH_MS, Math.round(ms / 1_000) * 1_000);

/** Intervalle d'une relecture de la famille selon la cadence choisie. */
export function refreshInterval(
  family: RefreshFamily,
  normalMs: number,
  rate: RefreshRate,
): number {
  if (rate === 'normal') return normalMs;
  if (rate === 'eco') return normalMs * ECO_REFRESH_FACTOR;
  const { divisor, floorMs } = FAST_REFRESH[family];
  return Math.min(normalMs, Math.max(floorMs, roundToSecond(normalMs / divisor)));
}
