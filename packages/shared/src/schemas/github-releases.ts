// SPDX-License-Identifier: AGPL-3.0-or-later
// Veille des releases GitHub (Paramètres › Automatisations › Releases GitHub,
// Vikunja #287), réservée aux admins : une liste de dépôts publics
// (`owner/repo`) relus une fois par jour par la tâche planifiée
// `github_releases`. Chaque nouvelle release (`releases/latest` : ni
// préversion ni brouillon) déclenche l'événement de notification
// `github_release`, envoyé aux canaux qui l'ont coché (ntfy…). Le premier
// relevé d'un dépôt ajouté sert de référence, sans notification. Un jeton
// GitHub facultatif relève la limite de l'API (60 requêtes par heure sans
// jeton) ; il n'est jamais renvoyé au navigateur.

import { z } from 'zod';

/** Dépôts suivis au plus. */
export const GITHUB_WATCH_LIMIT = 50;

/** `owner/repo` : nom de compte GitHub (39 caractères) et nom de dépôt. */
export const GITHUB_REPO_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;

/**
 * Dépôt saisi : `owner/repo`, ou l'adresse de sa page GitHub
 * (`https://github.com/owner/repo`, `…/releases`, `.git`), ramenés à `owner/repo`.
 */
export function normalizeGithubRepo(input: string): string {
  const trimmed = input.trim();
  const url = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s]+)\/([^/\s#?]+)/i.exec(trimmed);
  const repo = url === null ? trimmed : `${url[1] ?? ''}/${url[2] ?? ''}`;
  return repo.replace(/\.git$/i, '').replace(/\/+$/, '');
}

export const githubRepoSchema = z
  .string()
  .max(300)
  .transform(normalizeGithubRepo)
  .refine((repo) => GITHUB_REPO_PATTERN.test(repo), {
    error: 'admin.github_releases.error.invalid',
  });

/** Échec du dernier relevé d'un dépôt. */
export const GITHUB_WATCH_ERRORS = [
  /** Dépôt introuvable (supprimé, renommé, privé). */
  'not_found',
  /** Limite de l'API atteinte : renseigner un jeton. */
  'rate_limited',
  /** Jeton refusé par GitHub. */
  'unauthorized',
  /** GitHub injoignable ou réponse illisible. */
  'unreachable',
] as const;
export type GithubWatchError = (typeof GITHUB_WATCH_ERRORS)[number];
export const githubWatchErrorSchema = z.enum(GITHUB_WATCH_ERRORS);

/** Dernière release connue d'un dépôt. */
export const githubWatchedReleaseSchema = z.object({
  tag: z.string(),
  /** Nom de la release (souvent le tag) ; vide s'il n'en a pas. */
  name: z.string(),
  url: z.string(),
  publishedAt: z.iso.datetime().nullable(),
});
export type GithubWatchedRelease = z.infer<typeof githubWatchedReleaseSchema>;

export const githubWatchedRepoSchema = z.object({
  repo: z.string(),
  enabled: z.boolean(),
  addedAt: z.iso.datetime(),
  /** Dernière release vue ; `null` : dépôt sans release, ou jamais relu avec succès. */
  release: githubWatchedReleaseSchema.nullable(),
  /** Dernier relevé (réussi ou non). */
  checkedAt: z.iso.datetime().nullable(),
  error: githubWatchErrorSchema.nullable(),
});
export type GithubWatchedRepo = z.infer<typeof githubWatchedRepoSchema>;

export const githubReleasesResponseSchema = z.object({
  repos: z.array(githubWatchedRepoSchema),
  /** Un jeton GitHub est enregistré (jamais renvoyé). */
  tokenSet: z.boolean(),
  /** Un canal actif ou un appareil abonné reçoit l'événement `github_release`. */
  notified: z.boolean(),
  /** Tâche planifiée `github_releases` active, et son prochain passage. */
  taskEnabled: z.boolean(),
  nextRunAt: z.iso.datetime().nullable(),
});
export type GithubReleasesResponse = z.infer<typeof githubReleasesResponseSchema>;

export const githubRepoAddRequestSchema = z.object({ repo: githubRepoSchema });
export type GithubRepoAddRequest = z.input<typeof githubRepoAddRequestSchema>;

export const githubRepoUpdateRequestSchema = z.object({ enabled: z.boolean() });
export type GithubRepoUpdateRequest = z.infer<typeof githubRepoUpdateRequestSchema>;

/** Dépôt visé par une route (`/repos/:owner/:name`). */
export const githubRepoParamsSchema = z.object({
  owner: z.string().min(1).max(39),
  name: z.string().min(1).max(100),
});

/** Jeton GitHub : chaîne vide pour l'effacer. */
export const githubTokenRequestSchema = z.object({ token: z.string().trim().max(255) });
export type GithubTokenRequest = z.infer<typeof githubTokenRequestSchema>;

/**
 * Bilan de « Envoyer un test » : `sent` (un canal au moins l'a reçu),
 * `failed` (tous en échec), `skipped` (aucun canal ni appareil ne reçoit
 * l'événement `github_release`).
 */
export const githubReleaseTestResponseSchema = z.object({
  outcome: z.enum(['sent', 'failed', 'skipped']),
});
export type GithubReleaseTestResponse = z.infer<typeof githubReleaseTestResponseSchema>;
