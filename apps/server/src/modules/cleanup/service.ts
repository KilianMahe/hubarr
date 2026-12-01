// SPDX-License-Identifier: AGPL-3.0-or-later
// Suggestions de nettoyage (lot 15) : calcul et actions.
//
// Le calcul est la tâche planifiée `cleanup_suggestions` (Paramètres › Tâches
// planifiées), lancée aussi depuis la page : il lit les bibliothèques Radarr et
// Sonarr, les lectures (Tracearr recopié en base, état « vu » de chaque
// utilisateur du serveur Plex avec son jeton) et les demandes Seerr, puis garde
// le résultat (`task_cleanup_suggestions_result`). Une source configurée qui
// ne répond pas fait échouer le calcul et laisse le résultat précédent : un
// état partiel ferait passer des titres vus pour jamais regardés.
//
// Les actions portent sur un titre du dernier résultat (admin, confirmées dans
// l'interface) : supprimer (avec ou sans les fichiers ; une saison : ses
// fichiers, puis son suivi arrêté), arrêter le suivi, exclure. Le titre traité
// quitte le résultat gardé.

import {
  cleanupResultSchema,
  type CleanupAction,
  type CleanupResponse,
  type CleanupResult,
  type CleanupSuggestion,
  type Movie,
  type Series,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { users } from '../../db/schema';
import { ApiError } from '../../http/errors';
import { PlexProgressClient } from '../../integrations/activity/plex-progress';
import { LIBRARY_TIMEOUT_MS } from '../../integrations/radarr/client';
import { SeerrClient, asRow, asRows } from '../../integrations/seerr/client';
import { LIBRARY_TIMEOUT_MS as SERIES_LIBRARY_TIMEOUT_MS } from '../../integrations/sonarr/client';
import { httpFor } from '../activity/routes';
import { REQUESTED_KEY } from '../discover/requested';
import { listEnabledInstances, type InstanceRow } from '../instances/instances';
import type { Owned } from '../media/library';
import { apiKeyServiceClient, radarrClient, sonarrClient } from '../services/clients';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import { getSetting, setSetting } from '../settings/settings';
import type { TaskOutcome } from '../tasks/scheduler';
import { linkedIdentities } from '../tracearr-watch/sync';
import { mapLimit, plexServerUsers } from '../watch-progress/progress';
import { computeSuggestions, type SeerrRequests } from './rules';
import { accountName, readCleanupSettings, saveCleanupSettings } from './settings';
import { WatchIndex, tracearrRows } from './watch';

export const CLEANUP_TASK = 'cleanup_suggestions' as const;
const RESULT_KEY = `task_${CLEANUP_TASK}_result` as const;
const ERROR_KEY = `task_${CLEANUP_TASK}_error` as const;
/** Utilisateurs Plex lus en même temps (une lecture par bibliothèque chacun). */
const PLEX_CONCURRENCY = 2;
/** Demandes Seerr lues par page, et au plus. */
const SEERR_PAGE = 100;
const SEERR_MAX = 5_000;

/** Codes d'erreur du calcul (`cleanup.error.<code>` côté client). */
export type CleanupError = 'plex_unavailable' | 'seerr_unavailable';

function configured(app: FastifyInstance, service: 'plex' | 'tracearr' | 'seerr'): boolean {
  const config = readServiceConfig(app.db, service);
  return config.enabled && hasRequiredFields(service, config);
}

/** Demandes Seerr par titre ; lève si Seerr ne répond pas. */
export async function readSeerrRequests(
  seerr: SeerrClient,
  recentDays: number,
  now: number,
): Promise<SeerrRequests> {
  const recent = new Set<string>();
  const ids = new Map<string, number[]>();
  const since = now - recentDays * 86_400_000;
  for (let skip = 0; skip < SEERR_MAX; skip += SEERR_PAGE) {
    const results = asRows(asRow(await seerr.requests(SEERR_PAGE, skip, 'all', 'added')).results);
    for (const request of results) {
      const id = typeof request.id === 'number' ? request.id : null;
      const media = asRow(request.media);
      const type = media.mediaType ?? request.type;
      const keys: string[] = [];
      if (typeof media.tmdbId === 'number' && (type === 'movie' || type === 'tv')) {
        keys.push(`${type}_${media.tmdbId}`);
      }
      if (type === 'tv' && typeof media.tvdbId === 'number') keys.push(`tvdb_${media.tvdbId}`);
      const created = typeof request.createdAt === 'string' ? Date.parse(request.createdAt) : NaN;
      for (const key of keys) {
        if (id !== null) ids.set(key, [...(ids.get(key) ?? []), id]);
        if (recentDays > 0 && !Number.isNaN(created) && created >= since) recent.add(key);
      }
    }
    if (results.length < SEERR_PAGE) break;
  }
  return { recent, ids };
}

/** Décompose une clé de suggestion. */
export function parseCleanupKey(
  key: string,
): { kind: 'movie' | 'series' | 'season'; slug: string; id: number; season: number | null } | null {
  const [kind, slug, id, season] = key.split(':');
  if (slug === undefined || id === undefined || !/^\d+$/.test(id)) return null;
  if (kind === 'movie' || kind === 'series') {
    return season === undefined ? { kind, slug, id: Number(id), season: null } : null;
  }
  if (kind === 'season' && season !== undefined && /^\d+$/.test(season)) {
    return { kind, slug, id: Number(id), season: Number(season) };
  }
  return null;
}

/** Libellé d'une suggestion au journal : titre, et saison le cas échéant. */
export function cleanupLabel(item: Pick<CleanupSuggestion, 'title' | 'season'>): string {
  return item.season === null
    ? item.title
    : `${item.title} S${String(item.season).padStart(2, '0')}`;
}

export class CleanupService {
  constructor(
    private readonly app: FastifyInstance,
    private readonly now: () => number = Date.now,
  ) {}

  result(): CleanupResult | null {
    const parsed = cleanupResultSchema.safeParse(getSetting(this.app.db, RESULT_KEY));
    return parsed.success ? parsed.data : null;
  }

  response(): CleanupResponse {
    const error = getSetting(this.app.db, ERROR_KEY);
    return {
      result: this.result(),
      running: this.app.tasks.state(CLEANUP_TASK).running,
      error: typeof error === 'string' ? error : null,
    };
  }

  /** Calcul complet (fonction de la tâche planifiée). */
  async run(): Promise<TaskOutcome> {
    const settings = readCleanupSettings(this.app.db);
    const now = this.now();
    const watch = new WatchIndex();
    const names = new Map<string, string>();
    const sources: CleanupResult['sources'] = {
      plex: 'unconfigured',
      tracearr: 'unconfigured',
      seerr: 'unconfigured',
    };
    const fail = (error: CleanupError, failed: string[]): TaskOutcome => {
      setSetting(this.app.db, ERROR_KEY, error);
      return { processed: 0, failed };
    };

    const accounts = this.app.db
      .select({
        id: users.id,
        displayName: users.displayName,
        email: users.email,
        plexId: users.plexId,
        tracearrUserId: users.tracearrUserId,
      })
      .from(users)
      .all();

    // Tracearr : lectures recopiées des identités reliées.
    if (configured(this.app, 'tracearr')) {
      sources.tracearr = 'ok';
      watch.addTracearr(tracearrRows(this.app.db, linkedIdentities(this.app.db)));
      for (const account of accounts) {
        if (account.tracearrUserId !== null) {
          names.set(`tracearr:${account.tracearrUserId}`, accountName(account));
        }
      }
    }

    // Plex : état « vu » de chaque utilisateur du serveur, avec son jeton.
    if (configured(this.app, 'plex')) {
      const server = await plexServerUsers(this.app);
      if (server === null) return fail('plex_unavailable', ['Plex']);
      const states = await mapLimit(server.users, PLEX_CONCURRENCY, (user) =>
        new PlexProgressClient(httpFor(this.app, 'plex', user.token)).watchState(),
      );
      if (states.some((state) => state === null)) return fail('plex_unavailable', ['Plex']);
      sources.plex = 'ok';
      server.users.forEach((user, index) => {
        const state = states[index];
        const identity = `plex:${user.id.toLowerCase()}`;
        if (state) watch.addPlex(identity, state);
        names.set(identity, user.name);
      });
      for (const account of accounts) {
        if (account.plexId !== null) {
          names.set(`plex:${account.plexId.toLowerCase()}`, accountName(account));
        }
      }
    }

    // Seerr : demandes récentes (exclusion) et identifiants des demandes.
    let seerr: SeerrRequests | null = null;
    if (configured(this.app, 'seerr')) {
      try {
        seerr = await readSeerrRequests(
          new SeerrClient(apiKeyServiceClient(this.app, 'seerr')),
          settings.recentRequestDays,
          now,
        );
        sources.seerr = 'ok';
      } catch (error) {
        this.app.log.warn({ err: error }, 'nettoyage : demandes Seerr illisibles');
        // Sans les demandes, l'exclusion des demandes récentes ne peut pas s'appliquer.
        if (settings.recentRequestDays > 0) return fail('seerr_unavailable', ['Seerr']);
        sources.seerr = 'error';
      }
    }

    // Comptes choisis pour « vu par tous » → leurs identités dans les sources lues.
    const chosen = accounts.filter((account) => settings.watchedByAllUserIds.includes(account.id));
    const unlinkedUsers: string[] = [];
    const watchers = chosen.flatMap((account) => {
      const ids: string[] = [];
      if (sources.plex === 'ok' && account.plexId !== null) {
        ids.push(`plex:${account.plexId.toLowerCase()}`);
      }
      if (sources.tracearr === 'ok' && account.tracearrUserId !== null) {
        ids.push(`tracearr:${account.tracearrUserId}`);
      }
      if (ids.length === 0) unlinkedUsers.push(accountName(account));
      return [ids];
    });

    // Bibliothèques et étiquettes : une instance illisible est écartée (et signalée).
    const failed: string[] = [];
    const tagLabels = new Map<string, Map<number, string>>();
    const library = async <T>(
      type: 'radarr' | 'sonarr',
      load: (row: InstanceRow) => Promise<T[]>,
    ): Promise<Owned<T>[]> => {
      const lists = await Promise.all(
        listEnabledInstances(this.app.db, type).map(async (row) => {
          try {
            const client =
              type === 'radarr' ? radarrClient(this.app, row) : sonarrClient(this.app, row);
            const [items, tags] = await Promise.all([load(row), client.tags()]);
            tagLabels.set(
              row.slug,
              new Map(
                tags.flatMap((tag) =>
                  typeof tag.id === 'number' && typeof tag.label === 'string'
                    ? [[tag.id, tag.label.trim().toLowerCase()] as const]
                    : [],
                ),
              ),
            );
            return items.map((item) => ({ item, slug: row.slug, instanceName: row.name }));
          } catch (error) {
            this.app.log.warn({ err: error, instance: row.slug }, 'nettoyage : instance illisible');
            failed.push(row.name);
            return [];
          }
        }),
      );
      return lists.flat();
    };
    const [movies, series] = await Promise.all([
      library<Movie>('radarr', (row) =>
        this.app.cache.library.movies(row.slug, () =>
          radarrClient(this.app, row).movies(LIBRARY_TIMEOUT_MS),
        ),
      ),
      library<Series>('sonarr', (row) =>
        this.app.cache.library.series(row.slug, () =>
          sonarrClient(this.app, row).seriesList(SERIES_LIBRARY_TIMEOUT_MS),
        ),
      ),
    ]);

    // Sans aucune source de lectures, tout passerait pour « jamais regardé ».
    const items =
      sources.plex === 'ok' || sources.tracearr === 'ok'
        ? computeSuggestions({
            now,
            settings,
            movies,
            series,
            tagLabels,
            watch,
            watchers,
            names,
            seerr,
          })
        : [];

    const result: CleanupResult = {
      computedAt: new Date(now).toISOString(),
      sources,
      failed,
      unlinkedUsers,
      items,
    };
    setSetting(this.app.db, RESULT_KEY, result);
    setSetting(this.app.db, ERROR_KEY, null);
    return { processed: items.length, failed };
  }

  /** Suggestion du dernier résultat ; `NOT_FOUND` si elle n'y est plus. */
  find(key: string): CleanupSuggestion {
    const item = this.result()?.items.find((entry) => entry.key === key);
    if (item === undefined) throw new ApiError(404, 'NOT_FOUND');
    return item;
  }

  async act(
    action: CleanupAction,
    key: string,
    options: { deleteFiles: boolean; deleteSeerrRequests: boolean },
  ): Promise<CleanupSuggestion> {
    const item = this.find(key);
    const parsed = parseCleanupKey(item.key);
    if (parsed === null) throw new ApiError(404, 'NOT_FOUND');

    if (action === 'exclude') {
      const { exclusions } = readCleanupSettings(this.app.db);
      if (!exclusions.some((entry) => entry.key === item.key)) {
        saveCleanupSettings(this.app.db, {
          exclusions: [...exclusions, { key: item.key, title: cleanupLabel(item) }],
        });
      }
      this.#forget(item);
      return item;
    }

    const row = listEnabledInstances(this.app.db, item.service).find(
      (instance) => instance.slug === item.slug,
    );
    if (row === undefined) throw new ApiError(404, 'NOT_FOUND');

    if (item.service === 'radarr') {
      const radarr = radarrClient(this.app, row);
      if (action === 'delete') {
        await radarr.deleteMovie(item.id, {
          deleteFiles: options.deleteFiles,
          addImportExclusion: false,
        });
      } else {
        await radarr.setMonitored(item.id, false);
      }
    } else {
      const sonarr = sonarrClient(this.app, row);
      if (parsed.season === null) {
        if (action === 'delete') {
          await sonarr.deleteSeries(item.id, {
            deleteFiles: options.deleteFiles,
            addImportExclusion: false,
          });
        } else {
          await sonarr.setMonitored(item.id, false);
        }
      } else {
        // Une saison : arrêter son suivi d'abord (rien ne revient), puis supprimer ses fichiers.
        await sonarr.setSeasonMonitored(item.id, parsed.season, false);
        if (action === 'delete') {
          const files = await sonarr.episodeFiles(item.id);
          for (const file of files) {
            if (file.seasonNumber === parsed.season && typeof file.id === 'number') {
              await sonarr.deleteEpisodeFile(file.id);
            }
          }
        }
      }
    }
    this.app.cache.library.invalidate(item.service, item.slug);

    if (action === 'delete' && options.deleteSeerrRequests && parsed.season === null) {
      await this.#deleteRequests(item.seerrRequestIds);
    }
    this.#forget(item);
    return item;
  }

  async #deleteRequests(ids: readonly number[]): Promise<void> {
    if (ids.length === 0 || !configured(this.app, 'seerr')) return;
    const seerr = new SeerrClient(apiKeyServiceClient(this.app, 'seerr'));
    for (const id of ids) {
      try {
        await seerr.send('DELETE', `/request/${id}`);
      } catch (error) {
        // Demande déjà supprimée ou Seerr en panne : le titre est supprimé quand même.
        this.app.log.warn({ err: error, request: id }, 'nettoyage : demande Seerr non supprimée');
      }
    }
    this.app.live.invalidate(REQUESTED_KEY);
  }

  /** Retire le titre du résultat gardé. */
  #forget(item: CleanupSuggestion): void {
    const result = this.result();
    if (result === null) return;
    const items = result.items.filter((entry) => entry.key !== item.key);
    setSetting(this.app.db, RESULT_KEY, { ...result, items });
  }
}
