// SPDX-License-Identifier: AGPL-3.0-or-later
// Client Lidarr (lot 35) : ressources communes réécrites en API v1,
// normalisation des images (nom de fichier local seulement).

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { arrApiPath } from '../../../src/integrations/arr/client';
import { LidarrClient } from '../../../src/integrations/lidarr/client';
import { coverFile } from '../../../src/integrations/lidarr/normalize';
import { fakeArr, type FakeArr } from '../arr/fake-arr';

let lidarr: FakeArr;
let client: LidarrClient;

beforeEach(() => {
  lidarr = fakeArr('lidarr', 'musique');
  client = new LidarrClient(lidarr.http);
});
afterEach(async () => {
  await lidarr.agent.close();
});

const callsTo = (method: string, path: string) =>
  lidarr.calls.filter((call) => call.method === method && call.path === path);

describe('LidarrClient', () => {
  it('ressources communes en /api/v1 (statut, dossiers, commandes, file)', async () => {
    lidarr.on('GET', '/api/v1/system/status', { version: '3.1.6' });
    lidarr.on('GET', '/api/v1/rootfolder', [{ id: 1, path: '/music' }]);
    lidarr.on('POST', '/api/v1/command', { id: 5 });
    lidarr.on('DELETE', '/api/v1/queue/4', {});
    expect((await client.systemStatus()).version).toBe('3.1.6');
    expect(await client.rootFolders()).toHaveLength(1);
    expect(await client.refreshArtist(2)).toBe(5);
    await client.deleteQueueItem(4, { blocklist: true });
    expect(lidarr.calls.every((call) => call.path.startsWith('/api/v1/'))).toBe(true);
  });

  it('pistes et fichiers d’un album lus ensemble', async () => {
    lidarr.on('GET', '/api/v1/track', [{ id: 1, title: 'A', trackFileId: 9, hasFile: true }]);
    lidarr.on('GET', '/api/v1/trackfile', [
      { id: 9, size: 5, quality: { quality: { name: 'MP3' } } },
    ]);
    const tracks = await client.tracks(3);
    expect(tracks[0]).toMatchObject({ quality: 'MP3', size: 5, mediumNumber: 1 });
    expect(callsTo('GET', '/api/v1/trackfile')[0]?.query.get('albumId')).toBe('3');
  });
});

describe('arrApiPath', () => {
  it('réécrit le préfixe v3 seulement pour une autre version', () => {
    expect(arrApiPath('/api/v3/tag/1', 'v3')).toBe('/api/v3/tag/1');
    expect(arrApiPath('/api/v3/tag/1', 'v1')).toBe('/api/v1/tag/1');
  });
});

describe('coverFile', () => {
  it('nom de fichier local du type demandé, jamais une URL distante', () => {
    expect(
      coverFile(
        [
          { coverType: 'fanart', url: '/MediaCover/1/fanart.jpg' },
          { coverType: 'poster', url: '/MediaCover/1/poster.jpg?lastWrite=5' },
        ],
        'poster',
      ),
    ).toBe('poster.jpg');
    expect(coverFile([{ coverType: 'poster', remoteUrl: 'https://x/y.jpg' }], 'poster')).toBeNull();
    expect(coverFile([{ coverType: 'poster', url: '/x/../../etc' }], 'poster')).toBeNull();
  });
});
