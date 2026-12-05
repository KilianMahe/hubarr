// SPDX-License-Identifier: AGPL-3.0-or-later
// Web push (lot 14.2), sans dépendance : `node:crypto` suffit.
//
// - Chiffrement du message (RFC 8291, codage `aes128gcm` du RFC 8188) : clé
//   éphémère P-256 par envoi, secret ECDH avec la clé `p256dh` du navigateur,
//   HKDF avec son secret `auth`, un seul enregistrement AES-128-GCM.
// - Identification du serveur (VAPID, RFC 8292) : jeton JWT ES256 signé par la
//   clé privée de Hubarr (générée une fois, `modules/notifications/web-push.ts`),
//   valable 12 heures, pour l'origine du service de push.
// - Envoi (RFC 8030) : `POST` du corps chiffré à l'adresse de l'abonnement ;
//   404 et 410 signalent un abonnement expiré ou révoqué (`expired`).
//
// Les adresses de push sont en HTTPS (FCM, Mozilla, Apple…) ; le HTTP n'est
// accepté que pour les tests de bout en bout (`HUBARR_WEB_PUSH_ALLOW_HTTP`).

import type { NotificationPriority, WebPushPayload } from '@hubarr/shared';
import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  sign,
  type ECDH,
} from 'node:crypto';
import { isIP } from 'node:net';
import { publicDispatcher } from '../http/base-client';
import { isPublicAddress, publicUrlBlockedReason, type HostResolver } from '../http/url-guard';
import { postJson, type NotifyDeps, type NotifyResult } from './http';

/** Clés VAPID en base64url : point public non compressé (65 octets), scalaire privé (32 octets). */
export interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

export interface WebPushTarget {
  endpoint: string;
  /** Clé publique P-256 du navigateur, base64url. */
  p256dh: string;
  /** Secret d'authentification du navigateur, base64url. */
  auth: string;
}

/** Taille d'enregistrement annoncée : un seul enregistrement par message. */
const RECORD_SIZE = 4096;
/** Durée de conservation par le service de push d'un message non distribué. */
export const WEB_PUSH_TTL_SECONDS = 24 * 60 * 60;
const JWT_LIFETIME_SECONDS = 12 * 60 * 60;

let allowHttp = false;

/**
 * Accepte les adresses de push en HTTP et sur le réseau local (tests de bout
 * en bout seulement : faux service de push).
 */
export function setWebPushAllowHttp(value: boolean | undefined): void {
  allowHttp = value === true;
}

export function webPushAllowsHttp(): boolean {
  return allowHttp;
}

/**
 * Adresse de push acceptable : HTTPS vers l'Internet public. Un simple compte
 * la choisit ; le serveur ne doit pas s'en servir pour joindre le réseau local
 * (PT-GRIS-02, #236).
 */
export async function webPushEndpointBlocked(
  endpoint: string,
  resolve?: HostResolver,
): Promise<boolean> {
  if (allowHttp) return false;
  if (!endpoint.startsWith('https://')) return true;
  return (await publicUrlBlockedReason(endpoint, resolve)) !== null;
}

/** Clé `p256dh` du navigateur : point non compressé de la courbe P-256. */
export function isP256PublicKey(p256dh: string): boolean {
  const point = Buffer.from(p256dh, 'base64url');
  if (point.length !== 65 || point[0] !== 4) return false;
  try {
    createPublicKey({
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: point.subarray(1, 33).toString('base64url'),
        y: point.subarray(33, 65).toString('base64url'),
      },
      format: 'jwk',
    });
    return true;
  } catch {
    return false;
  }
}

export function generateVapidKeys(): VapidKeys {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = privateKey.export({ format: 'jwk' });
  const x = Buffer.from(jwk.x ?? '', 'base64url');
  const y = Buffer.from(jwk.y ?? '', 'base64url');
  return {
    publicKey: Buffer.concat([Buffer.from([4]), x, y]).toString('base64url'),
    privateKey: jwk.d ?? '',
  };
}

function privateKeyObject(keys: VapidKeys) {
  const point = Buffer.from(keys.publicKey, 'base64url');
  return createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: keys.privateKey,
      x: point.subarray(1, 33).toString('base64url'),
      y: point.subarray(33, 65).toString('base64url'),
    },
  });
}

const encodeJson = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Jeton VAPID (JWT ES256) pour l'origine du service de push. */
export function vapidJwt(
  endpoint: string,
  subject: string,
  keys: VapidKeys,
  nowSeconds: number,
): string {
  const header = encodeJson({ typ: 'JWT', alg: 'ES256' });
  const claims = encodeJson({
    aud: new URL(endpoint).origin,
    exp: nowSeconds + JWT_LIFETIME_SECONDS,
    sub: subject,
  });
  const signature = sign('sha256', Buffer.from(`${header}.${claims}`), {
    key: privateKeyObject(keys),
    dsaEncoding: 'ieee-p1363',
  });
  return `${header}.${claims}.${signature.toString('base64url')}`;
}

export interface EncryptOptions {
  /** Sel et clé éphémère imposés (tests). */
  salt?: Buffer;
  ecdh?: ECDH;
}

/** Corps `aes128gcm` : en-tête (sel, taille d'enregistrement, clé éphémère) puis l'enregistrement chiffré. */
export function encryptWebPush(
  plaintext: Buffer,
  target: Pick<WebPushTarget, 'p256dh' | 'auth'>,
  options: EncryptOptions = {},
): Buffer {
  const uaPublic = Buffer.from(target.p256dh, 'base64url');
  const authSecret = Buffer.from(target.auth, 'base64url');
  const ecdh =
    options.ecdh ??
    (() => {
      const generated = createECDH('prime256v1');
      generated.generateKeys();
      return generated;
    })();
  const asPublic = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(uaPublic);
  const salt = options.salt ?? randomBytes(16);

  // RFC 8291 §3.4 : IKM = HKDF(auth, ECDH, "WebPush: info\0" || ua_public || as_public).
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync('sha256', sharedSecret, authSecret, keyInfo, 32));
  // RFC 8188 §2.2 : clé de contenu et nonce.
  const cek = Buffer.from(
    hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16),
  );
  const nonce = Buffer.from(
    hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12),
  );

  // Dernier (et seul) enregistrement : délimiteur 0x02, sans remplissage.
  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  const encrypted = Buffer.concat([
    cipher.update(Buffer.concat([plaintext, Buffer.from([2])])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const header = Buffer.alloc(21);
  salt.copy(header, 0);
  header.writeUInt32BE(RECORD_SIZE, 16);
  header.writeUInt8(asPublic.length, 20);
  return Buffer.concat([header, asPublic, encrypted]);
}

/** Urgence (RFC 8030 §5.3) selon la priorité de l'événement. */
export function webPushUrgency(priority: NotificationPriority): string {
  if (priority <= 1) return 'very-low';
  if (priority === 2) return 'low';
  if (priority === 3) return 'normal';
  return 'high';
}

export interface WebPushOptions {
  vapid: VapidKeys;
  /** Contact du serveur (`sub` du jeton VAPID) : adresse `https:` ou `mailto:`. */
  subject: string;
  priority: NotificationPriority;
  now?: () => number;
}

export function sendWebPush(
  target: WebPushTarget,
  payload: WebPushPayload,
  options: WebPushOptions,
  deps: NotifyDeps = {},
): Promise<NotifyResult> {
  if (!allowHttp) {
    if (!target.endpoint.startsWith('https://')) {
      return Promise.resolve({ ok: false, error: 'blocked', httpStatus: null });
    }
    // Adresse littérale : `lookup` n'est pas appelé pour une IP.
    let host: string;
    try {
      host = new URL(target.endpoint).hostname.replace(/^\[|\]$/g, '');
    } catch {
      return Promise.resolve({ ok: false, error: 'invalid', httpStatus: null });
    }
    if (isIP(host) !== 0 && !isPublicAddress(host)) {
      return Promise.resolve({ ok: false, error: 'blocked', httpStatus: null });
    }
  }
  const nowSeconds = Math.floor((options.now ?? Date.now)() / 1000);
  let body: Buffer;
  let jwt: string;
  try {
    // Clé de l'abonnement hors courbe ou clés VAPID abîmées : exceptions
    // synchrones, transformées en échec pour ne pas interrompre les autres
    // envois ni leur consignation (#247).
    body = encryptWebPush(Buffer.from(JSON.stringify(payload)), target);
    jwt = vapidJwt(target.endpoint, options.subject, options.vapid, nowSeconds);
  } catch {
    return Promise.resolve({ ok: false, error: 'invalid', httpStatus: null });
  }
  return postJson(
    target.endpoint,
    body,
    {
      contentType: 'application/octet-stream',
      headers: {
        'content-encoding': 'aes128gcm',
        ttl: String(WEB_PUSH_TTL_SECONDS),
        urgency: webPushUrgency(options.priority),
        authorization: `vapid t=${jwt}, k=${options.vapid.publicKey}`,
      },
      classify: (status) => (status === 404 || status === 410 ? 'expired' : null),
    },
    // Résolution limitée à l'Internet public, hors tests de bout en bout.
    { ...deps, dispatcher: deps.dispatcher ?? (allowHttp ? undefined : publicDispatcher()) },
  );
}
