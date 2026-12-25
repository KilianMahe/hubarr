// SPDX-License-Identifier: AGPL-3.0-or-later
// Dernière version publiée d'un dépôt GitHub (vérification des mises à jour du
// monitoring) : `releases/latest` (préversions exclues par GitHub) ou, pour
// les projets qui ne publient que des tags, le plus grand tag stable. Pour
// l'avis de nouvelle version de Hubarr, la release avec ses notes.
//
// Appels anonymes (60 requêtes par heure et par adresse) : le monitoring les
// garde 6 h en cache et n'en fait aucun si l'option est désactivée. L'origine
// est fixe en production ; `HUBARR_GITHUB_API_URL` la remplace pour les tests
// de bout en bout (faux GitHub, le conteneur E2E n'a pas accès à Internet).
// Veille des releases (Vikunja #287) : dernière release d'un dépôt quelconque,
// avec le jeton facultatif de l'admin.
// Lève en cas d'échec : l'appelant garde la valeur précédente.

import { compareVersions, parseVersion, type ReleaseSource } from '@hubarr/shared';
import { request, type Dispatcher } from 'undici';
import { defaultDispatcher } from '../http/base-client';
import { BODY_LIMITS, readCappedText } from '../http/body-limit';

export const DEFAULT_GITHUB_API_ORIGIN = 'https://api.github.com';
export const GITHUB_TIMEOUT_MS = 8_000;

let origin = DEFAULT_GITHUB_API_ORIGIN;

export function githubApiOrigin(): string {
  return origin;
}

/** Remplace l'origine (démarrage du serveur) ; `undefined` rétablit la valeur par défaut. */
export function setGithubApiOrigin(url: string | undefined): void {
  origin = (url ?? DEFAULT_GITHUB_API_ORIGIN).replace(/\/+$/, '');
}

export interface LatestRelease {
  /** Version lisible (`release-5.0.2` → `5.0.2`). */
  version: string;
  /** Page de la release (ou du tag) sur GitHub. */
  url: string;
}

export interface GithubDeps {
  dispatcher?: Dispatcher | undefined;
  /** Jeton GitHub (veille des releases) : 5 000 requêtes par heure au lieu de 60. */
  token?: string | undefined;
}

export class GithubError extends Error {
  override readonly name = 'GithubError';

  constructor(
    message: string,
    /** Statut HTTP de GitHub, absent pour une panne réseau ou une réponse illisible. */
    readonly status?: number,
    /** Limite de l'API atteinte (403 ou 429 avec `x-ratelimit-remaining: 0`). */
    readonly rateLimited = false,
  ) {
    super(message);
  }
}

async function getJson(path: string, deps: GithubDeps): Promise<unknown> {
  const response = await request(`${origin}${path}`, {
    method: 'GET',
    headers: {
      accept: 'application/vnd.github+json',
      'user-agent': 'Hubarr',
      'x-github-api-version': '2022-11-28',
      ...(deps.token === undefined || deps.token === ''
        ? {}
        : { authorization: `Bearer ${deps.token}` }),
    },
    dispatcher: deps.dispatcher ?? defaultDispatcher(),
    headersTimeout: GITHUB_TIMEOUT_MS,
    bodyTimeout: GITHUB_TIMEOUT_MS,
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
  });
  if (response.statusCode !== 200) {
    await response.body.dump();
    const status = response.statusCode;
    const rateLimited =
      status === 429 || (status === 403 && response.headers['x-ratelimit-remaining'] === '0');
    throw new GithubError(`GitHub ${path} : HTTP ${String(status)}`, status, rateLimited);
  }
  let text: string;
  try {
    text = await readCappedText(
      response.body,
      BODY_LIMITS.small * 4,
      response.headers['content-length'],
    );
  } catch {
    throw new GithubError(`GitHub ${path} : réponse trop longue`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new GithubError(`GitHub ${path} : réponse illisible`);
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Version lisible d'un tag, `null` s'il ne contient pas de numéro. */
function versionOf(tag: string): string | null {
  return parseVersion(tag)?.join('.') ?? null;
}

export async function latestRelease(
  source: ReleaseSource,
  deps: GithubDeps = {},
): Promise<LatestRelease | null> {
  const page = `https://github.com/${source.repo}/releases/tag/`;
  if (source.tagPattern !== undefined) {
    const pattern = source.tagPattern;
    const tags = await getJson(`/repos/${source.repo}/tags?per_page=100`, deps);
    if (!Array.isArray(tags)) return null;
    const names = tags
      .map((tag) => (isRecord(tag) && typeof tag.name === 'string' ? tag.name : null))
      .filter((name): name is string => name !== null && pattern.test(name));
    const best = names.sort((a, b) => compareVersions(b, a))[0];
    const version = best === undefined ? null : versionOf(best);
    return best === undefined || version === null
      ? null
      : { version, url: `${page}${encodeURIComponent(best)}` };
  }
  const release = await getJson(`/repos/${source.repo}/releases/latest`, deps);
  if (!isRecord(release) || typeof release.tag_name !== 'string') return null;
  const version = versionOf(release.tag_name);
  if (version === null) return null;
  const url =
    typeof release.html_url === 'string' && release.html_url.startsWith('https://github.com/')
      ? release.html_url
      : `${page}${encodeURIComponent(release.tag_name)}`;
  return { version, url };
}

/** Release complète (avis de nouvelle version de Hubarr). */
export interface ReleaseDetails extends LatestRelease {
  /** Tag d'origine (`v1.6.0`). */
  tag: string;
  /** Notes de version en Markdown, vides si la release n'en a pas. */
  notes: string;
  publishedAt: string | null;
  /** Préversion ou brouillon (GitHub les exclut déjà de `releases/latest`). */
  prerelease: boolean;
}

/** Taille maximale des notes gardées (une release de Hubarr en fait quelques kilo-octets). */
export const RELEASE_NOTES_MAX_LENGTH = 50_000;

/** Dernière release publiée d'un dépôt, notes comprises ; `null` s'il n'en a pas. */
export async function latestReleaseDetails(
  repo: string,
  deps: GithubDeps = {},
): Promise<ReleaseDetails | null> {
  let release: unknown;
  try {
    release = await getJson(`/repos/${repo}/releases/latest`, deps);
  } catch (error) {
    // 404 : le dépôt n'a encore aucune release publiée.
    if (error instanceof GithubError && error.status === 404) return null;
    throw error;
  }
  if (!isRecord(release) || typeof release.tag_name !== 'string') return null;
  const tag = release.tag_name;
  const version = /^v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(tag)?.[1] ?? versionOf(tag);
  if (version === null) return null;
  const url =
    typeof release.html_url === 'string' && release.html_url.startsWith('https://github.com/')
      ? release.html_url
      : `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}`;
  const publishedAt =
    typeof release.published_at === 'string' && !Number.isNaN(Date.parse(release.published_at))
      ? new Date(release.published_at).toISOString()
      : null;
  return {
    tag,
    version,
    url,
    notes: typeof release.body === 'string' ? release.body.slice(0, RELEASE_NOTES_MAX_LENGTH) : '',
    publishedAt,
    prerelease: release.prerelease === true || release.draft === true,
  };
}

/** Dernière release d'un dépôt suivi (veille des releases GitHub). */
export interface WatchedRelease {
  tag: string;
  /** Nom de la release, vide s'il n'en a pas. */
  name: string;
  url: string;
  publishedAt: string | null;
}

/**
 * Dernière release publiée d'un dépôt quelconque (veille des releases,
 * Vikunja #287) : `null` si le dépôt existe sans release. Lève une
 * `GithubError` (statut 404) si le dépôt est introuvable.
 */
export async function watchedRelease(
  repo: string,
  deps: GithubDeps = {},
): Promise<WatchedRelease | null> {
  let release: unknown;
  try {
    release = await getJson(`/repos/${repo}/releases/latest`, deps);
  } catch (error) {
    if (!(error instanceof GithubError) || error.status !== 404) throw error;
    // 404 : dépôt sans release, ou dépôt introuvable (la seconde lève à son tour).
    await getJson(`/repos/${repo}`, deps);
    return null;
  }
  if (!isRecord(release) || typeof release.tag_name !== 'string') {
    throw new GithubError(`GitHub ${repo} : release illisible`);
  }
  const tag = release.tag_name;
  const publishedAt =
    typeof release.published_at === 'string' && !Number.isNaN(Date.parse(release.published_at))
      ? new Date(release.published_at).toISOString()
      : null;
  return {
    tag,
    name: typeof release.name === 'string' ? release.name.trim().slice(0, 200) : '',
    url:
      typeof release.html_url === 'string' && release.html_url.startsWith('https://github.com/')
        ? release.html_url
        : `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}`,
    publishedAt,
  };
}
