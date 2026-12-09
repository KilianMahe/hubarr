// SPDX-License-Identifier: AGPL-3.0-or-later
// Compteurs des entrées de navigation (design/cinema/DESIGN.md §3) : demandes
// Seerr en attente, lectures en cours, téléchargements actifs et débit,
// totaux des bibliothèques, services qui répondent (entrée Services des
// admins) et services injoignables. Partagés par la barre latérale (PC) et la
// page Plus (mobile) : une seule liste est montée à la fois, donc ni requête ni
// abonnement au flux en double.

import { libraryCountsSchema, seerrPendingCountSchema, type LibraryCounts } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { seerrApi } from '../features/seerr/seerr-api';
import { healthColor, type DrawerServiceItem } from './drawer';
import { downloadBadges } from './download-watch';
import {
  formatSpeedValue,
  speedParts,
  useLiveDownloadSpeed,
  type SpeedParts,
} from './download-speed';
import { healthRows, useServicesHealth } from './health';
import { useLiveQuery } from './live';
import { isConfigured } from './services';
import { useStreamCount } from './streams';
import { useSessionStore } from './stores/session';

/** Compteur affiché en pastille : « 99+ » au-delà de 99. */
export const cappedCount = (count: number): string => (count > 99 ? '99+' : String(count));

/** Pilule de droite d'une entrée : incident, santé, débit, compteur puis total. */
export interface NavBadge {
  text: string;
  label?: string | undefined;
  test?: string;
  error?: boolean;
  live?: boolean;
  down?: boolean;
}

export function useNavBadges() {
  const { t, n, locale } = useI18n();
  const session = useSessionStore();
  const health = useServicesHealth();

  // Seul un service injoignable est signalé dans la liste (l'entrée Services résume le reste).
  const down = (item: DrawerServiceItem): boolean =>
    healthColor(health.data.value, item) === 'error';
  const groupDown = (item: DrawerServiceItem): boolean =>
    down(item) || (item.children ?? []).some(down);

  // Entrée Services (admins) : services qui répondent sur services configurés.
  const healthSummary = computed(() => {
    const rows = health.data.value ? healthRows(health.data.value) : [];
    return { ok: rows.filter((row) => row.state).length, total: rows.length };
  });
  const healthIncident = computed(() => healthSummary.value.ok < healthSummary.value.total);
  const healthCount = (item: DrawerServiceItem): string | null =>
    item.badge === 'health' && healthSummary.value.total > 0
      ? `${healthSummary.value.ok}/${healthSummary.value.total}`
      : null;

  // Lectures en cours (entrée Activité), source d'activité choisie.
  const { streamCount } = useStreamCount();
  // Demandes Seerr en attente (badge de l'entrée Demandes).
  const seerrEnabled = computed(() => isConfigured(session.services, 'seerr'));
  const seerrPending = useQuery({
    queryKey: ['drawer', 'seerr-pending'],
    queryFn: ({ signal }) => seerrApi.pendingCount(signal),
    enabled: seerrEnabled,
    refetchInterval: useLiveQuery({
      topic: () => (seerrEnabled.value ? 'seerr.pending' : null),
      queryKey: ['drawer', 'seerr-pending'],
      mode: 'set',
      map: (data) => seerrPendingCountSchema.parse(data),
      fallbackMs: 60_000,
    }),
    retry: false,
  });

  // Nombre de films/séries par instance : flux temps réel seulement
  // (`library.counts`, 5 min), aucune relecture HTTP périodique.
  const hasLibrary = computed(
    () => isConfigured(session.services, 'radarr') || isConfigured(session.services, 'sonarr'),
  );
  const libraryCounts = useQuery<LibraryCounts | null>({
    queryKey: ['drawer', 'library-counts'],
    queryFn: () => null,
    enabled: false,
  });
  useLiveQuery({
    topic: () => (hasLibrary.value ? 'library.counts' : null),
    queryKey: ['drawer', 'library-counts'],
    mode: 'set',
    map: (data) => libraryCountsSchema.parse(data),
    // Requête désactivée : seul le flux la remplit.
    fallbackMs: 0,
  });
  /** Nombre d'éléments de l'instance d'une entrée de bibliothèque, `null` s'il est inconnu. */
  function libraryCount(item: DrawerServiceItem): number | null {
    const counts = libraryCounts.data.value;
    if (item.badge !== 'library' || !counts || !item.instance) return null;
    const service = item.service === 'sonarr' ? 'sonarr' : 'radarr';
    return counts[service][item.instance] ?? null;
  }

  // Débit en direct de tous les clients, sur l'entrée Téléchargements.
  const liveSpeed = useLiveDownloadSpeed();
  const speedOf = (item: DrawerServiceItem): SpeedParts | null =>
    item.key === 'downloads' && liveSpeed.value > 0 ? speedParts(liveSpeed.value) : null;

  function badgeOf(item: DrawerServiceItem): number {
    if (item.badge === 'seerr') return seerrPending.data.value?.pending ?? 0;
    if (item.badge === 'streams') return streamCount.value;
    if (item.badge === 'download')
      return item.key === 'downloads'
        ? Object.values(downloadBadges).reduce((sum, count) => sum + count, 0)
        : (downloadBadges[item.key] ?? 0);
    return 0;
  }

  const speedText = (parts: SpeedParts, key: 'sidebar.speed_badge' | 'sidebar.download_speed') =>
    t(key, { value: formatSpeedValue(parts, locale.value), unit: parts.unit || 'none' });
  const healthLabel = () =>
    t('sidebar.health.count', { ok: healthSummary.value.ok, total: healthSummary.value.total });
  function countLabel(item: DrawerServiceItem): string | undefined {
    const count = badgeOf(item);
    if (count === 0) return undefined;
    if (item.badge === 'seerr') return t('sidebar.pending', { count });
    if (item.badge === 'streams') return t('sidebar.streams', { count });
    return undefined;
  }

  /** Pilule d'une entrée (`group` : en-tête d'un groupe, compteur seulement). */
  function badgeFor(item: DrawerServiceItem, group = false): NavBadge | null {
    if (!group && down(item))
      return { text: '', label: t('topbar.health.status.down'), down: true, error: true };
    const health = group ? null : healthCount(item);
    if (health !== null)
      return {
        text: health,
        label: healthLabel(),
        test: 'drawer-health-count',
        error: healthIncident.value,
      };
    const speed = group ? null : speedOf(item);
    if (speed !== null)
      return {
        text: speedText(speed, 'sidebar.speed_badge'),
        label: speedText(speed, 'sidebar.download_speed'),
        test: 'drawer-speed',
      };
    const count = badgeOf(item);
    if (count > 0)
      return {
        text: cappedCount(count),
        label: countLabel(item),
        test: `drawer-badge-${item.key}`,
        live: item.badge === 'streams',
      };
    const total = group ? null : libraryCount(item);
    if (total !== null)
      return {
        text: n(total),
        label: t('sidebar.library_count', { count: total }),
        test: `drawer-count-${item.key}`,
      };
    return null;
  }

  return {
    badgeFor,
    countLabel,
    speedText,
    healthLabel,
    down,
    groupDown,
    healthSummary,
    healthIncident,
    healthCount,
    libraryCount,
    speedOf,
    badgeOf,
  };
}
