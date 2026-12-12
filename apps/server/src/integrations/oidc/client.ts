// SPDX-License-Identifier: AGPL-3.0-or-later
// Client OpenID Connect (lot 40) : Authentik, Authelia, Keycloak, Pocket ID…
//
// - Découverte : `<émetteur>/.well-known/openid-configuration` (point
//   d'autorisation, de jeton, userinfo, clés `jwks_uri`), en cache 10 min.
// - Autorisation : flux « authorization code » avec PKCE (S256), `state` et
//   `nonce` tirés au hasard et gardés en session par l'appelant.
// - Jeton : échange du code (client confidentiel : `client_secret_basic`, ou
//   `client_secret_post` si le fournisseur n'accepte que lui ; client public :
//   `client_id` seul), puis vérification de l'ID token : signature (RS*, PS*,
//   ES*, EdDSA ; jamais `none` ni HS*), émetteur, audience, `azp`, échéance et
//   `nonce`. Les claims de `userinfo` complètent ceux de l'ID token (Authelia
//   ne met plus l'adresse dans l'ID token), pour le même `sub` seulement.
//
// Les appels passent par l'agent partagé (`defaultDispatcher` : pas d'adresse
// de lien local) avec un délai fixe. Lève `OidcError` en cas d'échec.

import {
  createHash,
  createPublicKey,
  randomBytes,
  verify,
  type KeyObject,
  type webcrypto,
} from 'node:crypto';
import { request, type Dispatcher } from 'undici';
import { defaultDispatcher } from '../http/base-client';
import { readCappedText } from '../http/body-limit';

// Depuis @types/node 26, le type n'existe plus que sous `webcrypto`.
type JsonWebKey = webcrypto.JsonWebKey;

export const OIDC_TIMEOUT_MS = 8_000;
/** Durée de vie du cache de découverte et des clés. */
const DISCOVERY_TTL_MS = 10 * 60_000;
/** Tolérance d'horloge sur `exp`, `iat` et `nbf`. */
const CLOCK_SKEW_S = 120;
/** Taille maximale d'une réponse du fournisseur. */
const MAX_BODY_BYTES = 1024 * 1024;

export const OIDC_SCOPES = 'openid profile email';

/** Raison d'un échec, traduite en code d'erreur d'API par l'appelant. */
export type OidcErrorKind =
  /** Fournisseur injoignable ou réponse HTTP en erreur. */
  | 'unreachable'
  /** Document de découverte, jeton ou clés illisibles ou incohérents. */
  | 'invalid'
  /** Code refusé par le point de jeton (expiré, déjà utilisé, mauvais secret). */
  | 'rejected';

export class OidcError extends Error {
  override readonly name = 'OidcError';
  constructor(
    readonly kind: OidcErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export interface OidcDeps {
  dispatcher?: Dispatcher | undefined;
  now?: () => number;
}

export interface OidcProvider {
  /** Émetteur annoncé par la découverte (comparé tel quel au `iss` des jetons). */
  issuer: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  userinfoEndpoint: string | null;
  jwksUri: string;
  /** Méthodes d'authentification du client acceptées par le point de jeton. */
  tokenAuthMethods: string[];
}

export interface OidcClientConfig {
  clientId: string;
  /** Vide : client public (PKCE seul). */
  clientSecret: string;
}

/** Identité lue dans l'ID token, complétée par `userinfo`. */
export interface OidcIdentity {
  issuer: string;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  username: string | null;
}

interface Cached<T> {
  value: T;
  expiresAt: number;
}

const discoveryCache = new Map<string, Cached<OidcProvider>>();
const jwksCache = new Map<string, Cached<JsonWebKey[]>>();

/** Vide les caches (tests, changement de réglage). */
export function clearOidcCache(): void {
  discoveryCache.clear();
  jwksCache.clear();
}

function nowOf(deps: OidcDeps): number {
  return (deps.now ?? Date.now)();
}

async function call(
  url: string,
  deps: OidcDeps,
  init: { method?: 'GET' | 'POST'; headers?: Record<string, string>; body?: string } = {},
): Promise<{ status: number; body: string }> {
  let response;
  try {
    response = await request(url, {
      method: init.method ?? 'GET',
      headers: { accept: 'application/json', ...init.headers },
      ...(init.body === undefined ? {} : { body: init.body }),
      dispatcher: deps.dispatcher ?? defaultDispatcher(),
      headersTimeout: OIDC_TIMEOUT_MS,
      bodyTimeout: OIDC_TIMEOUT_MS,
      signal: AbortSignal.timeout(OIDC_TIMEOUT_MS),
    });
  } catch (error) {
    throw new OidcError(
      'unreachable',
      `${url} : ${error instanceof Error ? error.message : 'échec'}`,
    );
  }
  let body: string;
  try {
    // Plafond appliqué pendant la lecture, réponse découpée comprise (#250).
    body = await readCappedText(response.body, MAX_BODY_BYTES, response.headers['content-length']);
  } catch {
    throw new OidcError('invalid', `${url} : réponse trop longue`);
  }
  return { status: response.statusCode, body };
}

function parseJson(url: string, body: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new OidcError('invalid', `${url} : réponse illisible`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new OidcError('invalid', `${url} : réponse illisible`);
  }
  return parsed as Record<string, unknown>;
}

async function getJson(url: string, deps: OidcDeps): Promise<Record<string, unknown>> {
  const { status, body } = await call(url, deps);
  if (status < 200 || status >= 300) {
    throw new OidcError('unreachable', `${url} : HTTP ${String(status)}`);
  }
  return parseJson(url, body);
}

const str = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? value : null;

function httpUrlOf(value: unknown, field: string): string {
  const text = str(value);
  if (text === null || !/^https?:\/\//i.test(text)) {
    throw new OidcError('invalid', `découverte : ${field} absent ou invalide`);
  }
  return text;
}

/** Émetteur saisi sans barre finale (comparaison seulement). */
const trimSlash = (value: string) => value.replace(/\/+$/, '');

/** Lit le document de découverte de l'émetteur (en cache 10 min). */
export async function discover(issuerUrl: string, deps: OidcDeps = {}): Promise<OidcProvider> {
  const key = trimSlash(issuerUrl);
  const cached = discoveryCache.get(key);
  if (cached !== undefined && cached.expiresAt > nowOf(deps)) return cached.value;

  const url = `${key}/.well-known/openid-configuration`;
  const document = await getJson(url, deps);
  const issuer = str(document.issuer);
  // L'émetteur annoncé doit être celui saisi (à la barre finale près).
  if (issuer === null || trimSlash(issuer) !== key) {
    throw new OidcError('invalid', `découverte : émetteur « ${issuer ?? ''} » inattendu`);
  }
  const methods = Array.isArray(document.token_endpoint_auth_methods_supported)
    ? document.token_endpoint_auth_methods_supported.filter(
        (item): item is string => typeof item === 'string',
      )
    : [];
  const provider: OidcProvider = {
    issuer,
    authorizationEndpoint: httpUrlOf(document.authorization_endpoint, 'authorization_endpoint'),
    tokenEndpoint: httpUrlOf(document.token_endpoint, 'token_endpoint'),
    userinfoEndpoint:
      document.userinfo_endpoint === undefined
        ? null
        : httpUrlOf(document.userinfo_endpoint, 'userinfo_endpoint'),
    jwksUri: httpUrlOf(document.jwks_uri, 'jwks_uri'),
    // Valeur par défaut de la spécification quand la liste est absente.
    tokenAuthMethods: methods.length === 0 ? ['client_secret_basic'] : methods,
  };
  discoveryCache.set(key, { value: provider, expiresAt: nowOf(deps) + DISCOVERY_TTL_MS });
  return provider;
}

const base64url = (buffer: Buffer) => buffer.toString('base64url');

/** Valeur aléatoire (state, nonce, vérificateur PKCE) : 32 octets en base64url. */
export function randomToken(): string {
  return base64url(randomBytes(32));
}

/** Défi PKCE S256 d'un vérificateur. */
export function pkceChallenge(verifier: string): string {
  return base64url(createHash('sha256').update(verifier).digest());
}

export function authorizationUrl(
  provider: OidcProvider,
  params: {
    clientId: string;
    redirectUri: string;
    state: string;
    nonce: string;
    codeVerifier: string;
  },
): string {
  const url = new URL(provider.authorizationEndpoint);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('scope', OIDC_SCOPES);
  url.searchParams.set('state', params.state);
  url.searchParams.set('nonce', params.nonce);
  url.searchParams.set('code_challenge', pkceChallenge(params.codeVerifier));
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

/** Encodage `application/x-www-form-urlencoded` d'un identifiant (RFC 6749 §2.3.1). */
const formEncode = (value: string) => encodeURIComponent(value).replace(/%20/g, '+');

async function exchangeCode(
  provider: OidcProvider,
  client: OidcClientConfig,
  params: { code: string; redirectUri: string; codeVerifier: string },
  deps: OidcDeps,
): Promise<{ idToken: string; accessToken: string | null }> {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code: params.code,
    redirect_uri: params.redirectUri,
    code_verifier: params.codeVerifier,
  });
  const headers: Record<string, string> = {
    'content-type': 'application/x-www-form-urlencoded',
  };
  if (client.clientSecret === '') {
    body.set('client_id', client.clientId);
  } else if (
    !provider.tokenAuthMethods.includes('client_secret_basic') &&
    provider.tokenAuthMethods.includes('client_secret_post')
  ) {
    body.set('client_id', client.clientId);
    body.set('client_secret', client.clientSecret);
  } else {
    const credentials = `${formEncode(client.clientId)}:${formEncode(client.clientSecret)}`;
    headers.authorization = `Basic ${Buffer.from(credentials).toString('base64')}`;
  }
  const { status, body: text } = await call(provider.tokenEndpoint, deps, {
    method: 'POST',
    headers,
    body: body.toString(),
  });
  if (status === 400 || status === 401) {
    throw new OidcError('rejected', `point de jeton : HTTP ${String(status)}`);
  }
  if (status < 200 || status >= 300) {
    throw new OidcError('unreachable', `point de jeton : HTTP ${String(status)}`);
  }
  const tokens = parseJson(provider.tokenEndpoint, text);
  const idToken = str(tokens.id_token);
  if (idToken === null) throw new OidcError('invalid', 'point de jeton : id_token absent');
  return { idToken, accessToken: str(tokens.access_token) };
}

interface JwtParts {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signed: Buffer;
  signature: Buffer;
}

function decodeSegment(segment: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  } catch {
    throw new OidcError('invalid', 'id_token illisible');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new OidcError('invalid', 'id_token illisible');
  }
  return parsed as Record<string, unknown>;
}

export function decodeJwt(token: string): JwtParts {
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((part) => !/^[A-Za-z0-9_-]*$/.test(part))) {
    throw new OidcError('invalid', 'id_token illisible');
  }
  const [header = '', payload = '', signature = ''] = parts;
  return {
    header: decodeSegment(header),
    payload: decodeSegment(payload),
    signed: Buffer.from(`${header}.${payload}`),
    signature: Buffer.from(signature, 'base64url'),
  };
}

/** Algorithmes acceptés : empreinte, type de clé et options de vérification. */
const ALGORITHMS: Record<
  string,
  { hash: string | null; kty: string; options?: { padding?: number; dsaEncoding?: 'ieee-p1363' } }
> = {
  RS256: { hash: 'sha256', kty: 'RSA' },
  RS384: { hash: 'sha384', kty: 'RSA' },
  RS512: { hash: 'sha512', kty: 'RSA' },
  // RSA_PKCS1_PSS_PADDING = 6 (`crypto.constants`).
  PS256: { hash: 'sha256', kty: 'RSA', options: { padding: 6 } },
  PS384: { hash: 'sha384', kty: 'RSA', options: { padding: 6 } },
  PS512: { hash: 'sha512', kty: 'RSA', options: { padding: 6 } },
  ES256: { hash: 'sha256', kty: 'EC', options: { dsaEncoding: 'ieee-p1363' } },
  ES384: { hash: 'sha384', kty: 'EC', options: { dsaEncoding: 'ieee-p1363' } },
  ES512: { hash: 'sha512', kty: 'EC', options: { dsaEncoding: 'ieee-p1363' } },
  EdDSA: { hash: null, kty: 'OKP' },
};

async function keysOf(
  provider: OidcProvider,
  deps: OidcDeps,
  refresh: boolean,
): Promise<JsonWebKey[]> {
  const cached = jwksCache.get(provider.jwksUri);
  if (!refresh && cached !== undefined && cached.expiresAt > nowOf(deps)) return cached.value;
  const document = await getJson(provider.jwksUri, deps);
  const keys = Array.isArray(document.keys)
    ? document.keys.filter(
        (key): key is JsonWebKey => typeof key === 'object' && key !== null && !Array.isArray(key),
      )
    : [];
  jwksCache.set(provider.jwksUri, { value: keys, expiresAt: nowOf(deps) + DISCOVERY_TTL_MS });
  return keys;
}

function pickKey(keys: JsonWebKey[], kid: string | null, kty: string): KeyObject | null {
  const candidates = keys.filter(
    (key) =>
      key.kty === kty &&
      (key.use === undefined || key.use === 'sig') &&
      (kid === null || (key as { kid?: unknown }).kid === kid),
  );
  // Sans `kid`, une seule clé du bon type peut convenir.
  const [candidate] = candidates;
  if (candidate === undefined || (kid === null && candidates.length > 1)) return null;
  try {
    return createPublicKey({ key: candidate, format: 'jwk' });
  } catch {
    return null;
  }
}

/** Vérifie la signature de l'ID token avec les clés du fournisseur. */
async function verifySignature(provider: OidcProvider, jwt: JwtParts, deps: OidcDeps) {
  const alg = typeof jwt.header.alg === 'string' ? jwt.header.alg : '';
  const spec = ALGORITHMS[alg];
  if (spec === undefined) throw new OidcError('invalid', `id_token : algorithme « ${alg} » refusé`);
  const kid = typeof jwt.header.kid === 'string' ? jwt.header.kid : null;
  // Clé inconnue : le fournisseur a peut-être changé de clés, une relecture.
  let key = pickKey(await keysOf(provider, deps, false), kid, spec.kty);
  key ??= pickKey(await keysOf(provider, deps, true), kid, spec.kty);
  if (key === null) throw new OidcError('invalid', 'id_token : clé de signature introuvable');
  let valid: boolean;
  try {
    valid = verify(spec.hash, jwt.signed, { key, ...spec.options }, jwt.signature);
  } catch {
    valid = false;
  }
  if (!valid) throw new OidcError('invalid', 'id_token : signature invalide');
}

/** Contrôle des claims de l'ID token (OpenID Connect Core §3.1.3.7). */
export function checkClaims(
  claims: Record<string, unknown>,
  expected: { issuer: string; clientId: string; nonce: string; now: number },
): void {
  if (claims.iss !== expected.issuer)
    throw new OidcError('invalid', 'id_token : émetteur inattendu');
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audience.includes(expected.clientId)) {
    throw new OidcError('invalid', 'id_token : audience inattendue');
  }
  if ((audience.length > 1 || claims.azp !== undefined) && claims.azp !== expected.clientId) {
    throw new OidcError('invalid', 'id_token : azp inattendu');
  }
  const now = Math.floor(expected.now / 1000);
  if (typeof claims.exp !== 'number' || claims.exp + CLOCK_SKEW_S < now) {
    throw new OidcError('invalid', 'id_token : expiré');
  }
  if (typeof claims.iat !== 'number' || claims.iat - CLOCK_SKEW_S > now) {
    throw new OidcError('invalid', 'id_token : date d’émission invalide');
  }
  if (typeof claims.nbf === 'number' && claims.nbf - CLOCK_SKEW_S > now) {
    throw new OidcError('invalid', 'id_token : pas encore valide');
  }
  if (claims.nonce !== expected.nonce) throw new OidcError('invalid', 'id_token : nonce inattendu');
  if (str(claims.sub) === null) throw new OidcError('invalid', 'id_token : sub absent');
}

/** Claims de `userinfo` ; `{}` si le point n'existe pas ou ne répond pas. */
async function userinfo(
  provider: OidcProvider,
  accessToken: string | null,
  deps: OidcDeps,
): Promise<Record<string, unknown>> {
  if (provider.userinfoEndpoint === null || accessToken === null) return {};
  try {
    const { status, body } = await call(provider.userinfoEndpoint, deps, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    if (status < 200 || status >= 300) return {};
    return parseJson(provider.userinfoEndpoint, body);
  } catch {
    // Facultatif : l'ID token suffit à identifier le compte.
    return {};
  }
}

const emailVerifiedOf = (value: unknown) => value === true || value === 'true';

/**
 * Échange le code du retour et renvoie l'identité vérifiée du compte. Les
 * claims de `userinfo` ne complètent l'ID token que pour le même `sub`.
 */
export async function completeLogin(
  issuerUrl: string,
  client: OidcClientConfig,
  params: { code: string; redirectUri: string; codeVerifier: string; nonce: string },
  deps: OidcDeps = {},
): Promise<OidcIdentity> {
  const provider = await discover(issuerUrl, deps);
  const { idToken, accessToken } = await exchangeCode(provider, client, params, deps);
  const jwt = decodeJwt(idToken);
  await verifySignature(provider, jwt, deps);
  checkClaims(jwt.payload, {
    issuer: provider.issuer,
    clientId: client.clientId,
    nonce: params.nonce,
    now: nowOf(deps),
  });
  const claims = jwt.payload;
  const subject = claims.sub as string;
  const extra = await userinfo(provider, accessToken, deps);
  const merged = extra.sub === subject ? { ...extra, ...claims } : claims;
  // Une adresse de l'ID token prime : sa vérification vient avec elle.
  const email = str(claims.email) ?? (extra.sub === subject ? str(extra.email) : null);
  const emailVerified =
    str(claims.email) !== null
      ? emailVerifiedOf(claims.email_verified)
      : extra.sub === subject && emailVerifiedOf(extra.email_verified);
  return {
    issuer: provider.issuer,
    subject,
    email,
    emailVerified: email !== null && emailVerified,
    name: str(merged.name),
    username: str(merged.preferred_username),
  };
}
