// SPDX-License-Identifier: AGPL-3.0-or-later
// Sondeur des imports (#458), toutes les 2 minutes : notification
// `media_imported` pour chaque film, épisode (ou groupe d'épisodes), album ou
// livre importé par Radarr, Sonarr, Lidarr ou Chaptarr.
//
// - Repère persistant par source (réglage `media_imports_seen`) : date du
//   dernier événement vu. Au premier passage d'une source, il est seulement
//   posé d'après la dernière heure d'historique (rien n'est envoyé) ; après un redémarrage, ce qui a
//   été importé pendant l'arrêt est envoyé une fois (24 h au plus, sans rafale
//   du passé). Source injoignable : repère inchangé ; source retirée : oubliée.
// - Destinataires de chaque import (`recipients`) :
//   - canaux actifs et prêts qui ont coché l'événement, et la source de
//     l'import ou dont un admin suit l'élément ;
//   - appareils dont le compte peut lire l'instance, qui ont coché l'événement
//     et la source, ou dont le compte suit l'élément (film, série, album, son
//     artiste, livre). Les deux réglages s'additionnent : un import n'est
//     envoyé qu'une fois par canal et par appareil.
// - Nettoyage quotidien des suivis : instance supprimée, élément disparu (404).

import { hasAccess, type AccessSubject, type ImportFollowKind } from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DbExecutor } from '../../db/client';
import { users } from '../../db/schema';
import { UpstreamError } from '../../integrations/http/errors';
import { listInstances } from '../instances/instances';
import { isChannelReady, listChannels, type ChannelRow } from '../notifications/channels';
import { listAllDevices, listDevices, type DeviceRow } from '../notifications/web-push';
import { chaptarrClient, lidarrClient, radarrClient, sonarrClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';
import { readUserPermissions } from '../users/users';
import {
  chaptarrRecords,
  diffRecords,
  groupRecords,
  lidarrRecords,
  radarrRecords,
  sonarrRecords,
  type ImportCursor,
  type ImportGroup,
  type ImportRecord,
} from './detect';
import { allFollows, dropFollowsOf, dropFollowsOutside, followersOf } from './follows';
import { listImportSources, type ImportSourceRow } from './sources';

const MINUTE = 60_000;
export const IMPORT_WATCH_INTERVAL_MS = 2 * MINUTE;
export const IMPORT_WATCH_START_DELAY_MS = 30_000;
export const FOLLOW_CLEANUP_INTERVAL_MS = 24 * 60 * MINUTE;
/**
 * Historique lu au premier passage d'une source : le repère part du dernier
 * événement du *arr (son horloge), pas de celle de Hubarr.
 */
export const FIRST_PASS_WINDOW_MS = 60 * MINUTE;

const cursorSchema = z.object({ since: z.number(), ids: z.array(z.number()) });
const storedSchema = z.record(z.string(), cursorSchema);
type Stored = z.infer<typeof storedSchema>;

/** Rôle et droits d'un compte, relus à chaque passage (droit retiré : plus d'envoi). */
function subjectOf(db: DbExecutor, userId: number): AccessSubject | null {
  const user = db.select({ role: users.role }).from(users).where(eq(users.id, userId)).get();
  if (user === undefined) return null;
  return {
    role: user.role,
    permissions: user.role === 'admin' ? {} : readUserPermissions(db, userId),
  };
}

/** Canal actif, prêt, qui a coché l'événement des imports. */
function receivesImports(channel: ChannelRow): boolean {
  return channel.enabled && channel.events.media_imported.enabled && isChannelReady(channel.target);
}

/**
 * Destinataires d'un import : canaux et appareils (voir l'en-tête). `subjects`
 * garde les droits des comptes le temps d'un passage.
 */
export function importRecipients(
  db: DbExecutor,
  source: Pick<ImportSourceRow, 'id' | 'service' | 'slug'>,
  targets: readonly { kind: ImportFollowKind; itemId: number }[],
  subjects = new Map<number, AccessSubject | null>(),
): { channels: ChannelRow[]; devices: DeviceRow[] } {
  const subject = (userId: number) => {
    if (!subjects.has(userId)) subjects.set(userId, subjectOf(db, userId));
    return subjects.get(userId) ?? null;
  };
  const followers = [...followersOf(db, source.id, targets)].filter((userId) =>
    hasAccess(subject(userId), source.service, source.slug, 'read'),
  );
  const adminFollows = followers.some((userId) => subject(userId)?.role === 'admin');
  const channels = listChannels(db).filter(
    (channel) =>
      receivesImports(channel) && (channel.importSources.includes(source.id) || adminFollows),
  );
  const followed = new Set(followers);
  const devices = listAllDevices(db).filter(
    (device) =>
      hasAccess(subject(device.userId), source.service, source.slug, 'read') &&
      (followed.has(device.userId) ||
        (device.events.includes('media_imported') && device.importSources.includes(source.id))),
  );
  return { channels, devices };
}

/**
 * Destinataires des imports d'un élément que `userId` suit (« Me notifier des
 * sorties », #504), selon les règles de `importRecipients` : tous les appareils
 * du compte s'il peut lire l'instance et, pour un administrateur, les canaux
 * qui reçoivent les imports (son suivi suffit, sans cocher la source).
 */
export function followRecipients(
  db: DbExecutor,
  userId: number,
  source: Pick<ImportSourceRow, 'service' | 'slug'>,
): { channels: ChannelRow[]; devices: DeviceRow[] } {
  const subject = subjectOf(db, userId);
  if (!hasAccess(subject, source.service, source.slug, 'read')) {
    return { channels: [], devices: [] };
  }
  return {
    channels: subject?.role === 'admin' ? listChannels(db).filter(receivesImports) : [],
    devices: listDevices(db, userId),
  };
}

export interface ImportWatcherOptions {
  now?: () => number;
}

export class MediaImportWatcher {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  #timer: NodeJS.Timeout | null = null;
  #running: Promise<void> | null = null;
  #stopped = true;
  #lastCleanup: number;

  constructor(app: FastifyInstance, options: ImportWatcherOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
    this.#lastCleanup = this.#now();
  }

  start(startDelayMs = IMPORT_WATCH_START_DELAY_MS): () => void {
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

  #schedule(delayMs: number): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      void this.tick()
        .catch((error: unknown) => {
          this.#app.log.warn({ err: error }, 'imports : passage en échec');
        })
        .finally(() => {
          if (!this.#stopped) this.#schedule(IMPORT_WATCH_INTERVAL_MS);
        });
    }, delayMs);
    this.#timer.unref();
  }

  async #tick(): Promise<void> {
    const app = this.#app;
    const sources = listImportSources(app.db, null);
    const state = this.#read();
    const next: Stored = {};
    const subjects = new Map<number, AccessSubject | null>();
    for (const source of sources) {
      const previous = state[source.id];
      // Premier passage : la dernière heure, pour partir de l'horloge du *arr.
      const floor = this.#now() - FIRST_PASS_WINDOW_MS;
      let records: ImportRecord[];
      try {
        records = await this.#events(source, previous ?? { since: floor, ids: [] });
      } catch (error) {
        app.log.warn({ err: error, source: source.id }, 'imports : historique illisible');
        if (previous !== undefined) next[source.id] = previous;
        continue;
      }
      const { fresh, next: cursor } = diffRecords(previous, records);
      if (previous === undefined) {
        // Point de départ, rien d'envoyé : le dernier événement vu, sinon l'heure écoulée.
        next[source.id] = cursor.since >= floor ? cursor : { since: floor, ids: [] };
        continue;
      }
      next[source.id] = cursor;
      for (const group of groupRecords(source, fresh, this.#now())) {
        this.#emit(source, group, subjects);
      }
    }
    setSetting(app.db, SETTING_KEYS.mediaImportsSeen, next);
    if (this.#now() - this.#lastCleanup >= FOLLOW_CLEANUP_INTERVAL_MS) {
      this.#lastCleanup = this.#now();
      await this.cleanup();
    }
  }

  #emit(source: ImportSourceRow, group: ImportGroup, subjects: Map<number, AccessSubject | null>) {
    const recipients = importRecipients(this.#app.db, source, group.targets, subjects);
    if (recipients.channels.length === 0 && recipients.devices.length === 0) return;
    void this.#app.notifications.emit('media_imported', {
      key: group.key,
      values: {
        kind: group.kind,
        upgrade: group.upgrade ? 'yes' : 'no',
        title: group.title,
        count: group.count,
        episode: group.episode ?? 'none',
        season: group.season === null ? 'none' : String(group.season),
        quality: group.quality ?? 'none',
        instance: source.label,
      },
      path: group.path,
      ...(group.image === null ? {} : { image: group.image }),
      recipients,
    });
  }

  /** Événements de la source depuis son repère. */
  async #events(source: ImportSourceRow, cursor: ImportCursor): Promise<ImportRecord[]> {
    const app = this.#app;
    const since = new Date(cursor.since);
    switch (source.service) {
      case 'radarr':
        return source.row === null
          ? []
          : radarrRecords(await radarrClient(app, source.row).eventsSince(since));
      case 'sonarr':
        return source.row === null
          ? []
          : sonarrRecords(await sonarrClient(app, source.row).eventsSince(since));
      case 'lidarr':
        return source.row === null
          ? []
          : lidarrRecords(await lidarrClient(app, source.row).eventsSince(since));
      case 'chaptarr':
        return chaptarrRecords(await chaptarrClient(app).eventsSince(since));
    }
  }

  /**
   * Nettoyage des suivis : instance supprimée (ou Chaptarr retiré), élément
   * disparu de son instance (404). Une instance injoignable garde ses suivis.
   * Renvoie le nombre de suivis supprimés.
   */
  async cleanup(): Promise<number> {
    const app = this.#app;
    const known = [
      ...(['radarr', 'sonarr', 'lidarr'] as const).flatMap((type) =>
        listInstances(app.db, type).map((row) => `${type}:${row.slug}`),
      ),
      ...(isServiceConfigured(app.db, 'chaptarr') ? ['chaptarr'] : []),
    ];
    let removed = dropFollowsOutside(app.db, known);
    const sources = new Map(listImportSources(app.db, null).map((source) => [source.id, source]));
    const seen = new Set<string>();
    for (const follow of allFollows(app.db)) {
      const id = `${follow.source}:${follow.kind}:${String(follow.itemId)}`;
      const source = sources.get(follow.source);
      if (seen.has(id) || source === undefined) continue;
      seen.add(id);
      try {
        await this.#exists(source, follow.kind, follow.itemId);
      } catch (error) {
        if (error instanceof UpstreamError && error.kind === 'http' && error.info.status === 404) {
          removed += dropFollowsOf(
            app.db,
            follow.source,
            follow.kind as ImportFollowKind,
            follow.itemId,
          );
        }
      }
    }
    return removed;
  }

  async #exists(source: ImportSourceRow, kind: string, itemId: number): Promise<void> {
    const app = this.#app;
    if (source.row !== null) {
      if (kind === 'movie') await radarrClient(app, source.row).rawMovie(itemId);
      else if (kind === 'series') await sonarrClient(app, source.row).rawSeries(itemId);
      else if (kind === 'artist') await lidarrClient(app, source.row).rawArtist(itemId);
      else if (kind === 'album') await lidarrClient(app, source.row).rawAlbum(itemId);
      return;
    }
    if (kind === 'book') await chaptarrClient(app).rawBook(itemId);
  }

  #read(): Stored {
    const parsed = storedSchema.safeParse(getSetting(this.#app.db, SETTING_KEYS.mediaImportsSeen));
    return parsed.success ? parsed.data : {};
  }
}
