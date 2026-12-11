// SPDX-License-Identifier: AGPL-3.0-or-later
// URL d'informations de la file d'attente (#407) : les 100 derniers grabs en
// un appel, puis l'historique propre d'un téléchargement manquant (bloqué
// depuis longtemps), absence gardée, URL non http(s) écartée, cache par
// `downloadId`, historique illisible sans erreur. Page Téléchargements (#428) :
// torrents et éléments SABnzbd reliés par catégorie et empreinte, sur les
// instances lisibles, sans historique propre pour un téléchargement terminé.

import type { MovieQueueItem } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearInfoUrls, downloadInfoUrls, withInfoUrls } from '../../../src/modules/media/info-url';
import type { AccessScope } from '../../../src/modules/users/access-scope';
import { radarrEnv, type RadarrEnv } from '../movies/radarr-env';

let env: RadarrEnv;
beforeEach(async () => {
  env = await radarrEnv();
});
afterEach(async () => {
  await env.close();
});

const record = (id: number, downloadId: string | null, extra: Record<string, unknown> = {}) => ({
  id,
  movieId: id,
  title: `Rel ${String(id)}`,
  status: 'downloading',
  size: 10,
  sizeleft: 5,
  downloadId,
  movie: { title: `Movie ${String(id)}`, year: 2001 },
  ...extra,
});

const grab = (downloadId: string, nzbInfoUrl: string) => ({
  eventType: 'grabbed',
  downloadId,
  data: { indexer: 'Idx', nzbInfoUrl },
});

describe('URL d’informations de la file', () => {
  it('grabs récents, puis historique du téléchargement ; cache ; URL non http écartée', async () => {
    env.radarr.on('GET', '/api/v3/queue', {
      records: [
        record(1, 'AAA'),
        // Bloqué depuis longtemps : absent des grabs récents.
        record(2, 'BBB', {
          status: 'completed',
          trackedDownloadStatus: 'warning',
          trackedDownloadState: 'importBlocked',
        }),
        record(3, 'CCC'),
        record(4, null),
        record(5, 'EEE'),
      ],
    });
    env.radarr.onCall('GET', '/api/v3/history', (call) => {
      const downloadId = call.query.get('downloadId');
      if (downloadId === null)
        return {
          status: 200,
          body: {
            records: [
              grab('aaa', 'https://idx.test/t/a'),
              grab('EEE', 'javascript:alert(1)'),
              { eventType: 'downloadFolderImported', downloadId: 'CCC', data: {} },
            ],
          },
        };
      return {
        status: 200,
        body: { records: downloadId === 'BBB' ? [grab('BBB', 'https://idx.test/t/b')] : [] },
      };
    });
    const queue = (await env.browser.get(env.url('/queue'))).json<MovieQueueItem[]>();
    expect(queue.map((item) => [item.downloadId, item.infoUrl])).toEqual([
      ['AAA', 'https://idx.test/t/a'],
      ['BBB', 'https://idx.test/t/b'],
      ['CCC', null],
      [null, null],
      ['EEE', null],
    ]);
    const lookups = env.radarr.callsTo('GET', '/api/v3/history');
    expect(lookups[0]?.query.get('eventType')).toBe('1');
    expect(lookups[0]?.query.get('pageSize')).toBe('100');
    // Grabs récents, puis BBB et CCC (EEE est connu : son URL est écartée).
    expect(lookups.map((call) => call.query.get('downloadId'))).toEqual([null, 'BBB', 'CCC']);

    // Deuxième lecture : tout est en cache, aucune lecture de l'historique.
    const items = queue.map((item) => ({ ...item, infoUrl: null }));
    const again = await withInfoUrls(env.app, 'radarr', env.instance, items);
    expect(again.map((item) => item.infoUrl)).toEqual(queue.map((item) => item.infoUrl));
    expect(env.radarr.callsTo('GET', '/api/v3/history')).toHaveLength(3);
  });

  it('historique illisible : liens vides, file servie, nouvel essai ensuite', async () => {
    env.radarr.on('GET', '/api/v3/queue', { records: [record(1, 'AAA')] });
    env.radarr.on('GET', '/api/v3/history', { message: 'boom' }, 500);
    const queue = (await env.browser.get(env.url('/queue'))).json<MovieQueueItem[]>();
    expect(queue[0]?.infoUrl).toBeNull();

    env.radarr.on('GET', '/api/v3/history', { records: [grab('AAA', 'https://idx.test/t/a')] });
    const items = await withInfoUrls(env.app, 'radarr', env.instance, queue);
    expect(items[0]?.infoUrl).toBe('https://idx.test/t/a');
    clearInfoUrls(env.app);
  });
});

describe('URL d’informations des téléchargements (#428)', () => {
  const scope = (readable: boolean): AccessScope => ({
    admin: readable,
    cacheKey: '',
    can: () => readable,
    instances: (type) => (readable && type === 'radarr' ? [env.instance] : []),
    configured: () => readable,
  });
  const torrent = (hash: string, category: string, done: boolean) => ({
    id: hash,
    downloadId: hash.toUpperCase(),
    category,
    done,
  });

  it('catégorie Radarr seulement ; historique propre des seuls téléchargements en cours', async () => {
    env.radarr.onCall('GET', '/api/v3/history', (call) => {
      const downloadId = call.query.get('downloadId');
      if (downloadId === null)
        return { status: 200, body: { records: [grab('AAA', 'https://idx.test/t/a')] } };
      return {
        status: 200,
        body: { records: downloadId === 'BBB' ? [grab('BBB', 'https://idx.test/t/b')] : [] },
      };
    });
    const items = [
      torrent('aaa', 'radarr', true),
      torrent('bbb', 'Films', false),
      // Terminé, absent des grabs récents : pas de lecture de son historique.
      torrent('ccc', 'movies', true),
      // Catégorie sans *arr, ou Sonarr sans instance lisible : ignorés.
      torrent('ddd', 'linux', false),
      torrent('eee', 'tv', false),
    ];
    const found = await downloadInfoUrls(env.app, scope(true), items);
    expect(found).toEqual({ aaa: 'https://idx.test/t/a', bbb: 'https://idx.test/t/b' });
    const lookups = env.radarr.callsTo('GET', '/api/v3/history');
    expect(lookups.map((call) => call.query.get('downloadId'))).toEqual([null, 'BBB']);

    // Deuxième lecture : tout est en cache (absence de CCC comprise).
    expect(await downloadInfoUrls(env.app, scope(true), items)).toEqual(found);
    expect(env.radarr.callsTo('GET', '/api/v3/history')).toHaveLength(2);
    clearInfoUrls(env.app);
  });

  it('aucune instance lisible : aucun lien ni lecture', async () => {
    const found = await downloadInfoUrls(env.app, scope(false), [torrent('aaa', 'radarr', false)]);
    expect(found).toEqual({});
    expect(env.radarr.callsTo('GET', '/api/v3/history')).toHaveLength(0);
  });
});
