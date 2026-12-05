// SPDX-License-Identifier: AGPL-3.0-or-later
// Client du flux temps réel `GET /api/events` (P5.2) : une seule
// connexion `EventSource` par onglet, multiplexée sur les sujets demandés par
// les écrans affichés (rouverte, après un court délai, quand la liste change).
//
// Un écran déclare son sujet avec `useLiveQuery` : tant que le flux est
// ouvert et que le serveur a accepté le sujet, la requête TanStack ne fait plus
// de polling et reçoit les mises à jour poussées (valeur posée dans le cache,
// ou invalidation qui relit l'API, servie par la lecture partagée du serveur).
// Si le flux tombe (erreur, serveur arrêté, proxy qui coupe), les requêtes
// repassent aussitôt en polling et sont relues sur-le-champ : le repli prend
// moins de 5 s (critère de P5). La reconnexion est retentée en arrière-plan
// (3 s, puis doublée jusqu'à 60 s). Sans `EventSource` (tests, vieux
// navigateurs), tout reste en polling.
//
// Cadence (lot 25) : la préférence de rafraîchissement du compte (`setRate`)
// part avec le flux (le serveur l'applique à ses pollers, qui le rouvre quand
// elle change) et adapte l'intervalle de repli des requêtes d'une famille.
// Onglet caché plus de 15 s : le flux est fermé (les pollers du serveur ne
// tournent plus pour lui) et rouvert au retour ; TanStack Query suspend de son
// côté le polling en arrière-plan et relit les requêtes au retour.

import { refreshInterval, type RefreshFamily, type RefreshRate } from '@hubarr/shared';
import { useQueryClient, type QueryKey } from '@tanstack/vue-query';
import { appUrl } from './base-path';
import {
  computed,
  onBeforeUnmount,
  reactive,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
} from 'vue';

type Handler = (data: unknown) => void;

export const RECONNECT_MIN_MS = 3_000;
export const RECONNECT_MAX_MS = 60_000;
const DEBOUNCE_MS = 150;
/** Délai avant de fermer le flux d'un onglet caché. */
export const HIDDEN_SUSPEND_MS = 15_000;

interface LiveState {
  connected: boolean;
  accepted: string[];
  /** Cadence de rafraîchissement du compte. */
  rate: RefreshRate;
}

/** Visibilité de l'onglet (remplaçable dans les tests). */
export interface VisibilitySource {
  hidden(): boolean;
  onChange(callback: () => void): void;
}

const documentVisibility: VisibilitySource | null =
  typeof document === 'undefined'
    ? null
    : {
        hidden: () => document.visibilityState === 'hidden',
        onChange: (callback) => {
          document.addEventListener('visibilitychange', callback);
        },
      };

export class LiveClient {
  readonly state = reactive<LiveState>({ connected: false, accepted: [], rate: 'normal' });
  readonly #handlers = new Map<string, Set<Handler>>();
  readonly #lost = new Set<() => void>();
  #source: EventSource | null = null;
  #topicsKey = '';
  #debounce: ReturnType<typeof setTimeout> | undefined;
  #retry: ReturnType<typeof setTimeout> | undefined;
  #delay = RECONNECT_MIN_MS;
  #hiddenTimer: ReturnType<typeof setTimeout> | undefined;
  #suspended = false;

  constructor(
    private readonly factory: ((url: string) => EventSource) | null = typeof EventSource ===
    'undefined'
      ? null
      : (url) => new EventSource(appUrl(url)),
    private readonly visibility: VisibilitySource | null = documentVisibility,
  ) {
    visibility?.onChange(() => {
      this.#visibilityChanged();
    });
  }

  /** Cadence du compte : le flux est rouvert si elle change. */
  setRate(rate: RefreshRate): void {
    if (rate === this.state.rate) return;
    this.state.rate = rate;
    this.#schedule();
  }

  /** Abonne un écran à un sujet ; renvoie la fonction de désabonnement. */
  subscribe(topic: string, handler: Handler): () => void {
    let handlers = this.#handlers.get(topic);
    if (handlers === undefined) {
      handlers = new Set();
      this.#handlers.set(topic, handlers);
    }
    handlers.add(handler);
    this.#schedule();
    return () => {
      const current = this.#handlers.get(topic);
      current?.delete(handler);
      if (current?.size === 0) this.#handlers.delete(topic);
      this.#schedule();
    };
  }

  /** Appelé quand le flux tombe (les requêtes repassent en polling). */
  onLost(callback: () => void): () => void {
    this.#lost.add(callback);
    return () => this.#lost.delete(callback);
  }

  /** Sujet servi par le flux (ouvert et accepté par le serveur). */
  isLive(topic: string): boolean {
    return this.state.connected && this.state.accepted.includes(topic);
  }

  close(): void {
    clearTimeout(this.#debounce);
    clearTimeout(this.#retry);
    clearTimeout(this.#hiddenTimer);
    this.#source?.close();
    this.#source = null;
    this.#topicsKey = '';
    this.state.connected = false;
    this.state.accepted = [];
  }

  #schedule(): void {
    clearTimeout(this.#debounce);
    this.#debounce = setTimeout(() => {
      this.#sync();
    }, DEBOUNCE_MS);
  }

  #visibilityChanged(): void {
    clearTimeout(this.#hiddenTimer);
    if (this.visibility?.hidden() === true) {
      this.#hiddenTimer = setTimeout(() => {
        this.#suspend();
      }, HIDDEN_SUSPEND_MS);
      return;
    }
    if (!this.#suspended) return;
    this.#suspended = false;
    this.#topicsKey = '';
    this.#sync();
  }

  /** Onglet caché : flux fermé, sans relecture de repli (le polling est suspendu). */
  #suspend(): void {
    this.#suspended = true;
    clearTimeout(this.#retry);
    this.#source?.close();
    this.#source = null;
    this.#topicsKey = '';
    this.#setConnected(false, [], false);
  }

  #sync(): void {
    if (this.#suspended) return;
    const topics = [...this.#handlers.keys()].sort();
    const rate = this.state.rate;
    const key = `${topics.join(',')}|${rate}`;
    if (key === this.#topicsKey && this.#source !== null) return;
    this.#source?.close();
    this.#source = null;
    this.#topicsKey = key;
    clearTimeout(this.#retry);
    if (topics.length === 0 || this.factory === null) {
      this.#setConnected(false, []);
      return;
    }
    const query = `topics=${encodeURIComponent(topics.join(','))}`;
    const source = this.factory(`/api/events?${query}${rate === 'normal' ? '' : `&rate=${rate}`}`);
    this.#source = source;
    source.addEventListener('ready', (event) => {
      const ready = parse((event as MessageEvent<string>).data) as { accepted?: string[] } | null;
      this.#delay = RECONNECT_MIN_MS;
      this.#setConnected(true, ready?.accepted ?? []);
    });
    source.onmessage = (event: MessageEvent<string>) => {
      const message = parse(event.data) as { topic?: string; data?: unknown } | null;
      if (typeof message?.topic !== 'string') return;
      for (const handler of [...(this.#handlers.get(message.topic) ?? [])]) handler(message.data);
    };
    source.onerror = () => {
      if (this.#source !== source) return;
      source.close();
      this.#source = null;
      this.#setConnected(false, []);
      this.#retry = setTimeout(() => {
        this.#topicsKey = '';
        this.#sync();
      }, this.#delay);
      this.#delay = Math.min(this.#delay * 2, RECONNECT_MAX_MS);
    };
  }

  #setConnected(connected: boolean, accepted: string[], notify = true): void {
    const wasConnected = this.state.connected;
    this.state.connected = connected;
    this.state.accepted = accepted;
    if (notify && wasConnected && !connected) for (const callback of [...this.#lost]) callback();
  }
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/** Client partagé par l'onglet. */
export const live = new LiveClient();

export interface LiveQueryOptions {
  /** Sujet (`null` : aucun, la requête reste en polling). */
  topic: MaybeRefOrGetter<string | null>;
  /** Requête mise à jour par le sujet. */
  queryKey: MaybeRefOrGetter<QueryKey>;
  /** `set` : la donnée poussée devient la valeur ; `invalidate` : relecture de l'API. */
  mode?: 'set' | 'invalidate';
  /** Intervalle de polling hors flux (« Normal » si la requête a une famille). */
  fallbackMs: number;
  /** Famille de rafraîchissement : `fallbackMs` suit la cadence du compte (lot 25). */
  family?: RefreshFamily;
  /** Transformation de la donnée poussée avant de la poser (`set`). */
  map?: (data: unknown) => unknown;
  /** Traitement supplémentaire de chaque donnée poussée. */
  onData?: (data: unknown) => void;
}

/**
 * Abonne la requête au sujet et renvoie son intervalle de polling : `false`
 * tant que le flux sert le sujet, `fallbackMs` (adapté à la cadence) sinon.
 */
export function useLiveQuery(
  options: LiveQueryOptions,
  client: LiveClient = live,
): ComputedRef<number | false> {
  const queryClient = useQueryClient();
  let stop: (() => void) | null = null;
  const refresh = () => void queryClient.invalidateQueries({ queryKey: toValue(options.queryKey) });
  watch(
    () => toValue(options.topic),
    (topic) => {
      stop?.();
      stop = null;
      if (topic === null) return;
      stop = client.subscribe(topic, (data) => {
        options.onData?.(data);
        if ((options.mode ?? 'invalidate') === 'set') {
          queryClient.setQueryData(
            toValue(options.queryKey),
            options.map ? options.map(data) : data,
          );
        } else refresh();
      });
    },
    { immediate: true },
  );
  // Repli : relecture immédiate, sans attendre le premier tick du polling.
  const stopLost = client.onLost(refresh);
  onBeforeUnmount(() => {
    stop?.();
    stopLost();
  });
  return computed(() => {
    const topic = toValue(options.topic);
    if (topic !== null && client.isLive(topic)) return false;
    return options.family === undefined || options.fallbackMs <= 0
      ? options.fallbackMs
      : refreshInterval(options.family, options.fallbackMs, client.state.rate);
  });
}

/**
 * Intervalle d'une relecture périodique hors flux temps réel, adapté à la
 * cadence de rafraîchissement du compte (lot 25).
 */
export function useRefreshInterval(
  family: RefreshFamily,
  normalMs: MaybeRefOrGetter<number>,
  client: LiveClient = live,
): ComputedRef<number> {
  return computed(() => refreshInterval(family, toValue(normalMs), client.state.rate));
}

/** Intervalle courant (hors composant, p. ex. dans `useQueries`). */
export function currentRefreshInterval(
  family: RefreshFamily,
  normalMs: number,
  client: LiveClient = live,
): number {
  return refreshInterval(family, normalMs, client.state.rate);
}

/**
 * Abonne un ensemble variable de sujets (une carte par client sur la page
 * Téléchargements) ; `onData` reçoit le sujet et la donnée, `onLost` est
 * appelé quand le flux tombe.
 */
export function useLiveTopics(
  topics: MaybeRefOrGetter<string[]>,
  onData: (topic: string, data: unknown) => void,
  onLost: () => void,
  client: LiveClient = live,
): void {
  const stops = new Map<string, () => void>();
  watch(
    () => toValue(topics),
    (next) => {
      for (const [topic, stop] of stops) {
        if (!next.includes(topic)) {
          stop();
          stops.delete(topic);
        }
      }
      for (const topic of next) {
        if (!stops.has(topic))
          stops.set(
            topic,
            client.subscribe(topic, (data) => {
              onData(topic, data);
            }),
          );
      }
    },
    { immediate: true },
  );
  const stopLost = client.onLost(onLost);
  onBeforeUnmount(() => {
    for (const stop of stops.values()) stop();
    stops.clear();
    stopLost();
  });
}
