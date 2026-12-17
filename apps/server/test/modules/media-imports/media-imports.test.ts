// SPDX-License-Identifier: AGPL-3.0-or-later
// Notifications d'import (#458) : lecture de l'historique des *arr (imports,
// mises à niveau), repère par source (premier passage sans envoi, redémarrage
// sans rafale), regroupement (épisodes d'un téléchargement, pistes d'un
// album), messages traduits, destinataires (sources cochées, éléments suivis,
// droits par instance), API des suivis et nettoyage quotidien.

import {
  importFollowStateSchema,
  importFollowsResponseSchema,
  notificationsResponseSchema,
  type NotificationEvent,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mediaFollow, pushSubscription, users } from '../../../src/db/schema';
import { translator } from '../../../src/i18n/translator';
import { discordPayload } from '../../../src/integrations/notify/discord';
import { webhookPayload } from '../../../src/integrations/notify/webhook';
import { deleteInstance } from '../../../src/modules/instances/instances';
import {
  IMPORT_CATCHUP_MS,
  diffRecords,
  groupRecords,
  lidarrRecords,
  publicCover,
  radarrRecords,
  sonarrRecords,
  type ImportRecord,
} from '../../../src/modules/media-imports/detect';
import { createChannel } from '../../../src/modules/notifications/channels';
import type { NotificationPayload } from '../../../src/modules/notifications/notifier';
import { getSetting, SETTING_KEYS } from '../../../src/modules/settings/settings';
import { TestBrowser, createUser, grantPermissions } from '../../helpers';
import { NOW, mediaEnv, type MediaEnv } from '../media-env';
import { EMAIL } from '../movies/radarr-env';

const MINUTE = 60_000;
const iso = (ms: number) => new Date(ms).toISOString();
const TMDB_POSTER = 'https://image.tmdb.org/t/p/original/dune.jpg';

const SONARR_SOURCE = (slug: string) =>
  ({ id: `sonarr:${slug}`, service: 'sonarr', slug }) as const;

function episodeImport(
  id: number,
  episode: number,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id,
    seriesId: 4,
    episodeId: 100 + episode,
    eventType: 'downloadFolderImported',
    date: iso(NOW - 5 * MINUTE),
    downloadId: 'DL1',
    quality: { quality: { name: 'WEBDL-1080p' } },
    series: {
      title: 'Severance',
      images: [{ coverType: 'poster', remoteUrl: 'https://artworks.thetvdb.com/sev.jpg' }],
    },
    episode: { seasonNumber: 2, episodeNumber: episode },
    ...overrides,
  };
}

describe('lecture de l’historique', () => {
  it('Radarr : import et suppression pour mise à niveau ; autres événements ignorés', () => {
    const records = radarrRecords([
      {
        id: 1,
        movieId: 7,
        eventType: 'movieFileDeleted',
        data: { reason: 'Upgrade' },
        date: iso(NOW),
      },
      {
        id: 2,
        movieId: 7,
        eventType: 'downloadFolderImported',
        date: iso(NOW),
        movie: {
          title: 'Dune',
          year: 2021,
          images: [{ coverType: 'poster', remoteUrl: TMDB_POSTER }],
        },
      },
      { id: 3, movieId: 7, eventType: 'grabbed', date: iso(NOW) },
      {
        id: 4,
        movieId: 7,
        eventType: 'movieFileDeleted',
        data: { reason: 'Manual' },
        date: iso(NOW),
      },
      { id: 5, movieId: 0, eventType: 'downloadFolderImported', date: iso(NOW) },
    ]);
    expect(records.map((record) => [record.id, record.imported])).toEqual([
      [1, false],
      [2, true],
    ]);
    expect(records[1]).toMatchObject({ title: 'Dune', byline: '2021', image: TMDB_POSTER });
  });

  it('image : adresse publique HTTPS seulement, jamais celle du *arr', () => {
    expect(
      publicCover([{ coverType: 'poster', remoteUrl: 'http://radarr.lan/x.jpg' }], ['poster']),
    ).toBeNull();
    expect(
      publicCover(
        [
          { coverType: 'fanart', remoteUrl: 'https://img.test/f.jpg' },
          { coverType: 'poster', remoteUrl: 'https://img.test/p.jpg' },
        ],
        ['poster'],
      ),
    ).toBe('https://img.test/p.jpg');
  });
});

describe('repère', () => {
  const record = (id: number, at: number): ImportRecord => ({
    id,
    at,
    imported: true,
    groupId: 1,
    fileRef: 1,
    downloadId: null,
    title: 't',
    byline: null,
    image: null,
    quality: null,
    season: null,
    episode: null,
    artistId: null,
  });

  it('premier passage : point de départ, rien de nouveau', () => {
    const { fresh, next } = diffRecords(undefined, [record(1, 10), record(2, 20)]);
    expect(fresh).toEqual([]);
    expect(next).toEqual({ since: 20, ids: [2] });
  });

  it('événements après le repère, ou à la même date sans être vus ; une seule fois', () => {
    const items = [record(2, 20), record(3, 20), record(4, 30)];
    const { fresh, next } = diffRecords({ since: 20, ids: [2] }, items);
    expect(fresh.map((item) => item.id)).toEqual([3, 4]);
    expect(next).toEqual({ since: 30, ids: [4] });
    expect(diffRecords(next, items).fresh).toEqual([]);
  });
});

describe('regroupement', () => {
  const source = SONARR_SOURCE('series');

  it('épisodes d’un même téléchargement : une notification, saison commune', () => {
    const groups = groupRecords(
      source,
      sonarrRecords([episodeImport(1, 1), episodeImport(2, 2), episodeImport(3, 3)]),
      NOW,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      key: 'sonarr:series:series:4:DL1',
      kind: 'series',
      title: 'Severance',
      count: 3,
      season: 2,
      episode: null,
      upgrade: false,
      quality: 'WEBDL-1080p',
      image: 'https://artworks.thetvdb.com/sev.jpg',
      path: '/medias/series/series/4',
      targets: [{ kind: 'series', itemId: 4 }],
    });
  });

  it('épisode seul : code S02E05 ; mise à niveau signalée ; import trop ancien ignoré', () => {
    const groups = groupRecords(
      source,
      sonarrRecords([
        {
          id: 9,
          seriesId: 4,
          episodeId: 105,
          eventType: 'episodeFileDeleted',
          data: { reason: 'Upgrade' },
          date: iso(NOW - 5 * MINUTE),
        },
        episodeImport(10, 5, { downloadId: 'DL2' }),
        episodeImport(11, 6, { downloadId: 'OLD', date: iso(NOW - IMPORT_CATCHUP_MS - MINUTE) }),
      ]),
      NOW,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ episode: 'S02E05', count: 1, upgrade: true });
  });

  it('Lidarr : pistes regroupées par album ; l’artiste suivi déclenche aussi', () => {
    const track = (id: number, trackId: number) => ({
      id,
      albumId: 30,
      artistId: 3,
      trackId,
      eventType: 'trackFileImported' as const,
      date: iso(NOW - MINUTE),
      downloadId: 'ALB',
      album: { title: 'Kid A' },
      artist: { artistName: 'Radiohead' },
    });
    const groups = groupRecords(
      { id: 'lidarr:musique', service: 'lidarr', slug: 'musique' },
      lidarrRecords([track(1, 301), track(2, 302)]),
      NOW,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      kind: 'album',
      title: 'Kid A — Radiohead',
      count: 2,
      path: '/medias/musique/musique/albums/30',
      targets: [
        { kind: 'album', itemId: 30 },
        { kind: 'artist', itemId: 3 },
      ],
    });
  });
});

describe('messages', () => {
  const values = (overrides: Record<string, string | number>) => ({
    kind: 'series',
    upgrade: 'no',
    title: 'Severance',
    count: 1,
    episode: 'S02E05',
    season: '2',
    quality: 'WEBDL-1080p',
    instance: 'Sonarr · Séries',
    ...overrides,
  });

  it('français : épisode seul, groupe d’une saison, film mis à niveau, album', async () => {
    const t = await translator('fr');
    const render = (overrides: Record<string, string | number>) => [
      t('notifications.ntfy.media_imported.title', values(overrides)),
      t('notifications.ntfy.media_imported.message', values(overrides)),
    ];
    expect(render({})).toEqual([
      'Nouvel épisode : Severance',
      'S02E05 · WEBDL-1080p · Sonarr · Séries',
    ]);
    expect(render({ count: 3, episode: 'none' })).toEqual([
      'Nouveaux épisodes : Severance',
      '3 épisodes, saison 2 · WEBDL-1080p · Sonarr · Séries',
    ]);
    expect(
      render({
        kind: 'movie',
        upgrade: 'yes',
        title: 'Dune (2021)',
        quality: 'none',
        instance: 'Radarr · Films',
      }),
    ).toEqual(['Film mis à niveau : Dune (2021)', 'Radarr · Films']);
    expect(
      render({ kind: 'album', title: 'Kid A — Radiohead', count: 10, instance: 'Lidarr' }),
    ).toEqual(['Nouvel album : Kid A — Radiohead', '10 pistes · WEBDL-1080p · Lidarr']);
  });

  it('anglais : plusieurs saisons', async () => {
    const t = await translator('en');
    expect(
      t(
        'notifications.ntfy.media_imported.message',
        values({ count: 4, episode: 'none', season: 'none' }),
      ),
    ).toBe('4 episodes · WEBDL-1080p · Sonarr · Séries');
  });

  it('image jointe par Discord (vignette) et le webhook', () => {
    const message = {
      id: 'x',
      event: 'media_imported' as const,
      title: 't',
      message: 'm',
      priority: 2 as const,
      severity: 'success' as const,
      tags: [],
      image: TMDB_POSTER,
      at: new Date(NOW),
    };
    expect(discordPayload(message)).toMatchObject({
      embeds: [{ thumbnail: { url: TMDB_POSTER } }],
    });
    expect(webhookPayload(message)).toMatchObject({ image: TMDB_POSTER });
    expect(webhookPayload({ ...message, image: undefined })).toMatchObject({ image: null });
  });
});

describe('suivis et sondeur', () => {
  let env: MediaEnv;
  afterEach(async () => {
    vi.restoreAllMocks();
    await env.close();
  });

  const adminId = (target: MediaEnv) =>
    target.database.db.select({ id: users.id }).from(users).where(eq(users.email, EMAIL)).get()
      ?.id ?? 0;

  function device(
    target: MediaEnv,
    userId: number,
    name: string,
    events: NotificationEvent[],
    importSources: string[],
  ): number {
    return target.database.db
      .insert(pushSubscription)
      .values({
        userId,
        endpoint: `https://push.example.test/${name}`,
        p256dh: 'p',
        auth: 'a',
        label: name,
        events,
        importSources,
      })
      .returning()
      .get().id;
  }

  function capture(target: MediaEnv) {
    const emitted: { event: NotificationEvent; payload: NotificationPayload }[] = [];
    vi.spyOn(target.app.notifications, 'emit').mockImplementation((event, payload) => {
      emitted.push({ event, payload });
      return Promise.resolve('sent');
    });
    return emitted;
  }

  it('API : suivre, état, liste, ne plus suivre ; droit de lecture exigé', async () => {
    env = await mediaEnv({
      role: 'user',
      permissions: ({ sonarr }) => ({ [`sonarr:${sonarr.slug}`]: 'read' }),
    });
    const slug = env.sonarr.slug;
    const ref = { kind: 'series', slug, itemId: 4 };
    const state = async () =>
      importFollowStateSchema.parse(
        (await env.browser.get(`/api/profil/suivis/etat?kind=series&slug=${slug}&itemId=4`)).json(),
      );
    expect(await state()).toEqual({ following: false, recipients: { devices: 0, channels: 0 } });

    const added = await env.browser.post('/api/profil/suivis/add', { ...ref, title: 'Severance' });
    expect(added.statusCode).toBe(200);
    expect(importFollowStateSchema.parse(added.json())).toEqual({
      following: true,
      recipients: { devices: 0, channels: 0 },
    });
    // Deuxième clic : pas de doublon.
    await env.browser.post('/api/profil/suivis/add', { ...ref, title: 'Severance' });
    const list = importFollowsResponseSchema.parse(
      (await env.browser.get('/api/profil/suivis')).json(),
    );
    expect(list.follows).toMatchObject([
      { kind: 'series', slug, itemId: 4, title: 'Severance', path: `/medias/${slug}/series/4` },
    ]);

    // Instance Radarr sans droit : refusée.
    const forbidden = await env.browser.post('/api/profil/suivis/add', {
      kind: 'movie',
      slug: env.radarr.slug,
      itemId: 1,
      title: 'Dune',
    });
    expect(forbidden.statusCode).toBe(403);
    // Instance inconnue (aucun droit) : refusée ; type inconnu : invalide.
    expect(
      (await env.browser.post('/api/profil/suivis/add', { ...ref, slug: 'nope', title: 'x' }))
        .statusCode,
    ).toBe(403);
    expect(
      (await env.browser.post('/api/profil/suivis/add', { ...ref, kind: 'tv', title: 'x' }))
        .statusCode,
    ).toBe(400);

    const removed = await env.browser.post('/api/profil/suivis/remove', ref);
    expect(importFollowStateSchema.parse(removed.json()).following).toBe(false);

    await env.browser.post('/api/profil/suivis/add', { ...ref, title: 'Severance' });
    const id = importFollowsResponseSchema.parse(
      (await env.browser.get('/api/profil/suivis')).json(),
    ).follows[0]?.id;
    const deleted = await env.browser.post(`/api/profil/suivis/${String(id)}/delete`);
    expect(importFollowsResponseSchema.parse(deleted.json()).follows).toEqual([]);
    expect((await env.browser.post(`/api/profil/suivis/${String(id)}/delete`)).statusCode).toBe(
      404,
    );

    const anonymous = new TestBrowser(() => env.app);
    expect((await anonymous.get('/api/profil/suivis')).statusCode).toBe(401);
  });

  it('état du suivi : destinataires réels, canaux pour un admin seulement (#504)', async () => {
    env = await mediaEnv();
    const db = env.database.db;
    const slug = env.sonarr.slug;
    const source = `sonarr:${slug}`;
    const reader = await createUser(env.database, {
      email: 'r@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, reader, { [source]: 'read' });
    const readerBrowser = new TestBrowser(() => env.app);
    await readerBrowser.login({ email: 'r@test', password: 'password-123' });
    const recipientsOf = async (browser: TestBrowser) =>
      importFollowStateSchema.parse(
        (await browser.get(`/api/profil/suivis/etat?kind=series&slug=${slug}&itemId=4`)).json(),
      ).recipients;

    expect(await recipientsOf(env.browser)).toEqual({ devices: 0, channels: 0 });
    // Canal désactivé ou sans l'événement : ignoré.
    createChannel(db, {
      name: 'off',
      config: { type: 'ntfy', topic: 'off' },
      events: { media_imported: { enabled: false } },
    });
    expect(await recipientsOf(env.browser)).toEqual({ devices: 0, channels: 0 });
    // Canal ntfy actif avec l'événement, sans source cochée : le suivi d'un admin suffit.
    createChannel(db, {
      name: 'ntfy',
      config: { type: 'ntfy', topic: 'hubarr' },
      events: { media_imported: { enabled: true } },
    });
    expect(await recipientsOf(env.browser)).toEqual({ devices: 0, channels: 1 });
    const added = await env.browser.post('/api/profil/suivis/add', {
      kind: 'series',
      slug,
      itemId: 4,
      title: 'Severance',
    });
    expect(importFollowStateSchema.parse(added.json()).recipients).toEqual({
      devices: 0,
      channels: 1,
    });

    // Compte non admin : jamais les canaux ; tous ses appareils, même sans l'événement coché.
    expect(await recipientsOf(readerBrowser)).toEqual({ devices: 0, channels: 0 });
    device(env, reader, 'reader', [], []);
    expect(await recipientsOf(readerBrowser)).toEqual({ devices: 1, channels: 0 });
    // Droit de lecture retiré : rien ne lui parviendrait (retrait toujours permis).
    grantPermissions(env.database, reader, {});
    const removed = await readerBrowser.post('/api/profil/suivis/remove', {
      kind: 'series',
      slug,
      itemId: 4,
    });
    expect(importFollowStateSchema.parse(removed.json()).recipients).toEqual({
      devices: 0,
      channels: 0,
    });
  });

  it('sources proposées aux canaux ; sources cochées enregistrées', async () => {
    env = await mediaEnv();
    const settings = notificationsResponseSchema.parse(
      (await env.browser.get('/api/admin/settings/notifications')).json(),
    );
    expect(settings.importSources.map((source) => source.id)).toEqual([
      `radarr:${env.radarr.slug}`,
      `radarr:${env.radarr4k.slug}`,
      `sonarr:${env.sonarr.slug}`,
    ]);
    expect(settings.importSources[0]?.label).toBe('Radarr · Films');
    const created = await env.browser.post('/api/admin/settings/notifications/channels/add', {
      name: 'Téléphone',
      config: { type: 'ntfy', topic: 'hubarr' },
      importSources: [`sonarr:${env.sonarr.slug}`, `sonarr:${env.sonarr.slug}`],
    });
    expect(created.statusCode).toBe(200);
    const channel = notificationsResponseSchema.parse(created.json()).channels[0];
    expect(channel?.importSources).toEqual([`sonarr:${env.sonarr.slug}`]);
  });

  it('sondeur : premier passage sans envoi, puis destinataires selon sources, suivis et droits', async () => {
    env = await mediaEnv();
    const db = env.database.db;
    const slug = env.sonarr.slug;
    const source = `sonarr:${slug}`;
    const admin = adminId(env);
    const reader = await createUser(env.database, {
      email: 'r@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, reader, { [source]: 'read' });
    const stranger = await createUser(env.database, {
      email: 's@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, stranger, { [`radarr:${env.radarr.slug}`]: 'read' });

    const byFollow = device(env, reader, 'reader', [], []);
    const bySource = device(env, admin, 'admin', ['media_imported'], [source]);
    device(env, admin, 'admin-other', ['media_imported'], [`radarr:${env.radarr.slug}`]);
    device(env, stranger, 'stranger', ['media_imported'], [source]);
    db.insert(mediaFollow)
      .values({ userId: reader, kind: 'series', source, slug, itemId: 4, title: 'Severance' })
      .run();
    db.insert(mediaFollow)
      .values({ userId: stranger, kind: 'series', source, slug, itemId: 4, title: 'Severance' })
      .run();
    const events = { media_imported: { enabled: true } };
    const withSource = createChannel(db, {
      name: 'A',
      config: { type: 'ntfy', topic: 'a' },
      events,
      importSources: [source],
    }).channel.id;
    createChannel(db, {
      name: 'B',
      config: { type: 'ntfy', topic: 'b' },
      events,
      importSources: [],
    });
    createChannel(db, { name: 'C', config: { type: 'ntfy', topic: 'c' }, importSources: [source] });

    for (const id of ['radarr', 'radarr4k'] as const) {
      env.up[id].on('GET /api/v3/history/since', { body: [] });
    }
    let history: Record<string, unknown>[] = [];
    env.up.sonarr.on('GET /api/v3/history/since', () => ({ body: history }));
    const emitted = capture(env);

    // Premier passage : la dernière heure, rien d'envoyé ; repère sur le dernier événement.
    history = [episodeImport(1, 1, { date: iso(NOW - 30 * MINUTE) })];
    await env.app.mediaImports.tick();
    expect(env.up.sonarr.callsTo('GET /api/v3/history/since')[0]?.query.get('date')).toBe(
      `${iso(NOW - 60 * MINUTE).slice(0, 19)}Z`,
    );
    expect(emitted).toEqual([]);
    expect(getSetting(db, SETTING_KEYS.mediaImportsSeen)).toMatchObject({
      [source]: { since: NOW - 30 * MINUTE, ids: [1] },
      // Sans événement : l'heure écoulée.
      [`radarr:${env.radarr.slug}`]: { since: NOW - 60 * MINUTE, ids: [] },
    });

    history = [episodeImport(2, 1), episodeImport(3, 2)];
    await env.app.mediaImports.tick();
    const call = env.up.sonarr.callsTo('GET /api/v3/history/since')[1];
    expect(call?.query.get('date')).toBe(`${iso(NOW - 30 * MINUTE).slice(0, 19)}Z`);
    expect(call?.query.get('includeSeries')).toBe('true');
    expect(call?.query.get('eventType')).toBeNull();
    expect(emitted).toHaveLength(1);
    const payload = emitted[0]?.payload;
    expect(emitted[0]?.event).toBe('media_imported');
    expect(payload).toMatchObject({
      key: `${source}:series:4:DL1`,
      path: `/medias/${slug}/series/4`,
      image: 'https://artworks.thetvdb.com/sev.jpg',
      values: {
        kind: 'series',
        count: 2,
        season: '2',
        episode: 'none',
        instance: 'Sonarr · Séries',
      },
    });
    // Canal A (source cochée) ; B (rien de coché, suivi d'un simple compte) et C
    // (événement décoché) exclus.
    expect(payload?.recipients?.channels.map((channel) => channel.id)).toEqual([withSource]);
    // Suivi du lecteur, source cochée de l'admin ; l'inconnu sans droit exclu.
    expect(payload?.recipients?.devices.map((item) => item.id).sort()).toEqual(
      [byFollow, bySource].sort(),
    );

    // Même historique au passage suivant : rien de nouveau.
    await env.app.mediaImports.tick();
    expect(emitted).toHaveLength(1);
  });

  it('suivi d’un admin : envoyé aussi par les canaux ; instance en panne : repère gardé', async () => {
    env = await mediaEnv();
    const db = env.database.db;
    const slug = env.sonarr.slug;
    const source = `sonarr:${slug}`;
    db.insert(mediaFollow)
      .values({ userId: adminId(env), kind: 'series', source, slug, itemId: 4, title: 'Severance' })
      .run();
    const channel = createChannel(db, {
      name: 'B',
      config: { type: 'ntfy', topic: 'b' },
      events: { media_imported: { enabled: true } },
    }).channel.id;
    for (const id of ['radarr', 'radarr4k'] as const) {
      env.up[id].on('GET /api/v3/history/since', { body: [] });
    }
    // Injoignable au premier passage : pas de repère, nouvel essai ensuite.
    env.up.sonarr.on('GET /api/v3/history/since', { status: 500, body: {} });
    const emitted = capture(env);
    await env.app.mediaImports.tick();
    expect(getSetting(db, SETTING_KEYS.mediaImportsSeen)).not.toHaveProperty(source);
    env.up.sonarr.on('GET /api/v3/history/since', { body: [] });
    await env.app.mediaImports.tick();
    // En panne ensuite : repère gardé.
    env.up.sonarr.on('GET /api/v3/history/since', { status: 500, body: {} });
    await env.app.mediaImports.tick();
    expect(getSetting(db, SETTING_KEYS.mediaImportsSeen)).toMatchObject({
      [source]: { since: NOW - 60 * MINUTE, ids: [] },
    });
    env.up.sonarr.on('GET /api/v3/history/since', { body: [episodeImport(1, 5)] });
    await env.app.mediaImports.tick();
    expect(emitted[0]?.payload.recipients?.channels.map((item) => item.id)).toEqual([channel]);
    expect(emitted[0]?.payload.values).toMatchObject({ episode: 'S02E05', count: 1 });
  });

  it('nettoyage : instance supprimée ou élément disparu ; instance injoignable gardée', async () => {
    env = await mediaEnv();
    const db = env.database.db;
    const userId = adminId(env);
    const follow = (source: string, slug: string, kind: string, itemId: number) =>
      db.insert(mediaFollow).values({ userId, kind, source, slug, itemId, title: 't' }).run();
    follow(`radarr:${env.radarr.slug}`, env.radarr.slug, 'movie', 1);
    follow(`radarr:${env.radarr.slug}`, env.radarr.slug, 'movie', 2);
    follow(`radarr:${env.radarr4k.slug}`, env.radarr4k.slug, 'movie', 3);
    follow(`sonarr:${env.sonarr.slug}`, env.sonarr.slug, 'series', 4);
    env.up.radarr.on('GET /api/v3/movie/1', { body: { id: 1 } });
    env.up.radarr.on('GET /api/v3/movie/2', { status: 404, body: {} });
    env.up.sonarr.on('GET /api/v3/series/4', { status: 500, body: {} });
    deleteInstance(db, env.radarr4k);

    expect(await env.app.mediaImports.cleanup()).toBe(2);
    expect(
      db
        .select({ itemId: mediaFollow.itemId })
        .from(mediaFollow)
        .all()
        .map((row) => row.itemId)
        .sort(),
    ).toEqual([1, 4]);
  });
});
