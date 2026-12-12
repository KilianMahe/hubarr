// SPDX-License-Identifier: AGPL-3.0-or-later
// Fins de téléchargement (#356) : repères torrent et Usenet (premier passage
// sans notification, fin notifiée une fois, ajout déjà terminé, cross-seed
// ignoré, redémarrage sans rafale), client injoignable ou retiré, branchement
// sur le sondeur des téléchargements bloqués ; lien vers la fiche Radarr/Sonarr (#488).

import type { NotificationEvent, Torrent, UsenetDownload } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  diffTorrents,
  diffUsenet,
  DOWNLOADS_PATH,
} from '../../../src/modules/downloads-done/tracker';
import { createInstance } from '../../../src/modules/instances/instances';
import { applyServicePatch } from '../../../src/modules/services/config';
import { getSetting, SETTING_KEYS } from '../../../src/modules/settings/settings';
import { noDns } from '../movies/radarr-env';
import { torrentEnv, type TorrentEnv } from '../torrents/torrent-env';

function torrent(hash: string, overrides: Partial<Torrent> = {}): Torrent {
  return {
    hash,
    name: `T-${hash}`,
    size: 1000,
    totalSize: 1000,
    downloaded: 400,
    uploaded: 0,
    progress: 40,
    dlSpeed: 0,
    upSpeed: 0,
    eta: null,
    state: 'downloading',
    rawState: 'downloading',
    category: '',
    tags: [],
    ratio: 0,
    seeds: 0,
    leechs: 0,
    addedOn: 100,
    completedOn: null,
    savePath: '',
    tracker: '',
    dlLimit: null,
    upLimit: null,
    forceStart: false,
    sequential: false,
    firstLast: false,
    ...overrides,
  };
}
const done = (hash: string, overrides: Partial<Torrent> = {}) =>
  torrent(hash, { progress: 100, downloaded: 1000, state: 'seeding', ...overrides });

function nzb(id: string, completedAt: number | null, status = 'completed'): UsenetDownload {
  return {
    id,
    name: `N-${id}`,
    status: status as UsenetDownload['status'],
    rawStatus: status,
    size: 1,
    remaining: 0,
    percentage: 100,
    category: '',
    eta: null,
    speed: 0,
    fail: null,
    history: true,
    wait: null,
    completedAt,
  };
}

describe('repère des torrents', () => {
  it('premier passage : initialisé, rien notifié', () => {
    const { completed, next } = diffTorrents(undefined, [done('a'), torrent('b')]);
    expect(completed).toEqual([]);
    expect(next).toEqual({ since: 100, pending: ['b'] });
  });

  it('inachevé puis terminé : notifié une fois', () => {
    const first = diffTorrents({ since: 100, pending: ['b'] }, [done('b')]);
    expect(first.completed.map((t) => t.hash)).toEqual(['b']);
    expect(diffTorrents(first.next, [done('b')]).completed).toEqual([]);
  });

  it('vérification en cours : pas encore terminé', () => {
    const result = diffTorrents({ since: 100, pending: ['b'] }, [done('b', { state: 'checking' })]);
    expect(result.completed).toEqual([]);
    expect(result.next.pending).toEqual(['b']);
  });

  it('ajouté et terminé entre deux passages : notifié ; cross-seed (rien téléchargé) : non', () => {
    const { completed, next } = diffTorrents({ since: 100, pending: [] }, [
      done('a'),
      done('new', { addedOn: 200 }),
      done('xseed', { addedOn: 201, downloaded: 0 }),
    ]);
    expect(completed.map((t) => t.hash)).toEqual(['new']);
    expect(next.since).toBe(201);
  });
});

describe('repère Usenet', () => {
  it('premier passage : initialisé, rien notifié', () => {
    const { completed, next } = diffUsenet(undefined, [nzb('a', 50), nzb('b', 40)]);
    expect(completed).toEqual([]);
    expect(next).toEqual({ since: 50, ids: ['a'] });
  });

  it('terminé après le repère : notifié une fois, même à la même seconde ; échec ignoré', () => {
    const items = [
      nzb('a', 50),
      nzb('c', 50),
      nzb('d', 60),
      nzb('e', 70, 'failed'),
      nzb('f', null),
    ];
    const { completed, next } = diffUsenet({ since: 50, ids: ['a'] }, items);
    expect(completed.map((i) => i.id)).toEqual(['c', 'd']);
    expect(next).toEqual({ since: 60, ids: ['d'] });
    expect(diffUsenet(next, items).completed).toEqual([]);
  });
});

describe('suivi', () => {
  let env: TorrentEnv | undefined;
  afterEach(async () => {
    vi.restoreAllMocks();
    await env?.close();
    env = undefined;
  });

  async function open() {
    env = await torrentEnv({
      configure: { transmission: { user: 'u', password: 'p' }, sabnzbd: { apiKey: 'k' } },
    });
    const emitted: {
      event: NotificationEvent;
      key: string;
      values: unknown;
      path: string | undefined;
    }[] = [];
    vi.spyOn(env.app.notifications, 'emit').mockImplementation((event, payload) => {
      emitted.push({ event, key: payload.key, values: payload.values, path: payload.path });
      return Promise.resolve('sent');
    });
    let history: unknown = { history: { noofslots: 1, slots: [] } };
    env.upstream.sabnzbd.on('GET /api', () => ({ body: history }));
    const setHistory = (slots: Record<string, unknown>[]) => {
      history = { history: { noofslots: slots.length, slots } };
    };
    return { env, emitted, setHistory };
  }

  it('torrent et NZB terminés notifiés une fois ; redémarrage (état en base) sans rafale', async () => {
    const { env, emitted, setHistory } = await open();
    const slot = (id: string, completed: number) => ({
      nzo_id: id,
      name: `NZB ${id}`,
      status: 'Completed',
      bytes: 1,
      completed,
    });
    setHistory([slot('old', 1000)]);
    await env.app.downloadsDone.observe([
      { client: 'transmission', torrents: [done('old'), torrent('b')] },
    ]);
    expect(emitted).toEqual([]);
    expect(getSetting(env.database.db, SETTING_KEYS.downloadsCompleted)).toMatchObject({
      torrents: { transmission: { pending: ['b'] } },
      usenet: { sabnzbd: { since: 1000 } },
    });

    // Terminés « pendant l'arrêt » : le repère est relu de la base.
    setHistory([slot('new', 2000), slot('old', 1000)]);
    await env.app.downloadsDone.observe([
      { client: 'transmission', torrents: [done('old'), done('b')] },
    ]);
    expect(emitted).toEqual([
      {
        event: 'download_completed',
        key: 'torrent:transmission:b',
        values: { name: 'T-b', client: 'Transmission' },
        path: DOWNLOADS_PATH,
      },
      {
        event: 'download_completed',
        key: 'usenet:sabnzbd:new',
        values: { name: 'NZB new', client: 'SABnzbd' },
        path: DOWNLOADS_PATH,
      },
    ]);
    await env.app.downloadsDone.observe([
      { client: 'transmission', torrents: [done('old'), done('b')] },
    ]);
    expect(emitted).toHaveLength(2);
  });

  it('client injoignable : repère gardé, pas de fausse fin au retour ; client retiré : oublié', async () => {
    const { env, emitted, setHistory } = await open();
    setHistory([]);
    await env.app.downloadsDone.observe([{ client: 'transmission', torrents: [torrent('b')] }]);
    // Transmission absent des sources (injoignable) et SABnzbd en erreur.
    env.upstream.sabnzbd.on('GET /api', { status: 500, text: 'boom' });
    await env.app.downloadsDone.observe([]);
    expect(getSetting(env.database.db, SETTING_KEYS.downloadsCompleted)).toMatchObject({
      torrents: { transmission: { pending: ['b'] } },
      usenet: { sabnzbd: { since: 0 } },
    });
    expect(emitted).toEqual([]);

    applyServicePatch(env.database.db, 'transmission', { url: '' });
    await env.app.downloadsDone.observe([]);
    expect(getSetting(env.database.db, SETTING_KEYS.downloadsCompleted)).toMatchObject({
      torrents: {},
    });
  });

  it('lien : fiche du film ou de la série retrouvée par le grab, sinon Téléchargements', async () => {
    const { env, emitted, setHistory } = await open();
    await createInstance(
      env.database.db,
      'radarr',
      { name: 'Films', url: 'http://radarr.test', apiKey: 'k' },
      noDns,
    );
    await createInstance(
      env.database.db,
      'sonarr',
      { name: 'Séries', url: 'http://sonarr.test', apiKey: 'k' },
      noDns,
    );
    const grabs = (origin: string, field: string, ids: Record<string, number>) =>
      env.agent
        .get(origin)
        .intercept({ path: (p) => p.startsWith('/api/v3/history'), method: 'GET' })
        .reply((options) => {
          const query = new URL(options.path, origin).searchParams;
          const id = ids[query.get('downloadId') ?? ''];
          return {
            statusCode: 200,
            data: JSON.stringify({
              records:
                id === undefined
                  ? []
                  : [{ eventType: 'grabbed', downloadId: query.get('downloadId'), [field]: id }],
            }),
            responseOptions: { headers: { 'content-type': 'application/json' } },
          };
        })
        .persist();
    grabs('http://radarr.test', 'movieId', { FILM: 7 });
    grabs('http://sonarr.test', 'seriesId', { SABnzbd_nzo_tv: 4 });
    setHistory([]);
    await env.app.downloadsDone.observe([
      {
        client: 'transmission',
        torrents: [
          torrent('film', { category: 'radarr' }),
          torrent('inconnu', { category: 'films' }),
          torrent('autre'),
        ],
      },
    ]);
    setHistory([
      {
        nzo_id: 'SABnzbd_nzo_tv',
        name: 'Série',
        status: 'Completed',
        bytes: 1,
        completed: 10,
        category: 'tv',
      },
    ]);
    await env.app.downloadsDone.observe([
      {
        client: 'transmission',
        torrents: [
          done('film', { category: 'radarr' }),
          done('inconnu', { category: 'films' }),
          done('autre'),
        ],
      },
    ]);
    await vi.waitFor(() => {
      expect(emitted).toHaveLength(4);
    });
    expect(Object.fromEntries(emitted.map((entry) => [entry.key, entry.path]))).toEqual({
      'torrent:transmission:film': '/medias/films/films/7',
      'torrent:transmission:inconnu': DOWNLOADS_PATH,
      'torrent:transmission:autre': DOWNLOADS_PATH,
      'usenet:sabnzbd:SABnzbd_nzo_tv': '/medias/series/series/4',
    });
  });

  it('branché sur le sondeur des téléchargements bloqués (torrents déjà lus)', async () => {
    const { env } = await open();
    const observe = vi.spyOn(env.app.downloadsDone, 'observe').mockResolvedValue();
    vi.spyOn(env.app.live, 'shared').mockImplementation((key) =>
      Promise.resolve(key === 'torrents.transmission' ? [torrent('b')] : []),
    );
    await env.app.stalled.tick();
    expect(observe).toHaveBeenCalledWith([
      expect.objectContaining({ client: 'transmission', torrents: [torrent('b')] }),
    ]);
  });
});
