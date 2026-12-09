// SPDX-License-Identifier: AGPL-3.0-or-later
// Demandes Seerr depuis Découvrir (lot 7) : lien des comptes, état d'un titre
// et de ses saisons, niveau `request` (demander sans écrire sur la page
// Seerr), demande au nom de l'utilisateur Seerr lié (`X-API-User`) ou avec la
// clé seule, refus de Seerr traduits, lien choisi par l'admin.

import type { ManagedUser, SeerrLinksResponse, SeerrRequestInfo } from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { users } from '../../../src/db/schema';
import { applyServicePatch } from '../../../src/modules/services/config';
import { linkedSeerrUser, stateOf } from '../../../src/modules/seerr-request/seerr-request';
import { EMAIL } from '../movies/radarr-env';
import {
  fakeUpstream,
  torrentEnv,
  type FakeUpstream,
  type TorrentEnv,
} from '../torrents/torrent-env';

const SEERR = 'http://seerr.test:5055';
let env: TorrentEnv | undefined;
let seerr: FakeUpstream;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

const SEERR_USERS = [
  { id: 1, displayName: 'owner', email: 'owner@seerr.test', plexId: 1 },
  { id: 7, displayName: 'Bob', email: EMAIL.toUpperCase(), plexId: null },
  { id: 9, username: 'carol', email: 'carol@seerr.test', plexId: 101 },
];

async function open(
  options: { role?: 'admin' | 'user'; level?: 'read' | 'request' | 'write' } = {},
): Promise<TorrentEnv> {
  env = await torrentEnv({
    role: options.role ?? 'user',
    configure: {},
    permissions: { seerr: options.level ?? 'request' },
  });
  applyServicePatch(env.database.db, 'seerr', { url: SEERR, apiKey: 'seerr-key' });
  seerr = fakeUpstream(env.agent, SEERR);
  seerr.on('GET /api/v1/user', { body: { pageInfo: { pages: 1 }, results: SEERR_USERS } });
  return env;
}

describe('logique', () => {
  const list = [
    { id: 1, name: 'owner', email: 'owner@seerr.test', plexId: '1', permissions: 2 },
    { id: 7, name: 'Bob', email: 'Bob@Example.com', plexId: null, permissions: 32 },
    { id: 9, name: 'carol', email: 'carol@seerr.test', plexId: '101', permissions: 32 },
  ];
  it('lien : choisi par l’admin, sinon compte Plex, sinon adresse', () => {
    const account = { email: 'bob@example.com', plexId: '101', seerrUserId: null };
    expect(linkedSeerrUser(account, list)).toEqual({ user: list[2], automatic: true });
    expect(linkedSeerrUser({ ...account, plexId: null }, list).user?.id).toBe(7);
    expect(linkedSeerrUser({ ...account, seerrUserId: 1 }, list)).toEqual({
      user: list[0],
      automatic: false,
    });
    // Utilisateur choisi disparu de Seerr : aucun lien (repli sur la clé).
    expect(linkedSeerrUser({ ...account, seerrUserId: 42 }, list).user).toBeNull();
    expect(
      linkedSeerrUser({ email: 'x@example.com', plexId: null, seerrUserId: null }, list).user,
    ).toBeNull();
  });

  it('état d’un film et des saisons d’une série', () => {
    expect(stateOf('movie', {})).toEqual({ state: 'none', seasons: [] });
    expect(stateOf('movie', { mediaInfo: { status: 5 } }).state).toBe('available');
    expect(stateOf('movie', { mediaInfo: { status: 1, requests: [{ status: 1 }] } }).state).toBe(
      'requested',
    );
    // Demande refusée : le film peut être redemandé.
    expect(stateOf('movie', { mediaInfo: { status: 1, requests: [{ status: 3 }] } }).state).toBe(
      'none',
    );
    const tv = stateOf('tv', {
      seasons: [
        { seasonNumber: 0, episodeCount: 3 },
        { seasonNumber: 1, episodeCount: 10 },
        { seasonNumber: 2, episodeCount: 8 },
        { seasonNumber: 3, episodeCount: 6 },
      ],
      mediaInfo: {
        status: 4,
        seasons: [{ seasonNumber: 1, status: 5 }],
        requests: [{ status: 1, seasons: [{ seasonNumber: 2 }] }],
      },
    });
    expect(tv).toEqual({
      state: 'partial',
      seasons: [
        { number: 1, episodeCount: 10, state: 'available' },
        { number: 2, episodeCount: 8, state: 'requested' },
        { number: 3, episodeCount: 6, state: 'none' },
      ],
    });
  });
});

describe('droits', () => {
  it('lecture seule : ni état ni demande ; `request` : page Seerr en lecture seule', async () => {
    let current = await open({ level: 'read' });
    expect((await current.browser.get('/api/decouverte/demande/movie/10')).statusCode).toBe(403);
    expect(
      (await current.browser.post('/api/decouverte/demande', { type: 'movie', id: 10 })).statusCode,
    ).toBe(403);
    await current.close();
    current = await open({ level: 'request' });
    seerr.on('GET /api/v1/request', { body: { pageInfo: { pages: 1 }, results: [] } });
    seerr.on('GET /api/v1/request/count', { body: {} });
    expect((await current.browser.get('/api/jellyseerr')).statusCode).toBe(200);
    expect((await current.browser.post('/api/jellyseerr/request/1/approve')).statusCode).toBe(403);
    expect((await current.browser.get('/api/admin/users/seerr')).statusCode).toBe(403);
  });

  it('`request` : ses propres demandes seulement (liste, compteurs, fiche, tableau de bord)', async () => {
    const current = await open({ level: 'request' });
    const row = (id: number, by: number, status: number, media: number) => ({
      id,
      status,
      type: 'movie',
      createdAt: `2026-11-2${String(id)}T10:00:00.000Z`,
      media: { tmdbId: 100 + id, status: media, mediaType: 'movie' },
      requestedBy: { id: by, displayName: by === 7 ? 'Bob' : 'Autre' },
    });
    // Seerr renvoie aussi la demande d'un autre : Hubarr la retire.
    seerr.on('GET /api/v1/request', {
      body: {
        pageInfo: { pages: 1 },
        results: [row(1, 7, 1, 2), row(2, 7, 2, 5), row(3, 9, 1, 2)],
      },
    });
    seerr.on('GET /api/v1/request/3', { body: row(3, 9, 1, 2) });
    seerr.on('GET /api/v1/request/1', { body: row(1, 7, 1, 2) });
    const page = (await current.browser.get('/api/jellyseerr?filter=all')).json<{
      requests: { id: number }[];
      counts: Record<string, number>;
    }>();
    expect(page.requests.map((r) => r.id)).toEqual([2, 1]);
    expect(page.counts).toMatchObject({ total: 2, pending: 1, approved: 1, available: 1 });
    expect(seerr.callsTo('GET /api/v1/request')[0]?.query.get('requestedBy')).toBe('7');
    expect(seerr.callsTo('GET /api/v1/request/count')).toHaveLength(0);
    const pending = (await current.browser.get('/api/jellyseerr?filter=pending')).json<{
      requests: { id: number }[];
    }>();
    expect(pending.requests.map((r) => r.id)).toEqual([1]);
    expect((await current.browser.get('/api/jellyseerr/pending-count')).json()).toEqual({
      pending: 1,
    });
    expect((await current.browser.get('/api/jellyseerr/request/1')).statusCode).toBe(200);
    expect((await current.browser.get('/api/jellyseerr/request/3')).statusCode).toBe(404);
  });

  it('`request` sans utilisateur Seerr lié : aucune demande', async () => {
    const current = await open({ level: 'request' });
    current.database.db
      .update(users)
      .set({ email: 'nobody@example.com' })
      .where(eq(users.email, EMAIL))
      .run();
    const page = (await current.browser.get('/api/jellyseerr?filter=all')).json<{
      requests: unknown[];
      counts: Record<string, number>;
    }>();
    expect(page.requests).toEqual([]);
    expect(page.counts.total).toBe(0);
    expect(seerr.callsTo('GET /api/v1/request')).toHaveLength(0);
  });

  it('le niveau `request` n’existe que pour Seerr', async () => {
    const current = await open({ role: 'admin' });
    const response = await current.browser.post('/api/admin/users/create', {
      email: 'new@example.com',
      password: 'password-123',
      permissions: { prowlarr: 'request' },
    });
    expect(response.statusCode).toBe(400);
  });
});

describe('demande', () => {
  it('état, demandeur lié par adresse et quota', async () => {
    const current = await open();
    seerr.on('GET /api/v1/tv/20', {
      body: {
        seasons: [
          { seasonNumber: 1, episodeCount: 10 },
          { seasonNumber: 2, episodeCount: 8 },
        ],
        mediaInfo: { status: 4, seasons: [{ seasonNumber: 1, status: 5 }] },
      },
    });
    seerr.on('GET /api/v1/user/7/quota', {
      body: {
        movie: { limit: 0, days: 7, used: 0 },
        tv: { limit: 5, days: 7, used: 2, remaining: 3, restricted: false },
      },
    });
    const info = (
      await current.browser.get('/api/decouverte/demande/tv/20')
    ).json<SeerrRequestInfo>();
    expect(info).toEqual({
      state: 'partial',
      requester: { id: 7, name: 'Bob' },
      quota: { limit: 5, remaining: 3, days: 7, restricted: false },
      seasons: [
        { number: 1, episodeCount: 10, state: 'available' },
        { number: 2, episodeCount: 8, state: 'none' },
      ],
      options: null,
    });
  });

  it('options : serveurs hors 4K, celui par défaut en premier ; choix transmis à Seerr', async () => {
    const current = await open();
    seerr.on('GET /api/v1/movie/10', { body: {} });
    seerr.on('GET /api/v1/service/radarr', {
      body: [
        { id: 0, name: 'Radarr 4K', is4k: true, isDefault: true },
        { id: 2, name: 'Radarr Enfants', is4k: false, isDefault: false },
        {
          id: 1,
          name: 'Radarr',
          is4k: false,
          isDefault: true,
          activeProfileId: 4,
          activeDirectory: '/films',
          activeTags: [2],
        },
      ],
    });
    seerr.on('GET /api/v1/service/radarr/1', {
      body: {
        profiles: [
          { id: 4, name: 'HD-1080p' },
          { id: 6, name: 'UHD' },
        ],
        rootFolders: [
          { id: 1, path: '/films' },
          { id: 2, path: '/films-enfants' },
        ],
        tags: [
          { id: 2, label: 'hubarr' },
          { id: 3, label: 'enfants' },
        ],
      },
    });
    const info = (
      await current.browser.get('/api/decouverte/demande/movie/10')
    ).json<SeerrRequestInfo>();
    // Bob (id 7) n'a que « Demander » dans Seerr : ses choix seraient ignorés.
    expect(info.options?.servers.map((s) => s.id)).toEqual([1, 2]);
    expect(info.options?.servers[1]).toMatchObject({ name: 'Radarr Enfants', profiles: [] });
    expect({ ...info.options, servers: info.options?.servers.slice(0, 1) }).toEqual({
      advanced: false,
      servers: [
        {
          id: 1,
          name: 'Radarr',
          isDefault: true,
          profiles: [
            { id: 4, name: 'HD-1080p' },
            { id: 6, name: 'UHD' },
          ],
          rootFolders: ['/films', '/films-enfants'],
          tags: [
            { id: 2, label: 'hubarr' },
            { id: 3, label: 'enfants' },
          ],
          profileId: 4,
          rootFolder: '/films',
          tagIds: [2],
        },
      ],
    });
    seerr.on('POST /api/v1/request', { status: 201, body: { id: 52, status: 1 } });
    await current.browser.post('/api/decouverte/demande', {
      type: 'movie',
      id: 10,
      serverId: 1,
      profileId: 6,
      rootFolder: '/films-enfants',
      tags: [3],
    });
    expect(seerr.callsTo('POST /api/v1/request')[0]?.body).toEqual({
      mediaType: 'movie',
      mediaId: 10,
      serverId: 1,
      profileId: 6,
      rootFolder: '/films-enfants',
      tags: [3],
    });
  });

  it('options : utilisateur Seerr avec les demandes avancées', async () => {
    const current = await open();
    seerr.on('GET /api/v1/user', {
      body: {
        pageInfo: { pages: 1 },
        results: SEERR_USERS.map((u) => (u.id === 7 ? { ...u, permissions: 32 | 8192 } : u)),
      },
    });
    seerr.on('GET /api/v1/movie/10', { body: {} });
    seerr.on('GET /api/v1/service/radarr', { body: [{ id: 0, name: 'Radarr', is4k: false }] });
    const info = (
      await current.browser.get('/api/decouverte/demande/movie/10')
    ).json<SeerrRequestInfo>();
    expect(info.options).toMatchObject({
      advanced: true,
      servers: [{ id: 0, profileId: null, tagIds: [] }],
    });
  });

  it('options : droits de l’utilisateur lié relus, sans attendre la liste partagée (#323)', async () => {
    const current = await open();
    seerr.on('GET /api/v1/movie/10', { body: {} });
    seerr.on('GET /api/v1/service/radarr', { body: [{ id: 0, name: 'Radarr', is4k: false }] });
    const advanced = async () =>
      (await current.browser.get('/api/decouverte/demande/movie/10')).json<SeerrRequestInfo>()
        .options?.advanced;
    // Liste lue (Bob : « Demander » seul), puis « Demandes avancées » données dans Seerr.
    expect(await advanced()).toBe(false);
    seerr.on('GET /api/v1/user/7', { body: { ...SEERR_USERS[1], permissions: 32 | 8192 } });
    expect(await advanced()).toBe(true);
    expect(seerr.callsTo('GET /api/v1/user')).toHaveLength(1);
  });

  it('part au nom de l’utilisateur Seerr lié, saisons transmises', async () => {
    const current = await open();
    seerr.on('POST /api/v1/request', { status: 201, body: { id: 50, status: 1 } });
    const response = await current.browser.post('/api/decouverte/demande', {
      type: 'tv',
      id: 20,
      seasons: [2, 3, 2],
    });
    expect(response.json()).toEqual({ status: 'pending' });
    const [call] = seerr.callsTo('POST /api/v1/request');
    expect(call?.headers['x-api-user']).toBe('7');
    expect(call?.headers['x-api-key']).toBe('seerr-key');
    expect(call?.body).toEqual({ mediaType: 'tv', mediaId: 20, seasons: [2, 3] });
  });

  it('sans lien : clé d’API seule ; approuvée d’office', async () => {
    const current = await open({ role: 'admin' });
    current.database.db
      .update(users)
      .set({ email: 'nobody@example.com' })
      .where(eq(users.email, EMAIL))
      .run();
    seerr.on('POST /api/v1/request', { status: 201, body: { id: 51, status: 2 } });
    const response = await current.browser.post('/api/decouverte/demande', {
      type: 'movie',
      id: 10,
      seasons: [1],
    });
    expect(response.json()).toEqual({ status: 'approved' });
    const [call] = seerr.callsTo('POST /api/v1/request');
    expect(call?.headers['x-api-user']).toBeUndefined();
    expect(call?.body).toEqual({ mediaType: 'movie', mediaId: 10 });
  });

  it('refus de Seerr traduits ; série sans saison refusée', async () => {
    const current = await open();
    const send = () => current.browser.post('/api/decouverte/demande', { type: 'movie', id: 10 });
    seerr.on('POST /api/v1/request', {
      status: 403,
      body: { message: 'Movie Quota exceeded.' },
    });
    let response = await send();
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({
      code: 'SEERR_QUOTA_EXCEEDED',
      message: 'decouverte.request.error.quota',
    });
    seerr.on('POST /api/v1/request', { status: 403, body: { message: 'No permission.' } });
    expect((await send()).json()).toMatchObject({ code: 'SEERR_REQUEST_FORBIDDEN' });
    seerr.on('POST /api/v1/request', { status: 409, body: { message: 'Already exists.' } });
    expect((await send()).json()).toMatchObject({ code: 'SEERR_ALREADY_REQUESTED' });
    seerr.on('POST /api/v1/request', { status: 202, body: { message: 'No seasons.' } });
    response = await send();
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ code: 'SEERR_ALREADY_REQUESTED' });
    response = await current.browser.post('/api/decouverte/demande', { type: 'tv', id: 20 });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ message: 'decouverte.request.error.no_season' });
  });
});

describe('lien choisi par l’admin', () => {
  it('liste des liens, choix enregistré puis utilisé pour la demande', async () => {
    const current = await open({ role: 'admin' });
    let links = (await current.browser.get('/api/admin/users/seerr')).json<SeerrLinksResponse>();
    expect(links.users.map((user) => user.name)).toEqual(['owner', 'Bob', 'carol']);
    expect(links.links).toEqual([{ accountId: 1, seerrUserId: 7, automatic: true }]);

    const saved = await current.browser.post('/api/admin/users/1/save', { seerrUserId: 9 });
    expect(saved.json<ManagedUser>().seerrUserId).toBe(9);
    links = (await current.browser.get('/api/admin/users/seerr')).json<SeerrLinksResponse>();
    expect(links.links).toEqual([{ accountId: 1, seerrUserId: 9, automatic: false }]);

    seerr.on('POST /api/v1/request', { status: 201, body: { id: 52, status: 1 } });
    await current.browser.post('/api/decouverte/demande', { type: 'movie', id: 10 });
    expect(seerr.callsTo('POST /api/v1/request')[0]?.headers['x-api-user']).toBe('9');

    // Retour au lien automatique.
    await current.browser.post('/api/admin/users/1/save', { seerrUserId: null });
    links = (await current.browser.get('/api/admin/users/seerr')).json<SeerrLinksResponse>();
    expect(links.links[0]).toMatchObject({ seerrUserId: 7, automatic: true });
  });
});
