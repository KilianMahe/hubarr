// SPDX-License-Identifier: AGPL-3.0-or-later
// Débit de réception en direct dans le menu latéral (plan des écarts B2) :
// abonnement, sur toutes les pages, aux sujets du flux temps réel des clients
// de téléchargement configurés et lisibles (`downloads.<client>`,
// `downloads.usenet.<client>`). Aucune relecture HTTP : sans flux, rien n'est
// affiché (le compteur de téléchargements actifs reste).

import { USENET_CLIENTS, type TorrentClientId } from '@hubarr/shared';
import { computed, onBeforeUnmount, reactive, watch, type ComputedRef } from 'vue';
import { live } from './live';
import { isConfigured } from './services';
import { useSessionStore } from './stores/session';

const TORRENTS: readonly TorrentClientId[] = ['qbittorrent', 'deluge', 'transmission'];

/** Débit (octets/s) par client, tel que poussé par le flux. */
export const downloadSpeeds = reactive<Record<string, number>>({});

const topicOf = (client: string) =>
  (TORRENTS as readonly string[]).includes(client)
    ? `downloads.${client}`
    : `downloads.usenet.${client}`;

/** Débit découpé en valeur et préfixe d'unité (`''` : octets). */
export interface SpeedParts {
  value: number;
  /** Décimales à afficher : une sous 10, aucune au-delà. */
  digits: 0 | 1;
  unit: 'G' | 'M' | 'K' | '';
}

export function speedParts(bytesPerSecond: number): SpeedParts {
  const units: [number, SpeedParts['unit']][] = [
    [1024 ** 3, 'G'],
    [1024 ** 2, 'M'],
    [1024, 'K'],
  ];
  for (const [size, unit] of units) {
    if (bytesPerSecond >= size) {
      const value = bytesPerSecond / size;
      return { value, digits: value < 10 ? 1 : 0, unit };
    }
  }
  return { value: Math.round(bytesPerSecond), digits: 0, unit: '' };
}

/** Valeur d'un débit découpé, formatée dans la langue de l'interface (« 4,0 », « 22 »). */
export const formatSpeedValue = (parts: SpeedParts, locale: string): string =>
  parts.value.toLocaleString(locale, {
    minimumFractionDigits: parts.digits,
    maximumFractionDigits: parts.digits,
  });

/** « 4,0M », « 512K », « 980 » : débit compact en octets/s, pour une pastille. */
export function compactSpeed(bytesPerSecond: number, locale: string): string {
  const parts = speedParts(bytesPerSecond);
  return `${formatSpeedValue(parts, locale)}${parts.unit}`;
}

/** Somme des débits des clients suivis ; s'abonne tant que le composant vit. */
export function useLiveDownloadSpeed(): ComputedRef<number> {
  const session = useSessionStore();
  const clients = computed(() =>
    [...TORRENTS, ...USENET_CLIENTS].filter(
      (id) => isConfigured(session.services, id) && session.can(id, null, 'read'),
    ),
  );
  const stops = new Map<string, () => void>();
  watch(
    clients,
    (list) => {
      for (const [client, stop] of stops) {
        if (list.includes(client as (typeof list)[number])) continue;
        stop();
        stops.delete(client);
        Reflect.deleteProperty(downloadSpeeds, client);
      }
      for (const client of list) {
        if (stops.has(client)) continue;
        stops.set(
          client,
          live.subscribe(topicOf(client), (data) => {
            const speed = (data as { dlSpeed?: unknown } | null)?.dlSpeed;
            downloadSpeeds[client] = typeof speed === 'number' && speed > 0 ? speed : 0;
          }),
        );
      }
    },
    { immediate: true },
  );
  onBeforeUnmount(() => {
    for (const stop of stops.values()) stop();
    stops.clear();
  });
  return computed(() =>
    clients.value.reduce((sum, client) => sum + (downloadSpeeds[client] ?? 0), 0),
  );
}
