// SPDX-License-Identifier: AGPL-3.0-or-later
// Historiques de lecture gardés en base (#336) : Plex, Tautulli et Tracearr.
//
// Une lecture d'historique ne change plus une fois écrite : chaque source est
// recopiée dans `activity_history`, puis seules les lectures récentes sont
// redemandées.
// - Premier passage (ou serveur changé, ou format de ligne changé) : relecture
//   complète des `ACTIVITY_HUB_DAYS` derniers jours.
// - Lecture de la page : passage incrémental, depuis la lecture la plus récente
//   recopiée moins `HISTORY_OVERLAP_SEC` (lectures terminées ou regroupées
//   après coup), au plus une fois par `HISTORY_SYNC_TTL_MS` ; les lignes sont
//   remplacées par leur identifiant dans la source, sans doublon.
// - Tâche de fond : relecture complète une fois par `HISTORY_FULL_EVERY_MS`,
//   qui retire aussi les lectures supprimées dans la source.
// - Purge au-delà de la période ; une panne n'efface rien : la base sert la
//   dernière copie.
// Plex ne date pas la durée des titres : elle est lue une fois, à l'import, et
// gardée avec la ligne (elle reste connue si le titre quitte Plex).

import { ACTIVITY_HUB_DAYS, ACTIVITY_HUB_SCAN_MAX, type TracearrHistory } from '@hubarr/shared';
import { and, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { activityHistory, activityHistorySync } from '../../db/schema';
import { PlexProgressClient, type PlexHistoryRow } from '../../integrations/activity/plex-progress';
import { TautulliClient, type TautulliPlay } from '../../integrations/activity/tautulli';
import { TracearrClient, tracearrUserKey } from '../../integrations/activity/tracearr';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import { httpFor } from './routes';

export type HistorySource = 'plex' | 'tautulli' | 'tracearr';
export const STORED_HISTORY_SOURCES: readonly HistorySource[] = ['plex', 'tautulli', 'tracearr'];

/** Intervalle minimal entre deux passages incrémentaux déclenchés par une lecture. */
export const HISTORY_SYNC_TTL_MS = 60_000;
/** Recouvrement du passage incrémental (lectures terminées ou regroupées après coup). */
export const HISTORY_OVERLAP_SEC = 86_400;
/** Fréquence de la relecture complète (vérification des lectures supprimées). */
export const HISTORY_FULL_EVERY_MS = 24 * 3_600_000;
/** Fréquence à laquelle la tâche de fond regarde si une relecture complète est due. */
export const HISTORY_CHECK_INTERVAL_MS = 3_600_000;
/** Premier contrôle après le démarrage : la copie est prête avant la première visite. */
export const HISTORY_FIRST_CHECK_MS = 60_000;
/** Lignes écrites ou supprimées par requête SQL. */
const WRITE_CHUNK = 500;

/** Ligne de Plex gardée : la ligne de l'historique et la durée du titre (ms, 0 si inconnue). */
export type PlexStoredRow = PlexHistoryRow & { durationMs: number };
export type TracearrStoredRow = TracearrHistory['rows'][number];

/**
 * Lecture de Tracearr telle qu'elle est écrite en base : l'identifiant de
 * l'utilisateur, et non son jeton, qui change à chaque démarrage du serveur.
 */
type TracearrRecord = Omit<TracearrStoredRow, 'userKey'> & { userId: string | null };

export interface StoredRowMap {
  plex: PlexStoredRow;
  tautulli: TautulliPlay;
  tracearr: TracearrStoredRow;
}

/** Forme écrite en base ; `Adapter.decode` en tire la forme lue (`StoredRowMap`). */
interface RecordMap extends Omit<StoredRowMap, 'tracearr'> {
  tracearr: TracearrRecord;
}

export interface FetchedRow<T> {
  id: string;
  /** Secondes Unix. */
  at: number;
  mediaKey: string | null;
  data: T;
}

interface Fetched<T> {
  rows: FetchedRow<T>[];
  /** La lecture s'est arrêtée avant `since` (garde-fou du nombre de lignes). */
  truncated: boolean;
}

interface Adapter<S extends HistorySource> {
  /** Version du format de `data` : la changer fait relire la source. */
  version: number;
  /** Lectures depuis `sinceSec`, du plus récent au plus ancien ; `null` en cas de panne. */
  fetch(
    app: FastifyInstance,
    sinceSec: number,
    store: ActivityHistoryStore,
  ): Promise<Fetched<RecordMap[S]> | null>;
  /** Ligne lue à partir de la ligne écrite, si elles diffèrent. */
  decode?(data: unknown): StoredRowMap[S];
}

const plexAdapter: Adapter<'plex'> = {
  version: 1,
  async fetch(app, sinceSec, store) {
    const http = httpFor(app, 'plex');
    if (http === null) return null;
    const client = new PlexProgressClient(http);
    const history = await client.history(sinceSec);
    if (history === null) return null;
    const keys = [...new Set(history.rows.flatMap((row) => row.ratingKey ?? []))];
    const known = store.knownPlexDurations(keys);
    const missing = keys.filter((key) => !known.has(key));
    const read = missing.length === 0 ? new Map<string, number>() : await client.durations(missing);
    const durationOf = (key: string | null) =>
      key === null ? 0 : (known.get(key) ?? read.get(key) ?? 0);
    return {
      truncated: history.truncated,
      rows: history.rows.map((row) => ({
        // Sans `historyKey`, l'entrée reste identifiée par sa date, son compte et son titre.
        id: row.historyKey ?? `${row.viewedAt}:${row.accountId}:${row.ratingKey ?? row.title}`,
        at: row.viewedAt,
        mediaKey: row.ratingKey,
        data: { ...row, durationMs: durationOf(row.ratingKey) },
      })),
    };
  },
};

const tautulliAdapter: Adapter<'tautulli'> = {
  version: 1,
  async fetch(app, sinceSec) {
    const http = httpFor(app, 'tautulli');
    if (http === null) return null;
    const scan = await new TautulliClient(http).scan(sinceSec, ACTIVITY_HUB_SCAN_MAX);
    if (scan === null) return null;
    return {
      truncated: scan.truncated,
      // Une lecture sans ligne d'historique est en cours : elle sera recopiée terminée.
      rows: scan.plays.flatMap((play) =>
        play.historyId === null
          ? []
          : [{ id: play.historyId, at: play.startedAt, mediaKey: play.ratingKey, data: play }],
      ),
    };
  },
};

const tracearrAdapter: Adapter<'tracearr'> = {
  version: 2,
  async fetch(app, sinceSec) {
    const http = httpFor(app, 'tracearr');
    if (http === null) return null;
    const scan = await new TracearrClient(http, app.cache.store).scanSince(sinceSec * 1000);
    if (scan.failed) return null;
    return {
      truncated: scan.truncated,
      rows: scan.rows.map(({ userKey: _userKey, ...row }, i) => {
        const userId = scan.userIds[i] ?? null;
        return {
          id: scan.ids[i] ?? `${row.watchedAt}:${userId ?? ''}:${row.title ?? ''}`,
          at: row.watchedAt,
          mediaKey: null,
          data: { ...row, userId },
        };
      }),
    };
  },
  // L'identifiant ne sort pas de la base : seul le jeton du démarrage en cours est rendu.
  decode(data) {
    const { userId, ...row } = data as TracearrRecord;
    return { ...row, userKey: tracearrUserKey(userId) };
  },
};

const ADAPTERS: { [S in HistorySource]: Adapter<S> } = {
  plex: plexAdapter,
  tautulli: tautulliAdapter,
  tracearr: tracearrAdapter,
};

export interface StoredHistory<T> {
  /** Lectures de la période, la plus récente d'abord. */
  rows: T[];
  /** La copie ne remonte pas jusqu'au début de la période. */
  truncated: boolean;
}

export class ActivityHistoryStore {
  readonly #running = new Map<HistorySource, Promise<boolean>>();
  /** Lignes décodées, par source, jusqu'à la prochaine écriture. */
  readonly #decoded = new Map<HistorySource, { at: number; data: unknown }[]>();

  constructor(
    private readonly app: FastifyInstance,
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * Historique d'une source, après un passage incrémental s'il est dû ;
   * `null` si la source n'est pas configurée ou n'a jamais pu être lue.
   */
  async read<S extends HistorySource>(source: S): Promise<StoredHistory<StoredRowMap[S]> | null> {
    const identity = this.#identity(source);
    if (identity === null) return null;
    const key = `activity.history.sync.${source}`;
    const ok = await this.app.live.shared(key, HISTORY_SYNC_TTL_MS, () => this.sync(source));
    const state = this.#state(source);
    if (state?.identity !== identity) {
      // Rien n'a encore été recopié : la lecture suivante réessaie aussitôt.
      if (!ok) this.app.live.invalidate(key);
      return null;
    }
    // Copie présente : une panne est gardée `HISTORY_SYNC_TTL_MS`, la copie sert entre-temps.
    const startSec = this.#startSec();
    const rows = this.#rows(source).flatMap((row) =>
      row.at >= startSec ? [row.data as StoredRowMap[S]] : [],
    );
    return { rows, truncated: state.truncated };
  }

  /**
   * Recopie une source : incrémentale, ou complète (`full`, premier passage,
   * serveur changé). Un passage déjà en cours est réutilisé ; une relecture
   * complète demandée pendant un passage incrémental le suit. Vrai si réussi.
   */
  sync(source: HistorySource, full = false): Promise<boolean> {
    const current = this.#running.get(source);
    if (current !== undefined && !full) return current;
    const run = (current ?? Promise.resolve(true))
      .then(() => this.#run(source, full))
      .catch((error: unknown) => {
        this.app.log.warn({ err: error, source }, 'recopie de l’historique en échec');
        return false;
      })
      .finally(() => {
        if (this.#running.get(source) === run) this.#running.delete(source);
      });
    this.#running.set(source, run);
    return run;
  }

  /** Une relecture complète est due (jamais faite, ou plus vieille que `HISTORY_FULL_EVERY_MS`). */
  fullDue(source: HistorySource): boolean {
    const identity = this.#identity(source);
    if (identity === null) return false;
    const state = this.#state(source);
    if (state?.identity !== identity || state.lastFullAt === null) return true;
    return this.now() - state.lastFullAt.getTime() >= HISTORY_FULL_EVERY_MS;
  }

  /** Relit en entier les sources activées dont la relecture complète est due. */
  async checkAll(): Promise<void> {
    for (const source of STORED_HISTORY_SOURCES) {
      const config = readServiceConfig(this.app.db, source);
      if (!config.enabled || !this.fullDue(source)) continue;
      await this.sync(source, true);
    }
  }

  /** Démarre la tâche de fond ; renvoie la fonction d'arrêt. */
  start(): () => void {
    const tick = () => {
      this.checkAll().catch((error: unknown) => {
        this.app.log.warn({ err: error }, 'vérification des historiques en échec');
      });
    };
    const first = setTimeout(tick, HISTORY_FIRST_CHECK_MS);
    const timer = setInterval(tick, HISTORY_CHECK_INTERVAL_MS);
    first.unref();
    timer.unref();
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }

  /** Attend la fin des passages en cours (arrêt de l'application, tests). */
  async idle(): Promise<void> {
    await Promise.allSettled([...this.#running.values()]);
  }

  /** Durées (ms) déjà connues des titres Plex `keys`. */
  knownPlexDurations(keys: readonly string[]): Map<string, number> {
    const out = new Map<string, number>();
    for (let i = 0; i < keys.length; i += WRITE_CHUNK) {
      const chunk = keys.slice(i, i + WRITE_CHUNK);
      const found = this.app.db
        .select({
          key: activityHistory.mediaKey,
          duration: sql<number>`max(json_extract(${activityHistory.data}, '$.durationMs'))`,
        })
        .from(activityHistory)
        .where(and(eq(activityHistory.source, 'plex'), inArray(activityHistory.mediaKey, chunk)))
        .groupBy(activityHistory.mediaKey)
        .all();
      for (const { key, duration } of found) {
        if (key !== null && duration > 0) out.set(key, duration);
      }
    }
    return out;
  }

  #startSec(): number {
    return Math.floor(this.now() / 1000) - ACTIVITY_HUB_DAYS * 86_400;
  }

  /** Serveur suivi et version du format ; `null` si la source n'est pas configurée. */
  #identity(source: HistorySource): string | null {
    const config = readServiceConfig(this.app.db, source);
    if (!hasRequiredFields(source, config)) return null;
    return `${ADAPTERS[source].version}|${config.url.trim().replace(/\/+$/, '')}`;
  }

  #state(source: HistorySource) {
    return this.app.db
      .select()
      .from(activityHistorySync)
      .where(eq(activityHistorySync.source, source))
      .get();
  }

  #rows(source: HistorySource): { at: number; data: unknown }[] {
    const cached = this.#decoded.get(source);
    if (cached !== undefined) return cached;
    const adapter = ADAPTERS[source];
    const rows = this.app.db
      .select({ at: activityHistory.at, data: activityHistory.data })
      .from(activityHistory)
      .where(eq(activityHistory.source, source))
      .orderBy(desc(activityHistory.at))
      .all()
      .map(({ at, data }) => ({
        at,
        data: adapter.decode === undefined ? data : adapter.decode(data),
      }));
    this.#decoded.set(source, rows);
    return rows;
  }

  async #run(source: HistorySource, forceFull: boolean): Promise<boolean> {
    const db = this.app.db;
    const identity = this.#identity(source);
    if (identity === null) return false;
    let state = this.#state(source);
    if (state !== undefined && state.identity !== identity) {
      // Autre serveur ou autre format : la copie est refaite.
      db.transaction((tx) => {
        tx.delete(activityHistory).where(eq(activityHistory.source, source)).run();
        tx.delete(activityHistorySync).where(eq(activityHistorySync.source, source)).run();
      });
      this.#decoded.delete(source);
      state = undefined;
    }
    const startSec = this.#startSec();
    const full = forceFull || state === undefined || state.cursorAt === null;
    const sinceSec = full
      ? startSec
      : Math.max(startSec, (state?.cursorAt ?? startSec) - HISTORY_OVERLAP_SEC);
    const fetched = (await ADAPTERS[source].fetch(
      this.app,
      sinceSec,
      this,
    )) as Fetched<unknown> | null;
    const nowDate = new Date(this.now());
    if (fetched === null) {
      if (state !== undefined) {
        db.update(activityHistorySync)
          .set({ failed: true, lastRunAt: nowDate })
          .where(eq(activityHistorySync.source, source))
          .run();
      }
      return false;
    }

    db.transaction((tx) => {
      for (let i = 0; i < fetched.rows.length; i += WRITE_CHUNK) {
        tx.insert(activityHistory)
          .values(
            fetched.rows.slice(i, i + WRITE_CHUNK).map((row) => ({
              source,
              recordId: row.id,
              at: row.at,
              mediaKey: row.mediaKey,
              data: row.data,
            })),
          )
          .onConflictDoUpdate({
            target: [activityHistory.source, activityHistory.recordId],
            set: {
              at: sql`excluded.at`,
              mediaKey: sql`excluded.media_key`,
              data: sql`excluded.data`,
            },
          })
          .run();
      }
      if (full) {
        // Relecture complète : les lectures absentes de la plage lue ont été supprimées.
        const lower = fetched.truncated
          ? fetched.rows.reduce((min, row) => Math.min(min, row.at), Infinity)
          : sinceSec;
        const seen = new Set(fetched.rows.map((row) => row.id));
        const stale = tx
          .select({ id: activityHistory.recordId })
          .from(activityHistory)
          .where(and(eq(activityHistory.source, source), gte(activityHistory.at, lower)))
          .all()
          .flatMap(({ id }) => (seen.has(id) ? [] : [id]));
        for (let i = 0; i < stale.length; i += WRITE_CHUNK) {
          tx.delete(activityHistory)
            .where(
              and(
                eq(activityHistory.source, source),
                inArray(activityHistory.recordId, stale.slice(i, i + WRITE_CHUNK)),
              ),
            )
            .run();
        }
      }
      tx.delete(activityHistory)
        .where(and(eq(activityHistory.source, source), lt(activityHistory.at, startSec)))
        .run();

      const newest = fetched.rows.reduce((max, row) => Math.max(max, row.at), 0);
      const cursorAt = Math.max(state?.cursorAt ?? 0, newest);
      const values = {
        identity,
        cursorAt: cursorAt > 0 ? cursorAt : sinceSec,
        // Un passage incrémental tronqué laisse un trou : relecture complète au prochain contrôle.
        lastFullAt: full ? nowDate : fetched.truncated ? null : (state?.lastFullAt ?? null),
        truncated: full ? fetched.truncated : (state?.truncated ?? false),
        lastRunAt: nowDate,
        failed: false,
      };
      tx.insert(activityHistorySync)
        .values({ source, ...values })
        .onConflictDoUpdate({ target: activityHistorySync.source, set: values })
        .run();
    });
    this.#decoded.delete(source);
    return true;
  }
}
