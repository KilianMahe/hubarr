// SPDX-License-Identifier: AGPL-3.0-or-later
// Veille des releases GitHub (Vikunja #287), réservée aux admins : dépôts
// suivis et jeton dans la table `setting` (`github_releases`, jamais exporté,
// jeton jamais renvoyé au navigateur).
//
// - Relevé : la tâche planifiée `github_releases` (chaque jour à 09:00 par
//   défaut) ou « Vérifier maintenant » relit, un dépôt actif après l'autre,
//   `releases/latest` (ni préversion ni brouillon). Une release dont le tag
//   change et qui n'est pas plus ancienne que la précédente émet l'événement
//   `github_release` (canaux qui l'ont coché, appareils des admins) ; le clic
//   ouvre la page de la release.
// - Référence : le premier relevé réussi d'un dépôt ajouté (fait à l'ajout)
//   enregistre sa dernière release sans notification.
// - Échec (GitHub injoignable, limite atteinte, dépôt disparu) : la release
//   connue est gardée, l'erreur est affichée ; nouvel essai au relevé suivant.

import {
  GITHUB_WATCH_LIMIT,
  githubWatchErrorSchema,
  githubWatchedReleaseSchema,
  type GithubReleasesResponse,
  type GithubWatchError,
  type GithubWatchedRepo,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import { GithubError, watchedRelease } from '../../integrations/github/releases';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';
import type { TaskOutcome } from '../tasks/scheduler';

/** Tâche planifiée du relevé. */
export const GITHUB_RELEASES_TASK = 'github_releases' as const;
/** Page de la veille dans les paramètres (lien des notifications web push). */
export const GITHUB_RELEASES_PATH = '/admin/settings/automation/github-releases';

const storedRepoSchema = z.object({
  repo: z.string(),
  enabled: z.boolean().catch(true),
  addedAt: z.iso.datetime(),
  release: githubWatchedReleaseSchema.nullable().catch(null),
  checkedAt: z.iso.datetime().nullable().catch(null),
  error: githubWatchErrorSchema.nullable().catch(null),
  /** Premier relevé réussi fait : les releases suivantes sont notifiées. */
  baseline: z.boolean().catch(false),
});
type StoredRepo = z.infer<typeof storedRepoSchema>;

const storedSchema = z.object({
  token: z.string().catch(''),
  repos: z.array(z.unknown()).catch([]),
});

interface Stored {
  token: string;
  repos: StoredRepo[];
}

/** Clé de comparaison d'un dépôt (GitHub ignore la casse). */
const sameRepo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Erreur affichée d'un relevé en échec. */
function errorOf(error: unknown): GithubWatchError {
  if (!(error instanceof GithubError)) return 'unreachable';
  if (error.rateLimited) return 'rate_limited';
  if (error.status === 404) return 'not_found';
  if (error.status === 401) return 'unauthorized';
  return 'unreachable';
}

export class GithubReleaseWatcher {
  readonly #app: FastifyInstance;
  readonly #now: () => number;

  constructor(app: FastifyInstance, now: () => number = Date.now) {
    this.#app = app;
    this.#now = now;
  }

  #read(): Stored {
    const parsed = storedSchema.safeParse(getSetting(this.#app.db, SETTING_KEYS.githubReleases));
    if (!parsed.success) return { token: '', repos: [] };
    const repos = parsed.data.repos.flatMap((item) => {
      const repo = storedRepoSchema.safeParse(item);
      return repo.success ? [repo.data] : [];
    });
    return { token: parsed.data.token, repos };
  }

  #write(stored: Stored): void {
    setSetting(this.#app.db, SETTING_KEYS.githubReleases, stored);
  }

  /** Modifie un dépôt s'il est toujours suivi (relu juste avant : ajout ou retrait pendant un relevé). */
  #update(repo: string, patch: Partial<StoredRepo>): void {
    const stored = this.#read();
    const index = stored.repos.findIndex((item) => sameRepo(item.repo, repo));
    const current = stored.repos[index];
    if (current === undefined) return;
    stored.repos[index] = { ...current, ...patch };
    this.#write(stored);
  }

  #find(repo: string): StoredRepo {
    const found = this.#read().repos.find((item) => sameRepo(item.repo, repo));
    if (found === undefined) throw new ApiError(404, 'NOT_FOUND');
    return found;
  }

  snapshot(): GithubReleasesResponse {
    const stored = this.#read();
    const task = this.#app.tasks.state(GITHUB_RELEASES_TASK);
    return {
      repos: stored.repos.map((item): GithubWatchedRepo => ({
        repo: item.repo,
        enabled: item.enabled,
        addedAt: item.addedAt,
        release: item.release,
        checkedAt: item.checkedAt,
        error: item.error,
      })),
      tokenSet: stored.token !== '',
      notified: this.#app.notifications.hasRecipients('github_release'),
      taskEnabled: task.enabled,
      nextRunAt: task.nextRunAt,
    };
  }

  /** Ajoute un dépôt et relève sa dernière release comme référence (sans notification). */
  async add(repo: string): Promise<void> {
    const stored = this.#read();
    if (stored.repos.some((item) => sameRepo(item.repo, repo))) {
      throw new ApiError(400, 'VALIDATION', { message: 'admin.github_releases.error.duplicate' });
    }
    if (stored.repos.length >= GITHUB_WATCH_LIMIT) {
      throw new ApiError(400, 'VALIDATION', { message: 'admin.github_releases.error.limit' });
    }
    const at = new Date(this.#now()).toISOString();
    const entry: StoredRepo = {
      repo,
      enabled: true,
      addedAt: at,
      release: null,
      checkedAt: null,
      error: null,
      baseline: false,
    };
    try {
      entry.release = await watchedRelease(repo, this.#deps(stored.token));
      entry.baseline = true;
    } catch (error) {
      const code = errorOf(error);
      // Dépôt inconnu à l'ajout : faute de frappe, refusée.
      if (code === 'not_found') {
        throw new ApiError(400, 'VALIDATION', { message: 'admin.github_releases.error.not_found' });
      }
      this.#app.log.info({ err: error, repo }, 'releases GitHub : premier relevé en échec');
      entry.error = code;
    }
    entry.checkedAt = new Date(this.#now()).toISOString();
    // Relu après l'appel : un autre ajout a pu avoir lieu pendant l'attente.
    const current = this.#read();
    if (current.repos.some((item) => sameRepo(item.repo, repo))) {
      throw new ApiError(400, 'VALIDATION', { message: 'admin.github_releases.error.duplicate' });
    }
    current.repos.push(entry);
    this.#write(current);
  }

  remove(repo: string): void {
    this.#find(repo);
    const stored = this.#read();
    stored.repos = stored.repos.filter((item) => !sameRepo(item.repo, repo));
    this.#write(stored);
  }

  setEnabled(repo: string, enabled: boolean): void {
    this.#find(repo);
    this.#update(repo, { enabled });
  }

  /** Enregistre le jeton GitHub ; chaîne vide : l'efface. */
  setToken(token: string): void {
    const stored = this.#read();
    stored.token = token;
    this.#write(stored);
  }

  #deps(token: string) {
    return { dispatcher: this.#app.upstream.dispatcher, token };
  }

  /** Relevé de tous les dépôts actifs (tâche planifiée, « Vérifier maintenant »). */
  async run(): Promise<TaskOutcome> {
    const stored = this.#read();
    let processed = 0;
    const failed: string[] = [];
    for (const item of stored.repos) {
      if (!item.enabled) continue;
      const outcome = await this.#check(item, stored.token);
      if (outcome === 'new') processed += 1;
      if (outcome === 'failed') failed.push(item.repo);
    }
    return { processed, failed };
  }

  async #check(item: StoredRepo, token: string): Promise<'new' | 'same' | 'failed'> {
    const checkedAt = new Date(this.#now()).toISOString();
    let release: StoredRepo['release'];
    try {
      release = await watchedRelease(item.repo, this.#deps(token));
    } catch (error) {
      this.#app.log.info({ err: error, repo: item.repo }, 'releases GitHub : relevé en échec');
      this.#update(item.repo, { checkedAt, error: errorOf(error) });
      return 'failed';
    }
    const previous = item.release;
    const isNew =
      item.baseline &&
      release !== null &&
      release.tag !== previous?.tag &&
      // Release la plus récente supprimée : la précédente redevient « latest », sans notification.
      !(
        previous !== null &&
        previous.publishedAt !== null &&
        release.publishedAt !== null &&
        release.publishedAt < previous.publishedAt
      );
    this.#update(item.repo, { release, checkedAt, error: null, baseline: true });
    if (isNew && release !== null) {
      void this.#app.notifications.emit('github_release', {
        key: `${item.repo.toLowerCase()}:${release.tag}`,
        values: {
          repo: item.repo,
          tag: release.tag,
          name: release.name === '' ? release.tag : release.name,
        },
        path: GITHUB_RELEASES_PATH,
        click: release.url,
        link: { url: release.url, labelKey: 'notifications.link.github' },
      });
    }
    return isNew ? 'new' : 'same';
  }

  /**
   * « Envoyer un test » : notification `github_release` d'exemple (dernière
   * release connue du premier dépôt suivi, sinon celle de Hubarr), envoyée aux
   * canaux et appareils qui ont coché l'événement.
   */
  test(): Promise<'sent' | 'failed' | 'skipped'> {
    const sample = this.#read().repos.find((item) => item.release !== null);
    const repo = sample?.repo ?? 'KilianMahe/hubarr';
    const tag = sample?.release?.tag ?? 'v1.0.0';
    const url = sample?.release?.url ?? `https://github.com/${repo}/releases`;
    const name = sample?.release?.name ?? '';
    return this.#app.notifications.emit('github_release', {
      key: `test:${String(this.#now())}`,
      values: { repo, tag, name: name === '' ? tag : name },
      path: GITHUB_RELEASES_PATH,
      click: url,
      link: { url, labelKey: 'notifications.link.github' },
    });
  }
}
