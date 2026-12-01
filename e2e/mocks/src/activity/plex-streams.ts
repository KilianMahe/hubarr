// SPDX-License-Identifier: AGPL-3.0-or-later
// Pistes des épisodes du faux Plex (langues automatiques, lot 17) : quatre
// épisodes des Veilleurs (S01E01 à S01E04, `5161` à `5164`) avec deux pistes
// audio (français, anglais) et des sous-titres français. Le choix des pistes
// est gardé par jeton, comme Plex le fait par utilisateur.
//
// - `GET /library/metadata/<épisode>` et `…/5100/allLeaves` : pistes et
//   dernière lecture vues par l'utilisateur du jeton ;
// - `PUT /library/parts/<fichier>?audioStreamID=…|subtitleStreamID=…` ;
// - `WS /:/websockets/notifications` (jeton du service) : événements ;
// - `POST /__play-episode` `{ user?: 'owner'|'carol', subtitles?: boolean }` :
//   l'utilisateur passe S01E02 en anglais (sous-titres français par défaut),
//   la lecture apparaît dans `/status/sessions` et un événement `playing`
//   part sur les WebSocket ouverts ; `POST /__reset` remet tout à zéro.
// État remis à zéro par `POST /plex/__reset`.

import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { WebSocketServer } from 'ws';

export const PLEX_EPISODES = [
  { key: '5161', season: 1, index: 1, title: 'La Relève' },
  { key: '5162', season: 1, index: 2, title: 'Le Pacte' },
  { key: '5163', season: 1, index: 3, title: 'Nuit Blanche' },
  { key: '5164', season: 1, index: 4, title: 'La Ronde' },
] as const;
const SHOW_KEY = '5100';
const audioFr = (key: string) => Number(key) * 10 + 1;
const audioEn = (key: string) => Number(key) * 10 + 2;
const subFr = (key: string) => Number(key) * 10 + 3;

interface Playing {
  key: string;
  userId: string;
  title: string;
}

export interface PlexStreamsState {
  /** Lecture d'épisode en cours, ajoutée à `/status/sessions`. */
  playing(): Record<string, unknown> | null;
  /** Épisode avec ses pistes, `null` s'il n'est pas l'un des quatre. */
  episode(key: string, token: string): Record<string, unknown> | null;
  reset(): void;
}

/** Routes, WebSocket et état ; `prefix` : préfixe du faux Plex (`/plex`). */
export function plexStreamsMock(
  app: FastifyInstance,
  options: { prefix: string; serviceToken: string; tokens: Record<'owner' | 'carol', string> },
): PlexStreamsState {
  const selection = new Map<string, { audio: number; subtitle: number }>();
  const viewed = new Map<string, number>();
  let playing: Playing | null = null;
  const wss = new WebSocketServer({ noServer: true });

  const chosen = (token: string, key: string) =>
    selection.get(`${token}:${key}`) ?? { audio: audioFr(key), subtitle: 0 };

  function episode(key: string, token: string): Record<string, unknown> | null {
    const ep = PLEX_EPISODES.find((entry) => entry.key === key);
    if (ep === undefined) return null;
    const choice = chosen(token, key);
    return {
      ratingKey: key,
      type: 'episode',
      title: ep.title,
      grandparentRatingKey: SHOW_KEY,
      grandparentTitle: 'Les Veilleurs',
      parentIndex: ep.season,
      index: ep.index,
      addedAt: 1_794_900_000,
      Media: [
        {
          Part: [
            {
              id: Number(key) * 10,
              Stream: [
                { id: Number(key) * 10, streamType: 1, codec: 'h264' },
                {
                  id: audioFr(key),
                  streamType: 2,
                  languageCode: 'fra',
                  codec: 'aac',
                  channels: 2,
                  displayTitle: 'Français (AAC Stéréo)',
                  selected: choice.audio === audioFr(key),
                },
                {
                  id: audioEn(key),
                  streamType: 2,
                  languageCode: 'eng',
                  codec: 'eac3',
                  channels: 6,
                  displayTitle: 'English (EAC3 5.1)',
                  selected: choice.audio === audioEn(key),
                },
                {
                  id: subFr(key),
                  streamType: 3,
                  languageCode: 'fra',
                  codec: 'srt',
                  displayTitle: 'Français (SRT)',
                  selected: choice.subtitle === subFr(key),
                },
              ],
            },
          ],
        },
      ],
    };
  }

  app.get(`/library/metadata/${SHOW_KEY}/allLeaves`, async (request) => {
    const token = String(request.headers['x-plex-token']);
    const rows = PLEX_EPISODES.map(({ key, season, index, title }) => ({
      ratingKey: key,
      type: 'episode',
      title,
      parentIndex: season,
      index,
      lastViewedAt: viewed.get(`${token}:${key}`) ?? 0,
    }));
    return { MediaContainer: { size: rows.length, Metadata: rows } };
  });

  app.put<{ Params: { id: string }; Querystring: Record<string, string | undefined> }>(
    '/library/parts/:id',
    async (request, reply) => {
      const ep = PLEX_EPISODES.find(
        (entry) => String(Number(entry.key) * 10) === request.params.id,
      );
      if (ep === undefined) return reply.code(404).send('Not Found');
      const token = String(request.headers['x-plex-token']);
      const current = chosen(token, ep.key);
      const { audioStreamID: audio, subtitleStreamID: subtitle } = request.query;
      selection.set(`${token}:${ep.key}`, {
        audio: audio === undefined ? current.audio : Number(audio),
        subtitle: subtitle === undefined ? current.subtitle : Number(subtitle),
      });
      return reply.code(200).send('');
    },
  );

  app.post<{ Body: { user?: 'owner' | 'carol'; subtitles?: boolean } | undefined }>(
    '/__play-episode',
    async (request) => {
      const user = request.body?.user ?? 'carol';
      const token = options.tokens[user];
      const key = '5162';
      selection.set(`${token}:${key}`, {
        audio: audioEn(key),
        subtitle: request.body?.subtitles === false ? 0 : subFr(key),
      });
      viewed.set(`${token}:${key}`, Math.floor(Date.now() / 1000));
      playing =
        user === 'owner'
          ? { key, userId: '1', title: 'e2e-owner' }
          : { key, userId: '101', title: 'carol' };
      const message = JSON.stringify({
        NotificationContainer: {
          type: 'playing',
          size: 1,
          PlaySessionStateNotification: [{ sessionKey: '8', ratingKey: key, state: 'playing' }],
        },
      });
      for (const client of wss.clients) client.send(message);
      return { ok: true };
    },
  );

  app.server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const path = (request.url ?? '').split('?')[0] ?? '';
    if (path !== `${options.prefix}/:/websockets/notifications`) return;
    if (request.headers['x-plex-token'] !== options.serviceToken) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, () => undefined);
  });
  app.addHook('onClose', async () => {
    for (const client of wss.clients) client.terminate();
    wss.close();
  });

  return {
    playing() {
      if (playing === null) return null;
      return {
        sessionKey: '8',
        ratingKey: playing.key,
        type: 'episode',
        title: PLEX_EPISODES.find((entry) => entry.key === playing?.key)?.title,
        grandparentTitle: 'Les Veilleurs',
        grandparentRatingKey: SHOW_KEY,
        parentIndex: 1,
        index: 2,
        duration: 2_700_000,
        viewOffset: 600_000,
        User: { id: playing.userId, title: playing.title },
        Player: { title: 'Chambre', product: 'Plex Web', platform: 'Chrome', state: 'playing' },
        Session: { id: 'plex-session-2', bandwidth: 8_000, location: 'lan' },
      };
    },
    episode,
    reset() {
      selection.clear();
      viewed.clear();
      playing = null;
    },
  };
}
