// SPDX-License-Identifier: AGPL-3.0-or-later
// Dernière version publiée d'un dépôt GitHub (vérification des mises à jour du
// monitoring) : `releases/latest` (préversions exclues par GitHub) ou, pour
// les projets qui ne publient que des tags, le plus grand tag stable.
//
// Appels anonymes (60 requêtes par heure et par adresse) : le monitoring les
// garde 6 h en cache et n'en fait aucun si l'option est désactivée. L'origine
// est fixe en production ; `HUBARR_GITHUB_API_URL` la remplace pour les tests
// de bout en bout (faux GitHub, le conteneur E2E n'a pas accès à Internet).
// Lève en cas d'échec : l'appelant garde la valeur précédente.

import { compareVersions, parseVersion, type ReleaseSource } from '@hubarr/shared';
import { request, type Dispatcher } from 'undici';
import { defaultDispatcher } from '../http/base-client';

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
}

export class GithubError extends Error {
  override readonly name = 'GithubError';
}

async function getJson(path: string, deps: GithubDeps): Promise<unknown> {
  const response = await request(`${origin}${path}`, {
    method: 'GET',
    headers: {
      accept: 'application/vnd.github+json',
      'user-agent': 'Hubarr',
      'x-github-api-version': '2022-11-28',
    },
    dispatcher: deps.dispatcher ?? defaultDispatcher(),
    headersTimeout: GITHUB_TIMEOUT_MS,
    bodyTimeout: GITHUB_TIMEOUT_MS,
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
  });
  if (response.statusCode !== 200) {
    await response.body.dump();
    throw new GithubError(`GitHub ${path} : HTTP ${String(response.statusCode)}`);
  }
  return response.body.json();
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
