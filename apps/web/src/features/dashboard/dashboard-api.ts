// SPDX-License-Identifier: AGPL-3.0-or-later
// Appels de l'API du tableau de bord (`/api/tableau-de-bord/…`, P4.1) et
// logique d'affichage testée hors composants (jours de la semaine, dates
// relatives, salutation).

import {
  addDays,
  dashboardActivitySchema,
  dashboardDisksSchema,
  dashboardDownloadsSchema,
  dashboardMediaServerSchema,
  dashboardHealthSchema,
  dashboardMyRequestsSchema,
  dashboardRequestTrackingSchema,
  dashboardNotificationsSchema,
  dashboardReclaimableSchema,
  dashboardThroughputSchema,
  homeShortcutsSchema,
  dashboardStatusSchema,
  dashboardHeroSchema,
  dashboardPageSchema,
  dashboardRecentSchema,
  dashboardAttentionSchema,
  dashboardRequestsSchema,
  dashboardTransmissionSchema,
  dashboardTrendingSchema,
  dashboardUpcomingSchema,
  okResponseSchema,
  quickLookDetailSchema,
  type DashboardDownloads,
  type DashboardReclaimable,
  type DashboardRef,
  type DashboardThroughput,
  type HomeShortcuts,
  type MonitoredService,
  type MyRequestState,
  type MyWatchProgress,
  type ProgressItem,
  type HomeLayout,
  type UpcomingItem,
  type UpcomingScope,
} from '@hubarr/shared';
import type { RouteLocationRaw } from 'vue-router';
import { api } from '../../app/api/client';
import { mediaDetailLocation } from '../../app/media-links';

const widget = (name: string) => `/api/tableau-de-bord/widget/${name}`;

export const dashboardApi = {
  page: (signal?: AbortSignal) => api.get('/api/tableau-de-bord', dashboardPageSchema, signal),
  /** Disposition des widgets du compte (lot 9). */
  saveLayout: (layout: HomeLayout) =>
    api.post('/api/tableau-de-bord/disposition', layout, okResponseSchema),
  resetLayout: () =>
    api.post('/api/tableau-de-bord/disposition/reinitialiser', {}, okResponseSchema),
  hero: (signal?: AbortSignal) => api.get(widget('hero'), dashboardHeroSchema, signal),
  /** Sorties de la semaine ; `mine` : épisodes des séries regardées (ticket #381). */
  upcoming: (signal?: AbortSignal, scope: UpcomingScope = 'all') =>
    api.get(
      scope === 'all' ? widget('upcoming') : `${widget('upcoming')}?scope=${scope}`,
      dashboardUpcomingSchema,
      signal,
    ),
  requests: (signal?: AbortSignal) => api.get(widget('requests'), dashboardRequestsSchema, signal),
  attention: (signal?: AbortSignal) =>
    api.get(widget('attention'), dashboardAttentionSchema, signal),
  health: (signal?: AbortSignal) => api.get(widget('health'), dashboardHealthSchema, signal),
  /** Statut des services et mes demandes (lot 9.2). */
  status: (signal?: AbortSignal) => api.get(widget('status'), dashboardStatusSchema, signal),
  myRequests: (signal?: AbortSignal) =>
    api.get(widget('my-requests'), dashboardMyRequestsSchema, signal),
  /** Suivi des demandes (ticket #380). */
  requestTracking: (signal?: AbortSignal) =>
    api.get(widget('request-tracking'), dashboardRequestTrackingSchema, signal),
  /** Débit, dernières notifications et raccourcis (lot 9.3). */
  throughput: (signal?: AbortSignal) =>
    api.get(widget('throughput'), dashboardThroughputSchema, signal),
  notifications: (signal?: AbortSignal) =>
    api.get(widget('notifications'), dashboardNotificationsSchema, signal),
  shortcuts: (signal?: AbortSignal) => api.get(widget('shortcuts'), homeShortcutsSchema, signal),
  /** Place récupérable (ticket #377, admins). */
  reclaimable: (signal?: AbortSignal) =>
    api.get(widget('reclaimable'), dashboardReclaimableSchema, signal),
  saveShortcuts: (value: HomeShortcuts) =>
    api.post('/api/tableau-de-bord/raccourcis', value, homeShortcutsSchema),
  activity: (signal?: AbortSignal) => api.get(widget('plex'), dashboardActivitySchema, signal),
  /** Lecture en cours sur Emby ou Jellyfin. */
  mediaServer: (service: 'emby' | 'jellyfin', signal?: AbortSignal) =>
    api.get(widget(service), dashboardMediaServerSchema, signal),
  transmission: (signal?: AbortSignal) =>
    api.get(widget('transmission'), dashboardTransmissionSchema, signal),
  recent: (signal?: AbortSignal) => api.get(widget('recent'), dashboardRecentSchema, signal),
  downloads: (signal?: AbortSignal) =>
    api.get(widget('downloads'), dashboardDownloadsSchema, signal),
  disks: (signal?: AbortSignal) => api.get(widget('disks'), dashboardDisksSchema, signal),
  trending: (signal?: AbortSignal) =>
    api.get(widget('recommendations'), dashboardTrendingSchema, signal),
  quickLook: (target: DashboardRef, signal?: AbortSignal) =>
    api.get(
      target.kind === 'tmdb'
        ? `/api/tableau-de-bord/quicklook/tmdb/${target.type}/${target.id}`
        : `/api/tableau-de-bord/quicklook/${target.type}/${encodeURIComponent(target.slug)}/${target.id}`,
      quickLookDetailSchema,
      signal,
    ),
};

export const RECLAIMABLE_KEY = ['dashboard', 'reclaimable'] as const;

export interface ReclaimableState {
  /** Espace récupérable total (nettoyage + orphelins), en octets. */
  bytes: number;
  /** Ni le nettoyage ni les orphelins n'ont jamais été calculés (ni tentés en vain). */
  never: boolean;
  /** Un calcul est en cours. */
  running: boolean;
  /** Calculs faits, sans échec, et rien à récupérer. */
  empty: boolean;
}

/** État du widget « Place récupérable » (ticket #377). */
export function reclaimableState(data: DashboardReclaimable): ReclaimableState {
  const parts = [data.cleanup, data.orphans];
  const bytes = parts.reduce((total, part) => total + part.bytes, 0);
  const never = parts.every((part) => part.computedAt === null && part.error === null);
  return {
    bytes,
    never,
    running: parts.some((part) => part.running),
    empty:
      !never &&
      bytes === 0 &&
      parts.every((part) => part.computedAt !== null && part.error === null && !part.running),
  };
}

/** Relectures (`setInterval` de la page d'origine) : santé 30 s, activité et Transmission 10 s. */
export const HEALTH_POLL_MS = 30_000;
export const LIVE_POLL_MS = 10_000;

/** Salutation selon l'heure (fuseau d'affichage) : soir avant 5 h, matin, après-midi, soir. */
export function greetingKey(hour: number): string {
  if (hour < 5) return 'dashboard.greeting.evening';
  if (hour < 12) return 'dashboard.greeting.morning';
  if (hour < 18) return 'dashboard.greeting.afternoon';
  return 'dashboard.greeting.evening';
}

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

/** Clé du jour de la semaine d'un jour « AAAA-MM-JJ ». */
export function weekdayKey(day: string): string {
  const index = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  return `dashboard.weekdays.${WEEKDAYS[index] ?? 'mon'}`;
}

export interface UpcomingDay {
  day: string;
  dayOfMonth: number;
  isToday: boolean;
  items: UpcomingItem[];
}

/** Grille fixe de `days` jours à partir d'aujourd'hui (`upcomingByDay`). */
export function upcomingByDay(
  today: string,
  days: number,
  items: readonly UpcomingItem[],
): UpcomingDay[] {
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i);
    return {
      day,
      dayOfMonth: Number(day.slice(8, 10)),
      isToday: i === 0,
      items: items.filter((item) => item.day === day),
    };
  });
}

/** Date relative « Aujourd'hui / Hier / il y a 3 j » (`relativeDate`), `null` sans date. */
export function relativeDate(
  iso: string | null,
  now: Date,
): { key: string; count?: number } | null {
  if (iso === null) return null;
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return null;
  const days = Math.floor(Math.abs(now.getTime() - at) / 86_400_000);
  if (days === 0) return { key: 'dashboard.relative.today' };
  if (days === 1) return { key: 'dashboard.relative.yesterday' };
  if (days < 7) return { key: 'dashboard.relative.days_ago', count: days };
  if (days < 30) return { key: 'dashboard.relative.weeks_ago', count: Math.round(days / 7) };
  if (days < 365) return { key: 'dashboard.relative.months_ago', count: Math.round(days / 30) };
  return { key: 'dashboard.relative.years_ago', count: Math.round(days / 365) };
}

/** Lien vers la fiche d'un film ou d'une série (`/medias/<slug>/films/<id>`) ou TMDB. */
export function refLocation(ref: DashboardRef): RouteLocationRaw {
  if (ref.kind === 'tmdb') return { name: 'tmdb', query: { detail: `${ref.type}/${ref.id}` } };
  return mediaDetailLocation(ref.type === 'series' ? 'sonarr' : 'radarr', ref.slug, ref.id);
}

/** Barre du graphique des téléchargements : hauteur relative (0 à 1) au jour le plus chargé. */
export type DownloadBar<T extends { bytes: number } = DashboardDownloads['days'][number]> = T & {
  ratio: number;
};

export function downloadBars<T extends { bytes: number }>(days: readonly T[]): DownloadBar<T>[] {
  const max = Math.max(0, ...days.map((d) => d.bytes));
  return days.map((d) => ({ ...d, ratio: max > 0 ? d.bytes / max : 0 }));
}

/** Jour `YYYY-MM-DD` en libellé long (« samedi 22 novembre »), sans décalage de fuseau. */
export function longDay(day: string, locale: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(date);
}

/** Jour `YYYY-MM-DD` en libellé court (« 22 nov. »), sans décalage de fuseau. */
export function shortDay(day: string, locale: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}

// ── Widgets du lot 9.2 ──────────────────────────────────────────────────────

/** Titres de « Reprendre » puis de « À suivre », sans doublon, 20 au plus. */
export function resumeItems(progress: MyWatchProgress | undefined): ProgressItem[] {
  if (!progress?.linked) return [];
  const byId = new Map<string, ProgressItem>();
  for (const item of [...progress.resume, ...progress.nextUp]) {
    if (!byId.has(item.id)) byId.set(item.id, item);
  }
  return [...byId.values()].slice(0, 20);
}

/** Services dont une mise à jour est signalée, par nom. */
export function pendingUpdates(services: readonly MonitoredService[]): MonitoredService[] {
  return services
    .filter((service) => service.update !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Teinte de l'état d'une demande. */
export const MY_REQUEST_COLORS: Record<MyRequestState, string> = {
  pending: 'warning',
  declined: 'error',
  failed: 'error',
  approved: 'info',
  processing: 'info',
  partial: 'info',
  available: 'success',
};

/** Interface réseau TrueNAS du widget : première non masquée au lien actif, sinon première non masquée. */
export function primaryInterface<T extends { hidden: boolean; linkUp: boolean | null }>(
  interfaces: readonly T[],
): T | null {
  const shown = interfaces.filter((iface) => !iface.hidden);
  return shown.find((iface) => iface.linkUp === true) ?? shown[0] ?? null;
}

/** Fiche ouverte au clic sur une sortie (aperçu rapide de sa bibliothèque), `null` sans id. */
export function upcomingRef(item: UpcomingItem): DashboardRef | null {
  if (item.id === null) return null;
  return {
    kind: 'library',
    type: item.type === 'movie' ? 'movie' : 'series',
    slug: item.slug,
    id: item.id,
  };
}

/**
 * Ligne d'informations d'une sortie : heure de diffusion d'un épisode, son
 * code, puis le type de sortie d'un film ou la chaîne.
 */
export function upcomingMeta(
  item: UpcomingItem,
  t: (key: string) => string,
  time: (iso: string) => string | null,
): string {
  return [
    item.at ? time(item.at) : null,
    item.type === 'episode' ? item.episodeCode : null,
    item.releaseKind ? t(`dashboard.release_badge.${item.releaseKind}`) : item.network,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Sorties du jour (premier jour de la fenêtre) : films d'abord, puis épisodes par heure. */
export function todayReleases(
  data: { today: string; items: readonly UpcomingItem[] } | undefined,
): UpcomingItem[] {
  if (data === undefined) return [];
  return data.items
    .filter((item) => item.day === data.today)
    .sort((a, b) => (a.at ?? '').localeCompare(b.at ?? '') || a.title.localeCompare(b.title));
}

// ── Débit en direct (lot 9.3) ──────────────────────────────────────────────

/** Points gardés pour la courbe du débit : 30 relevés de 10 s (5 minutes). */
export const THROUGHPUT_HISTORY = 30;

export interface ThroughputSample {
  /** Horodatage du relevé (ms). */
  at: number;
  down: number;
  up: number;
}

/** Débits cumulés des clients joignables et téléchargements en cours. */
export function throughputTotals(clients: DashboardThroughput['clients']): {
  down: number;
  up: number;
  active: number;
} {
  const ok = clients.filter((client) => client.ok);
  return {
    down: ok.reduce((sum, client) => sum + client.down, 0),
    up: ok.reduce((sum, client) => sum + client.up, 0),
    active: ok.reduce((sum, client) => sum + client.active, 0),
  };
}

/** Ajoute un relevé à l'historique, coupé aux `max` derniers. */
export function pushSample(
  history: readonly ThroughputSample[],
  sample: ThroughputSample,
  max = THROUGHPUT_HISTORY,
): ThroughputSample[] {
  return [...history, sample].slice(-max);
}

/** VPN connecté : serveur de contrôle joignable et tunnel en marche (état inconnu toléré). */
export function vpnConnected(vpn: NonNullable<DashboardThroughput['vpn']>): boolean {
  return vpn.ok && (vpn.status === null || vpn.status === 'running');
}

// ── Raccourcis (lot 9.3) ───────────────────────────────────────────────────

export interface ShortcutPage {
  label: string;
  /** Chemin dans l'application (`/films`). */
  path: string;
  icon: string | undefined;
}

interface DrawerLike {
  label?: string;
  labelKey?: string;
  icon?: string;
  to?: RouteLocationRaw;
  children?: DrawerLike[];
}

/**
 * Pages proposées comme raccourcis : entrées de la barre latérale (et leurs
 * entrées filles), une fois chacune, avec le chemin résolu par le routeur.
 */
export function shortcutPages(
  sections: readonly { items: readonly DrawerLike[] }[],
  translate: (key: string) => string,
  resolve: (to: RouteLocationRaw) => string,
): ShortcutPage[] {
  const pages: ShortcutPage[] = [];
  const seen = new Set<string>();
  const visit = (item: DrawerLike, icon: string | undefined) => {
    const ownIcon = item.icon ?? icon;
    if (item.to !== undefined) {
      const path = resolve(item.to);
      if (!seen.has(path)) {
        seen.add(path);
        pages.push({
          label: item.label ?? (item.labelKey ? translate(item.labelKey) : path),
          path,
          icon: ownIcon,
        });
      }
    }
    for (const child of item.children ?? []) visit(child, ownIcon);
  };
  for (const section of sections) for (const item of section.items) visit(item, undefined);
  return pages;
}

/** Hôte affiché sous un raccourci externe (`nas.example.com`), chemin pour une page. */
export function shortcutHint(url: string): string {
  if (url.startsWith('/')) return url;
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
