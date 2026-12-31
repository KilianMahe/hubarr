// SPDX-License-Identifier: AGPL-3.0-or-later
// Réponse de `/api/v1/gpus` de gpu-dashboard ramenée au contrat de Hubarr. Un
// champ absent, `null` ou illisible vaut `null` (mesure indisponible), jamais
// zéro ; une carte sans identifiant est écartée.

import type { GpuCard } from '@hubarr/shared';

export interface GpuSnapshot {
  /** Heure du relevé (epoch en secondes, horloge de gpu-dashboard). */
  timestamp: number;
  gpus: GpuCard[];
}

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
const measure = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

function normalizeCard(raw: unknown): GpuCard | null {
  if (!isRecord(raw)) return null;
  const id = text(raw.id);
  if (id === null) return null;
  return {
    id,
    vendor: text(raw.vendor) ?? '',
    name: text(raw.name) ?? id,
    driver: text(raw.driver),
    utilization: measure(raw.utilization),
    encoder: measure(raw.encoder),
    decoder: measure(raw.decoder),
    video: measure(raw.video),
    memoryUsed: measure(raw.memory_used),
    memoryTotal: measure(raw.memory_total),
    temperature: measure(raw.temperature),
    power: measure(raw.power),
    powerLimit: measure(raw.power_limit),
    fanPercent: measure(raw.fan_percent),
    fanRpm: measure(raw.fan_rpm),
    clockCore: measure(raw.clock_core),
    clockMemory: measure(raw.clock_memory),
  };
}

/** `null` si la réponse n'est pas celle de gpu-dashboard. */
export function normalizeSnapshot(raw: unknown): GpuSnapshot | null {
  if (!isRecord(raw) || !Array.isArray(raw.gpus)) return null;
  const timestamp = measure(raw.timestamp);
  if (timestamp === null) return null;
  return {
    timestamp,
    gpus: raw.gpus.map(normalizeCard).filter((card): card is GpuCard => card !== null),
  };
}
