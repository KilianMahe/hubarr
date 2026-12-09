// SPDX-License-Identifier: AGPL-3.0-or-later
// Nouvelles demandes Seerr (#356) : premier passage sans notification,
// nouvelle demande notifiée une fois (titre TMDB, repli), redémarrage sans
// rafale, Seerr injoignable (repère gardé) ou retiré (repère oublié).

import type { NotificationEvent } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SEERR_PATH, SeerrRequestWatcher } from '../../../src/modules/seerr-watch/watcher';
import { applyServicePatch } from '../../../src/modules/services/config';
import { getSetting, SETTING_KEYS } from '../../../src/modules/settings/settings';
import {
  fakeUpstream,
  torrentEnv,
  type FakeUpstream,
  type TorrentEnv,
} from '../torrents/torrent-env';

const SEERR = 'http://seerr.test:5055';

const request = (id: number, tmdbId: number) => ({
  id,
  status: 1,
  type: 'movie',
  media: { tmdbId, status: 2, mediaType: 'movie' },
  requestedBy: { id: 2, displayName: 'bob', email: 'bob@example.com' },
});

describe('sondeur des demandes Seerr', () => {
  let env: TorrentEnv | undefined;
  let seerr: FakeUpstream;
  let emitted: {
    event: NotificationEvent;
    key: string;
    values: unknown;
    path: string | undefined;
  }[];
  afterEach(async () => {
    vi.restoreAllMocks();
    await env?.close();
    env = undefined;
  });

  async function open(): Promise<TorrentEnv> {
    env = await torrentEnv({ configure: {} });
    applyServicePatch(env.database.db, 'seerr', { url: SEERR, apiKey: 'seerr-key' });
    seerr = fakeUpstream(env.agent, SEERR);
    seerr.on('GET /api/v1/movie/101', { body: { title: 'Dune' } });
    emitted = [];
    vi.spyOn(env.app.notifications, 'emit').mockImplementation((event, payload) => {
      emitted.push({ event, key: payload.key, values: payload.values, path: payload.path });
      return Promise.resolve('sent');
    });
    return env;
  }

  const requests = (...rows: ReturnType<typeof request>[]) => {
    seerr.on('GET /api/v1/request', { body: { results: rows } });
  };

  it('premier passage sans notification, puis chaque nouvelle demande une seule fois', async () => {
    const current = await open();
    requests(request(3, 900), request(2, 901));
    await current.app.seerrWatch.tick();
    expect(emitted).toEqual([]);
    expect(getSetting(current.database.db, SETTING_KEYS.seerrRequestsSeen)).toEqual({ lastId: 3 });
    const call = seerr.callsTo('GET /api/v1/request')[0];
    expect(call?.query.get('sort')).toBe('added');
    expect(call?.query.get('sortDirection')).toBe('desc');

    // Nouvelle instance (redémarrage) : le repère est relu, seules 4 et 5 partent.
    requests(request(5, 777), request(4, 101), request(3, 900));
    await new SeerrRequestWatcher(current.app).tick();
    expect(emitted).toEqual([
      {
        event: 'seerr_request',
        key: 'seerr:4',
        values: { user: 'bob', title: 'Dune' },
        path: SEERR_PATH,
      },
      {
        event: 'seerr_request',
        key: 'seerr:5',
        values: { user: 'bob', title: 'TMDB 777' },
        path: SEERR_PATH,
      },
    ]);
    await current.app.seerrWatch.tick();
    expect(emitted).toHaveLength(2);
  });

  it('Seerr injoignable : rien émis, repère gardé ; Seerr retiré : repère oublié', async () => {
    const current = await open();
    requests(request(3, 900));
    await current.app.seerrWatch.tick();
    seerr.on('GET /api/v1/request', { status: 500, text: 'boom' });
    await expect(current.app.seerrWatch.tick()).rejects.toThrow();
    expect(getSetting(current.database.db, SETTING_KEYS.seerrRequestsSeen)).toEqual({ lastId: 3 });
    expect(emitted).toEqual([]);

    applyServicePatch(current.database.db, 'seerr', { url: '', apiKey: '' });
    await current.app.seerrWatch.tick();
    expect(getSetting(current.database.db, SETTING_KEYS.seerrRequestsSeen)).toBeUndefined();
  });
});
