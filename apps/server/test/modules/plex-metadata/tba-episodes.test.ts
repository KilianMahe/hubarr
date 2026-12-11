// SPDX-License-Identifier: AGPL-3.0-or-later
// Tâche « plex_episode_tba_refresh » : épisodes de toutes les bibliothèques de
// séries, lus par pages, dont le titre est encore `TBA` ou `TBD`, actualisés
// un par un, sans limite d'ancienneté.

import { scheduledTaskSchema } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PLEX_EPISODE_PAGE_SIZE } from '../../../src/integrations/activity/plex';
import { isTbaTitle } from '../../../src/modules/plex-metadata/tba-episodes';
import { applyServicePatch } from '../../../src/modules/services/config';
import { mediaEnv, type MediaEnv } from '../media-env';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';

const PLEX = 'http://plex.test:32400';
const RUN = '/api/admin/settings/tasks/plex_episode_tba_refresh/run';

describe('isTbaTitle', () => {
  it('reconnaît TBA et TBD, casse et espaces ignorés', () => {
    for (const title of ['TBA', 'tba', ' TBD ', 'T B A', 'Tbd'])
      expect(isTbaTitle(title)).toBe(true);
  });

  it('ignore les titres par défaut et les vrais titres', () => {
    for (const title of ['Episode 5', '', 'TBA 2', 'Tabula Rasa', 'TBC']) {
      expect(isTbaTitle(title)).toBe(false);
    }
  });
});

describe('actualisation des épisodes Plex restés en TBA', () => {
  let env: MediaEnv;
  let plex: FakeUpstream;

  /** Page `start` d'une liste de `total` épisodes, dont `tba` titrés « TBA ». */
  const page = (prefix: string, total: number, tba: Set<number>, start: number) => {
    const count = Math.max(0, Math.min(PLEX_EPISODE_PAGE_SIZE, total - start));
    return {
      body: {
        MediaContainer: {
          size: count,
          totalSize: total,
          Metadata: Array.from({ length: count }, (_, i) => ({
            ratingKey: `${prefix}${String(start + i)}`,
            type: 'episode',
            title: tba.has(start + i) ? 'TBA' : `Episode ${String(start + i + 1)}`,
          })),
        },
      },
    };
  };

  beforeEach(async () => {
    env = await mediaEnv();
    plex = fakeUpstream(env.agent, PLEX);
    plex.on('GET /library/sections', {
      body: {
        MediaContainer: {
          Directory: [
            { key: '1', type: 'movie', title: 'Films' },
            { key: '2', type: 'show', title: 'Séries' },
            { key: '4', type: 'show', title: 'Animés' },
          ],
        },
      },
    });
    // Bibliothèque 2 sur deux pages (épisodes 3 et 510 en TBA) ; bibliothèque 4 sur une.
    const big = PLEX_EPISODE_PAGE_SIZE + 20;
    plex.on('GET /library/sections/2/all', (call) =>
      page(
        '2',
        big,
        new Set([3, PLEX_EPISODE_PAGE_SIZE + 10]),
        Number(call.query.get('X-Plex-Container-Start')),
      ),
    );
    plex.on('GET /library/sections/4/all', {
      body: {
        MediaContainer: {
          size: 2,
          totalSize: 2,
          Metadata: [
            { ratingKey: '41', type: 'episode', title: ' tbd ' },
            { ratingKey: '42', type: 'episode', title: 'Le retour' },
          ],
        },
      },
    });
    for (const key of ['23', `2${String(PLEX_EPISODE_PAGE_SIZE + 10)}`, '41']) {
      plex.on(`PUT /library/metadata/${key}/refresh`, {});
    }
    applyServicePatch(env.database.db, 'plex', { url: PLEX, apiKey: 'token' });
  });

  afterEach(async () => {
    await env.close();
  });

  const refreshed = () =>
    plex.calls.filter((call) => call.method === 'PUT').map((call) => call.path.split('/')[3]);

  it('parcourt chaque bibliothèque de séries par pages et actualise les épisodes en TBA', async () => {
    const response = await env.browser.post(RUN);
    expect(response.statusCode).toBe(200);
    expect(scheduledTaskSchema.parse(response.json()).lastRun).toMatchObject({
      processed: 3,
      failed: [],
    });
    expect(refreshed()).toEqual(['23', `2${String(PLEX_EPISODE_PAGE_SIZE + 10)}`, '41']);
    // Épisodes (`type=4`) des seules bibliothèques de séries, deux pages pour la grande.
    const lists = plex.calls.filter((call) => call.path.endsWith('/all'));
    expect(
      lists.map((call) => [
        call.path,
        call.query.get('type'),
        call.query.get('X-Plex-Container-Start'),
        call.query.get('X-Plex-Container-Size'),
      ]),
    ).toEqual([
      ['/library/sections/2/all', '4', '0', String(PLEX_EPISODE_PAGE_SIZE)],
      [
        '/library/sections/2/all',
        '4',
        String(PLEX_EPISODE_PAGE_SIZE),
        String(PLEX_EPISODE_PAGE_SIZE),
      ],
      ['/library/sections/4/all', '4', '0', String(PLEX_EPISODE_PAGE_SIZE)],
    ]);
  });

  it('Plex injoignable : échec signalé, rien actualisé', async () => {
    plex.on('GET /library/sections/4/all', { status: 500, text: 'boom' });
    const response = await env.browser.post(RUN);
    expect(scheduledTaskSchema.parse(response.json()).lastRun).toMatchObject({
      processed: 0,
      failed: ['Plex'],
    });
    expect(refreshed()).toEqual([]);
  });

  it('sans Plex configuré : rien à faire', async () => {
    applyServicePatch(env.database.db, 'plex', { enabled: false });
    const response = await env.browser.post(RUN);
    expect(scheduledTaskSchema.parse(response.json()).lastRun).toMatchObject({
      processed: 0,
      failed: [],
    });
    expect(plex.calls).toEqual([]);
  });
});
