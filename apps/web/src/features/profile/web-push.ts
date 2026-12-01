// SPDX-License-Identifier: AGPL-3.0-or-later
// Web push côté navigateur (lot 14.2) : prise en charge, permission,
// abonnement auprès du service de push du navigateur par le service worker de
// la PWA (`public/sw.js`). Le serveur garde l'abonnement
// (`/api/profil/notifications`) ; ici, on ne fait que le créer ou le retirer.

import type { WebPushSubscribe } from '@hubarr/shared';

/** `insecure` : page servie en HTTP hors `localhost`, le navigateur refuse le push. */
export type PushSupport = 'supported' | 'insecure' | 'unsupported';

/** Délai d'attente du service worker avant d'abandonner un abonnement. */
const WORKER_TIMEOUT_MS = 10_000;

export class PushPermissionError extends Error {
  override readonly name = 'PushPermissionError';
}

export function pushSupport(): PushSupport {
  if (!window.isSecureContext) return 'insecure';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    return 'unsupported';
  return 'supported';
}

export function notificationPermission(): NotificationPermission {
  return 'Notification' in window ? Notification.permission : 'default';
}

export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function bytesToBase64Url(buffer: ArrayBuffer | null): string {
  if (buffer === null) return '';
  let binary = '';
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Marqueurs du User-Agent, du plus précis au plus général (Edge et Opera se
// disent aussi Chrome, Chrome se dit aussi Safari).
const BROWSERS: readonly [string, string][] = [
  ['Edg/', 'Edge'],
  ['OPR/', 'Opera'],
  ['Firefox/', 'Firefox'],
  ['Chrome/', 'Chrome'],
  ['Safari/', 'Safari'],
];
const SYSTEMS: readonly [string, string][] = [
  ['Android', 'Android'],
  ['iPhone', 'iOS'],
  ['iPad', 'iOS'],
  ['Windows', 'Windows'],
  ['Macintosh', 'macOS'],
  ['CrOS', 'ChromeOS'],
  ['Linux', 'Linux'],
];

const firstMatch = (userAgent: string, markers: readonly [string, string][]) =>
  markers.find(([marker]) => userAgent.includes(marker))?.[1];

/** Nom lisible de l'appareil : navigateur et système. */
export function deviceLabel(userAgent: string): string {
  return [firstMatch(userAgent, BROWSERS), firstMatch(userAgent, SYSTEMS)]
    .filter(Boolean)
    .join(' · ');
}

/** Service worker existant ; `null` s'il n'est pas (encore) enregistré. */
async function registration(): Promise<ServiceWorkerRegistration | null> {
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

/** Adresse de l'abonnement de ce navigateur, `null` s'il n'est pas abonné. */
export async function currentEndpoint(): Promise<string | null> {
  if (pushSupport() !== 'supported') return null;
  const subscription = await (await registration())?.pushManager.getSubscription();
  return subscription?.endpoint ?? null;
}

function readyWorker(): Promise<ServiceWorkerRegistration> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_resolve, reject) =>
      setTimeout(() => {
        reject(new Error('service worker unavailable'));
      }, WORKER_TIMEOUT_MS),
    ),
  ]);
}

/**
 * Demande la permission puis abonne ce navigateur avec la clé VAPID de Hubarr ;
 * un abonnement fait avec une autre clé est remplacé.
 */
export async function subscribeBrowser(
  publicKey: string,
): Promise<Pick<WebPushSubscribe, 'endpoint' | 'keys'>> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new PushPermissionError(permission);
  const worker = await readyWorker();
  const key = base64UrlToBytes(publicKey);
  const existing = await worker.pushManager.getSubscription();
  if (existing !== null) {
    const current = existing.options.applicationServerKey;
    if (current === null || bytesToBase64Url(current) !== publicKey) await existing.unsubscribe();
  }
  const subscription = await worker.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
  return {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: bytesToBase64Url(subscription.getKey('p256dh')),
      auth: bytesToBase64Url(subscription.getKey('auth')),
    },
  };
}

/** Retire l'abonnement de ce navigateur auprès du service de push. */
export async function unsubscribeBrowser(): Promise<void> {
  if (pushSupport() !== 'supported') return;
  const subscription = await (await registration())?.pushManager.getSubscription();
  await subscription?.unsubscribe();
}
