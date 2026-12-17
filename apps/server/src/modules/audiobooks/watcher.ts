// SPDX-License-Identifier: AGPL-3.0-or-later
// Surveillance des téléchargements de la chaîne « Livres audio » et import
// automatique dans BookOrbit (#541).
//
// - Activation : la tâche planifiée `audiobook_import` (Réglages ›
//   Automatisation › Tâches), active par défaut. Son passage planifié sert de
//   rattrapage ; entre deux, un sondeur passe toutes les 2 minutes tant que la
//   tâche est active. « Lancer » fait un passage même tâche désactivée.
// - Sans import réglé (bibliothèque BookOrbit, correspondances de chemins),
//   seul l'état suit (fini, en échec, disparu), pour la file d'attente
//   (#539), sans import ni notification ; un passage sans téléchargement en
//   cours ne lit que la base, sans appel au client. La file déclenche aussi
//   un passage dès qu'elle voit un téléchargement fini ou en échec.
// - Seul le dernier téléchargement de chaque livre est suivi :
//   - `downloading` : lu chez le client (`readClientDownload`, posé par #511) ;
//     fini → `completed` puis import ; en échec → `failed` (motif
//     `download_failed`) ; inconnu du client (supprimé hors de Hubarr) →
//     `failed`, motif `missing` (plus cherché par la recherche planifiée,
//     #582) et motif d'import `download_missing` ;
//   - `completed` sans import ni motif d'échec (fini avant l'activation, ou
//     constaté par le bouton) : import, une fois.
// - Un import en échec garde son motif sur le téléchargement et n'est pas
//   relancé : la correction se fait à la main (bouton « Importer dans
//   BookOrbit »). Un import déjà en cours pour le livre est laissé faire.
// - Issue notifiée et consignée au journal par `import-report.ts`.

import { SERVICE_SETTINGS } from '@hubarr/shared';
import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { DbExecutor } from '../../db/client';
import { audibleBook, audibleFollow, audiobookDownloads } from '../../db/schema';
import { ApiError } from '../../http/errors';
import { isUpstreamError } from '../../integrations/http';
import type { TaskOutcome } from '../tasks/scheduler';
import { latestDownloads, updateDownload, type DownloadRow } from './download-store';
import { importConfigured, importErrorOf, importRunning, startImport } from './import';
import { readClientDownload } from './import-location';
import { reportImport } from './import-report';

const MINUTE = 60_000;
export const AUDIOBOOK_WATCH_INTERVAL_MS = 2 * MINUTE;
export const AUDIOBOOK_WATCH_START_DELAY_MS = 30_000;
/** Tâche planifiée qui porte l'activation (#541). */
export const AUDIOBOOK_IMPORT_TASK = 'audiobook_import' as const;

/** Derniers téléchargements des livres encore à suivre ou à importer. */
export function pendingDownloads(db: DbExecutor): DownloadRow[] {
  const candidates = db
    .select({ market: audiobookDownloads.market, asin: audiobookDownloads.asin })
    .from(audiobookDownloads)
    .where(
      and(
        inArray(audiobookDownloads.state, ['downloading', 'completed']),
        isNotNull(audiobookDownloads.downloadId),
      ),
    )
    .all();
  if (candidates.length === 0) return [];
  return [...latestDownloads(db, candidates).values()]
    .filter((row) => row.downloadId !== null)
    .filter(
      (row) =>
        row.state === 'downloading' ||
        (row.state === 'completed' && row.importError === null && row.bookorbitBookId === null),
    )
    .sort((a, b) => a.id - b.id);
}

/**
 * Titre du tome et série du suivi (métadonnées BookOrbit), d'après les suivis
 * Audible : celui du compte qui a lancé le téléchargement d'abord, une série
 * de préférence. À défaut de suivi, le nom de la version.
 */
export function bookContext(
  db: DbExecutor,
  row: Pick<DownloadRow, 'market' | 'asin' | 'userId' | 'release'>,
): { title: string; series: { name: string; sequence: string | null } | null } {
  const books = db
    .select({
      title: audibleBook.title,
      sequence: audibleBook.sequence,
      kind: audibleFollow.kind,
      followTitle: audibleFollow.title,
      userId: audibleFollow.userId,
    })
    .from(audibleBook)
    .innerJoin(audibleFollow, eq(audibleBook.followId, audibleFollow.id))
    .where(and(eq(audibleBook.asin, row.asin), eq(audibleFollow.market, row.market)))
    .all();
  const rank = (book: (typeof books)[number]) =>
    (book.userId === row.userId ? 0 : 2) + (book.kind === 'series' ? 0 : 1);
  const book = books.sort((a, b) => rank(a) - rank(b))[0];
  if (book === undefined) return { title: row.release, series: null };
  return {
    title: book.title,
    series: book.kind === 'series' ? { name: book.followTitle, sequence: book.sequence } : null,
  };
}

export class AudiobookImportWatcher {
  readonly #app: FastifyInstance;
  #timer: NodeJS.Timeout | null = null;
  #running: Promise<TaskOutcome> | null = null;
  #stopped = true;

  constructor(app: FastifyInstance) {
    this.#app = app;
  }

  start(startDelayMs = AUDIOBOOK_WATCH_START_DELAY_MS): () => void {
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

  /**
   * Passage complet ; un passage en cours est réutilisé. `force` : passage de
   * la tâche (planifié ou « Lancer »), fait même si la tâche est désactivée.
   */
  tick(force = false): Promise<TaskOutcome> {
    if (this.#running !== null) return this.#running;
    const run = this.#tick(force).finally(() => {
      this.#running = null;
    });
    this.#running = run;
    return run;
  }

  #schedule(delayMs: number): void {
    if (this.#stopped) return;
    this.#timer = setTimeout(() => {
      this.#timer = null;
      void this.tick()
        .catch((error: unknown) => {
          this.#app.log.warn({ err: error }, 'livres audio : surveillance en échec');
        })
        .finally(() => {
          this.#schedule(AUDIOBOOK_WATCH_INTERVAL_MS);
        });
    }, delayMs);
    this.#timer.unref();
  }

  async #tick(force: boolean): Promise<TaskOutcome> {
    const outcome: TaskOutcome = { processed: 0, failed: [] };
    const app = this.#app;
    if (!force && !app.tasks.config(AUDIOBOOK_IMPORT_TASK).enabled) return outcome;
    const withImport = importConfigured(app);
    const failed = new Set<string>();
    for (const row of pendingDownloads(app.db)) {
      if (row.downloadId === null || importRunning(app, row.market, row.asin)) continue;
      if (!withImport && row.state !== 'downloading') continue;
      if (row.state === 'downloading') {
        let download;
        try {
          download = await readClientDownload(app, row.client, row.downloadId);
        } catch (error) {
          if (!isUpstreamError(error)) throw error;
          // Client injoignable : relu au passage suivant.
          failed.add(SERVICE_SETTINGS[row.client].label);
          continue;
        }
        if (download.state === 'downloading') continue;
        if (download.state === 'missing') {
          updateDownload(app.db, row.id, {
            state: 'failed',
            error: 'missing',
            importError: 'download_missing',
          });
          if (withImport) await this.#report(row, 'download_missing');
          continue;
        }
        if (download.state === 'failed') {
          updateDownload(app.db, row.id, { state: 'failed', importError: 'download_failed' });
          if (withImport) await this.#report(row, 'download_failed');
          continue;
        }
        updateDownload(app.db, row.id, { state: 'completed' });
        if (!withImport) continue;
      }
      if (await this.#import(row)) outcome.processed += 1;
    }
    outcome.failed = [...failed];
    return outcome;
  }

  /** Lance l'import ; vrai s'il est parti (l'envoi continue en tâche de fond). */
  async #import(row: DownloadRow): Promise<boolean> {
    const app = this.#app;
    const context = bookContext(app.db, row);
    try {
      await startImport(app, {
        market: row.market,
        asin: row.asin,
        series: context.series,
        title: context.title,
        trigger: 'auto',
      });
      return true;
    } catch (error) {
      const code = importErrorOf(error);
      if (code === 'not_finished') {
        // Le client voit de nouveau le téléchargement en cours : suivi repris.
        updateDownload(app.db, row.id, { state: 'downloading', importError: null });
        return false;
      }
      if (code !== null) {
        // Motif déjà consigné sur le téléchargement par `startImport`.
        await reportImport(app, {
          trigger: 'auto',
          downloadId: row.id,
          asin: row.asin,
          title: context.title,
          outcome: {
            ok: false,
            code,
            service: error instanceof ApiError ? (error.extra.service ?? null) : null,
          },
        });
        return false;
      }
      // Import déjà en cours (course avec le bouton), ou import plus réglé.
      if (error instanceof ApiError) return false;
      throw error;
    }
  }

  async #report(row: DownloadRow, code: 'download_missing' | 'download_failed'): Promise<void> {
    await reportImport(this.#app, {
      trigger: 'auto',
      downloadId: row.id,
      asin: row.asin,
      title: bookContext(this.#app.db, row).title,
      outcome: { ok: false, code, service: row.client },
    });
  }
}
