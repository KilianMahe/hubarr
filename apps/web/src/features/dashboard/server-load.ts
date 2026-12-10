// SPDX-License-Identifier: AGPL-3.0-or-later
// Widget « Charge du serveur » (ticket #382, admins) : met en regard le
// processeur et le réseau de la machine (TrueNAS, à défaut Glances, ticket
// #398, à défaut la page Hôte, ticket #397), les lectures en cours (dont
// transcodages, lecture fusionnée de la page Activité) et le débit des
// clients de téléchargement. Aucune lecture propre : il reprend celles des
// widgets TrueNAS, Débit en direct et des pages Glances, Hôte et Activité (mêmes clés
// de requête). Les relevés des dernières minutes sont gardés en mémoire de
// l'onglet, comme la courbe du Débit en direct. Logique testée hors composant.

import type {
  DashboardPage,
  DashboardThroughput,
  GlancesOverview,
  HostOverview,
  HubNow,
  TrueNasOverview,
} from '@hubarr/shared';
import { primaryInterface, throughputTotals } from './dashboard-api';

type Configured = DashboardPage['configured'];

/**
 * Familles de sources du widget. La machine est TrueNAS s'il est configuré,
 * sinon Glances s'il l'est, sinon l'hôte de Hubarr (toujours lisible : le
 * widget est réservé aux admins).
 */
export const SERVER_LOAD_SOURCES = ['truenas', 'glances', 'host', 'playback', 'downloads'] as const;
export type ServerLoadSource = (typeof SERVER_LOAD_SOURCES)[number];
/** Le widget n'est proposé qu'avec deux sources au moins : il les met en regard. */
export const SERVER_LOAD_MIN_SOURCES = 2;

/** Sources lisibles par le compte, dans l'ordre du widget. */
export function serverLoadSources(c: Configured): ServerLoadSource[] {
  const readable: Record<ServerLoadSource, boolean> = {
    truenas: c.truenas,
    glances: !c.truenas && c.glances === true,
    host: !c.truenas && c.glances !== true,
    playback: c.tautulli || c.tracearr || c.plex || c.emby || c.jellyfin,
    downloads: c.downloads,
  };
  return SERVER_LOAD_SOURCES.filter((source) => readable[source]);
}

/** Mesures du moment ; `null` : source absente, injoignable ou sans mesure. */
export interface ServerLoadSnapshot {
  /** Processeur de la machine (TrueNAS ou hôte, %). */
  cpu: number | null;
  /** Réseau de la machine : entrant + sortant de l'interface principale (octets/s). */
  net: number | null;
  /** Débit descendant cumulé des clients de téléchargement joignables (octets/s). */
  down: number | null;
  /** Lectures en cours, toutes sources fusionnées. */
  streams: number | null;
  transcodes: number | null;
}

export interface ServerLoadInput {
  truenas?: TrueNasOverview | undefined;
  /** Machine lue par Glances, quand TrueNAS n'est pas configuré. */
  glances?: GlancesOverview | undefined;
  /** Hôte de Hubarr, lu quand ni TrueNAS ni Glances ne sont configurés. */
  host?: HostOverview | undefined;
  throughput?: DashboardThroughput | undefined;
  now?: HubNow | undefined;
}

/** Réseau de l'interface principale (entrant + sortant), `null` sans mesure. */
function netRate(iface: { inRate: number | null; outRate: number | null } | null): number | null {
  if (iface === null || (iface.inRate === null && iface.outRate === null)) return null;
  return (iface.inRate ?? 0) + (iface.outRate ?? 0);
}

type Machine = Pick<TrueNasOverview | GlancesOverview | HostOverview, 'cpu' | 'interfaces'>;

/** Machine mesurée : TrueNAS, Glances (joignables) ou l'hôte, par préférence ; `null` sans mesure. */
function machineOf(
  truenas: TrueNasOverview | undefined,
  host: HostOverview | undefined,
  glances?: GlancesOverview,
): Machine | null {
  if (truenas !== undefined) return truenas.error === null ? truenas : null;
  if (glances !== undefined) return glances.error === null ? glances : null;
  return host ?? null;
}

export function serverLoadSnapshot({
  truenas,
  glances,
  host,
  throughput,
  now,
}: ServerLoadInput): ServerLoadSnapshot {
  const nas = machineOf(truenas, host, glances);
  const clients = throughput?.clients.filter((client) => client.ok) ?? [];
  const playing = now?.sources.some((state) => state.available) ? now : null;
  return {
    cpu: nas?.cpu.usage ?? null,
    net: nas ? netRate(primaryInterface(nas.interfaces)) : null,
    down: clients.length > 0 ? throughputTotals(clients).down : null,
    streams: playing?.streamCount ?? null,
    transcodes: playing?.transcodeCount ?? null,
  };
}

/** Pic du réseau de l'interface principale sur sa dernière heure (octets/s). */
export function netPeak(
  truenas: TrueNasOverview | undefined,
  host?: HostOverview,
  glances?: GlancesOverview,
): number | null {
  const machine = machineOf(truenas, host, glances);
  if (machine === null) return null;
  const iface = primaryInterface(machine.interfaces);
  const values = (iface?.history ?? [])
    .map((point) => netRate({ inRate: point.in, outRate: point.out }))
    .filter((value): value is number => value !== null);
  return values.length === 0 ? null : Math.max(...values);
}

export interface ServerLoadSample extends ServerLoadSnapshot {
  /** Horodatage du relevé (ms). */
  at: number;
}

/** Série des courbes superposées : valeur du dernier relevé, mise en forme. */
export interface ServerLoadSeries {
  key: 'cpu' | 'down' | 'net';
  name: string;
  current: string;
}

/** Relevés gardés : 30, soit 5 minutes à un relevé toutes les 10 s. */
export const SERVER_LOAD_HISTORY = 30;
/** Deux lectures arrivées à moins de 5 s l'une de l'autre forment un seul relevé. */
export const SERVER_LOAD_MERGE_MS = 5_000;

/**
 * Ajoute un relevé : les trois lectures n'arrivent pas au même instant, un
 * relevé trop proche du précédent le remplace (valeurs les plus récentes).
 */
export function pushLoadSample(
  history: readonly ServerLoadSample[],
  sample: ServerLoadSample,
  max = SERVER_LOAD_HISTORY,
  mergeMs = SERVER_LOAD_MERGE_MS,
): ServerLoadSample[] {
  const last = history.at(-1);
  const kept = last && sample.at - last.at < mergeMs ? history.slice(0, -1) : history;
  return [...kept, sample].slice(-max);
}

/** Part (0 à 100, arrondie) d'une valeur face au plus haut de `peaks` et d'elle-même. */
export function relativePercent(
  value: number | null,
  peaks: readonly (number | null)[],
): number | null {
  if (value === null) return null;
  const top = Math.max(value, ...peaks.filter((peak): peak is number => peak !== null));
  return top <= 0 ? 0 : Math.round((Math.max(0, value) / top) * 100);
}

/** Valeur ramenée entre 0 et 1 face à `top` (courbes superposées), `null` gardé. */
export function normalized(value: number | null, top: number): number | null {
  if (value === null) return null;
  return top <= 0 ? 0 : Math.min(1, Math.max(0, value / top));
}

/** Plus haute valeur d'une série (0 si vide). */
export function seriesPeak(values: readonly (number | null)[]): number {
  return Math.max(0, ...values.filter((value): value is number => value !== null));
}
