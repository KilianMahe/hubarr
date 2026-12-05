// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux Jellyfin (lot 28), `/jellyfin/…` : jeton dans `Authorization:
// MediaBrowser Token="…"` (l'en-tête `X-Emby-Token` d'Emby est refusé, comme
// sur un Jellyfin sans autorisation héritée), chemins sans `/emby`, suivi
// d'un utilisateur par `/UserItems/Resume?userId=` et `/Items?userId=`
// (Jellyfin 10.9+). Identifiants de 32 caractères hexadécimaux, comme
// Jellyfin. Les images renvoient un PNG d'un pixel. Connexion des
// utilisateurs et Quick Connect (lot 29) : `./media-auth`.

import type { FastifyPluginAsync } from 'fastify';
import { embyMediaItems } from '../media-files';
import { isAuthRequest, registerMediaAuth } from './media-auth';
import { PIXEL } from './routes';

export const JELLYFIN_API_KEY = 'e2e-jellyfin-key';
/** Utilisateurs du faux Jellyfin (suivi de lecture). */
export const JELLYFIN_CAROL = 'c0ffee00c0ffee00c0ffee00c0ffee00';
export const JELLYFIN_DAVE = 'd00dd00dd00dd00dd00dd00dd00dd00d';

/** Éléments du faux Jellyfin. */
export const JELLYFIN_MOVIE = '4a0000000000000000000000000000a1';
export const JELLYFIN_EPISODE = '4a0000000000000000000000000000b2';
export const JELLYFIN_SERIES = '4a0000000000000000000000000000c3';
const JELLYFIN_PAUSED_SERIES = '4a0000000000000000000000000000d4';

const MOVIE = {
  Id: JELLYFIN_MOVIE,
  Type: 'Movie',
  Name: 'Les Lanternes',
  ProductionYear: 2021,
  RunTimeTicks: 72_000_000_000,
};
const EPISODE = {
  Id: JELLYFIN_EPISODE,
  Type: 'Episode',
  Name: 'Le Col',
  SeriesName: 'Cimes',
  SeriesId: JELLYFIN_SERIES,
  ParentIndexNumber: 2,
  IndexNumber: 4,
  ProductionYear: 2025,
};

/** Clé de l'en-tête `Authorization` (`MediaBrowser Token="…"`), `null` sinon. */
function tokenOf(header: string | undefined): string | null {
  const match = /^MediaBrowser\s+.*Token="([^"]*)"/i.exec(header ?? '');
  return match?.[1] ?? null;
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

/** Mots de passe des utilisateurs du faux Jellyfin (connexion avec Jellyfin, lot 29). */
export const JELLYFIN_PASSWORDS = { carol: 'carol-jelly', dave: 'dave-jelly' } as const;

export const jellyfinMock: FastifyPluginAsync = async (app) => {
  const auth = registerMediaAuth(app, {
    base: '',
    header: 'authorization',
    quickConnect: true,
    users: [
      { id: JELLYFIN_CAROL, name: 'carol', password: JELLYFIN_PASSWORDS.carol, admin: true },
      { id: JELLYFIN_DAVE, name: 'dave', password: JELLYFIN_PASSWORDS.dave },
      { id: 'e'.repeat(32), name: 'ancien', password: 'ancien', disabled: true },
    ],
  });
  app.post('/__reset', async () => {
    auth.reset();
    return { ok: true };
  });
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.endsWith('/__reset') || isAuthRequest(request.url, '')) return;
    if (tokenOf(request.headers.authorization) !== JELLYFIN_API_KEY)
      await reply.code(401).send('Unauthorized');
  });
  app.get('/System/Info', async () => ({
    ServerName: 'Jellyfin E2E',
    Version: '10.10.7',
    ProductName: 'Jellyfin Server',
  }));
  app.get('/Sessions', async () => [
    { Id: 'idle', UserName: 'dave', Client: 'Jellyfin Web' },
    {
      Id: 'j1',
      UserName: 'carol',
      Client: 'Jellyfin Android TV',
      DeviceName: 'Chambre',
      RemoteEndPoint: '203.0.113.9',
      PlayState: { PlayMethod: 'Transcode', PositionTicks: 36_000_000_000, IsPaused: true },
      TranscodingInfo: {
        Bitrate: 4_000_000,
        VideoCodec: 'h264',
        AudioCodec: 'aac',
        IsVideoDirect: false,
        IsAudioDirect: false,
      },
      NowPlayingItem: {
        ...MOVIE,
        MediaStreams: [
          { Type: 'Video', Codec: 'hevc', Width: 3840, Height: 2160, VideoRange: 'HDR' },
          { Type: 'Audio', Codec: 'eac3', IsDefault: true },
        ],
      },
    },
  ]);
  // Bibliothèques (fichiers orphelins) : mêmes fichiers que le faux Emby.
  app.get('/Library/VirtualFolders', async () => [
    { Name: 'Films', CollectionType: 'movies', ItemId: 'f1', Locations: ['/media/movies'] },
    { Name: 'Séries', CollectionType: 'tvshows', ItemId: 'f2', Locations: ['/media/tv'] },
  ]);
  app.post('/Library/Media/Updated', async (_request, reply) => reply.code(204).send());
  app.get<{ Querystring: Record<string, string | undefined> }>('/Items', async (request) => {
    const query = request.query;
    // Séries d'un utilisateur (séries en pause) : `userId` et `IncludeItemTypes=Series`.
    if (query.userId !== undefined) {
      return {
        Items:
          query.userId === JELLYFIN_CAROL
            ? [
                {
                  Id: JELLYFIN_SERIES,
                  Type: 'Series',
                  Name: 'Cimes',
                  UserData: {
                    PlayedPercentage: 40,
                    UnplayedItemCount: 5,
                    LastPlayedDate: daysAgo(1),
                  },
                },
                {
                  Id: JELLYFIN_PAUSED_SERIES,
                  Type: 'Series',
                  Name: 'Vents Contraires',
                  UserData: {
                    PlayedPercentage: 70,
                    UnplayedItemCount: 3,
                    LastPlayedDate: daysAgo(120),
                  },
                },
              ]
            : [],
      };
    }
    // Chemins des films et épisodes (fichiers orphelins).
    if (query.Fields === 'Path') return { Items: embyMediaItems() };
    // Derniers ajouts.
    if (query.SortBy === 'DateCreated') {
      return {
        Items: [
          { ...MOVIE, DateCreated: '2026-11-28T20:00:00.0000000Z' },
          { ...EPISODE, DateCreated: '2026-11-27T07:15:00.0000000Z' },
        ],
      };
    }
    // Fiche d'un élément (aperçu rapide) : le film connaît sa fiche TMDB.
    return query.Ids === JELLYFIN_MOVIE
      ? { Items: [{ Id: JELLYFIN_MOVIE, Type: 'Movie', ProviderIds: { Tmdb: '404' } }] }
      : { Items: [] };
  });
  // Suivi de lecture : carol a un film commencé, un épisode à suivre et une
  // série en pause ; dave n'a rien en cours.
  app.get('/Users', async () => [
    {
      Id: JELLYFIN_CAROL,
      Name: 'carol',
      LastActivityDate: daysAgo(0.1),
      Policy: { IsAdministrator: true, IsDisabled: false },
    },
    { Id: JELLYFIN_DAVE, Name: 'dave' },
    { Id: 'e'.repeat(32), Name: 'ancien', Policy: { IsDisabled: true } },
  ]);
  app.get<{ Querystring: { userId?: string } }>('/UserItems/Resume', async (request) => ({
    Items:
      request.query.userId === JELLYFIN_CAROL
        ? [
            {
              ...MOVIE,
              UserData: {
                PlaybackPositionTicks: 36_000_000_000,
                PlayedPercentage: 50,
                LastPlayedDate: daysAgo(1),
              },
            },
          ]
        : [],
  }));
  app.get<{ Querystring: { UserId?: string; userId?: string } }>(
    '/Shows/NextUp',
    async (request) => ({
      Items: (request.query.userId ?? request.query.UserId) === JELLYFIN_CAROL ? [EPISODE] : [],
    }),
  );
  app.get('/Items/:id/Images/Primary', async (_request, reply) =>
    reply.type('image/png').send(PIXEL),
  );
};
