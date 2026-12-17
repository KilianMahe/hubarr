// SPDX-License-Identifier: AGPL-3.0-or-later
// Sondeur des demandes de livres BookOrbit (#509) : premier passage sans
// notification, nouvelle demande en attente et demande devenue disponible
// notifiées une fois, redémarrage sans rafale, clé sans la permission des
// demandes (rien, repère inchangé), BookOrbit injoignable (erreur, repère
// gardé), retiré ou demandes désactivées (repère oublié).

import type { NotificationEvent } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BOOKORBIT_REQUESTS_PATH,
  BookorbitRequestWatcher,
} from '../../../src/modules/bookorbit/requests-watcher';
import { applyServicePatch } from '../../../src/modules/services/config';
import { getSetting, SETTING_KEYS } from '../../../src/modules/settings/settings';
import {
  fakeUpstream,
  torrentEnv,
  type FakeUpstream,
  type TorrentEnv,
} from '../torrents/torrent-env';

const BOOKORBIT = 'http://bookorbit.test:3000';
const LIST = 'GET /api/v1/admin/book-requests';

const request = (id: number, status: string, title = `Book ${String(id)}`) => ({
  id,
  status,
  title,
  mediaKind: 'ebook',
  authors: [],
  requesterName: 'Alice Martin',
  createdAt: '2026-12-13T09:00:00.000Z',
});

describe('sondeur des demandes BookOrbit', () => {
  let env: TorrentEnv | undefined;
  let bookorbit: FakeUpstream;
  let emitted: {
    event: NotificationEvent;
    key: string;
    values: unknown;
    path: string | undefined;
  }[];
  let pending: ReturnType<typeof request>[];
  let available: ReturnType<typeof request>[];

  afterEach(async () => {
    vi.restoreAllMocks();
    await env?.close();
    env = undefined;
  });

  async function open(): Promise<TorrentEnv> {
    env = await torrentEnv({ configure: {} });
    applyServicePatch(env.database.db, 'bookorbit', { url: BOOKORBIT, apiKey: 'bok_requests' });
    bookorbit = fakeUpstream(env.agent, BOOKORBIT);
    pending = [];
    available = [];
    bookorbit.on(LIST, (call) => ({
      body: {
        items: call.query.get('status') === 'available' ? available : pending,
        total: 0,
      },
    }));
    emitted = [];
    vi.spyOn(env.app.notifications, 'emit').mockImplementation((event, payload) => {
      emitted.push({ event, key: payload.key, values: payload.values, path: payload.path });
      return Promise.resolve('sent');
    });
    return env;
  }

  it('premier passage sans notification, puis nouvelles demandes et livres disponibles une seule fois', async () => {
    const current = await open();
    pending = [request(3, 'pending'), request(2, 'pending')];
    available = [request(1, 'available')];
    await current.app.bookorbitWatch.tick();
    expect(emitted).toEqual([]);
    expect(getSetting(current.database.db, SETTING_KEYS.bookorbitRequestsSeen)).toEqual({
      lastId: 3,
      available: [1],
    });
    const call = bookorbit.callsTo(LIST)[0];
    expect(Object.fromEntries(call?.query ?? [])).toMatchObject({
      limit: '100',
      sortBy: 'createdAt',
      sortDir: 'desc',
    });

    // Nouvelle instance (redémarrage) : le repère est relu.
    pending = [
      request(5, 'pending', 'Dune'),
      request(4, 'pending', 'Foundation'),
      request(3, 'pending'),
    ];
    available = [request(2, 'available', 'Neuromancer'), request(1, 'available')];
    await new BookorbitRequestWatcher(current.app).tick();
    expect(emitted).toEqual([
      {
        event: 'bookorbit_request',
        key: 'bookorbit-request:4',
        values: { user: 'Alice Martin', title: 'Foundation' },
        path: BOOKORBIT_REQUESTS_PATH,
      },
      {
        event: 'bookorbit_request',
        key: 'bookorbit-request:5',
        values: { user: 'Alice Martin', title: 'Dune' },
        path: BOOKORBIT_REQUESTS_PATH,
      },
      {
        event: 'bookorbit_request_available',
        key: 'bookorbit-available:2',
        values: { user: 'Alice Martin', title: 'Neuromancer' },
        path: BOOKORBIT_REQUESTS_PATH,
      },
    ]);
    await current.app.bookorbitWatch.tick();
    expect(emitted).toHaveLength(3);
  });

  it('clé sans la permission : rien ; BookOrbit injoignable : repère gardé ; retiré : oublié', async () => {
    const current = await open();
    pending = [request(3, 'pending')];
    await current.app.bookorbitWatch.tick();
    const marker = { lastId: 3, available: [] };
    expect(getSetting(current.database.db, SETTING_KEYS.bookorbitRequestsSeen)).toEqual(marker);

    bookorbit.on(LIST, {
      status: 403,
      body: { statusCode: 403, message: 'Missing permission: manage_book_requests' },
    });
    await current.app.bookorbitWatch.tick();
    expect(getSetting(current.database.db, SETTING_KEYS.bookorbitRequestsSeen)).toEqual(marker);

    bookorbit.on(LIST, { status: 500, text: 'boom' });
    await expect(current.app.bookorbitWatch.tick()).rejects.toThrow();
    expect(getSetting(current.database.db, SETTING_KEYS.bookorbitRequestsSeen)).toEqual(marker);
    expect(emitted).toEqual([]);

    applyServicePatch(current.database.db, 'bookorbit', { url: '', apiKey: '' });
    await current.app.bookorbitWatch.tick();
    expect(getSetting(current.database.db, SETTING_KEYS.bookorbitRequestsSeen)).toBeUndefined();
  });

  it('demandes désactivées (#576) : aucune notification, repère oublié', async () => {
    const current = await open();
    pending = [request(3, 'pending')];
    await current.app.bookorbitWatch.tick();
    expect(getSetting(current.database.db, SETTING_KEYS.bookorbitRequestsSeen)).toBeDefined();

    applyServicePatch(current.database.db, 'bookorbit', { requests: false });
    pending = [request(3, 'pending'), request(4, 'pending')];
    await current.app.bookorbitWatch.tick();
    expect(getSetting(current.database.db, SETTING_KEYS.bookorbitRequestsSeen)).toBeUndefined();
    expect(emitted).toEqual([]);
  });
});
