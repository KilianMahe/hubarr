// SPDX-License-Identifier: AGPL-3.0-or-later
// Authentification d'un utilisateur auprès d'Emby ou de Jellyfin (lot 29).
//
// Hubarr s'annonce comme un client (`MediaBrowser Client="Hubarr", Device=…,
// DeviceId=…, Version=…`) : en-tête `X-Emby-Authorization` pour Emby,
// `Authorization` pour Jellyfin. La clé d'API du service n'est pas envoyée
// (`skipAuth`) : seul le compte de l'utilisateur compte.
// - identifiant + mot de passe : `POST /Users/AuthenticateByName` ;
// - Quick Connect (Jellyfin) : `POST /QuickConnect/Initiate` (code et secret),
//   `GET /QuickConnect/Connect?Secret=` (sondage), puis
//   `POST /Users/AuthenticateWithQuickConnect`.
// Le jeton obtenu ne sert qu'à fermer aussitôt la session ouverte sur le
// serveur (`POST /Sessions/Logout`) : il n'est jamais conservé. Le mot de
// passe ne part qu'au serveur média ; le client HTTP ne journalise que le
// corps des réponses en erreur, jamais celui des requêtes.

import type { HttpClient } from '../http';
import { UpstreamError } from '../http';
import { record, text } from './common';
import type { EmbyFlavor } from './emby';
import { isEmbyUserId } from './emby-progress';

/** Délai d'un appel d'authentification (le serveur hache le mot de passe). */
export const MEDIA_AUTH_TIMEOUT_MS = 10_000;

/** Identité de Hubarr auprès du serveur média. */
export interface MediaClientIdentity {
  deviceId: string;
  version: string;
}

/** Compte authentifié par le serveur. */
export interface MediaAuthenticatedUser {
  /** Identifiant en minuscules (32 caractères hexadécimaux). */
  id: string;
  name: string;
  disabled: boolean;
  /** Jeton de la session ouverte, à fermer aussitôt (`logout`). */
  accessToken: string | null;
}

/** Demande Quick Connect en cours. */
export interface QuickConnectRequest {
  code: string;
  secret: string;
}

const quote = (value: string) => value.replace(/["\\\r\n]/g, '');

/** En-tête d'autorisation d'un client MediaBrowser, avec le jeton s'il est connu. */
export function mediaBrowserAuthorization(identity: MediaClientIdentity, token?: string): string {
  const parts = [
    `Client="Hubarr"`,
    `Device="Hubarr"`,
    `DeviceId="${quote(identity.deviceId)}"`,
    `Version="${quote(identity.version)}"`,
  ];
  if (token !== undefined) parts.push(`Token="${quote(token)}"`);
  return `MediaBrowser ${parts.join(', ')}`;
}

/** Résultat d'authentification d'Emby ou de Jellyfin ; `null` s'il est illisible. */
export function authenticatedUser(data: unknown): MediaAuthenticatedUser | null {
  const body = record(data);
  const user = record(body.User);
  const id = text(user.Id);
  const name = text(user.Name);
  if (id === null || !isEmbyUserId(id) || name === null) return null;
  return {
    id: id.toLowerCase(),
    name,
    disabled: record(user.Policy).IsDisabled === true,
    accessToken: text(body.AccessToken),
  };
}

/** Statuts d'un refus d'identification (mauvais mot de passe, compte désactivé). */
export function isRejection(error: unknown): boolean {
  return (
    error instanceof UpstreamError &&
    error.kind === 'http' &&
    (error.info.status === 400 || error.info.status === 401 || error.info.status === 403)
  );
}

export class MediaAuthClient {
  constructor(
    private readonly http: HttpClient,
    private readonly flavor: EmbyFlavor,
    private readonly identity: MediaClientIdentity,
  ) {}

  #headers(token?: string): Record<string, string> {
    const name = this.flavor === 'emby' ? 'x-emby-authorization' : 'authorization';
    return { [name]: mediaBrowserAuthorization(this.identity, token) };
  }

  #post(path: string, json: unknown, token?: string) {
    return this.http.request({
      method: 'POST',
      path,
      json,
      headers: this.#headers(token),
      skipAuth: true,
      timeoutMs: MEDIA_AUTH_TIMEOUT_MS,
    });
  }

  /**
   * Identifiant et mot de passe ; `null` si le serveur refuse. Lève une
   * `UpstreamError` si le serveur ne répond pas ou répond autre chose.
   */
  async authenticateByName(
    username: string,
    password: string,
  ): Promise<MediaAuthenticatedUser | null> {
    try {
      const response = await this.#post('/Users/AuthenticateByName', {
        Username: username,
        Pw: password,
      });
      return authenticatedUser(response.data);
    } catch (error) {
      if (isRejection(error)) return null;
      throw error;
    }
  }

  /** Ferme la session ouverte par l'authentification ; sans effet en cas d'échec. */
  async logout(token: string | null): Promise<void> {
    if (token === null) return;
    await this.http
      .request({
        method: 'POST',
        path: '/Sessions/Logout',
        headers: this.#headers(token),
        skipAuth: true,
        responseType: 'none',
        trackHealth: false,
      })
      .catch(() => undefined);
  }

  /** Nouvelle demande Quick Connect ; `null` si le serveur la refuse (désactivé). */
  async quickConnectInitiate(): Promise<QuickConnectRequest | null> {
    try {
      const response = await this.#post('/QuickConnect/Initiate', undefined);
      const body = record(response.data);
      const code = text(body.Code);
      const secret = text(body.Secret);
      return code === null || secret === null ? null : { code, secret };
    } catch (error) {
      if (isRejection(error)) return null;
      throw error;
    }
  }

  /**
   * Demande approuvée dans une application Jellyfin ; `null` si le serveur ne
   * la connaît plus (expirée).
   */
  async quickConnectApproved(secret: string): Promise<boolean | null> {
    try {
      const response = await this.http.request({
        path: '/QuickConnect/Connect',
        query: { Secret: secret },
        headers: this.#headers(),
        skipAuth: true,
      });
      return record(response.data).Authenticated === true;
    } catch (error) {
      if (error instanceof UpstreamError && error.kind === 'http' && error.info.status === 404)
        return null;
      throw error;
    }
  }

  /** Session ouverte par une demande Quick Connect approuvée ; `null` si refusée. */
  async authenticateWithQuickConnect(secret: string): Promise<MediaAuthenticatedUser | null> {
    try {
      const response = await this.#post('/Users/AuthenticateWithQuickConnect', {
        Secret: secret,
      });
      return authenticatedUser(response.data);
    } catch (error) {
      if (isRejection(error) || (error instanceof UpstreamError && error.info.status === 404))
        return null;
      throw error;
    }
  }
}
