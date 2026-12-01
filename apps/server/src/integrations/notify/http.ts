// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi HTTP commun aux canaux de notification (ntfy, Discord, Pushover,
// webhook). Ce ne sont pas des services pilotés par Hubarr : pas de disjoncteur
// ni d'état de santé, mais les mêmes garde-fous que les clients des services
// (agent partagé avec résolution DNS filtrée, http(s) seulement, délais, aucune
// redirection suivie). Jamais d'exception : le résultat dit pourquoi l'envoi a
// échoué.

import type { NotificationErrorCode } from '@hubarr/shared';
import { request, type Dispatcher } from 'undici';
import { defaultDispatcher } from '../http/base-client';
import { BLOCKED_LOOKUP_CODE, staticUrlBlockedReason } from '../http/url-guard';

export const NOTIFY_TIMEOUT_MS = 8_000;
/** Corps d'une réponse d'erreur lu au plus (motif d'un refus Pushover). */
const ERROR_BODY_LIMIT = 4_096;

export type NotifyResult =
  { ok: true } | { ok: false; error: NotificationErrorCode; httpStatus: number | null };

export interface NotifyDeps {
  dispatcher?: Dispatcher | undefined;
  timeoutMs?: number;
}

export interface PostOptions {
  /** Type du corps, JSON par défaut (web push : `application/octet-stream`). */
  contentType?: string;
  headers?: Record<string, string>;
  /** Code d'un refus selon le corps de la réponse (Pushover : clé invalide en 400). */
  classify?: (status: number, body: string) => NotificationErrorCode | null;
}

/** `POST` d'un corps déjà sérialisé (JSON par défaut). */
export async function postJson(
  url: string,
  body: string | Buffer,
  options: PostOptions,
  deps: NotifyDeps,
): Promise<NotifyResult> {
  if (staticUrlBlockedReason(url) !== null)
    return { ok: false, error: 'blocked', httpStatus: null };
  const timeoutMs = deps.timeoutMs ?? NOTIFY_TIMEOUT_MS;
  try {
    const response = await request(url, {
      method: 'POST',
      headers: { 'content-type': options.contentType ?? 'application/json', ...options.headers },
      body,
      dispatcher: deps.dispatcher ?? defaultDispatcher(),
      headersTimeout: timeoutMs,
      bodyTimeout: timeoutMs,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const status = response.statusCode;
    if (status >= 200 && status < 300) {
      await response.body.dump();
      return { ok: true };
    }
    const text = options.classify === undefined ? '' : await readLimited(response.body);
    if (options.classify === undefined) await response.body.dump();
    const code = options.classify?.(status, text) ?? statusCode(status);
    return { ok: false, error: code, httpStatus: status };
  } catch (error) {
    return { ok: false, error: failureCode(error), httpStatus: null };
  }
}

function statusCode(status: number): NotificationErrorCode {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 429) return 'rate_limited';
  return 'http';
}

async function readLimited(body: Dispatcher.ResponseData['body']): Promise<string> {
  let text = '';
  for await (const chunk of body) {
    text += String(chunk);
    if (text.length >= ERROR_BODY_LIMIT) {
      body.destroy();
      break;
    }
  }
  return text.slice(0, ERROR_BODY_LIMIT);
}

function failureCode(error: unknown): NotificationErrorCode {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current !== null && typeof current === 'object'; depth++) {
    const { code, name } = current as { code?: unknown; name?: unknown };
    if (code === BLOCKED_LOOKUP_CODE) return 'blocked';
    if (
      name === 'TimeoutError' ||
      code === 'UND_ERR_HEADERS_TIMEOUT' ||
      code === 'UND_ERR_BODY_TIMEOUT'
    )
      return 'timeout';
    current = (current as { cause?: unknown }).cause;
  }
  return 'network';
}

/** Échec passager, à retenter : réseau, délai, limite de débit, erreur 5xx. */
export function isTransient(result: NotifyResult): boolean {
  if (result.ok) return false;
  if (result.error === 'network' || result.error === 'timeout' || result.error === 'rate_limited')
    return true;
  return result.error === 'http' && result.httpStatus !== null && result.httpStatus >= 500;
}
