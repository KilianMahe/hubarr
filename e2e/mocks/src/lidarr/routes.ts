// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux Lidarr (API v1, lot 35) monté sous `/lidarr` : de quoi parcourir la page
// Musique (bibliothèque, fiche artiste, fiche album, suivi, recherche, ajout,
// suppression, file d'attente, sorties), le calendrier commun, les
// téléchargements bloqués (`POST /__stall`) et les fichiers orphelins
// (explorateur, `files.ts`, lot 35c), l'administrer (qualité, profils de
// métadonnées, dossiers racine : `admin.ts`, lot 35b) et la sonder (statut,
// santé, versions).
// État en mémoire, réinitialisé par `POST /__reset`. Clé d'API exigée
// (`X-Api-Key`).
//
// Comportements simulés : une recherche d'album ou d'artiste place les albums
// suivis incomplets dans la file ; les commandes se terminent aussitôt.

import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import {
  LOOKUP_CANDIDATES,
  seedLibrary,
  type MockAlbum,
  type MockArtist,
  type MockTrack,
  type MockTrackFile,
} from './fixtures';
import { requestedPath } from '../media-files';
import { lidarrAdmin } from './admin';
import {
  BONUS_ALBUM_ID,
  BONUS_TRACK_ID,
  UNKNOWN_ARTIST,
  UNKNOWN_TRACK,
  bonusPath,
  musicFilesystem,
  trackFilePath,
} from './files';

export const LIDARR_API_KEY = 'e2e-lidarr-key';

/** Image PNG 1 × 1 (gris) servie pour toutes les affiches et pochettes. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaGj4DwAEhgJ/0wZ2NwAAAABJRU5ErkJggg==',
  'base64',
);

interface QueueRecord {
  id: number;
  artistId: number;
  albumId: number;
  title: string;
  size: number;
  sizeleft: number;
  status: string;
  trackedDownloadStatus: string;
  trackedDownloadState: string;
  quality: { quality: { id: number; name: string } };
  protocol: string;
  downloadClient: string;
  downloadId: string;
  timeleft: string;
  statusMessages: { title: string; messages: string[] }[];
}

interface State {
  artists: MockArtist[];
  albums: MockAlbum[];
  tracks: MockTrack[];
  files: MockTrackFile[];
  queue: QueueRecord[];
  commands: Map<number, Record<string, unknown>>;
  nextId: number;
  /** Téléchargements non importés (lot 35d) : album du grab et aperçu de l'import manuel. */
  unimported: Map<string, { grabAlbumId: number; files: Record<string, unknown>[] }>;
  bonusImported: boolean;
  /** Date d'import des fichiers de pistes (résumé de la semaine, lot 39), par fichier. */
  importDates: Map<number, string>;
}

function initialState(): State {
  const { artists, albums, tracks, files } = seedLibrary();
  // Pistes du premier album présent importées il y a deux jours.
  const recentAlbum = files[0]?.albumId;
  const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const importDates = new Map(
    files.filter((file) => file.albumId === recentAlbum).map((file) => [file.id, twoDaysAgo]),
  );
  return {
    importDates,
    artists,
    albums,
    tracks,
    files,
    queue: [
      {
        id: 1,
        artistId: 1,
        albumId: 12,
        title: 'Les.Phares-Brise-Lames-2025-FLAC',
        size: 400_000_000,
        sizeleft: 100_000_000,
        status: 'downloading',
        trackedDownloadStatus: 'ok',
        trackedDownloadState: 'downloading',
        quality: { quality: { id: 6, name: 'FLAC' } },
        protocol: 'torrent',
        downloadClient: 'qBittorrent',
        downloadId: 'HASHPHARES',
        timeleft: '00:12:00',
        statusMessages: [],
      },
    ],
    commands: new Map(),
    nextId: 10_000,
    unimported: new Map(),
    bonusImported: false,
  };
}

function paged<T>(records: T[], request: FastifyRequest) {
  const query = request.query as { page?: string; pageSize?: string };
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.max(1, Number(query.pageSize ?? 50));
  return {
    page,
    pageSize,
    totalRecords: records.length,
    records: records.slice((page - 1) * pageSize, page * pageSize),
  };
}

const ids = (value: unknown): number[] =>
  (Array.isArray(value) ? value : [value]).map(Number).filter((id) => id > 0);

export const lidarrMock: FastifyPluginAsync = async (app) => {
  let state = initialState();
  const admin = lidarrAdmin(app);

  app.addHook('onRequest', async (request, reply) => {
    if (/\/__(reset|stall|unimported)$/.test(request.url)) return;
    if (request.headers['x-api-key'] !== LIDARR_API_KEY) {
      await reply.code(401).send({ message: 'Unauthorized' });
    }
  });

  app.post('/__reset', async () => {
    state = initialState();
    admin.reset();
    return { ok: true };
  });
  // Scénario « bloqué » (lot 35c) : le premier élément de la file passe en
  // avertissement pendant le téléchargement.
  app.post('/__stall', async () => {
    const first = state.queue[0];
    if (first !== undefined) {
      first.trackedDownloadStatus = 'warning';
      first.statusMessages = [
        { title: first.title, messages: ['Aucune source disponible depuis 2 heures'] },
      ];
    }
    return { ok: true };
  });

  const notFound = { message: 'NotFound' };
  const nextId = () => (state.nextId += 1);
  const findArtist = (id: unknown) => state.artists.find((artist) => artist.id === Number(id));
  const findAlbum = (id: unknown) => state.albums.find((album) => album.id === Number(id));

  const albumStats = (album: MockAlbum) => {
    const tracks = state.tracks.filter((track) => track.albumId === album.id);
    const files = state.files.filter((file) => file.albumId === album.id);
    return {
      trackFileCount: files.length,
      trackCount: tracks.length,
      totalTrackCount: tracks.length,
      sizeOnDisk: files.reduce((sum, file) => sum + file.size, 0),
      percentOfTracks: tracks.length === 0 ? 0 : (files.length / tracks.length) * 100,
    };
  };

  const albumResource = (album: MockAlbum, includeArtist = false) => {
    const artist = findArtist(album.artistId);
    return {
      ...album,
      disambiguation: '',
      anyReleaseOk: true,
      profileId: 1,
      mediumCount: 1,
      ratings: { votes: 0, value: 0 },
      genres: artist?.genres ?? [],
      media: [{ mediumNumber: 1, mediumName: '', mediumFormat: 'CD' }],
      images: [{ coverType: 'cover', url: `/MediaCover/Albums/${album.id}/cover.jpg?lastWrite=1` }],
      links: [],
      statistics: albumStats(album),
      ...(includeArtist && artist
        ? { artist: { id: artist.id, artistName: artist.artistName } }
        : {}),
    };
  };

  const artistResource = (artist: MockArtist) => {
    const albums = state.albums.filter((album) => album.artistId === artist.id);
    const stats = albums.map(albumStats);
    const today = new Date().toISOString();
    const released = albums.filter((album) => album.releaseDate <= today);
    const upcoming = albums.filter((album) => album.releaseDate > today);
    const last = released.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))[0];
    const next = upcoming.sort((a, b) => a.releaseDate.localeCompare(b.releaseDate))[0];
    return {
      ...artist,
      ended: artist.status === 'ended',
      cleanName: artist.sortName.replace(/\s+/g, ''),
      monitorNewItems: 'all',
      rootFolderPath: '/music',
      folder: artist.artistName,
      tags: [],
      ratings: { votes: 0, value: 0 },
      links: [
        { name: 'musicbrainz', url: `https://musicbrainz.org/artist/${artist.foreignArtistId}` },
      ],
      images: [
        { coverType: 'poster', url: `/MediaCover/${artist.id}/poster.jpg?lastWrite=1` },
        { coverType: 'fanart', url: `/MediaCover/${artist.id}/fanart.jpg?lastWrite=1` },
      ],
      lastAlbum: last ? albumResource(last) : null,
      nextAlbum: next ? albumResource(next) : null,
      statistics: {
        albumCount: albums.length,
        trackFileCount: stats.reduce((sum, entry) => sum + entry.trackFileCount, 0),
        trackCount: stats.reduce((sum, entry) => sum + entry.trackCount, 0),
        totalTrackCount: stats.reduce((sum, entry) => sum + entry.totalTrackCount, 0),
        sizeOnDisk: stats.reduce((sum, entry) => sum + entry.sizeOnDisk, 0),
        percentOfTracks: 0,
      },
    };
  };

  /** Place les albums suivis incomplets dans la file ; renvoie le nombre ajouté. */
  const enqueue = (albums: MockAlbum[]): number => {
    let count = 0;
    for (const album of albums) {
      const stats = albumStats(album);
      if (!album.monitored || stats.trackFileCount >= stats.trackCount) continue;
      if (state.queue.some((item) => item.albumId === album.id)) continue;
      const artist = findArtist(album.artistId);
      state.queue.push({
        id: nextId(),
        artistId: album.artistId,
        albumId: album.id,
        title: `${artist?.artistName ?? 'Inconnu'}-${album.title}-FLAC`.replace(/\s+/g, '.'),
        size: 300_000_000,
        sizeleft: 300_000_000,
        status: 'queued',
        trackedDownloadStatus: 'ok',
        trackedDownloadState: 'downloading',
        quality: { quality: { id: 6, name: 'FLAC' } },
        protocol: 'torrent',
        downloadClient: 'qBittorrent',
        downloadId: `HASH${album.id}`,
        timeleft: '00:30:00',
        statusMessages: [],
      });
      count += 1;
    }
    return count;
  };

  // ── Système ───────────────────────────────────────────────────────────────
  app.get('/api/v1/system/status', async () => ({
    appName: 'Lidarr',
    version: '3.1.6.5079',
    osName: 'ubuntu',
    isDocker: true,
    startTime: new Date(Date.now() - 3_600_000).toISOString(),
    urlBase: '',
  }));
  app.get('/api/v1/health', async () => []);
  app.get('/api/v1/diskspace', async () => [
    { path: '/music', label: 'music', freeSpace: 800_000_000_000, totalSpace: 2_000_000_000_000 },
  ]);
  app.get('/api/v1/update', async () => [
    { version: '3.1.6.5079', installed: true, installable: false, latest: true },
  ]);
  app.get('/api/v1/tag', async () => []);

  // ── Artistes ──────────────────────────────────────────────────────────────
  app.get('/api/v1/artist', async () => state.artists.map(artistResource));
  app.get('/api/v1/artist/lookup', async (request) => {
    const term = ((request.query as { term?: string }).term ?? '').toLowerCase();
    const id = term.startsWith('lidarr:') ? term.slice('lidarr:'.length) : null;
    const library = state.artists.map((artist) => ({ ...artistResource(artist) }));
    const candidates = [...library, ...LOOKUP_CANDIDATES.map((entry) => ({ ...entry, id: 0 }))];
    return candidates.filter((artist) =>
      id === null
        ? artist.artistName.toLowerCase().includes(term)
        : artist.foreignArtistId.toLowerCase() === id,
    );
  });
  app.get('/api/v1/artist/:id', async (request, reply) => {
    const artist = findArtist((request.params as { id: string }).id);
    return artist ? artistResource(artist) : reply.code(404).send(notFound);
  });
  app.put('/api/v1/artist/:id', async (request, reply) => {
    const artist = findArtist((request.params as { id: string }).id);
    if (!artist) return reply.code(404).send(notFound);
    const body = request.body as Partial<MockArtist>;
    if (typeof body.monitored === 'boolean') artist.monitored = body.monitored;
    if (typeof body.qualityProfileId === 'number') artist.qualityProfileId = body.qualityProfileId;
    return artistResource(artist);
  });
  app.delete('/api/v1/artist/:id', async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    if (!findArtist(id)) return reply.code(404).send(notFound);
    state.artists = state.artists.filter((artist) => artist.id !== id);
    const albumIds = state.albums.filter((album) => album.artistId === id).map((a) => a.id);
    state.albums = state.albums.filter((album) => album.artistId !== id);
    state.tracks = state.tracks.filter((track) => !albumIds.includes(track.albumId));
    state.files = state.files.filter((file) => !albumIds.includes(file.albumId));
    state.queue = state.queue.filter((item) => item.artistId !== id);
    return {};
  });
  app.post('/api/v1/artist', async (request, reply) => {
    const body = request.body as {
      foreignArtistId?: string;
      artistName?: string;
      qualityProfileId?: number;
      metadataProfileId?: number;
      rootFolderPath?: string;
      monitored?: boolean;
    };
    const candidate = LOOKUP_CANDIDATES.find(
      (entry) => entry.foreignArtistId === body.foreignArtistId,
    );
    if (!candidate) return reply.code(400).send([{ errorMessage: 'Artist not found' }]);
    if (state.artists.some((artist) => artist.foreignArtistId === candidate.foreignArtistId)) {
      return reply.code(400).send([{ errorMessage: 'This artist has already been added' }]);
    }
    const artist: MockArtist = {
      id: nextId(),
      artistName: candidate.artistName,
      sortName: candidate.artistName.toLowerCase(),
      foreignArtistId: candidate.foreignArtistId,
      disambiguation: candidate.disambiguation,
      artistType: candidate.artistType,
      status: 'continuing',
      overview: candidate.overview,
      genres: candidate.genres,
      path: `${body.rootFolderPath ?? '/music'}/${candidate.artistName}`,
      qualityProfileId: body.qualityProfileId ?? 1,
      metadataProfileId: body.metadataProfileId ?? 1,
      monitored: body.monitored ?? true,
      added: new Date().toISOString(),
    };
    state.artists.push(artist);
    return artistResource(artist);
  });

  // ── Albums, pistes ────────────────────────────────────────────────────────
  app.get('/api/v1/album', async (request) => {
    const artistId = Number((request.query as { artistId?: string }).artistId ?? 0);
    return state.albums
      .filter((album) => artistId === 0 || album.artistId === artistId)
      .map((album) => albumResource(album));
  });
  app.get('/api/v1/album/:id', async (request, reply) => {
    const album = findAlbum((request.params as { id: string }).id);
    return album ? albumResource(album, true) : reply.code(404).send(notFound);
  });
  app.put('/api/v1/album/monitor', async (request) => {
    const body = request.body as { albumIds?: number[]; monitored?: boolean };
    for (const album of state.albums) {
      if (body.albumIds?.includes(album.id)) album.monitored = body.monitored ?? album.monitored;
    }
    return {};
  });
  app.get('/api/v1/track', async (request) => {
    const albumId = Number((request.query as { albumId?: string }).albumId ?? 0);
    return state.tracks
      .filter((track) => track.albumId === albumId)
      .map((track) => ({
        ...track,
        foreignTrackId: `mb-track-${track.id}`,
        explicit: false,
        hasFile: track.trackFileId > 0,
        trackFile: null,
      }));
  });
  app.get('/api/v1/trackfile', async (request) => {
    const query = request.query as { albumId?: unknown; artistId?: unknown };
    const albumIds = ids(query.albumId);
    const artistId = Number(query.artistId ?? 0);
    return state.files
      .filter((file) =>
        artistId > 0 ? file.artistId === artistId : albumIds.includes(file.albumId),
      )
      .map((file) => ({
        id: file.id,
        artistId: file.artistId,
        albumId: file.albumId,
        path: trackFilePath(state, file),
        size: file.size,
        dateAdded: new Date().toISOString(),
        quality: { quality: { id: 6, name: file.quality }, revision: { version: 1, real: 0 } },
        qualityCutoffNotMet: false,
      }));
  });
  app.get('/api/v1/calendar', async (request) => {
    const query = request.query as { start?: string; end?: string; unmonitored?: string };
    const start = query.start ?? '0000';
    const end = `${query.end ?? '9999'}T23:59:59Z`;
    const unmonitored = query.unmonitored === 'true';
    return state.albums
      .filter(
        (album) =>
          (unmonitored || album.monitored) &&
          album.releaseDate >= start &&
          album.releaseDate <= end,
      )
      .map((album) => albumResource(album, true));
  });

  // ── Commandes ─────────────────────────────────────────────────────────────
  app.post('/api/v1/command', async (request) => {
    const body = request.body as { name: string; artistId?: number; albumIds?: number[] };
    let message = 'Completed';
    if (body.name === 'AlbumSearch') {
      const albums = state.albums.filter((album) => body.albumIds?.includes(album.id));
      message = `Completed. ${enqueue(albums)} reports downloaded.`;
    } else if (body.name === 'ManualImport') {
      manualImport((body as { files?: Parameters<typeof manualImport>[0] }).files ?? []);
    } else if (body.name === 'ArtistSearch') {
      const albums = state.albums.filter((album) => album.artistId === body.artistId);
      message = `Completed. ${enqueue(albums)} reports downloaded.`;
    }
    const command = {
      id: nextId(),
      name: body.name,
      commandName: body.name,
      status: 'completed',
      result: 'successful',
      message,
      queued: new Date().toISOString(),
      started: new Date().toISOString(),
      ended: new Date().toISOString(),
      body,
    };
    state.commands.set(command.id, command);
    return command;
  });
  app.get('/api/v1/command', async () => []);
  app.get('/api/v1/command/:id', async (request, reply) => {
    const command = state.commands.get(Number((request.params as { id: string }).id));
    return command ?? reply.code(404).send(notFound);
  });

  // ── Import manuel (lot 35d) ───────────────────────────────────────────────

  /** Ressource de l'aperçu de l'import manuel, telle que Lidarr l'identifie. */
  const previewResource = (
    path: string,
    albumId: number | null,
    trackIds: number[],
    downloadId: string | null,
  ) => {
    const album = albumId === null ? undefined : findAlbum(albumId);
    const artist = album === undefined ? undefined : findArtist(album.artistId);
    return {
      id: nextId(),
      path,
      name: path.slice(path.lastIndexOf('/') + 1),
      size: 30_000_000,
      artist: artist === undefined ? null : { id: artist.id, artistName: artist.artistName },
      album:
        album === undefined
          ? null
          : { id: album.id, title: album.title, releaseDate: album.releaseDate },
      albumReleaseId: album === undefined ? 0 : album.id * 10,
      tracks: trackIds.flatMap((id) => {
        const track = state.tracks.find((item) => item.id === id);
        return track === undefined
          ? []
          : [{ id: track.id, trackNumber: track.trackNumber, title: track.title }];
      }),
      quality: { quality: { id: 6, name: 'FLAC' }, revision: { version: 1, real: 0 } },
      indexerFlags: 0,
      downloadId,
      rejections: [],
      disableReleaseSwitching: false,
    };
  };

  // Scénario « téléchargements non importés » : « Brise-Lames » (pistes 3 et
  // 4 identifiées, album du grab, plus une pochette non identifiée) et un
  // téléchargement d'« Aurores » que Lidarr identifie comme un autre album.
  app.post('/__unimported', async () => {
    const blocked = (downloadId: string, albumId: number, title: string, message: string) => {
      state.queue.push({
        id: nextId(),
        artistId: findAlbum(albumId)?.artistId ?? 0,
        albumId,
        title,
        size: 120_000_000,
        sizeleft: 0,
        status: 'completed',
        trackedDownloadStatus: 'warning',
        trackedDownloadState: 'importPending',
        quality: { quality: { id: 6, name: 'FLAC' } },
        protocol: 'torrent',
        downloadClient: 'qBittorrent',
        downloadId,
        timeleft: '00:00:00',
        statusMessages: [{ title, messages: [message] }],
      });
    };
    const phares = '/downloads/Les.Phares-Brise-Lames-FLAC';
    blocked('LIDARRIMPORT1', 12, 'Les.Phares-Brise-Lames-FLAC', 'Has missing tracks');
    state.unimported.set('LIDARRIMPORT1', {
      grabAlbumId: 12,
      files: [
        previewResource(`${phares}/03.flac`, 12, [107], 'LIDARRIMPORT1'),
        previewResource(`${phares}/04.flac`, 12, [108], 'LIDARRIMPORT1'),
        previewResource(`${phares}/cover.jpg`, null, [], 'LIDARRIMPORT1'),
      ],
    });
    blocked('LIDARRIMPORT2', 21, 'Echo.Polaire-Aurores-MP3', 'Album match is not close enough');
    state.unimported.set('LIDARRIMPORT2', {
      grabAlbumId: 21,
      files: [
        previewResource('/downloads/Echo.Polaire-Aurores-MP3/01.mp3', 22, [115], 'LIDARRIMPORT2'),
      ],
    });
    return { ok: true };
  });

  app.get('/api/v1/manualimport', async (request) => {
    const query = request.query as { downloadId?: string; folder?: string };
    if (query.downloadId !== undefined) return state.unimported.get(query.downloadId)?.files ?? [];
    const folder = (query.folder ?? '').replace(/\/+$/, '');
    const bonus = bonusPath(state);
    if (bonus !== null && !state.bonusImported && bonus.startsWith(`${folder}/`)) {
      return [previewResource(bonus, BONUS_ALBUM_ID, [BONUS_TRACK_ID], null)];
    }
    if (folder === UNKNOWN_ARTIST || UNKNOWN_TRACK.startsWith(`${folder}/`)) {
      return [previewResource(UNKNOWN_TRACK, null, [], null)];
    }
    return [];
  });

  // Pistes importées depuis une date (résumé de la semaine, lot 39), avec album et artiste.
  app.get('/api/v1/history/since', async (request) => {
    const { date, eventType } = request.query as { date?: string; eventType?: string };
    const since = Date.parse(date ?? '');
    if (eventType !== undefined && eventType !== 'trackFileImported') return [];
    return state.files.flatMap((file) => {
      const imported = state.importDates.get(file.id);
      const album = state.albums.find((item) => item.id === file.albumId);
      const artist = state.artists.find((item) => item.id === file.artistId);
      if (imported === undefined || album === undefined || artist === undefined) return [];
      if (!Number.isNaN(since) && Date.parse(imported) < since) return [];
      return [
        {
          id: 20_000 + file.id,
          albumId: album.id,
          artistId: artist.id,
          trackId: state.tracks.find((track) => track.trackFileId === file.id)?.id ?? 0,
          eventType: 'trackFileImported',
          date: imported,
          sourceTitle: `${artist.artistName} - ${album.title}`,
          quality: { quality: { id: 6, name: file.quality } },
          album: albumResource(album),
          artist: artistResource(artist),
        },
      ];
    });
  });

  app.get('/api/v1/history', async (request) => {
    const downloadId = (request.query as { downloadId?: string }).downloadId ?? '';
    const blocked = state.unimported.get(downloadId);
    return {
      page: 1,
      pageSize: 1_000,
      totalRecords: blocked === undefined ? 0 : 1,
      records:
        blocked === undefined
          ? []
          : [{ id: nextId(), albumId: blocked.grabAlbumId, eventType: 'grabbed', downloadId }],
    };
  });

  /** Commande `ManualImport` : pistes ajoutées, téléchargement retiré de la file. */
  const manualImport = (files: { path?: string; trackIds?: number[]; downloadId?: string }[]) => {
    for (const file of files) {
      for (const trackId of file.trackIds ?? []) {
        const track = state.tracks.find((item) => item.id === trackId);
        if (track === undefined || track.trackFileId > 0) continue;
        const id = nextId();
        state.files.push({
          id,
          albumId: track.albumId,
          artistId: track.artistId,
          size: 30_000_000,
          quality: 'FLAC',
        });
        track.trackFileId = id;
        state.importDates.set(id, new Date().toISOString());
      }
      if (file.path === bonusPath(state)) state.bonusImported = true;
      if (file.downloadId) {
        state.unimported.delete(file.downloadId);
        state.queue = state.queue.filter((item) => item.downloadId !== file.downloadId);
      }
    }
  };

  // ── Explorateur de fichiers (fichiers orphelins, lot 35c) ─────────────────
  app.get('/api/v1/filesystem', async (request) => {
    const query = request.query as { path?: string; includeFiles?: string };
    return musicFilesystem(state, requestedPath(query.path), query.includeFiles === 'true');
  });

  // ── File d'attente ────────────────────────────────────────────────────────
  app.get('/api/v1/queue', async (request) =>
    paged(
      state.queue.map((item) => {
        const artist = findArtist(item.artistId);
        const album = findAlbum(item.albumId);
        return {
          ...item,
          artist: artist ? { id: artist.id, artistName: artist.artistName } : null,
          album: album ? { id: album.id, title: album.title } : null,
        };
      }),
      request,
    ),
  );
  app.delete('/api/v1/queue/:id', async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    if (!state.queue.some((item) => item.id === id)) return reply.code(404).send(notFound);
    state.queue = state.queue.filter((item) => item.id !== id);
    return {};
  });
  app.get('/api/v1/queue/status', async () => ({
    totalCount: state.queue.length,
    count: state.queue.length,
    unknownCount: 0,
    errors: false,
    warnings: false,
  }));

  // ── Images ────────────────────────────────────────────────────────────────
  app.get('/api/v1/mediacover/:kind/:id/:file', async (_request, reply) =>
    reply.type('image/png').send(PIXEL),
  );
};
