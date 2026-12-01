// SPDX-License-Identifier: AGPL-3.0-or-later
// Événements de Plex (lot 17) : WebSocket `/:/websockets/notifications`,
// jeton en en-tête. Seuls deux types servent :
// - `playing` (`PlaySessionStateNotification`) : une lecture démarre, avance
//   ou change de pistes ;
// - `timeline` (`TimelineEntry`) : un épisode (`type` 4) a fini d'être
//   traité par la bibliothèque (`state` 5), à l'ajout comme à l'actualisation.

import { Agent, WebSocket, type Dispatcher } from 'undici';
import { guardedLookup, urlBlockedReason, type HostResolver } from '../http/url-guard';
import { int, record, rows, text } from './common';

export const PLEX_SOCKET_CONNECT_TIMEOUT_MS = 8_000;

export type PlexNotification = { type: 'playing' } | { type: 'timeline'; items: string[] };

/** Message de Plex ; `null` s'il ne sert pas. */
export function parsePlexNotification(raw: string): PlexNotification | null {
  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch {
    return null;
  }
  const body = record(record(message).NotificationContainer);
  const type = text(body.type);
  if (type === 'playing')
    return rows(body.PlaySessionStateNotification).length > 0 ? { type } : null;
  if (type !== 'timeline') return null;
  const items = rows(body.TimelineEntry).flatMap((entry) => {
    const id = text(entry.itemID);
    return int(entry.type) === 4 &&
      int(entry.state) === 5 &&
      text(entry.identifier) === 'com.plexapp.plugins.library' &&
      id !== null
      ? [id]
      : [];
  });
  return items.length > 0 ? { type, items } : null;
}

/** Adresse WebSocket d'après l'URL du serveur (`https://plex:32400` → `wss://plex:32400/…`). */
export function plexSocketUrl(url: string): string {
  return `${url
    .trim()
    .replace(/\/+$/, '')
    .replace(/^http(s?):\/\//i, 'ws$1://')}/:/websockets/notifications`;
}

export interface PlexSocket {
  close(): void;
}

export interface PlexSocketTarget {
  url: string;
  token: string;
}

export interface PlexSocketHandlers {
  message(notification: PlexNotification): void;
  /** Connexion perdue (pas appelé après `close()`). */
  closed(): void;
}

export type PlexSocketConnector = (
  target: PlexSocketTarget,
  handlers: PlexSocketHandlers,
) => Promise<PlexSocket>;

const agent = new Agent({ connect: { lookup: guardedLookup } });

/** Connexion réelle ; rejette si l'adresse est refusée ou si la connexion échoue. */
export function plexSocketConnector(
  deps: { resolve?: HostResolver | undefined; dispatcher?: Dispatcher | undefined } = {},
): PlexSocketConnector {
  return async (target, handlers) => {
    if ((await urlBlockedReason(target.url, deps.resolve)) !== null)
      throw new Error('adresse refusée');
    return new Promise((resolve, reject) => {
      let open = false;
      let closing = false;
      const ws = new WebSocket(plexSocketUrl(target.url), {
        dispatcher: deps.dispatcher ?? agent,
        headers: { 'X-Plex-Token': target.token, Accept: 'application/json' },
      });
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('connexion trop longue'));
      }, PLEX_SOCKET_CONNECT_TIMEOUT_MS);
      timer.unref();
      ws.addEventListener('open', () => {
        open = true;
        clearTimeout(timer);
        resolve({
          close() {
            closing = true;
            ws.close();
          },
        });
      });
      ws.addEventListener('message', (event: MessageEvent) => {
        if (typeof event.data !== 'string') return;
        const notification = parsePlexNotification(event.data);
        if (notification !== null) handlers.message(notification);
      });
      ws.addEventListener('close', () => {
        clearTimeout(timer);
        if (!open) reject(new Error('connexion refusée'));
        else if (!closing) handlers.closed();
      });
      ws.addEventListener('error', () => {
        // Suivi de `close`, qui conclut.
      });
    });
  };
}
