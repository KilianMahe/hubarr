// SPDX-License-Identifier: AGPL-3.0-or-later
// Service Audible (#459) : règles du relevé (état initial, nouveau tome, sortie
// notifiée une fois, date modifiée, fiches fantômes, date fictive), client du
// catalogue (couverture, tomes triés, image de la série), réglages (désactivé
// par défaut, marché, intervalle), API par compte (recherche, suivi, accès),
// relevé groupé et destinataires des notifications ; tomes des suivis dans le
// Calendrier et le flux iCal (#460).

import {
  audibleAuthorMatchResponseSchema,
  audibleBookMatchResponseSchema,
  audibleFollowsResponseSchema,
  audibleSearchResponseSchema,
  calendarResponseSchema,
  settingsResponseSchema,
  type AudibleProduct,
  type Book,
  type BookAuthor,
  type NotificationEvent,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { audibleBook, audibleFollow, pushSubscription, users } from '../../../src/db/schema';
import { translator } from '../../../src/i18n/translator';
import { audibleImageFile, parseAudibleProduct } from '../../../src/integrations/audible/client';
import { setAudibleApiOrigin } from '../../../src/integrations/audible/origin';
import { authorSeries, bookMatches, sameTitle } from '../../../src/modules/audible/chaptarr-match';
import { matchChaptarr } from '../../../src/modules/audible/service';
import {
  dropPlaceholders,
  nextAnnounced,
  planSync,
  type KnownBook,
} from '../../../src/modules/audible/sync';
import { createChannel } from '../../../src/modules/notifications/channels';
import type { NotificationPayload } from '../../../src/modules/notifications/notifier';
import { applyServicePatch } from '../../../src/modules/services/config';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTestDatabase,
  createUser,
  grantPermissions,
} from '../../helpers';
import { EMAIL, PASSWORD, noDns } from '../movies/radarr-env';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';

const TODAY = '2026-11-22';
/** 22/11/2026 12:00 UTC. */
const NOW = Date.UTC(2026, 10, 22, 12);
const ORIGIN = 'http://audible.test';

const book = (asin: string, sequence: string | null, releaseDate: string | null) => ({
  asin,
  title: `Tome ${sequence ?? asin}`,
  subtitle: null,
  sequence,
  releaseDate,
  image: null,
  authors: 'Autrice',
});
const known = (
  asin: string,
  sequence: string | null,
  releaseDate: string | null,
  releasedNotified: boolean,
): KnownBook => ({ ...book(asin, sequence, releaseDate), releasedNotified });

describe('règles du relevé', () => {
  it('premier relevé : état initial sans notification, sortie déjà notifiée', () => {
    const plan = planSync(
      [],
      [book('B01', '1', '2020-01-01'), book('B02', '2', '2027-01-01')],
      TODAY,
      true,
    );
    expect(plan.events).toEqual([]);
    expect(plan.upserts.map((b) => [b.asin, b.releasedNotified])).toEqual([
      ['B01', true],
      ['B02', false],
    ]);
  });

  it('nouveau tome annoncé ou déjà sorti ; tome disparu oublié', () => {
    const plan = planSync(
      [known('B01', '1', '2020-01-01', true), known('B09', '9', null, false)],
      [
        book('B01', '1', '2020-01-01'),
        book('B02', '2', '2027-01-01'),
        book('B03', '3', '2026-11-01'),
      ],
      TODAY,
      false,
    );
    expect(plan.events.map((e) => [e.variant, e.book.asin])).toEqual([
      ['announced', 'B02'],
      ['released', 'B03'],
    ]);
    expect(plan.removed).toEqual(['B09']);
  });

  it('date modifiée d’un tome à venir ; date fictive ignorée ; sortie notifiée une fois', () => {
    const before = [
      known('B02', '2', '2027-01-01', false),
      known('B03', '3', '2027-02-01', false),
      known('B04', '4', '2026-11-30', false),
    ];
    const plan = planSync(
      before,
      [
        book('B02', '2', '2027-03-01'),
        // Repassé en « date inconnue » : pas de notification.
        book('B03', '3', '2200-01-01'),
        // Date atteinte (du jour).
        book('B04', '4', TODAY),
      ],
      TODAY,
      false,
    );
    expect(plan.events.map((e) => [e.variant, e.book.asin, e.previousDate])).toEqual([
      ['date_changed', 'B02', '2027-01-01'],
      ['released', 'B04', null],
    ]);
    const after = planSync(plan.upserts, [book('B04', '4', TODAY)], TODAY, false);
    expect(after.events).toEqual([]);
  });

  it('fiches fantômes : la fiche sans date d’un tome daté est écartée', () => {
    const kept = dropPlaceholders([
      book('B03', '3', '2027-01-01'),
      book('B99', '3', '2200-01-01'),
      book('B05', '5', '2200-01-01'),
    ]);
    expect(kept.map((b) => b.asin)).toEqual(['B03', 'B05']);
  });

  it('prochain tome : date connue à venir la plus proche', () => {
    expect(
      nextAnnounced(
        [
          book('B01', '1', '2020-01-01'),
          book('B03', '3', '2027-05-01'),
          book('B02', '2', '2027-01-01'),
          book('B05', '5', '2200-01-01'),
        ],
        TODAY,
      )?.asin,
    ).toBe('B02');
  });
});

describe('client du catalogue', () => {
  it('fiche : type, auteurs, couverture par son nom de fichier, lien du marché', () => {
    const product = parseAudibleProduct(
      {
        asin: 'B0PHARE001',
        title: 'Phare',
        content_delivery_type: 'BookSeries',
        authors: [{ name: 'A' }, { name: 'B' }],
        product_images: { 500: 'https://m.media-amazon.com/images/I/51ab+c._SL500_.jpg' },
        release_date: '2025-01-01',
      },
      'fr',
    );
    expect(product).toMatchObject({
      kind: 'series',
      authors: 'A, B',
      image: '51ab+c._SL500_.jpg',
      url: 'https://www.audible.fr/pd/B0PHARE001',
    });
    expect(audibleImageFile('https://x.test/images/I/../../etc.jpg')).toBeNull();
    expect(parseAudibleProduct({ asin: 'B0X' }, 'us')).toBeNull();
  });

  it('Chaptarr : par ASIN, sinon par titre et auteur', () => {
    const library: Parameters<typeof matchChaptarr>[1] = [
      { id: 1, asin: 'B0AAAAAAAA', title: 'Autre', authorName: 'X' },
      { id: 2, asin: null, title: 'La Lanterne !', authorName: 'Maëlle Kerbrat' },
    ];
    expect(matchChaptarr({ asin: 'b0aaaaaaaa', title: 'Rien', authors: '' }, library)).toBe(1);
    expect(
      matchChaptarr({ asin: 'B0Z', title: 'la lanterne', authors: 'Maelle Kerbrat' }, library),
    ).toBe(2);
    expect(matchChaptarr({ asin: 'B0Z', title: 'La Lanterne', authors: 'Autre' }, library)).toBe(
      null,
    );
  });
});

// ── API et relevé ────────────────────────────────────────────────────────────

const SERIES = 'B0PHARE001';

function product(asin: string, title: string, extra: Record<string, unknown> = {}) {
  return {
    asin,
    title,
    authors: [{ name: 'Maëlle Kerbrat' }],
    product_images: { 500: `https://m.media-amazon.com/images/I/${asin}._SL500_.jpg` },
    ...extra,
  };
}

interface Env {
  database: AppDatabase;
  app: FastifyInstance;
  agent: MockAgent;
  up: FakeUpstream;
  browser: TestBrowser;
  adminId: number;
  tomes: Record<string, unknown>[];
  close(): Promise<void>;
}

async function audibleEnv(options: { enabled?: boolean } = {}): Promise<Env> {
  setAudibleApiOrigin(ORIGIN);
  const database = await createTestDatabase();
  const agent = new MockAgent();
  agent.disableNetConnect();
  const up = fakeUpstream(agent, ORIGIN);
  const app = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    now: () => NOW,
    audibleSleep: () => Promise.resolve(),
    ...noDns,
  });
  const adminId = await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
  if (options.enabled !== false) applyServicePatch(database.db, 'audible', { enabled: true });
  const env: Env = {
    database,
    app,
    agent,
    up,
    browser: new TestBrowser(() => app),
    adminId,
    tomes: [
      product('B0PHARE101', 'La Lanterne', { release_date: '2024-03-01' }),
      product('B0PHARE103', 'Le Dernier Gardien', { release_date: '2027-01-15' }),
      product('B0PHARE199', 'Le Dernier Gardien', { release_date: '2200-01-01' }),
    ],
    async close() {
      await app.close();
      await agent.close();
      setAudibleApiOrigin(undefined);
    },
  };
  const sequences: Record<string, string> = {
    B0PHARE101: '1',
    B0PHARE103: '3',
    B0PHARE199: '3',
    B0PHARE104: '4',
  };
  for (const market of ['us', 'fr']) {
    up.on(`GET /${market}/1.0/catalog/products/${SERIES}`, () => ({
      body: {
        product: {
          ...product(SERIES, 'Les Chroniques du Phare', {
            content_delivery_type: 'BookSeries',
            product_images: {},
          }),
          relationships: env.tomes.map((tome) => ({
            asin: tome.asin,
            relationship_type: 'series',
            relationship_to_product: 'child',
            sequence: sequences[String(tome.asin)],
          })),
        },
      },
    }));
    up.on(`GET /${market}/1.0/catalog/products`, (call) => {
      const asins = call.query.get('asins');
      if (asins !== null) {
        return { body: { products: env.tomes.filter((t) => asins.includes(String(t.asin))) } };
      }
      return {
        body: {
          products: [
            product(SERIES, 'Les Chroniques du Phare', { content_delivery_type: 'BookSeries' }),
            ...env.tomes.slice(0, 1),
          ],
        },
      };
    });
  }
  const login = await env.browser.login({ email: EMAIL, password: PASSWORD });
  if (login.statusCode !== 200) throw new Error('connexion refusée');
  return env;
}

describe('réglages du service', () => {
  let env: Env;
  afterEach(async () => {
    await env.close();
  });

  it('désactivé tant qu’il n’est pas activé ; marché et intervalle enregistrés', async () => {
    env = await audibleEnv({ enabled: false });
    let settings = settingsResponseSchema.parse(
      (await env.browser.get('/api/admin/settings')).json(),
    );
    expect(settings.services.audible).toMatchObject({ saved: false, enabled: false });
    expect(settings.audible).toEqual({ market: 'us', intervalHours: 6 });
    expect((await env.browser.get('/api/audible')).statusCode).toBe(409);

    const saved = await env.browser.post('/api/admin/settings', {
      services: { audible: { enabled: true } },
      audible: { market: 'fr', intervalHours: 12 },
    });
    settings = settingsResponseSchema.parse(saved.json());
    expect(settings.services.audible).toMatchObject({
      saved: true,
      enabled: true,
      configured: true,
    });
    expect(settings.audible).toEqual({ market: 'fr', intervalHours: 12 });
    expect(
      (await env.browser.post('/api/admin/settings', { audible: { intervalHours: 5 } })).statusCode,
    ).toBe(400);

    // « Retirer » : de nouveau désactivé.
    await env.browser.post('/api/admin/settings', { services: { audible: { remove: true } } });
    settings = settingsResponseSchema.parse((await env.browser.get('/api/admin/settings')).json());
    expect(settings.services.audible.enabled).toBe(false);
  });
});

describe('API et relevé', () => {
  let env: Env;
  afterEach(async () => {
    vi.restoreAllMocks();
    await env.close();
  });
  beforeEach(() => {
    vi.useRealTimers();
  });

  function capture(target: Env) {
    const emitted: { event: NotificationEvent; payload: NotificationPayload }[] = [];
    vi.spyOn(target.app.notifications, 'emit').mockImplementation((event, payload) => {
      emitted.push({ event, payload });
      return Promise.resolve('sent');
    });
    return emitted;
  }

  function device(target: Env, userId: number, name: string, events: NotificationEvent[]) {
    return target.database.db
      .insert(pushSubscription)
      .values({
        userId,
        endpoint: `https://push.example.test/${name}`,
        p256dh: 'p',
        auth: 'a',
        label: name,
        events,
      })
      .returning()
      .get().id;
  }

  it('recherche par texte ou lien collé, suivi (état initial), liste, accès par compte', async () => {
    env = await audibleEnv();
    const emitted = capture(env);
    const found = audibleSearchResponseSchema.parse(
      (await env.browser.get('/api/audible/recherche?q=phare')).json(),
    );
    expect(found.market).toBe('us');
    expect(found.items.map((item) => [item.asin, item.kind, item.following])).toEqual([
      [SERIES, 'series', false],
      ['B0PHARE101', 'book', false],
    ]);
    const pasted = audibleSearchResponseSchema.parse(
      (
        await env.browser.get(
          `/api/audible/recherche?market=fr&q=${encodeURIComponent(`https://www.audible.fr/pd/x/${SERIES}?ref=a`)}`,
        )
      ).json(),
    );
    expect(pasted.items.map((item) => item.asin)).toEqual([SERIES]);

    const added = await env.browser.post('/api/audible/add', {
      kind: 'series',
      asin: SERIES,
      market: 'fr',
    });
    expect(added.statusCode).toBe(200);
    const list = audibleFollowsResponseSchema.parse(added.json());
    const follow = list.follows[0];
    expect(follow).toMatchObject({
      title: 'Les Chroniques du Phare',
      authors: 'Maëlle Kerbrat',
      market: 'fr',
      // Image de la série : celle du dernier tome qui en a une.
      image: 'B0PHARE103._SL500_.jpg',
      nextAsin: 'B0PHARE103',
      lastError: null,
    });
    // Fiche fantôme écartée ; tomes triés.
    expect(follow?.books.map((b) => [b.asin, b.state])).toEqual([
      ['B0PHARE101', 'released'],
      ['B0PHARE103', 'announced'],
    ]);
    expect(list.chaptarr).toBe(false);
    expect(emitted).toEqual([]);
    // Déjà suivi : rien de plus.
    await env.browser.post('/api/audible/add', { kind: 'series', asin: SERIES, market: 'fr' });
    expect(
      audibleFollowsResponseSchema.parse((await env.browser.get('/api/audible')).json()).follows,
    ).toHaveLength(1);
    expect(
      (
        await env.browser.post('/api/audible/add', {
          kind: 'book',
          asin: 'B0INCONNU1',
          market: 'fr',
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await env.browser.post('/api/audible/add', {
          kind: 'book',
          asin: 'pas-un-asin',
          market: 'fr',
        })
      ).statusCode,
    ).toBe(400);

    // Un autre compte avec accès ne voit ni ne retire ce suivi.
    const other = await createUser(env.database, {
      email: 'o@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, other, { audible: 'read' });
    const otherBrowser = new TestBrowser(() => env.app);
    await otherBrowser.login({ email: 'o@test', password: 'password-123' });
    expect(
      audibleFollowsResponseSchema.parse((await otherBrowser.get('/api/audible')).json()).follows,
    ).toEqual([]);
    expect((await otherBrowser.post(`/api/audible/${String(follow?.id)}/delete`)).statusCode).toBe(
      404,
    );
    // Sans droit sur Audible : 403.
    await createUser(env.database, { email: 'n@test', password: 'password-123', role: 'user' });
    const none = new TestBrowser(() => env.app);
    await none.login({ email: 'n@test', password: 'password-123' });
    expect((await none.get('/api/audible')).statusCode).toBe(403);

    const removed = await env.browser.post(`/api/audible/${String(follow?.id)}/delete`);
    expect(audibleFollowsResponseSchema.parse(removed.json()).follows).toEqual([]);
  });

  it('relevé : un appel par élément, notifications aux appareils et aux canaux des admins', async () => {
    env = await audibleEnv();
    const db = env.database.db;
    const reader = await createUser(env.database, {
      email: 'r@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, reader, { audible: 'read' });
    const readerBrowser = new TestBrowser(() => env.app);
    await readerBrowser.login({ email: 'r@test', password: 'password-123' });
    const follow = { kind: 'series', asin: SERIES, market: 'fr' };
    await env.browser.post('/api/audible/add', follow);
    await readerBrowser.post('/api/audible/add', follow);

    const readerDevice = device(env, reader, 'reader', ['audible_release']);
    device(env, reader, 'reader-off', []);
    const adminDevice = device(env, env.adminId, 'admin', ['audible_release']);
    const channel = createChannel(db, {
      name: 'ntfy',
      config: { type: 'ntfy', topic: 'hubarr' },
      events: { audible_release: { enabled: true } },
    }).channel.id;
    createChannel(db, {
      name: 'off',
      config: { type: 'ntfy', topic: 'off' },
      events: { audible_release: { enabled: false } },
    });

    // Tome 4 annoncé, tome 3 repoussé.
    env.tomes.push(product('B0PHARE104', 'La Marée Haute', { release_date: '2027-06-01' }));
    const tome3 = env.tomes[1];
    if (tome3 !== undefined) tome3.release_date = '2027-02-20';
    const emitted = capture(env);
    const calls = env.up.callsTo(`GET /fr/1.0/catalog/products/${SERIES}`).length;
    await env.app.audible.checkAll();
    expect(env.up.callsTo(`GET /fr/1.0/catalog/products/${SERIES}`).length).toBe(calls + 1);

    // Par événement : web push de chaque compte, et canaux pour le suivi de l'admin (une clé commune).
    const variants = emitted.map((e) => e.payload.values?.variant);
    expect(variants.filter((v) => v === 'announced')).toHaveLength(3);
    expect(variants.filter((v) => v === 'date_changed')).toHaveLength(3);
    const announced = emitted.filter((e) => e.payload.values?.variant === 'announced');
    expect(announced.every((e) => e.event === 'audible_release')).toBe(true);
    const pushes = announced.filter((e) => (e.payload.recipients?.devices.length ?? 0) > 0);
    expect(pushes.map((e) => e.payload.recipients?.devices.map((d) => d.id)).sort()).toEqual(
      [[adminDevice], [readerDevice]].sort(),
    );
    const channels = announced.filter((e) => (e.payload.recipients?.channels.length ?? 0) > 0);
    expect(channels).toHaveLength(1);
    expect(channels[0]?.payload).toMatchObject({
      key: `fr:B0PHARE104:announced:2027-06-01`,
      path: '/audible',
      image: `${ORIGIN}/images/I/B0PHARE104._SL500_.jpg`,
      link: { url: 'https://www.audible.fr/pd/B0PHARE104', labelKey: 'notifications.link.audible' },
      values: { series: 'Les Chroniques du Phare', title: 'La Marée Haute', sequence: '4' },
    });
    expect(channels[0]?.payload.recipients?.channels.map((c) => c.id)).toEqual([channel]);

    // Un relevé identique n'envoie plus rien.
    await env.app.audible.checkAll();
    expect(emitted).toHaveLength(6);

    // Droit retiré : plus de web push pour ce compte.
    grantPermissions(env.database, reader, {});
    expect(env.app.audible.recipients(reader).devices).toEqual([]);
  });

  it('relevé en échec : motif gardé, tomes inchangés ; vérification d’un suivi', async () => {
    env = await audibleEnv();
    await env.browser.post('/api/audible/add', { kind: 'series', asin: SERIES, market: 'us' });
    env.up.on(`GET /us/1.0/catalog/products/${SERIES}`, { status: 404, body: {} });
    const id = audibleFollowsResponseSchema.parse((await env.browser.get('/api/audible')).json())
      .follows[0]?.id;
    const checked = audibleFollowsResponseSchema.parse(
      (await env.browser.post(`/api/audible/${String(id)}/check`)).json(),
    );
    expect(checked.follows[0]).toMatchObject({ lastError: 'not_found' });
    expect(checked.follows[0]?.books).toHaveLength(2);
    expect(
      env.database.db
        .select()
        .from(audibleBook)
        .where(eq(audibleBook.followId, id ?? 0))
        .all(),
    ).toHaveLength(2);
    expect((await env.browser.post('/api/audible/999/check')).statusCode).toBe(404);
    expect(
      env.database.db.select({ id: users.id }).from(users).where(eq(users.email, EMAIL)).get(),
    ).toBeDefined();
  });
});

describe('messages', () => {
  it('trois variantes, date connue ou non, en français et en anglais', async () => {
    const fr = await translator('fr');
    const values = {
      variant: 'announced',
      kind: 'series',
      series: 'Phare',
      title: 'La Marée',
      sequence: '4',
      dated: 'yes',
      date: new Date('2027-06-01T12:00:00Z'),
      previous: new Date(0),
      previousDated: 'no',
    };
    expect(fr('notifications.ntfy.audible_release.title', values)).toBe('Phare : tome 4 annoncé');
    expect(fr('notifications.ntfy.audible_release.message', values)).toContain('La Marée');
    expect(fr('notifications.ntfy.audible_release.title', { ...values, variant: 'released' })).toBe(
      'Phare : tome 4 disponible',
    );
    const en = await translator('en');
    expect(
      en('notifications.ntfy.audible_release.title', {
        ...values,
        variant: 'date_changed',
        kind: 'book',
        sequence: 'none',
      }),
    ).toBe('Release date changed: La Marée');
  });
});

describe('calendrier (#460)', () => {
  let env: Env;
  afterEach(async () => {
    await env.close();
  });

  /** Suivi posé en base avec ses tomes, sans relevé (le calendrier n'appelle jamais Audible). */
  function follow(
    userId: number,
    item: { kind: 'series' | 'book'; asin: string; title: string },
    books: { asin: string; title: string; sequence: string | null; releaseDate: string | null }[],
  ) {
    const id = env.database.db
      .insert(audibleFollow)
      .values({ userId, ...item, market: 'fr', authors: 'Maëlle Kerbrat', image: 'serie.jpg' })
      .returning()
      .get().id;
    for (const book of books) {
      env.database.db
        .insert(audibleBook)
        .values({ followId: id, ...book, image: `${book.asin}.jpg`, authors: 'Maëlle Kerbrat' })
        .run();
    }
    return id;
  }

  it('tomes datés du compte dans la plage, dédoublonnés ; date inconnue et autres comptes exclus', async () => {
    env = await audibleEnv();
    const seriesId = follow(
      env.adminId,
      { kind: 'series', asin: SERIES, title: 'Les Chroniques du Phare' },
      [
        { asin: 'B0PHARE101', title: 'La Lanterne', sequence: '1', releaseDate: '2026-11-01' },
        {
          asin: 'B0PHARE103',
          title: 'Le Dernier Gardien',
          sequence: '3',
          releaseDate: '2027-01-15',
        },
        { asin: 'B0PHARE104', title: 'La Marée', sequence: '4', releaseDate: '2200-01-01' },
        { asin: 'B0PHARE105', title: 'Le Large', sequence: '5', releaseDate: '2027-06-01' },
        { asin: 'B0PHARE100', title: 'Le Phare', sequence: '0', releaseDate: '2026-01-10' },
      ],
    );
    // Le tome 3 suivi aussi seul : une seule entrée, sous le suivi de la série.
    follow(env.adminId, { kind: 'book', asin: 'B0PHARE103', title: 'Le Dernier Gardien' }, [
      {
        asin: 'B0PHARE103',
        title: 'Le Dernier Gardien',
        sequence: null,
        releaseDate: '2027-01-15',
      },
    ]);
    const other = await createUser(env.database, {
      email: 'o@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, other, { audible: 'read' });
    follow(other, { kind: 'book', asin: 'B0AUTRE001', title: 'Autre' }, [
      { asin: 'B0AUTRE001', title: 'Autre', sequence: null, releaseDate: '2026-12-01' },
    ]);

    const data = calendarResponseSchema.parse((await env.browser.get('/api/calendrier')).json());
    expect(data.audibleConfigured).toBe(true);
    expect(data.totalAudible).toBe(2);
    expect(
      data.events.map((e) => [e.type, e.date, e.title, e.audibleState, e.downloadStatus]),
    ).toEqual([
      ['audible', '2026-11-01', 'La Lanterne', 'released', 'downloaded'],
      ['audible', '2027-01-15', 'Le Dernier Gardien', 'announced', 'upcoming'],
    ]);
    expect(data.events[1]).toMatchObject({
      id: seriesId,
      asin: 'B0PHARE103',
      seriesTitle: 'Les Chroniques du Phare',
      sequence: '3',
      market: 'fr',
      authorName: 'Maëlle Kerbrat',
      poster: 'api/audible/images/B0PHARE103.jpg',
      instanceSlug: 'audible',
      instances: [{ slug: 'audible', name: 'Audible', id: seriesId, downloadStatus: 'upcoming' }],
    });

    // Flux iCal : −30 / +180 jours, le tome 5 (01/06/2027) reste hors plage.
    const ics = await env.browser.get('/api/calendrier.ics');
    expect(ics.statusCode).toBe(200);
    const body = ics.body;
    expect(body).toContain('UID:audible-fr-B0PHARE101@hubarr.local');
    expect(body).toContain('UID:audible-fr-B0PHARE103@hubarr.local');
    expect(body).toContain('DTSTART;VALUE=DATE:20270115');
    expect(body).toContain('SUMMARY:🎧 Maëlle Kerbrat — Le Dernier Gardien');
    expect(body).toContain('URL:https://www.audible.fr/pd/B0PHARE103');
    expect(body).not.toContain('B0PHARE104');
    expect(body).not.toContain('B0PHARE105');
    expect(body).not.toContain('B0AUTRE001');
    expect(body.match(/UID:audible-fr-B0PHARE103/g)).toHaveLength(1);

    // L'autre compte ne voit que son suivi.
    const otherBrowser = new TestBrowser(() => env.app);
    await otherBrowser.login({ email: 'o@test', password: 'password-123' });
    const mine = calendarResponseSchema.parse((await otherBrowser.get('/api/calendrier')).json());
    expect(mine.events.map((e) => e.asin)).toEqual(['B0AUTRE001']);
  });

  it('rien sans suivi, sans droit sur Audible ou service désactivé', async () => {
    env = await audibleEnv();
    let data = calendarResponseSchema.parse((await env.browser.get('/api/calendrier')).json());
    expect(data).toMatchObject({ audibleConfigured: false, totalAudible: 0, events: [] });

    follow(env.adminId, { kind: 'book', asin: 'B0PHARE103', title: 'Le Dernier Gardien' }, [
      {
        asin: 'B0PHARE103',
        title: 'Le Dernier Gardien',
        sequence: null,
        releaseDate: '2027-01-15',
      },
    ]);
    // Compte sans droit sur Audible, mais avec un suivi resté en base.
    const none = await createUser(env.database, {
      email: 'n@test',
      password: 'password-123',
      role: 'user',
    });
    follow(none, { kind: 'book', asin: 'B0PHARE103', title: 'Le Dernier Gardien' }, [
      {
        asin: 'B0PHARE103',
        title: 'Le Dernier Gardien',
        sequence: null,
        releaseDate: '2027-01-15',
      },
    ]);
    const noneBrowser = new TestBrowser(() => env.app);
    await noneBrowser.login({ email: 'n@test', password: 'password-123' });
    expect(
      calendarResponseSchema.parse((await noneBrowser.get('/api/calendrier')).json()),
    ).toMatchObject({ audibleConfigured: false, events: [] });

    applyServicePatch(env.database.db, 'audible', { enabled: false });
    data = calendarResponseSchema.parse((await env.browser.get('/api/calendrier')).json());
    expect(data).toMatchObject({ audibleConfigured: false, events: [] });
    expect((await env.browser.get('/api/calendrier.ics')).body).not.toContain('audible-');
  });
});

// ── Depuis Chaptarr (#461) ───────────────────────────────────────────────────

const audibleItem = (
  asin: string,
  title: string,
  extra: Partial<AudibleProduct> = {},
): AudibleProduct => ({
  asin,
  kind: 'book',
  title,
  subtitle: null,
  authors: 'Maëlle Kerbrat',
  narrators: '',
  image: null,
  releaseDate: null,
  series: [],
  url: `https://www.audible.fr/pd/${asin}`,
  ...extra,
});

describe('correspondance Chaptarr → Audible', () => {
  it('titre : identique, prolongé par un sous-titre ou la série', () => {
    expect(sameTitle('La Lanterne', 'la lanterne !')).toBe(true);
    expect(sameTitle('La Lanterne: Les Chroniques du Phare, Book 1', 'La Lanterne')).toBe(true);
    expect(sameTitle('La Lanternerie', 'La Lanterne')).toBe(false);
    expect(sameTitle('', 'La Lanterne')).toBe(false);
  });

  it('livre : même titre (ou titre et sous-titre) et auteur commun, livres seulement', () => {
    const products = [
      audibleItem('B01', 'La Lanterne'),
      audibleItem('B02', 'La Lanterne', { authors: 'Autre Autrice' }),
      audibleItem('B03', 'Lanterne', { subtitle: 'Édition intégrale' }),
      audibleItem('B04', 'La Lanterne', { kind: 'series' }),
      audibleItem('B05', 'La', { subtitle: 'Lanterne' }),
    ];
    expect(
      bookMatches({ title: 'La Lanterne', authorName: 'Maelle Kerbrat' }, products).map(
        (p) => p.asin,
      ),
    ).toEqual(['B01', 'B05']);
    // Auteur inconnu de Chaptarr : le titre suffit.
    expect(
      bookMatches({ title: 'La Lanterne', authorName: null }, products).map((p) => p.asin),
    ).toEqual(['B01', 'B02', 'B05']);
    expect(bookMatches({ title: 'Rien', authorName: null }, products)).toEqual([]);
  });

  it('auteur : séries de ses livres, une fois chacune, par titre', () => {
    const ref = (asin: string, title: string) => ({ asin, title, sequence: '1' });
    const series = authorSeries('Maëlle Kerbrat', [
      audibleItem('B01', 'La Lanterne', { series: [ref('S1', 'Phare')], image: 'a.jpg' }),
      audibleItem('B02', 'La Tempête', { series: [ref('S1', 'Phare')], image: 'b.jpg' }),
      audibleItem('B03', 'Seul', {}),
      audibleItem('B04', 'Autre', { series: [ref('S2', 'Autre')], authors: 'Quelqu’un' }),
      audibleItem('S3', 'Abysses', { kind: 'series', authors: 'Maëlle Kerbrat, X' }),
    ]);
    expect(series).toEqual([
      { asin: 'S3', title: 'Abysses', image: null, books: 0 },
      { asin: 'S1', title: 'Phare', image: 'a.jpg', books: 2 },
    ]);
  });
});

describe('API depuis Chaptarr', () => {
  let env: Env;
  afterEach(async () => {
    vi.restoreAllMocks();
    await env.close();
  });

  const library = (): { books: Book[]; authors: BookAuthor[] } => ({
    books: [
      { id: 12, title: 'La Lanterne', authorName: 'Maëlle Kerbrat', asin: 'B0PHARE101' },
      { id: 13, title: 'La Lanterne', authorName: 'Maëlle Kerbrat', asin: null },
      { id: 14, title: 'Rien du tout', authorName: 'Maëlle Kerbrat', asin: 'B0INCONNU1' },
    ] as Book[],
    authors: [{ id: 5, name: 'Maëlle Kerbrat' }] as BookAuthor[],
  });

  async function chaptarrEnv(): Promise<Env> {
    const next = await audibleEnv();
    applyServicePatch(next.database.db, 'chaptarr', { url: 'http://chaptarr.test', apiKey: 'k' });
    vi.spyOn(next.app.cache.books, 'get').mockResolvedValue(library());
    const lanterne = product('B0PHARE101', 'La Lanterne', {
      series: [{ asin: SERIES, title: 'Les Chroniques du Phare', sequence: '1' }],
    });
    next.up.on('GET /fr/1.0/catalog/products/B0PHARE101', () => ({
      body: { product: lanterne },
    }));
    next.up.on('GET /fr/1.0/catalog/products', (call) => {
      if (call.query.get('asins') !== null) return { body: { products: next.tomes } };
      return {
        body: {
          products: [
            lanterne,
            product('B0AUTRE001', 'La Lanterne', { authors: [{ name: 'Autre' }] }),
            product(SERIES, 'Les Chroniques du Phare', { content_delivery_type: 'BookSeries' }),
          ],
        },
      };
    });
    return next;
  }

  it('livre par ASIN, par titre et auteur, ou introuvable ; état des suivis', async () => {
    env = await chaptarrEnv();
    await env.browser.post('/api/audible/add', { kind: 'series', asin: SERIES, market: 'fr' });
    const followId = audibleFollowsResponseSchema.parse(
      (await env.browser.get('/api/audible')).json(),
    ).follows[0]?.id;

    const byAsin = audibleBookMatchResponseSchema.parse(
      (await env.browser.get('/api/audible/chaptarr/livres/12?market=fr')).json(),
    );
    expect(byAsin).toMatchObject({ market: 'fr', byAsin: true });
    expect(byAsin.items.map((item) => [item.asin, item.followId])).toEqual([['B0PHARE101', null]]);
    expect(byAsin.items[0]?.series).toEqual([
      { asin: SERIES, title: 'Les Chroniques du Phare', sequence: '1', followId },
    ]);

    const byTitle = audibleBookMatchResponseSchema.parse(
      (await env.browser.get('/api/audible/chaptarr/livres/13?market=fr')).json(),
    );
    expect(byTitle.byAsin).toBe(false);
    expect(byTitle.items.map((item) => item.asin)).toEqual(['B0PHARE101']);
    const keywords = env.up
      .callsTo('GET /fr/1.0/catalog/products')
      .map((call) => call.query.get('keywords'));
    expect(keywords).toContain('La Lanterne Maëlle Kerbrat');

    // ASIN inconnu du marché : recherche par titre, sans résultat.
    const none = audibleBookMatchResponseSchema.parse(
      (await env.browser.get('/api/audible/chaptarr/livres/14?market=fr')).json(),
    );
    expect(none).toMatchObject({ byAsin: false, items: [] });
    expect((await env.browser.get('/api/audible/chaptarr/livres/99?market=fr')).statusCode).toBe(
      404,
    );
  });

  it('séries d’un auteur, marché par défaut du service', async () => {
    env = await chaptarrEnv();
    for (const market of ['us', 'fr']) {
      env.up.on(`GET /${market}/1.0/catalog/products`, () => ({
        body: {
          products: [
            product('B0PHARE101', 'La Lanterne', {
              series: [{ asin: SERIES, title: 'Les Chroniques du Phare', sequence: '1' }],
            }),
          ],
        },
      }));
    }
    const found = audibleAuthorMatchResponseSchema.parse(
      (await env.browser.get('/api/audible/chaptarr/auteurs/5')).json(),
    );
    expect(found).toEqual({
      market: 'us',
      items: [
        {
          asin: SERIES,
          title: 'Les Chroniques du Phare',
          image: 'B0PHARE101._SL500_.jpg',
          books: 1,
          followId: null,
        },
      ],
    });
    expect(env.up.callsTo('GET /us/1.0/catalog/products').at(-1)?.query.get('author')).toBe(
      'Maëlle Kerbrat',
    );
    expect((await env.browser.get('/api/audible/chaptarr/auteurs/6')).statusCode).toBe(404);
  });

  it('refusé sans droit sur Chaptarr, ou Chaptarr non configuré', async () => {
    env = await chaptarrEnv();
    const reader = await createUser(env.database, {
      email: 'r@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, reader, { audible: 'read' });
    const readerBrowser = new TestBrowser(() => env.app);
    await readerBrowser.login({ email: 'r@test', password: 'password-123' });
    expect((await readerBrowser.get('/api/audible/chaptarr/livres/12')).statusCode).toBe(403);
    grantPermissions(env.database, reader, { audible: 'read', chaptarr: 'read' });
    expect((await readerBrowser.get('/api/audible/chaptarr/livres/12')).statusCode).toBe(200);

    applyServicePatch(env.database.db, 'chaptarr', { url: '', apiKey: '' });
    const refused = await env.browser.get('/api/audible/chaptarr/auteurs/5');
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ code: 'SERVICE_NOT_CONFIGURED', service: 'chaptarr' });
  });
});
