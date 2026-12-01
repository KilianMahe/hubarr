// SPDX-License-Identifier: AGPL-3.0-or-later
// Client WebSocket de l'API de TrueNAS SCALE, versions 24.10 et suivantes,
// avec deux transports derrière la même interface (`TrueNasConnection`) :
//
// - `jsonrpc` : JSON-RPC 2.0 sur `/api/current` (25.04 et suivantes) ;
//   abonnement par `core.subscribe`, événements en notifications
//   `collection_update` ;
// - `legacy` : point d'accès historique `/websocket` (24.10), protocole du
//   client officiel (`connect` → `connected`, `method` → `result`, `sub` →
//   `added`/`changed`, `ping` → `pong`).
//
// `/api/current` est tenté d'abord, puis `/websocket` s'il ne s'ouvre pas ;
// l'appelant peut imposer le transport déjà retenu (reconnexion).
//
// Authentification par clé d'API : `auth.login_ex` (`API_KEY_PLAIN`) quand un
// utilisateur est donné (clés liées à un compte, 25.04+), sinon
// `auth.login_with_api_key`. TrueNAS révoque une clé envoyée sans
// chiffrement : l'URL devrait être en https ; `allowSelfSigned` accepte alors
// le certificat auto-signé de TrueNAS sans le vérifier.
//
// Aucune exception brute : une `TrueNasError` dit pourquoi (`network`,
// `blocked`, `timeout`, `auth`, `method`, `protocol`).

import { Agent, WebSocket, type Dispatcher } from 'undici';
import { guardedLookup, urlBlockedReason, type HostResolver } from '../http/url-guard';

export const TRUENAS_CONNECT_TIMEOUT_MS = 6_000;
export const TRUENAS_CALL_TIMEOUT_MS = 10_000;

export type TrueNasTransport = 'jsonrpc' | 'legacy';
export type TrueNasErrorKind = 'network' | 'blocked' | 'timeout' | 'auth' | 'method' | 'protocol';

export class TrueNasError extends Error {
  override readonly name = 'TrueNasError';
  constructor(
    readonly kind: TrueNasErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export interface TrueNasTarget {
  url: string;
  apiKey: string;
  user: string;
  allowSelfSigned: boolean;
}

export interface TrueNasDeps {
  resolve?: HostResolver | undefined;
  /** Agent imposé (tests) ; sinon un agent dédié, TLS strict ou non. */
  dispatcher?: Dispatcher | undefined;
}

/** Adresses WebSocket des deux transports d'après l'URL saisie (`https://nas` → `wss://nas/…`). */
export function endpointsOf(url: string): Record<TrueNasTransport, string> {
  const base = url
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/(api\/current|websocket)$/, '')
    .replace(/^http(s?):\/\//i, 'ws$1://');
  return { jsonrpc: `${base}/api/current`, legacy: `${base}/websocket` };
}

/** URL en clair (http/ws) : la clé d'API passerait sans chiffrement. */
export function isInsecureUrl(url: string): boolean {
  return /^(http|ws):\/\//i.test(url.trim());
}

const strictAgent = new Agent({ connect: { lookup: guardedLookup } });
const lenientAgent = new Agent({ connect: { lookup: guardedLookup, rejectUnauthorized: false } });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

interface Pending {
  resolve: (value: unknown) => void;
  reject: (error: TrueNasError) => void;
  timer: NodeJS.Timeout;
}

export interface TrueNasConnection {
  readonly transport: TrueNasTransport;
  readonly closed: boolean;
  call(method: string, params?: unknown[], timeoutMs?: number): Promise<unknown>;
  /** Abonnement à un événement (`reporting.realtime`) ; `onEvent` reçoit ses champs. */
  subscribe(name: string, onEvent: (fields: unknown) => void): Promise<void>;
  /** Appelé à la fermeture (perte de connexion comprise). */
  onClose(listener: () => void): void;
  close(): void;
}

class Connection implements TrueNasConnection {
  readonly #ws: WebSocket;
  readonly #pending = new Map<string, Pending>();
  readonly #events = new Map<string, (fields: unknown) => void>();
  readonly #closeListeners: (() => void)[] = [];
  #nextId = 1;
  #closed = false;

  constructor(
    ws: WebSocket,
    readonly transport: TrueNasTransport,
  ) {
    this.#ws = ws;
    ws.addEventListener('message', (event) => {
      this.#receive(typeof event.data === 'string' ? event.data : '');
    });
    ws.addEventListener('close', () => {
      this.#closed = true;
      for (const pending of this.#pending.values()) {
        clearTimeout(pending.timer);
        pending.reject(new TrueNasError('network', 'connexion fermée'));
      }
      this.#pending.clear();
      for (const listener of this.#closeListeners) listener();
    });
  }

  get closed(): boolean {
    return this.#closed;
  }

  onClose(listener: () => void): void {
    this.#closeListeners.push(listener);
  }

  call(method: string, params: unknown[] = [], timeoutMs = TRUENAS_CALL_TIMEOUT_MS) {
    if (this.#closed) return Promise.reject(new TrueNasError('network', 'connexion fermée'));
    const id = String(this.#nextId++);
    return new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject(new TrueNasError('timeout', `${method} : délai dépassé`));
      }, timeoutMs);
      this.#pending.set(id, { resolve, reject, timer });
      this.#send(
        this.transport === 'jsonrpc'
          ? { jsonrpc: '2.0', id, method, params }
          : { msg: 'method', id, method, params },
      );
    });
  }

  async subscribe(name: string, onEvent: (fields: unknown) => void): Promise<void> {
    this.#events.set(name.split(':')[0] ?? name, onEvent);
    if (this.transport === 'jsonrpc') {
      await this.call('core.subscribe', [name]);
      return;
    }
    this.#send({ msg: 'sub', id: `sub-${String(this.#nextId++)}`, name });
  }

  close(): void {
    if (!this.#closed) this.#ws.close();
  }

  #send(message: object): void {
    try {
      this.#ws.send(JSON.stringify(message));
    } catch {
      this.close();
    }
  }

  #receive(raw: string): void {
    let message: unknown;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (!isRecord(message)) return;
    if (this.transport === 'legacy' && message.msg === 'ping') {
      this.#send({ msg: 'pong', id: message.id });
      return;
    }
    // Événements : `collection_update` (JSON-RPC) ou `added`/`changed` (historique).
    const update =
      message.method === 'collection_update' && isRecord(message.params)
        ? message.params
        : message.msg === 'added' || message.msg === 'changed'
          ? message
          : null;
    if (update !== null) {
      const collection = typeof update.collection === 'string' ? update.collection : '';
      this.#events.get(collection.split(':')[0] ?? collection)?.(update.fields);
      return;
    }
    const id =
      typeof message.id === 'string' || typeof message.id === 'number' ? String(message.id) : null;
    const pending = id === null ? undefined : this.#pending.get(id);
    if (id === null || pending === undefined) return;
    if (this.transport === 'legacy' && message.msg !== 'result') return;
    this.#pending.delete(id);
    clearTimeout(pending.timer);
    if (message.error !== undefined && message.error !== null) {
      pending.reject(errorOf(message.error));
    } else {
      pending.resolve(message.result);
    }
  }
}

/** Erreur d'appel : méthode inconnue, refus d'accès ou autre échec de la méthode. */
function errorOf(error: unknown): TrueNasError {
  if (!isRecord(error)) return new TrueNasError('method', 'erreur inconnue');
  const data = isRecord(error.data) ? error.data : error;
  const reason = [error.message, data.reason, data.errname]
    .filter((value): value is string => typeof value === 'string')
    .join(' · ');
  const code = typeof error.code === 'number' ? error.code : null;
  const errno = typeof data.error === 'number' ? data.error : null;
  // -32601 : méthode inconnue (JSON-RPC) ; EACCES (13) / EPERM (1) : refusé.
  if (errno === 13 || errno === 1 || /ENOTAUTHENTICATED|EACCES|not authenticated/i.test(reason))
    return new TrueNasError('auth', reason || 'accès refusé');
  if (code === -32601 || /method does not exist|ENOMETHOD/i.test(reason))
    return new TrueNasError('method', reason || 'méthode inconnue');
  return new TrueNasError('method', reason || 'échec de la méthode');
}

/** Ouvre un transport ; rejette si la connexion (ou la poignée de main historique) échoue. */
function open(
  url: string,
  transport: TrueNasTransport,
  dispatcher: Dispatcher,
): Promise<Connection> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ws = new WebSocket(url, { dispatcher });
    const fail = (error: TrueNasError) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // déjà fermé
      }
      reject(error);
    };
    const timer = setTimeout(() => {
      fail(new TrueNasError('timeout', 'connexion trop longue'));
    }, TRUENAS_CONNECT_TIMEOUT_MS);
    const done = (connection: Connection) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(connection);
    };
    ws.addEventListener('error', () => {
      fail(new TrueNasError('network', 'connexion impossible'));
    });
    ws.addEventListener('close', () => {
      fail(new TrueNasError('network', 'connexion refusée'));
    });
    ws.addEventListener('open', () => {
      if (transport === 'jsonrpc') {
        done(new Connection(ws, transport));
        return;
      }
      const onHandshake = (event: MessageEvent) => {
        let message: unknown;
        try {
          message = JSON.parse(typeof event.data === 'string' ? event.data : '');
        } catch {
          return;
        }
        if (!isRecord(message)) return;
        if (message.msg === 'connected') {
          ws.removeEventListener('message', onHandshake);
          done(new Connection(ws, transport));
        } else if (message.msg === 'failed') {
          fail(new TrueNasError('protocol', 'version du protocole refusée'));
        }
      };
      ws.addEventListener('message', onHandshake);
      ws.send(JSON.stringify({ msg: 'connect', version: '1', support: ['1'] }));
    });
  });
}

async function login(connection: Connection, target: TrueNasTarget): Promise<void> {
  if (target.user !== '' && connection.transport === 'jsonrpc') {
    const result = await connection.call('auth.login_ex', [
      { mechanism: 'API_KEY_PLAIN', username: target.user, api_key: target.apiKey },
    ]);
    if (isRecord(result) && result.response_type === 'SUCCESS') return;
    throw new TrueNasError('auth', 'clé d’API refusée');
  }
  let ok: unknown;
  try {
    ok = await connection.call('auth.login_with_api_key', [target.apiKey]);
  } catch (error) {
    if (error instanceof TrueNasError && error.kind === 'method')
      throw new TrueNasError('auth', 'clé d’API refusée (renseignez l’utilisateur de la clé)');
    throw error;
  }
  if (ok !== true) throw new TrueNasError('auth', 'clé d’API refusée');
}

/**
 * Connexion authentifiée : `preferred` impose un transport, sinon
 * `/api/current` puis `/websocket`. L'échec d'authentification ne déclenche
 * pas de repli.
 */
export async function connectTrueNas(
  target: TrueNasTarget,
  deps: TrueNasDeps = {},
  preferred?: TrueNasTransport,
): Promise<TrueNasConnection> {
  if ((await urlBlockedReason(target.url, deps.resolve)) !== null)
    throw new TrueNasError('blocked', 'adresse refusée');
  const dispatcher = deps.dispatcher ?? (target.allowSelfSigned ? lenientAgent : strictAgent);
  const endpoints = endpointsOf(target.url);
  const order: TrueNasTransport[] = preferred === undefined ? ['jsonrpc', 'legacy'] : [preferred];
  let first: TrueNasError | null = null;
  for (const transport of order) {
    let connection: Connection;
    try {
      connection = await open(endpoints[transport], transport, dispatcher);
    } catch (error) {
      first ??= error instanceof TrueNasError ? error : new TrueNasError('network', String(error));
      continue;
    }
    try {
      await login(connection, target);
      return connection;
    } catch (error) {
      connection.close();
      throw error instanceof TrueNasError ? error : new TrueNasError('protocol', String(error));
    }
  }
  throw first ?? new TrueNasError('network', 'connexion impossible');
}
