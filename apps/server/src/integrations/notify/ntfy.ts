// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi d'une notification à un serveur ntfy (publication JSON : `POST` sur la
// racine du serveur, topic dans le corps). Authentification par jeton
// (`Bearer`) ou utilisateur et mot de passe (`Basic`).

import type { NtfyAuthMode } from '@hubarr/shared';
import { basicAuthHeader } from '../http/auth';
import { postJson, type NotifyDeps, type NotifyResult } from './http';
import type { NotifyMessage } from './message';

export interface NtfyTarget {
  type: 'ntfy';
  serverUrl: string;
  topic: string;
  auth: NtfyAuthMode;
  token: string;
  user: string;
  password: string;
}

export function ntfyAuthHeaders(target: NtfyTarget): Record<string, string> {
  if (target.auth === 'token' && target.token !== '') {
    return { authorization: `Bearer ${target.token}` };
  }
  if (target.auth === 'basic' && target.user !== '') {
    return { authorization: basicAuthHeader(target.user, target.password) };
  }
  return {};
}

export function sendNtfy(
  target: NtfyTarget,
  message: NotifyMessage,
  deps: NotifyDeps = {},
): Promise<NotifyResult> {
  const body = {
    topic: target.topic,
    title: message.title,
    message: message.message,
    priority: message.priority,
    tags: [...message.tags],
    ...(message.click === undefined ? {} : { click: message.click }),
    ...(message.image === undefined ? {} : { attach: message.image }),
    ...(message.link === undefined
      ? {}
      : { actions: [{ action: 'view', label: message.link.label, url: message.link.url }] }),
  };
  return postJson(
    `${target.serverUrl.replace(/\/+$/, '')}/`,
    JSON.stringify(body),
    { headers: ntfyAuthHeaders(target) },
    deps,
  );
}
