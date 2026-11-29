// SPDX-License-Identifier: AGPL-3.0-or-later
// Relance des imports Sonarr bloqués par un titre TBA (tâche horaire).

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SonarrQueueResource } from '../../../src/integrations/sonarr/types';
import { setInstanceEnabled } from '../../../src/modules/instances/instances';
import {
  isTbaBlocked,
  refreshTbaBlockedSeries,
  tbaBlockedSeries,
} from '../../../src/modules/series/tba-refresh';
import { sonarrEnv, type SonarrEnv } from './sonarr-env';

function queueItem(
  id: number,
  seriesId: number,
  overrides: Partial<SonarrQueueResource> = {},
): SonarrQueueResource {
  return {
    id,
    seriesId,
    episodeId: id * 10,
    trackedDownloadStatus: 'warning',
    trackedDownloadState: 'importPending',
    statusMessages: [
      {
        title: `Show.S01E0${String(id)}.mkv`,
        messages: ['Episode has a TBA title and recently aired'],
      },
    ],
    ...overrides,
  };
}

describe('isTbaBlocked', () => {
  it('reconnaît un import en attente refusé pour un titre TBA (v3 et v4)', () => {
    expect(isTbaBlocked(queueItem(1, 1))).toBe(true);
    expect(isTbaBlocked(queueItem(1, 1, { trackedDownloadState: 'importBlocked' }))).toBe(true);
  });

  it('reconnaît un titre absent, réglé de la même façon', () => {
    const item = queueItem(1, 1, {
      statusMessages: [
        { title: 'x', messages: ['Episode does not have a title and recently aired'] },
      ],
    });
    expect(isTbaBlocked(item)).toBe(true);
  });

  it('ignore les autres refus, les téléchargements en cours et les éléments sans série', () => {
    expect(
      isTbaBlocked(
        queueItem(1, 1, { statusMessages: [{ title: 'x', messages: ['Not an upgrade'] }] }),
      ),
    ).toBe(false);
    expect(isTbaBlocked(queueItem(1, 1, { trackedDownloadState: 'downloading' }))).toBe(false);
    expect(isTbaBlocked(queueItem(1, 1, { seriesId: null }))).toBe(false);
    expect(isTbaBlocked(queueItem(1, 1, { statusMessages: null }))).toBe(false);
  });

  it('regroupe les séries sans doublon', () => {
    expect(tbaBlockedSeries([queueItem(1, 7), queueItem(2, 7), queueItem(3, 3)])).toEqual([3, 7]);
  });
});

describe('refreshTbaBlockedSeries', () => {
  let env: SonarrEnv;

  beforeEach(async () => {
    env = await sonarrEnv();
    env.sonarr.on('POST', '/api/v3/command', { id: 99, name: 'RefreshSeries' }, 201);
  });

  afterEach(async () => {
    await env.close();
  });

  it('actualise une fois chaque série dont un import est bloqué par un titre TBA', async () => {
    env.sonarr.on('GET', '/api/v3/queue', {
      page: 1,
      pageSize: 100,
      totalRecords: 4,
      records: [
        queueItem(1, 7),
        queueItem(2, 7),
        queueItem(3, 3, { trackedDownloadState: 'importBlocked' }),
        queueItem(4, 5, { statusMessages: [{ title: 'x', messages: ['Not an upgrade'] }] }),
      ],
    });

    expect(await refreshTbaBlockedSeries(env.app)).toEqual({ processed: 2, failed: [] });
    expect(env.sonarr.callsTo('POST', '/api/v3/command').map((call) => call.body)).toEqual([
      { name: 'RefreshSeries', seriesId: 3 },
      { name: 'RefreshSeries', seriesId: 7 },
    ]);
  });

  it('lit toutes les pages de la file', async () => {
    env.sonarr.onCall('GET', '/api/v3/queue', (call) => {
      const page = Number(call.query.get('page'));
      const records =
        page === 1
          ? Array.from({ length: 100 }, (_, i) => queueItem(i + 1, 1, { statusMessages: [] }))
          : [queueItem(101, 9)];
      return { status: 200, body: { page, pageSize: 100, totalRecords: 101, records } };
    });

    expect(await refreshTbaBlockedSeries(env.app)).toEqual({ processed: 1, failed: [] });
    expect(env.sonarr.callsTo('GET', '/api/v3/queue')).toHaveLength(2);
  });

  it('ne lance rien sans import bloqué', async () => {
    env.sonarr.on('GET', '/api/v3/queue', { page: 1, pageSize: 100, totalRecords: 0, records: [] });

    expect(await refreshTbaBlockedSeries(env.app)).toEqual({ processed: 0, failed: [] });
    expect(env.sonarr.callsTo('POST', '/api/v3/command')).toHaveLength(0);
  });

  it('ignore les instances désactivées', async () => {
    setInstanceEnabled(env.database.db, env.instance, false);

    expect(await refreshTbaBlockedSeries(env.app)).toEqual({ processed: 0, failed: [] });
    expect(env.sonarr.calls).toHaveLength(0);
  });

  it('survit à une instance injoignable', async () => {
    env.sonarr.on('GET', '/api/v3/queue', { message: 'boom' }, 500);

    expect(await refreshTbaBlockedSeries(env.app)).toEqual({ processed: 0, failed: ['Séries'] });
    expect(env.sonarr.callsTo('POST', '/api/v3/command')).toHaveLength(0);
  });
});
