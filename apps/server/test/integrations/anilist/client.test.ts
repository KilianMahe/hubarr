// SPDX-License-Identifier: AGPL-3.0-or-later
// Client AniList (#608) : lecture des fiches, pagination d'une saison, limite
// de requêtes (attente de la remise à zéro, 429 rejoué une fois), erreurs
// GraphQL, affiches.

import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AnilistClient,
  anilistCoverFile,
  anilistDate,
  parseAnilistMedia,
} from '../../../src/integrations/anilist/client';
import { HttpClient, ServiceHealthCache, UpstreamError } from '../../../src/integrations/http';
import { fakeUpstream, type FakeUpstream } from '../../modules/torrents/torrent-env';

const ORIGIN = 'http://anilist.test';

function raw(id: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    title: { romaji: `Romaji ${String(id)}`, english: null, native: 'ネイティブ' },
    synonyms: ['  ', 'Alias'],
    startDate: { year: 2027, month: 1, day: 9 },
    seasonYear: 2027,
    episodes: 12,
    genres: ['Action'],
    coverImage: {
      large: `https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx${String(id)}-Ab_c.jpg`,
    },
    studios: { nodes: [{ name: 'Studio A' }, { name: 'Studio B' }] },
    relations: {
      edges: [
        { relationType: 'PREQUEL', node: { id: 1, type: 'ANIME' } },
        { relationType: 'PREQUEL', node: { id: 2, type: 'MANGA' } },
        { relationType: 'SEQUEL', node: { id: 3, type: 'ANIME' } },
      ],
    },
    ...extra,
  };
}

describe('lecture des fiches', () => {
  it('fiche complète', () => {
    expect(parseAnilistMedia(raw(10))).toEqual({
      id: 10,
      titleRomaji: 'Romaji 10',
      titleEnglish: null,
      titleNative: 'ネイティブ',
      synonyms: ['Alias'],
      year: 2027,
      startDate: '2027-01-09',
      episodes: 12,
      genres: ['Action'],
      studio: 'Studio A',
      cover: 'bx10-Ab_c.jpg',
      prequels: [1],
    });
  });

  it('fiche sans id ignorée, année tirée de la date de début', () => {
    expect(parseAnilistMedia({ title: {} })).toBeNull();
    expect(parseAnilistMedia(raw(11, { seasonYear: null }))?.year).toBe(2027);
  });

  it('dates partielles', () => {
    expect(anilistDate({ year: 2027, month: 4, day: null })).toBe('2027-04');
    expect(anilistDate({ year: 2027 })).toBe('2027');
    expect(anilistDate({ year: null, month: 4 })).toBeNull();
  });

  it('affiche : seul un nom de fichier sûr est gardé', () => {
    expect(anilistCoverFile('https://s4.anilist.co/x/large/bx1-a.png?v=2')).toBe('bx1-a.png');
    expect(anilistCoverFile('https://s4.anilist.co/x/large/..%2Fsecret')).toBeNull();
    expect(anilistCoverFile('https://s4.anilist.co/x/large/default.svg')).toBeNull();
    expect(anilistCoverFile(null)).toBeNull();
  });
});

describe('client', () => {
  let agent: MockAgent;
  let up: FakeUpstream;
  let now: number;
  let slept: number[];
  let client: AnilistClient;

  beforeEach(() => {
    agent = new MockAgent();
    agent.disableNetConnect();
    up = fakeUpstream(agent, ORIGIN);
    now = Date.UTC(2026, 11, 18, 12);
    slept = [];
    const health = new ServiceHealthCache();
    const http = (baseUrl: string) =>
      new HttpClient({ service: 'anilist', baseUrl, health, dispatcher: agent });
    client = new AnilistClient({
      api: () => http(`${ORIGIN}/graphql`),
      covers: () => http(`${ORIGIN}/covers`),
      now: () => now,
      sleep: (ms) => {
        slept.push(ms);
        now += ms;
        return Promise.resolve();
      },
    });
  });
  afterEach(async () => {
    await agent.close();
  });

  const page = (media: unknown[], hasNextPage: boolean, headers: Record<string, string> = {}) => ({
    body: { data: { Page: { pageInfo: { hasNextPage }, media } } },
    headers,
  });

  it('saison lue page après page, variables transmises, doublons écartés', async () => {
    up.on('POST /graphql/', (call) => {
      const variables = (call.body as { variables: { page: number } }).variables;
      return variables.page === 1 ? page([raw(1), raw(2)], true) : page([raw(2), raw(3)], false);
    });
    const medias = await client.season('SPRING', 2027);
    expect(medias.map((m) => m.id)).toEqual([1, 2, 3]);
    const calls = up.callsTo('POST /graphql/');
    expect(calls).toHaveLength(2);
    expect((calls[0]?.body as { variables: unknown }).variables).toEqual({
      season: 'SPRING',
      seasonYear: 2027,
      page: 1,
      perPage: 50,
    });
  });

  it('limite atteinte : attend la remise à zéro annoncée avant la requête suivante', async () => {
    const reset = String(Math.floor(now / 1000) + 20);
    up.on('POST /graphql/', (call) => {
      const variables = (call.body as { variables: { page: number } }).variables;
      return variables.page === 1
        ? page([raw(1)], true, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset })
        : page([raw(2)], false);
    });
    expect((await client.season('WINTER', 2027)).map((m) => m.id)).toEqual([1, 2]);
    expect(slept).toEqual([20_000]);
  });

  it('429 : rejoué une fois après `Retry-After`', async () => {
    let calls = 0;
    up.on('POST /graphql/', () => {
      calls += 1;
      return calls === 1
        ? {
            status: 429,
            body: { errors: [{ message: 'Too Many Requests.' }] },
            headers: { 'retry-after': '3' },
          }
        : page([raw(1)], false);
    });
    expect((await client.season('WINTER', 2027)).map((m) => m.id)).toEqual([1]);
    expect(slept).toEqual([3_000]);
  });

  it('429 répété, ou attente de plus d’une minute : erreur 429', async () => {
    up.on('POST /graphql/', {
      status: 429,
      body: { errors: [] },
      headers: { 'retry-after': '2' },
    });
    const error = await client.season('WINTER', 2027).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UpstreamError);
    expect((error as UpstreamError).info).toMatchObject({ service: 'anilist', status: 429 });

    up.on('POST /graphql/', { status: 429, body: {}, headers: { 'retry-after': '120' } });
    now += 10 * 60_000;
    slept = [];
    await expect(client.season('WINTER', 2027)).rejects.toBeInstanceOf(UpstreamError);
    expect(slept).toEqual([]);
  });

  it('erreurs GraphQL : réponse invalide, avec le message d’AniList', async () => {
    up.on('POST /graphql/', { body: { errors: [{ message: 'Invalid season' }], data: null } });
    const error = (await client.season('WINTER', 2027).catch((e: unknown) => e)) as UpstreamError;
    expect(error.kind).toBe('invalid_response');
    expect(error.message).toBe('Invalid season');
  });

  it('affiche : octets et type, 404 → null, nom de fichier refusé sans requête', async () => {
    up.on('GET /covers/medium/bx1-a.jpg', {
      text: 'JPEG',
      headers: { 'content-type': 'image/jpeg' },
    });
    const image = await client.cover('bx1-a.jpg');
    expect(image?.contentType).toBe('image/jpeg');
    expect(Buffer.from(image?.body ?? []).toString()).toBe('JPEG');
    expect(await client.cover('bx2-b.jpg')).toBeNull();
    expect(await client.cover('../etc.jpg')).toBeNull();
    expect(up.callsTo('GET /covers/medium/../etc.jpg')).toHaveLength(0);
  });
});
