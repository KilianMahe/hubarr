// SPDX-License-Identifier: AGPL-3.0-or-later
// Sondeur des téléchargements bloqués (lot 4), toutes les 2 minutes, abonnés
// ou non : lit les torrents des clients et les files Radarr/Sonarr/Lidarr/Chaptarr (lectures
// partagées avec les pages), détecte les blocages (`detect.ts`) et tient la
// table `stalled_download` :
// - premier constat gardé en base (le seuil survit aux redémarrages) ;
// - une ligne disparaît quand le téléchargement n'est plus bloqué, sauf si sa
//   source est injoignable (elle est alors gardée telle quelle) ;
// - au seuil (30 min par défaut), notification `download_stalled`, une fois ;
// - action automatique facultative, `autoActionMinutes` après le seuil, pour
//   un téléchargement suivi par une file *arr : suppression du client, liste
//   noire et nouvelle recherche, journalisée et notifiée (`auto_action`).
// Les torrents lus servent aussi aux fins de téléchargement (`app.downloadsDone`).
//
// Actions manuelles (« À traiter ») : relancer (reannounce, puis le seuil
// repart de zéro), supprimer + liste noire + rechercher, ignorer (jusqu'à ce
// que le téléchargement ne soit plus bloqué).

import {
  arrItemPath,
  CHAPTARR_CALENDAR_SLUG,
  SERVICE_SETTINGS,
  TORRENT_CLIENTS,
  type StalledDownload,
  type TorrentClientId,
} from '@hubarr/shared';
import { eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { stalledDownloads } from '../../db/schema';
import { ApiError, toApiError } from '../../http/errors';
import type { AuditTarget } from '../../plugins/audit';
import { translator } from '../../i18n/translator';
import { DOWNLOADS_PATH } from '../downloads-done/tracker';
import { getInstanceBySlug, listEnabledInstances } from '../instances/instances';
import {
  sharedBookQueue,
  sharedMovieQueue,
  sharedMusicQueue,
  sharedSeriesQueue,
} from '../media/queue';
import { chaptarrClient, lidarrClient, radarrClient, sonarrClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import { readResolvedPreferences } from '../settings/preferences';
import { torrentClient } from '../torrents/clients';
import { sharedTorrents } from '../torrents/live';
import type { AccessScope } from '../users/access-scope';
import { detectStalled, type ArrLink, type Candidate, type QueueSource } from './detect';
import { readStalledSettings } from './settings';

const MINUTE = 60_000;

/**
 * Lien des notifications d'un téléchargement bloqué (#488) : fiche du film, de
 * la série, de l'album ou du livre suivi par la file, sinon page Téléchargements.
 */
export function stalledPath(candidate: Pick<Candidate, 'arr'>): string {
  const arr = candidate.arr;
  const itemId = arr?.itemId ?? null;
  if (arr === null || itemId === null) return DOWNLOADS_PATH;
  return arrItemPath(arr.service, arr.service === 'chaptarr' ? null : arr.slug, itemId);
}

export const STALLED_INTERVAL_MS = 2 * MINUTE;
export const STALLED_START_DELAY_MS = 15_000;

type Row = typeof stalledDownloads.$inferSelect;

export class StalledWatcher {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  #current: Candidate[] = [];
  #timer: NodeJS.Timeout | null = null;
  #running: Promise<void> | null = null;
  #stopped = true;
  /** Lignes dont l'échec de l'action automatique est déjà au journal d'activité. */
  readonly #auditedFailures = new Set<string>();

  constructor(app: FastifyInstance, options: { now?: () => number } = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
  }

  start(startDelayMs = STALLED_START_DELAY_MS): () => void {
    this.#stopped = false;
    this.#schedule(startDelayMs);
    return () => {
      this.#stopped = true;
      if (this.#timer !== null) clearTimeout(this.#timer);
      this.#timer = null;
    };
  }

  async idle(): Promise<void> {
    await this.#running?.catch(() => undefined);
  }

  /** Passage complet ; un passage en cours est réutilisé. */
  tick(): Promise<void> {
    if (this.#running !== null) return this.#running;
    const run = this.#tick().finally(() => {
      this.#running = null;
    });
    this.#running = run;
    return run;
  }

  /** Téléchargements bloqués au-delà du seuil, non ignorés, que le compte peut lire. */
  list(scope: AccessScope): StalledDownload[] {
    const settings = readStalledSettings(this.#app.db);
    const rows = this.#rows();
    const now = this.#now();
    const result: StalledDownload[] = [];
    for (const candidate of this.#current) {
      const row = rows.get(candidate.key);
      if (row === undefined || row.ignored) continue;
      const first = row.firstSeen.getTime();
      if (now - first < settings.thresholdMinutes * MINUTE) continue;
      const rights = this.#rights(candidate, scope);
      if (!rights.read) continue;
      result.push({
        key: candidate.key,
        name: candidate.name,
        reason: candidate.reason,
        progress: candidate.progress,
        message: candidate.message,
        client: candidate.client,
        downloadId: candidate.downloadId,
        arr: candidate.arr,
        since: row.firstSeen.toISOString(),
        autoActionAt:
          settings.autoAction && candidate.arr !== null && !row.autoDone
            ? new Date(
                first + (settings.thresholdMinutes + settings.autoActionMinutes) * MINUTE,
              ).toISOString()
            : null,
        actions: { retry: rights.retry, remove: rights.remove, ignore: rights.ignore },
      });
    }
    return result.sort((a, b) => a.since.localeCompare(b.since));
  }

  /** Relance : reannounce auprès du client, puis le seuil repart de zéro. */
  async retry(key: string, scope: AccessScope): Promise<void> {
    const candidate = this.#find(key);
    if (candidate.client === null || candidate.downloadId === null)
      throw new ApiError(400, 'VALIDATION');
    if (!this.#rights(candidate, scope).retry) throw new ApiError(403, 'FORBIDDEN');
    await torrentClient(this.#app, candidate.client).reannounce([candidate.downloadId]);
    this.#app.live.invalidate(`torrents.${candidate.client}`);
    const now = new Date(this.#now());
    this.#app.db
      .update(stalledDownloads)
      .set({ firstSeen: now, lastSeen: now, notified: false })
      .where(eq(stalledDownloads.key, key))
      .run();
  }

  /** Supprimer du client + liste noire + nouvelle recherche, via la file *arr. */
  async remove(key: string, scope: AccessScope): Promise<void> {
    const candidate = this.#find(key);
    if (candidate.arr === null) throw new ApiError(400, 'VALIDATION');
    if (!this.#rights(candidate, scope).remove) throw new ApiError(403, 'FORBIDDEN');
    await this.#replace(candidate.arr);
    this.#forget(key);
  }

  /** Masque la ligne jusqu'à ce que le téléchargement ne soit plus bloqué. */
  ignore(key: string, scope: AccessScope): void {
    const candidate = this.#find(key);
    if (!this.#rights(candidate, scope).ignore) throw new ApiError(403, 'FORBIDDEN');
    this.#app.db
      .update(stalledDownloads)
      .set({ ignored: true })
      .where(eq(stalledDownloads.key, key))
      .run();
  }

  /** Cible d'une ligne pour le journal d'activité, `null` si elle n'existe plus. */
  describe(key: string): AuditTarget | null {
    const candidate = this.#current.find((item) => item.key === key);
    if (candidate === undefined) return null;
    return {
      id: key,
      label: candidate.name,
      service: candidate.arr?.service ?? candidate.client,
      instance: candidate.arr?.instance ?? candidate.sourceName,
    };
  }

  #find(key: string): Candidate {
    const candidate = this.#current.find((item) => item.key === key);
    if (candidate === undefined) throw new ApiError(404, 'NOT_FOUND');
    return candidate;
  }

  #rights(candidate: Candidate, scope: AccessScope) {
    const clientRead = candidate.client !== null && scope.can(candidate.client, null);
    const arrRead = candidate.arr !== null && scope.can(candidate.arr.service, candidate.arr.slug);
    const retry = candidate.client !== null && scope.can(candidate.client, null, 'write');
    const remove =
      candidate.arr !== null && scope.can(candidate.arr.service, candidate.arr.slug, 'write');
    return { read: clientRead || arrRead, retry, remove, ignore: retry || remove };
  }

  #rows(): Map<string, Row> {
    return new Map(
      this.#app.db
        .select()
        .from(stalledDownloads)
        .all()
        .map((row) => [row.key, row]),
    );
  }

  #forget(key: string): void {
    this.#current = this.#current.filter((item) => item.key !== key);
    this.#app.db.delete(stalledDownloads).where(eq(stalledDownloads.key, key)).run();
  }

  async #replace(arr: ArrLink): Promise<void> {
    if (arr.service === 'chaptarr') {
      // Instance unique, sans ligne d'instance.
      await chaptarrClient(this.#app).deleteQueueItem(arr.queueId, {
        removeFromClient: true,
        blocklist: true,
        skipRedownload: false,
      });
      this.#app.live.invalidate(`queue.chaptarr.${arr.slug}`);
      return;
    }
    const row = getInstanceBySlug(this.#app.db, arr.service, arr.slug);
    if (row === null) throw new ApiError(404, 'NOT_FOUND');
    const client =
      arr.service === 'radarr'
        ? radarrClient(this.#app, row)
        : arr.service === 'sonarr'
          ? sonarrClient(this.#app, row)
          : lidarrClient(this.#app, row);
    await client.deleteQueueItem(arr.queueId, {
      removeFromClient: true,
      blocklist: true,
      skipRedownload: false,
    });
    this.#app.live.invalidate(`queue.${arr.service}.${arr.slug}`);
  }

  #schedule(delayMs: number): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      void this.tick()
        .catch((error: unknown) => {
          this.#app.log.warn({ err: error }, 'téléchargements bloqués : passage en échec');
        })
        .finally(() => {
          if (!this.#stopped) this.#schedule(STALLED_INTERVAL_MS);
        });
    }, delayMs);
    this.#timer.unref();
  }

  /** Torrents et files lisibles ; les sources injoignables sont listées à part. */
  async #collect(): Promise<{ candidates: Candidate[]; failed: Set<string> }> {
    const app = this.#app;
    const failed = new Set<string>();
    const torrentSources = (
      await Promise.all(
        TORRENT_CLIENTS.filter((id) => isServiceConfigured(app.db, id)).map(
          async (client: TorrentClientId) => {
            try {
              return [
                {
                  client,
                  label: SERVICE_SETTINGS[client].label,
                  torrents: await sharedTorrents(app, client),
                },
              ];
            } catch {
              failed.add(`torrent:${client}`);
              return [];
            }
          },
        ),
      )
    ).flat();
    const queueSources: QueueSource[] = (
      await Promise.all(
        (['radarr', 'sonarr', 'lidarr'] as const).flatMap((service) =>
          listEnabledInstances(app.db, service).map(async (row) => {
            try {
              const items =
                service === 'radarr'
                  ? await sharedMovieQueue(app, row)
                  : service === 'sonarr'
                    ? await sharedSeriesQueue(app, row)
                    : await sharedMusicQueue(app, row);
              return [{ service, slug: row.slug, instance: row.name, items }];
            } catch {
              failed.add(`arr:${service}:${row.slug}`);
              return [];
            }
          }),
        ),
      )
    ).flat();
    // Chaptarr (lot 36c) : instance unique, sous son repère fixe.
    if (isServiceConfigured(app.db, 'chaptarr')) {
      try {
        queueSources.push({
          service: 'chaptarr',
          slug: CHAPTARR_CALENDAR_SLUG,
          instance: SERVICE_SETTINGS.chaptarr.label,
          items: await sharedBookQueue(app),
        });
      } catch {
        failed.add(`arr:chaptarr:${CHAPTARR_CALENDAR_SLUG}`);
      }
    }
    // Imports bloqués : signal à l'import automatique (lot 12, Lidarr lot 35d,
    // Chaptarr lot 36d) des instances activées.
    app.autoImport.nudge(queueSources);
    // Fins de téléchargement (#356) : mêmes torrents, plus l'historique Usenet ;
    // une panne n'empêche pas la détection des blocages.
    try {
      await app.downloadsDone.observe(torrentSources);
    } catch (error) {
      app.log.warn({ err: error }, 'fins de téléchargement : passage en échec');
    }
    return { candidates: detectStalled(torrentSources, queueSources), failed };
  }

  async #tick(): Promise<void> {
    const app = this.#app;
    const { candidates, failed } = await this.#collect();
    const now = this.#now();
    const settings = readStalledSettings(app.db);
    const rows = this.#rows();
    const seen = new Set(candidates.map((item) => item.key));

    // Lignes d'une source joignable qui ne sont plus bloquées : oubliées.
    const gone = [...rows.values()]
      .filter((row) => !seen.has(row.key))
      .filter((row) => !failed.has(this.#sourceOfKey(row.key)))
      .map((row) => row.key);
    if (gone.length > 0)
      app.db.delete(stalledDownloads).where(inArray(stalledDownloads.key, gone)).run();
    // Ligne d'une source injoignable : gardée dans la liste, telle que vue la dernière fois.
    const kept = this.#current.filter(
      (item) => !seen.has(item.key) && failed.has(item.source) && rows.has(item.key),
    );

    for (const candidate of candidates) {
      if (rows.has(candidate.key)) {
        app.db
          .update(stalledDownloads)
          .set({ lastSeen: new Date(now) })
          .where(eq(stalledDownloads.key, candidate.key))
          .run();
      } else {
        app.db
          .insert(stalledDownloads)
          .values({ key: candidate.key, firstSeen: new Date(now), lastSeen: new Date(now) })
          .run();
      }
    }
    this.#current = [...candidates, ...kept];

    const fresh = this.#rows();
    for (const candidate of candidates) {
      const row = fresh.get(candidate.key);
      if (row === undefined) continue;
      const elapsed = now - row.firstSeen.getTime();
      if (elapsed < settings.thresholdMinutes * MINUTE) continue;
      if (!row.notified) {
        app.db
          .update(stalledDownloads)
          .set({ notified: true })
          .where(eq(stalledDownloads.key, candidate.key))
          .run();
        void app.notifications.emit('download_stalled', {
          key: `${candidate.key}:${String(row.firstSeen.getTime())}`,
          values: {
            name: candidate.name,
            minutes: Math.floor(elapsed / MINUTE),
            client: candidate.sourceName,
          },
          path: stalledPath(candidate),
        });
      }
      if (
        settings.autoAction &&
        candidate.arr !== null &&
        !row.autoDone &&
        elapsed >= (settings.thresholdMinutes + settings.autoActionMinutes) * MINUTE
      ) {
        await this.#auto(candidate, candidate.arr);
      }
    }
  }

  async #auto(candidate: Candidate, arr: ArrLink): Promise<void> {
    const app = this.#app;
    try {
      await this.#replace(arr);
    } catch (error) {
      this.#auditAuto(candidate, arr, error);
      app.log.warn(
        { err: error, key: candidate.key },
        'téléchargement bloqué : action automatique en échec',
      );
      return;
    }
    app.db
      .update(stalledDownloads)
      .set({ autoDone: true })
      .where(eq(stalledDownloads.key, candidate.key))
      .run();
    this.#auditAuto(candidate, arr, null);
    this.#current = this.#current.filter((item) => item.key !== candidate.key);
    app.log.info(
      { key: candidate.key, name: candidate.name, instance: arr.instance },
      'téléchargement bloqué remplacé automatiquement (liste noire, nouvelle recherche)',
    );
    const t = await translator(readResolvedPreferences(app.db).display_language);
    void app.notifications.emit('auto_action', {
      key: `stalled:${candidate.key}`,
      values: { action: t('notifications.actions.stalled_replaced'), name: candidate.name },
      path: stalledPath(candidate),
    });
  }

  /** Action automatique consignée au journal d'activité (compte « système »). */
  #auditAuto(candidate: Candidate, arr: ArrLink, error: unknown): void {
    // Un échec est retenté à chaque passage : consigné une seule fois par ligne.
    if (error !== null) {
      if (this.#auditedFailures.has(candidate.key)) return;
      this.#auditedFailures.add(candidate.key);
    } else this.#auditedFailures.delete(candidate.key);
    this.#app.audit.recordSystem({
      action: 'stalled.auto',
      service: arr.service,
      instance: arr.instance,
      targetId: candidate.key,
      targetLabel: candidate.name,
      success: error === null,
      errorCode: error === null ? null : toApiError(error).body.code,
    });
  }

  #sourceOfKey(key: string): string {
    const parts = key.split(':');
    return parts[0] === 'torrent' ? parts.slice(0, 2).join(':') : parts.slice(0, 3).join(':');
  }
}
