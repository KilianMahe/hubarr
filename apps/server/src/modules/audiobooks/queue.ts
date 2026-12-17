// SPDX-License-Identifier: AGPL-3.0-or-later
// File d'attente de la chaîne « Livres audio » (#539), sur le modèle des files
// Radarr et Sonarr : page Audible (onglet « File d'attente ») et widget
// « Files d'attente » de l'accueil.
//
// - Éléments, comme la file de Sonarr : le dernier téléchargement de chaque
//   livre, s'il est chez le client (en cours, en file, en pause, bloqué), fini
//   en attente de l'import dans BookOrbit (import réglé), en import, ou fini
//   avec un import raté (gardé jusqu'au retrait ou à un nouvel import). Un
//   téléchargement en échec ou disparu du client sort de la file : la puce du
//   tome en garde le motif. Le titre mène à la fiche du tome quand le compte
//   le suit.
// - Progression, vitesse et temps restant lus chez le client par les lectures
//   partagées des pages des clients (`torrents.<id>`, `usenet.<id>.queue`) :
//   pas d'appel de plus au client, quel que soit le nombre de lecteurs. Un
//   élément Usenet sorti de la file (historique) est relu par son
//   identifiant. Sans téléchargement en cours, seule la base est lue.
// - Un téléchargement vu fini, en échec ou disparu alors que la base le dit
//   en cours déclenche un passage de la surveillance (#541) : l'état suit, et
//   l'import démarre sans attendre le passage suivant.
// - Retrait : du client (avec ou sans les fichiers), puis le téléchargement
//   passe en échec, motif `removed` (plus cherché par la recherche planifiée)
//   ou, avec « chercher une autre version », `rejected` : la version est
//   écartée et le tome cherché aussitôt (#512).

import {
  MIN_REFRESH_MS,
  hasAccess,
  isTorrentClientId,
  type AccessSubject,
  type AudiobookClient,
  type AudiobookQueueItem,
  type AudiobookQueueResponse,
  type AudiobookQueueState,
  type Torrent,
  type UsenetClientId,
  type UsenetDownload,
} from '@hubarr/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { DbExecutor } from '../../db/client';
import { audibleBook, audibleFollow, audiobookDownloads } from '../../db/schema';
import { ApiError } from '../../http/errors';
import { isUpstreamError } from '../../integrations/http';
import type { UsenetItem } from '../../integrations/usenet/clients';
import { torrentClient } from '../torrents/clients';
import { sharedTorrents } from '../torrents/live';
import { sharedUsenetQueue, usenetClient } from '../usenet/routes';
import { presenceFor } from './auto-search';
import { bookKey, latestDownloads, updateDownload, type DownloadRow } from './download-store';
import { importConfigured } from './import';
import { audiobookDownloadAllowed } from './service';
import { bookContext } from './watcher';

/** Ordre de la file : import raté, import, téléchargements, puis en attente. */
const RANK: Record<AudiobookQueueState, number> = {
  import_failed: 0,
  importing: 1,
  completed: 2,
  downloading: 3,
  stalled: 4,
  queued: 5,
  paused: 6,
};

/** Lecture en direct d'un téléchargement en cours chez son client. */
interface LiveState {
  /** `null` : en échec ou disparu chez le client, hors de la file. */
  state: AudiobookQueueState | null;
  progress: number | null;
  speed: number | null;
  eta: number | null;
  /** Fini, en échec ou disparu : la base doit suivre (surveillance de #541). */
  settled: boolean;
}

/** Derniers téléchargements montrés dans la file, avec leur état en base. */
export function queuedDownloads(db: DbExecutor, withImport: boolean): DownloadRow[] {
  const candidates = db
    .select({ market: audiobookDownloads.market, asin: audiobookDownloads.asin })
    .from(audiobookDownloads)
    .where(inArray(audiobookDownloads.state, ['downloading', 'completed', 'importing']))
    .all();
  if (candidates.length === 0) return [];
  return [...latestDownloads(db, candidates).values()].filter((row) => {
    switch (row.state) {
      case 'downloading':
        // Disparu du client (`download_missing`) : hors de la file.
        return row.importError === null;
      case 'importing':
        return true;
      case 'completed':
        // Fini sans import réglé : fin de la chaîne, plus rien à attendre.
        return row.bookorbitBookId === null && (withImport || row.importError !== null);
      default:
        return false;
    }
  });
}

/** État d'un élément d'après la base seule (pas de téléchargement en cours). */
function storedState(row: DownloadRow): AudiobookQueueState {
  if (row.state === 'importing') return 'importing';
  if (row.importError !== null) return 'import_failed';
  if (row.state === 'completed') return 'completed';
  return 'downloading';
}

/** En échec ou disparu chez le client : la base suit, l'élément sort de la file. */
const GONE: LiveState = { state: null, progress: null, speed: null, eta: null, settled: true };

function fromTorrent(torrent: Torrent | undefined): LiveState {
  if (torrent === undefined) return GONE;
  const base = {
    progress: Math.min(100, Math.max(0, torrent.progress)),
    speed: torrent.dlSpeed > 0 ? torrent.dlSpeed : 0,
    eta: torrent.eta,
  };
  if (torrent.state === 'error') return GONE;
  if (torrent.progress >= 100 && torrent.state !== 'checking' && torrent.state !== 'moving') {
    return { ...base, progress: 100, speed: null, eta: null, state: 'completed', settled: true };
  }
  const state: AudiobookQueueState =
    torrent.state === 'paused'
      ? 'paused'
      : torrent.state === 'queued'
        ? 'queued'
        : torrent.state === 'stalled'
          ? 'stalled'
          : 'downloading';
  return { ...base, state, settled: false };
}

function fromUsenetQueue(id: UsenetClientId, item: UsenetDownload): LiveState {
  const state: AudiobookQueueState =
    item.status === 'paused'
      ? 'paused'
      : item.status === 'queued' || item.status === 'fetching'
        ? 'queued'
        : 'downloading';
  return {
    state,
    progress: Math.min(100, Math.max(0, item.percentage)),
    // SABnzbd ne donne pas de vitesse par élément.
    speed: id === 'sabnzbd' ? null : item.speed,
    eta: item.eta,
    settled: false,
  };
}

function fromUsenetItem(item: UsenetItem | null): LiveState {
  if (item === null || item.status === 'failed') return GONE;
  if (item.status === 'completed') {
    return { state: 'completed', progress: 100, speed: null, eta: null, settled: true };
  }
  // Post-traitement (vérification, extraction, déplacement) : presque fini.
  return {
    state: 'downloading',
    progress: item.percentage,
    speed: null,
    eta: null,
    settled: false,
  };
}

/** Lecteur des clients pour un passage : une lecture partagée par client. */
class ClientReader {
  readonly #app: FastifyInstance;
  readonly #torrents = new Map<string, Promise<Torrent[]>>();
  readonly #usenet = new Map<string, Promise<UsenetDownload[]>>();
  readonly unreachable = new Set<AudiobookClient>();

  constructor(app: FastifyInstance) {
    this.#app = app;
  }

  /** État en direct, `null` si le client n'a pas répondu. */
  async read(row: DownloadRow): Promise<LiveState | null> {
    const downloadId = row.downloadId;
    if (downloadId === null) return null;
    try {
      if (isTorrentClientId(row.client)) {
        const id = row.client;
        let list = this.#torrents.get(id);
        if (list === undefined) {
          list = sharedTorrents(this.#app, id);
          this.#torrents.set(id, list);
        }
        const hash = downloadId.toLowerCase();
        return fromTorrent((await list).find((item) => item.hash.toLowerCase() === hash));
      }
      const id = row.client;
      let items = this.#usenet.get(id);
      if (items === undefined) {
        items = sharedUsenetQueue(this.#app, id).then((queue) => queue.items);
        this.#usenet.set(id, items);
      }
      const queued = (await items).find((item) => item.id === downloadId);
      if (queued !== undefined) return fromUsenetQueue(id, queued);
      // Sorti de la file : fini ou en échec, dans l'historique.
      const item = await this.#app.live.shared(
        `audiobooks.usenet.${id}.${downloadId}`,
        MIN_REFRESH_MS,
        () => usenetClient(this.#app, id).item(downloadId),
      );
      return fromUsenetItem(item);
    } catch (error) {
      if (!isUpstreamError(error)) throw error;
      this.unreachable.add(row.client);
      return null;
    }
  }
}

/** Suivis du compte qui contiennent chacun de ces livres (premier suivi trouvé). */
function followsOf(
  db: DbExecutor,
  userId: number | null,
  rows: readonly DownloadRow[],
): Map<string, number> {
  const out = new Map<string, number>();
  if (userId === null || rows.length === 0) return out;
  for (const book of db
    .select({ asin: audibleBook.asin, market: audibleFollow.market, followId: audibleFollow.id })
    .from(audibleBook)
    .innerJoin(audibleFollow, eq(audibleBook.followId, audibleFollow.id))
    .where(
      and(
        eq(audibleFollow.userId, userId),
        inArray(
          audibleBook.asin,
          rows.map((row) => row.asin),
        ),
      ),
    )
    .orderBy(audibleFollow.id)
    .all()) {
    const key = bookKey(book.market, book.asin);
    if (!out.has(key)) out.set(key, book.followId);
  }
  return out;
}

/** Couverture de chacun de ces livres (premier tome connu qui en a une). */
function imagesOf(db: DbExecutor, rows: readonly DownloadRow[]): Map<string, string> {
  const out = new Map<string, string>();
  if (rows.length === 0) return out;
  for (const book of db
    .select({ asin: audibleBook.asin, image: audibleBook.image })
    .from(audibleBook)
    .where(
      inArray(
        audibleBook.asin,
        rows.map((row) => row.asin),
      ),
    )
    .all()) {
    if (book.image !== null && !out.has(book.asin)) out.set(book.asin, book.image);
  }
  return out;
}

/** File d'attente lue pour un compte (droits vérifiés par la route). */
export async function audiobookQueue(
  app: FastifyInstance,
  user: (AccessSubject & { id: number }) | null,
): Promise<AudiobookQueueResponse> {
  const rows = queuedDownloads(app.db, importConfigured(app)).filter((row) =>
    hasAccess(user, row.client, null, 'read'),
  );
  const reader = new ClientReader(app);
  const follows = followsOf(app.db, user?.id ?? null, rows);
  const images = imagesOf(app.db, rows);
  // Fini, en échec ou disparu chez le client pendant cette lecture.
  const seen = { settled: false };
  const read = await Promise.all(
    rows.map(async (row): Promise<AudiobookQueueItem | null> => {
      const live = row.state === 'downloading' ? await reader.read(row) : null;
      if (live?.settled === true) seen.settled = true;
      if (live?.state === null) return null;
      const context = bookContext(app.db, row);
      const state = live?.state ?? storedState(row);
      const finished = state === 'completed' || state === 'importing' || state === 'import_failed';
      return {
        id: row.id,
        market: row.market,
        asin: row.asin,
        title: context.title,
        series: context.series,
        followId: follows.get(bookKey(row.market, row.asin)) ?? null,
        image: images.get(row.asin) ?? null,
        release: row.release,
        indexer: row.indexer,
        client: row.client,
        size: row.size,
        state,
        progress: live?.progress ?? (finished ? 100 : null),
        speed: live?.speed ?? null,
        eta: live?.eta ?? null,
        importError: row.importError,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    }),
  );
  const items = read.filter((item) => item !== null);
  if (seen.settled) {
    // La base suit l'état lu chez le client ; l'import part s'il est réglé.
    void app.audiobookImports.tick().catch((error: unknown) => {
      app.log.warn({ err: error }, 'livres audio : surveillance en échec');
    });
  }
  items.sort(
    (a, b) =>
      RANK[a.state] - RANK[b.state] ||
      (b.progress ?? 0) - (a.progress ?? 0) ||
      a.title.localeCompare(b.title),
  );
  return {
    items,
    unreachable: [...reader.unreachable],
    canSearch: audiobookDownloadAllowed(app, user),
  };
}

/** Clés partagées des lectures du client, relues après un retrait. */
function sharedKeyOf(client: AudiobookClient): string {
  return isTorrentClientId(client) ? `torrents.${client}` : `usenet.${client}.queue`;
}

/** Retire le téléchargement chez son client ; rien si le client ne le connaît plus. */
async function removeFromClient(
  app: FastifyInstance,
  row: DownloadRow,
  deleteFiles: boolean,
): Promise<void> {
  const downloadId = row.downloadId;
  if (downloadId === null) return;
  if (isTorrentClientId(row.client)) {
    const target = torrentClient(app, row.client);
    const hash = downloadId.toLowerCase();
    const torrent = (await target.torrents()).find((item) => item.hash.toLowerCase() === hash);
    if (torrent !== undefined) await target.remove([torrent.hash], deleteFiles);
  } else {
    const target = usenetClient(app, row.client);
    if ((await target.item(downloadId)) !== null) await target.deleteItem(downloadId, deleteFiles);
  }
  app.live.invalidate(sharedKeyOf(row.client));
}

/**
 * Retire un élément de la file (#539) : du client, puis le téléchargement
 * passe en échec (`removed`, ou `rejected` avec `search`). Renvoie le
 * téléchargement retiré, le titre du tome et le nombre de tomes mis en recherche.
 */
export async function removeQueued(
  app: FastifyInstance,
  user: AccessSubject | null | undefined,
  id: number,
  options: { deleteFiles: boolean; search: boolean },
): Promise<{ row: DownloadRow; title: string; searched: number }> {
  const row = queuedDownloads(app.db, importConfigured(app)).find((item) => item.id === id);
  if (row === undefined) {
    throw new ApiError(404, 'NOT_FOUND', { message: 'audiobooks.queue.not_found' });
  }
  if (!hasAccess(user, row.client, null, 'write')) {
    throw new ApiError(403, 'FORBIDDEN', { service: row.client, details: { level: 'write' } });
  }
  if (options.search && !audiobookDownloadAllowed(app, user)) {
    throw new ApiError(403, 'FORBIDDEN', { service: 'prowlarr', details: { level: 'write' } });
  }
  if (row.state === 'importing') {
    throw new ApiError(409, 'VALIDATION', { message: 'audiobooks.queue.importing' });
  }
  // Recherche impossible (BookOrbit illisible) : refus avant de toucher au client.
  if (options.search && (await presenceFor(app)) === undefined) {
    throw new ApiError(502, 'UPSTREAM_ERROR', { service: 'bookorbit' });
  }
  await removeFromClient(app, row, options.deleteFiles);
  const removed =
    updateDownload(app.db, row.id, {
      state: 'failed',
      error: options.search ? 'rejected' : 'removed',
      importError: null,
    }) ?? row;
  const searched = options.search
    ? await app.audiobookSearch.searchBooks([{ market: row.market, asin: row.asin }])
    : 0;
  return { row: removed, title: bookContext(app.db, row).title, searched };
}
