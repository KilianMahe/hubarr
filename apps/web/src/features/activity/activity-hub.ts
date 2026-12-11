// SPDX-License-Identifier: AGPL-3.0-or-later
// État partagé de la page « Activité » (lot 9 Activité) : serveur filtré,
// gardé d'un onglet à l'autre, et lectures en cours fusionnées, relues toutes
// les 10 s tant qu'un onglet les montre.

import type { Activity, ActivitySourceState, HubNow } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue';
import { useSessionStore } from '../../app/stores/session';
import { NOW_PLAYING_POLL_MS, hubApi } from './activity-api';
import { TRACEARR_USER_ROUTE, tracearrUsersVisible } from './activity-nav';

/** Serveur filtré (`key`), `''` pour tous ; partagé par les onglets. */
const server = ref('');

export function useActivityServer() {
  return {
    server,
    /** Paramètre de requête : `undefined` pour tous les serveurs. */
    param: computed(() => (server.value === '' ? undefined : server.value)),
  };
}

/** Sources et serveurs visibles par le compte. */
export function useActivityHub(enabled: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: ['activity', 'hub'],
    queryFn: ({ signal }) => hubApi.hub(signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** Lectures en cours fusionnées du serveur filtré. */
export function useHubNow(enabled: MaybeRefOrGetter<boolean>) {
  const { param } = useActivityServer();
  return useQuery({
    queryKey: computed(() => ['activity', 'now', param.value ?? '']),
    queryFn: ({ signal }) => hubApi.now(param.value, signal),
    enabled: computed(() => toValue(enabled)),
    refetchInterval: NOW_PLAYING_POLL_MS,
    retry: false,
  });
}

/**
 * Lectures en cours fusionnées de tous les serveurs, sans le filtre de la
 * page : widget « Charge du serveur » de l'accueil (ticket #382). Même clé
 * que la page sans filtre, donc une seule lecture quand les deux sont ouvertes.
 */
export function useAllServersNow(enabled: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: ['activity', 'now', ''],
    queryFn: ({ signal }) => hubApi.now(undefined, signal),
    enabled: computed(() => toValue(enabled)),
    refetchInterval: NOW_PLAYING_POLL_MS,
    retry: false,
  });
}

/** Sources qui n'ont pas répondu. */
export const downSources = (states: readonly ActivitySourceState[] | undefined) =>
  (states ?? []).filter((state) => !state.available).map((state) => state.service);

/**
 * Lectures fusionnées sous la forme d'une activité (`ActivityPanel`) ; les
 * sources en panne sont signalées à part (`SourcesDownAlert`).
 */
export function hubActivity(now: HubNow | undefined): Activity | undefined {
  if (now === undefined) return undefined;
  const reachable = now.sources.some((state) => state.available);
  return {
    enabled: true,
    configured: true,
    connected: reachable,
    error: null,
    streamCount: now.streamCount,
    directPlayCount: now.directPlayCount,
    directStreamCount: now.directStreamCount,
    transcodeCount: now.transcodeCount,
    bandwidth:
      now.bandwidthKbps === null ? null : { totalKbps: now.bandwidthKbps, lanKbps: 0, wanKbps: 0 },
    totalBitrate: null,
    sessions: now.sessions,
  };
}

/**
 * Lien vers la fiche d'un utilisateur Tracearr, `null` si la clé manque ou si
 * le compte ne peut pas l'ouvrir (droit d'écriture sur Tracearr, #418).
 */
export function useTracearrUserLink() {
  const session = useSessionStore();
  return (key: string | null | undefined) =>
    key !== null &&
    key !== undefined &&
    key !== '' &&
    tracearrUsersVisible({ services: session.services, isAdmin: session.isAdmin, can: session.can })
      ? { name: TRACEARR_USER_ROUTE.name, params: { key } }
      : null;
}
