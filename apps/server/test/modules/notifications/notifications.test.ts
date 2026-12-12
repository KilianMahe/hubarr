// SPDX-License-Identifier: AGPL-3.0-or-later
// Notifications (lots 2 et 14) : canaux ntfy, Discord, Pushover et webhook,
// secrets jamais renvoyés (sauf le secret de signature, une fois), test d'envoi
// par canal, formats des canaux, signature HMAC vérifiable, filtre par type
// d'événement, anti-répétition par canal, isolation des pannes, nouvel essai,
// migration de l'ancienne configuration ntfy, historique et purge. Le refus des
// non-admins est couvert par `plugins/route-policies.test.ts`.

import {
  notificationChannelResponseSchema,
  notificationsResponseSchema,
  notificationTestResponseSchema,
  type NotificationChannelResponse,
  type NotificationsResponse,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase as Database } from '../../../src/db/client';
import { notificationLog } from '../../../src/db/schema';
import { findChannel } from '../../../src/modules/notifications/channels';
import { NOTIFICATION_RETENTION_MS } from '../../../src/modules/notifications/notifier';
import { getSetting, setSetting, SETTING_KEYS } from '../../../src/modules/settings/settings';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import { EMAIL, PASSWORD, noDns } from '../movies/radarr-env';

const URL = '/api/admin/settings/notifications';
const NTFY = 'https://ntfy.example.test';
const DISCORD = 'https://discord.example.test';
const DISCORD_PATH = '/api/webhooks/123/discord-secret-token';
const PUSHOVER = 'https://api.pushover.net';
const HOOK = 'https://hooks.example.test';
const TOKEN = 'tk_secret_value';
const APP_TOKEN = 'a'.repeat(30);
const USER_KEY = 'u'.repeat(30);
/** Titre du message de test (FR ou EN selon la langue de l'interface). */
const TEST_TITLE = expect.stringMatching(/^Hubarr ?: test$/) as unknown;

interface Published {
  origin: string;
  path: string;
  headers: Record<string, string>;
  raw: string;
  body: Record<string, unknown>;
}

let app: FastifyInstance;
let agent: MockAgent;
let browser: TestBrowser;
let database: Database;
let now: number;
let published: Published[];

/** Réponses successives d'un faux canal (200 par défaut). */
function replies(origin: string, path: string, ...statuses: (number | Error)[]): void {
  const pool = agent.get(origin);
  for (const status of statuses.length === 0 ? [200] : statuses) {
    const interceptor = pool.intercept({ path, method: 'POST' });
    if (status instanceof Error) {
      interceptor.replyWithError(status);
      continue;
    }
    interceptor.reply(status, (options) => {
      const raw = typeof options.body === 'string' ? options.body : '{}';
      published.push({
        origin,
        path,
        headers: options.headers as Record<string, string>,
        raw,
        body: JSON.parse(raw) as Record<string, unknown>,
      });
      return status === 400 ? { token: 'invalid', errors: ['application token is invalid'] } : {};
    });
  }
}
const ntfyReplies = (...statuses: (number | Error)[]) => {
  replies(NTFY, '/', ...statuses);
};

async function start(prepare?: (database: Database) => void): Promise<void> {
  now = Date.UTC(2026, 10, 29, 12);
  published = [];
  agent = new MockAgent();
  agent.disableNetConnect();
  database = await createTestDatabase();
  prepare?.(database);
  app = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    now: () => now,
    watchSyncIntervalMs: 0,
    notificationSleep: async () => undefined,
    ...noDns,
  });
  await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
  browser = new TestBrowser(() => app);
  expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
}

async function snapshot(): Promise<NotificationsResponse> {
  return notificationsResponseSchema.parse((await browser.get(URL)).json());
}

async function add(body: object): Promise<NotificationChannelResponse> {
  const response = await browser.post(`${URL}/channels/add`, body);
  expect(response.statusCode, response.body).toBe(200);
  return notificationChannelResponseSchema.parse(response.json());
}

async function edit(id: number, body: object): Promise<NotificationChannelResponse> {
  const response = await browser.post(`${URL}/channels/${id}/edit`, body);
  expect(response.statusCode, response.body).toBe(200);
  return notificationChannelResponseSchema.parse(response.json());
}

const channelOf = (data: NotificationsResponse, id: number) =>
  data.channels.find((channel) => channel.id === id);

async function setPublicUrl(): Promise<void> {
  const response = await browser.post(URL, { publicUrl: 'https://hubarr.example.test/hubarr/' });
  expect(response.statusCode).toBe(200);
}

const addNtfy = async () =>
  (
    await add({
      name: 'Téléphone',
      config: {
        type: 'ntfy',
        serverUrl: `${NTFY}/`,
        topic: 'hubarr-e2e',
        auth: 'token',
        token: TOKEN,
      },
    })
  ).channelId;
const addDiscord = async () =>
  (
    await add({
      name: 'Discord',
      config: { type: 'discord', webhookUrl: `${DISCORD}${DISCORD_PATH}` },
    })
  ).channelId;

async function test(id: number) {
  const response = await browser.post(`${URL}/channels/${id}/test`);
  expect(response.statusCode).toBe(200);
  return notificationTestResponseSchema.parse(response.json());
}

afterEach(async () => {
  await app.close();
  await agent.close();
});

describe('canaux', () => {
  beforeEach(() => start());

  it('aucun canal par défaut, historique vide', async () => {
    expect(await snapshot()).toMatchObject({
      publicUrl: '',
      digest: { day: 1, hour: 9 },
      channels: [],
      log: [],
    });
  });

  it('ntfy : garde le jeton sans jamais le renvoyer ; vide le conserve, `clear` l’efface', async () => {
    const id = await addNtfy();
    const data = await snapshot();
    expect(channelOf(data, id)).toMatchObject({
      type: 'ntfy',
      name: 'Téléphone',
      enabled: true,
      ready: true,
      config: { serverUrl: NTFY, topic: 'hubarr-e2e', auth: 'token', hasToken: true },
    });
    expect(channelOf(data, id)?.events.service_down).toEqual({ enabled: true, priority: 4 });
    expect(channelOf(data, id)?.events.download_completed.enabled).toBe(false);
    expect((await browser.get(URL)).body).not.toContain(TOKEN);

    const kept = await edit(id, { config: { type: 'ntfy', token: '' } });
    expect(channelOf(kept, id)?.config).toMatchObject({ hasToken: true });
    const cleared = await edit(id, { config: { type: 'ntfy', clear: ['token'] } });
    expect(channelOf(cleared, id)).toMatchObject({ ready: false, config: { hasToken: false } });
  });

  it('Discord et Pushover : secrets jamais renvoyés', async () => {
    await addDiscord();
    await add({
      name: 'Pushover',
      config: { type: 'pushover', appToken: APP_TOKEN, userKey: USER_KEY, device: 'pixel' },
    });
    const body = (await browser.get(URL)).body;
    expect(body).not.toContain('discord-secret-token');
    expect(body).not.toContain(APP_TOKEN);
    expect(body).not.toContain(USER_KEY);
    const data = await snapshot();
    expect(data.channels.map((channel) => channel.config)).toEqual([
      { type: 'discord', hasWebhookUrl: true },
      { type: 'pushover', hasAppToken: true, hasUserKey: true, device: 'pixel' },
    ]);
  });

  it('webhook : secret généré, montré à la création et à la régénération seulement', async () => {
    const created = await add({
      name: 'Domotique',
      config: { type: 'webhook', url: `${HOOK}/in` },
    });
    expect(created.secret).toMatch(/^whsec_[\w-]{43}$/);
    const secret = created.secret ?? '';
    expect(channelOf(created, created.channelId)).toMatchObject({
      ready: true,
      config: { type: 'webhook', url: `${HOOK}/in`, hasSecret: true },
    });
    expect((await browser.get(URL)).body).not.toContain(secret);
    expect((await edit(created.channelId, { name: 'Maison' })).secret).toBeNull();

    const response = await browser.post(`${URL}/channels/${created.channelId}/secret`);
    const renewed = notificationChannelResponseSchema.parse(response.json()).secret;
    expect(renewed).toMatch(/^whsec_/);
    expect(renewed).not.toBe(secret);
  });

  it('met à jour un événement sans toucher aux autres', async () => {
    const id = await addNtfy();
    const data = await edit(id, {
      events: { service_down: { priority: 5 }, seerr_request: { enabled: true } },
    });
    expect(channelOf(data, id)?.events.service_down).toEqual({ enabled: true, priority: 5 });
    expect(channelOf(data, id)?.events.seerr_request).toEqual({ enabled: true, priority: 3 });
    expect(channelOf(data, id)?.events.service_up).toEqual({ enabled: true, priority: 3 });
  });

  it('refuse une saisie invalide, un changement de type, un canal inconnu', async () => {
    const id = await addNtfy();
    const post = (path: string, body: object) => browser.post(`${URL}${path}`, body);
    expect(
      (
        await post('/channels/add', {
          name: 'x',
          config: { type: 'ntfy', topic: 'pas de espaces' },
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await post('/channels/add', {
          name: 'x',
          config: { type: 'ntfy', serverUrl: 'ftp://ntfy' },
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (await post('/channels/add', { name: 'x', config: { type: 'pushover', userKey: 'court' } }))
        .statusCode,
    ).toBe(400);
    expect(
      (await post('/channels/add', { name: '', config: { type: 'discord' } })).statusCode,
    ).toBe(400);
    expect(
      (await post(`/channels/${id}/edit`, { events: { inconnu: { enabled: true } } })).statusCode,
    ).toBe(400);
    const mismatch = await post(`/channels/${id}/edit`, { config: { type: 'discord' } });
    expect(mismatch.statusCode).toBe(400);
    expect(mismatch.body).toContain('admin.notifications.error_save.type_mismatch');
    expect((await post(`/channels/${id}/secret`, {})).statusCode).toBe(400);
    expect((await post('/channels/999/edit', { name: 'x' })).statusCode).toBe(404);
  });

  it('limite le nombre de canaux', async () => {
    for (let index = 0; index < 20; index++) {
      await add({ name: `c${index}`, config: { type: 'discord' } });
    }
    const response = await browser.post(`${URL}/channels/add`, {
      name: 'de trop',
      config: { type: 'discord' },
    });
    expect(response.statusCode).toBe(400);
    expect(response.body).toContain('admin.notifications.error_save.limit');
  });

  it('supprime un canal en gardant son historique', async () => {
    const id = await addNtfy();
    ntfyReplies();
    await test(id);
    const response = await browser.post(`${URL}/channels/${id}/delete`);
    expect(response.statusCode).toBe(200);
    const data = notificationsResponseSchema.parse(response.json());
    expect(data.channels).toEqual([]);
    expect(data.log).toEqual([
      expect.objectContaining({ event: 'test', channel: { name: 'Téléphone', type: 'ntfy' } }),
    ]);
  });
});

describe('envoi de test', () => {
  beforeEach(() => start());

  it('signale une configuration incomplète', async () => {
    const { channelId } = await add({ name: 'ntfy', config: { type: 'ntfy' } });
    expect(await test(channelId)).toEqual({
      ok: false,
      error: 'not_configured',
      httpStatus: null,
    });
  });

  it('ntfy : publie sur le topic avec le jeton, le lien public, et journalise', async () => {
    await setPublicUrl();
    const id = await addNtfy();
    ntfyReplies();
    expect((await test(id)).ok).toBe(true);
    expect(published).toHaveLength(1);
    const [sent] = published;
    expect(sent?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    expect(sent?.body).toMatchObject({
      topic: 'hubarr-e2e',
      priority: 3,
      click: 'https://hubarr.example.test/hubarr/admin/settings/notifications',
    });
    expect((await snapshot()).log).toEqual([
      expect.objectContaining({
        event: 'test',
        status: 'sent',
        error: null,
        channel: { name: 'Téléphone', type: 'ntfy' },
      }),
    ]);
  });

  it('traduit un refus et le garde dans l’historique, sans nouvel essai', async () => {
    const id = await addNtfy();
    ntfyReplies(401);
    expect(await test(id)).toEqual({ ok: false, error: 'unauthorized', httpStatus: 401 });
    expect((await snapshot()).log[0]).toMatchObject({
      status: 'failed',
      error: 'unauthorized',
      httpStatus: 401,
    });
    ntfyReplies(503);
    expect(await test(id)).toEqual({ ok: false, error: 'http', httpStatus: 503 });
    expect(published).toHaveLength(2);
  });

  it('refuse un serveur sur une adresse de lien local', async () => {
    const { channelId } = await add({
      name: 'ntfy',
      config: { type: 'ntfy', serverUrl: 'http://169.254.169.254', topic: 't' },
    });
    expect((await test(channelId)).error).toBe('blocked');
  });

  it('serveur injoignable : échec réseau', async () => {
    const id = await addNtfy();
    ntfyReplies(new Error('boom'));
    expect((await test(id)).error).toBe('network');
  });

  it('Discord : embed coloré selon la gravité, lien, aucune mention', async () => {
    await setPublicUrl();
    const id = await addDiscord();
    replies(DISCORD, DISCORD_PATH, 204);
    expect((await test(id)).ok).toBe(true);
    expect(published[0]?.body).toMatchObject({
      username: 'Hubarr',
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: TEST_TITLE,
          url: 'https://hubarr.example.test/hubarr/admin/settings/notifications',
          color: 0xb9c6ff,
          timestamp: new Date(now).toISOString(),
        },
      ],
    });
  });

  it('Pushover : jeton, clé, appareil ; clé refusée traduite', async () => {
    const { channelId } = await add({
      name: 'Pushover',
      config: { type: 'pushover', appToken: APP_TOKEN, userKey: USER_KEY, device: 'pixel' },
    });
    replies(PUSHOVER, '/1/messages.json', 200, 400);
    expect((await test(channelId)).ok).toBe(true);
    expect(published[0]?.body).toMatchObject({
      token: APP_TOKEN,
      user: USER_KEY,
      device: 'pixel',
      title: TEST_TITLE,
      priority: 0,
    });
    expect(await test(channelId)).toEqual({ ok: false, error: 'unauthorized', httpStatus: 400 });
  });

  it('webhook : corps versionné, signature HMAC-SHA256 vérifiable', async () => {
    const created = await add({
      name: 'Domotique',
      config: { type: 'webhook', url: `${HOOK}/in` },
    });
    replies(HOOK, '/in');
    expect((await test(created.channelId)).ok).toBe(true);
    const [sent] = published;
    expect(sent?.body).toMatchObject({
      version: 1,
      event: 'test',
      severity: 'info',
      priority: 3,
      title: TEST_TITLE,
      url: null,
      timestamp: new Date(now).toISOString(),
    });
    expect(sent?.body.id).toEqual(expect.any(String));
    const timestamp = sent?.headers['x-hubarr-timestamp'] ?? '';
    expect(timestamp).toBe(String(Math.floor(now / 1000)));
    expect(sent?.headers['x-hubarr-event']).toBe('test');
    // Vérification telle que la documentation la décrit.
    const expected = Buffer.from(
      `sha256=${createHmac('sha256', created.secret ?? '')
        .update(`${timestamp}.${sent?.raw ?? ''}`)
        .digest('hex')}`,
    );
    const received = Buffer.from(sent?.headers['x-hubarr-signature'] ?? '');
    expect(received.length).toBe(expected.length);
    expect(timingSafeEqual(received, expected)).toBe(true);
  });
});

describe('bus d’événements', () => {
  beforeEach(() => start());
  const payload = { key: 'radarr:films', values: { service: 'Films', minutes: 5 }, path: '/' };

  it('n’envoie rien sans canal, canal désactivé ou type décoché', async () => {
    expect(await app.notifications.emit('service_down', payload)).toBe('skipped');
    const id = await addNtfy();
    await edit(id, { events: { service_down: { enabled: false } } });
    expect(await app.notifications.emit('service_down', payload)).toBe('skipped');
    await edit(id, { enabled: false, events: { service_down: { enabled: true } } });
    expect(await app.notifications.emit('service_down', payload)).toBe('skipped');
    expect(published).toEqual([]);
  });

  it('envoie le texte traduit avec la priorité du canal, puis ignore les répétitions', async () => {
    await setPublicUrl();
    await addNtfy();
    ntfyReplies(200, 200);
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
    expect(published[0]?.body).toMatchObject({
      title: expect.stringContaining('Films') as unknown,
      message: expect.stringContaining('5') as unknown,
      priority: 4,
      tags: ['rotating_light'],
      click: 'https://hubarr.example.test/hubarr/',
    });
    // Même clé pendant le délai de répétition (6 h) : ignorée ; autre clé : envoyée.
    now += 60 * 60_000;
    expect(await app.notifications.emit('service_down', payload)).toBe('skipped');
    expect(await app.notifications.emit('service_down', { ...payload, key: 'sonarr:series' })).toBe(
      'sent',
    );
    expect(published).toHaveLength(2);
  });

  it('destinataires imposés par l’émetteur et image jointe (imports, #458)', async () => {
    const id = await addNtfy();
    ntfyReplies(200);
    // L'événement n'est pas coché sur le canal : seuls les destinataires imposés comptent.
    const channel = findChannel(database.db, id);
    expect(channel?.events.media_imported.enabled).toBe(false);
    const image = 'https://image.tmdb.org/t/p/original/dune.jpg';
    const values = {
      kind: 'movie',
      upgrade: 'no',
      title: 'Dune (2021)',
      count: 1,
      episode: 'none',
      season: 'none',
      quality: 'Bluray-1080p',
      instance: 'Radarr · Films',
    };
    expect(
      await app.notifications.emit('media_imported', {
        key: 'radarr:films:movie:1:DL',
        values,
        image,
        recipients: { channels: [], devices: [] },
      }),
    ).toBe('skipped');
    expect(
      await app.notifications.emit('media_imported', {
        key: 'radarr:films:movie:1:DL',
        values,
        image,
        recipients: { channels: channel === null ? [] : [channel], devices: [] },
      }),
    ).toBe('sent');
    expect(published[0]?.body).toMatchObject({
      title: 'New movie: Dune (2021)',
      message: 'Bluray-1080p · Radarr · Films',
      attach: image,
      tags: ['clapper'],
    });
  });

  it('anti-répétition par canal : un canal ajouté reçoit l’événement déjà envoyé ailleurs', async () => {
    await addNtfy();
    ntfyReplies();
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
    await addDiscord();
    replies(DISCORD, DISCORD_PATH, 204);
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
    expect(published.map((sent) => sent.origin)).toEqual([NTFY, DISCORD]);
  });

  it('pannes isolées : Discord en échec n’empêche pas ntfy', async () => {
    await addNtfy();
    await addDiscord();
    ntfyReplies();
    replies(DISCORD, DISCORD_PATH, 404);
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
    const { log } = await snapshot();
    expect(log.map((entry) => [entry.channel?.type, entry.status]).sort()).toEqual([
      ['discord', 'failed'],
      ['ntfy', 'sent'],
    ]);
  });

  it('réessaie un échec passager (deux fois au plus), pas un refus', async () => {
    const id = await addNtfy();
    ntfyReplies(500, new Error('boom'), 200);
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
    expect((await snapshot()).log).toEqual([expect.objectContaining({ status: 'sent' })]);

    ntfyReplies(429, 502, 503);
    expect(await app.notifications.emit('auto_action', { key: 'a' })).toBe('failed');
    expect((await snapshot()).log[0]).toMatchObject({ error: 'http', httpStatus: 503 });

    await edit(id, { events: { truenas_alert: { enabled: true } } });
    ntfyReplies(401);
    expect(await app.notifications.emit('truenas_alert', { key: 'pool' })).toBe('failed');
    // Échec : la clé n'est pas marquée envoyée, l'émission suivante repart.
    ntfyReplies(200);
    expect(await app.notifications.emit('truenas_alert', { key: 'pool' })).toBe('sent');
    expect(published).toHaveLength(7);
  });

  it('renvoie après le délai de répétition', async () => {
    await addNtfy();
    ntfyReplies(200, 200);
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
    now += 6 * 60 * 60_000 + 1;
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
  });

  it('deux émissions simultanées de la même clé n’en envoient qu’une', async () => {
    await addNtfy();
    ntfyReplies(200);
    const outcomes = await Promise.all([
      app.notifications.emit('download_stalled', { key: 'abc', values: { name: 'x' } }),
      app.notifications.emit('download_stalled', { key: 'abc', values: { name: 'x' } }),
    ]);
    expect(outcomes.sort()).toEqual(['sent', 'skipped']);
  });

  it('purge l’historique de plus de 30 jours', async () => {
    await addNtfy();
    ntfyReplies(200, 200);
    await app.notifications.emit('auto_action', { key: 'a' });
    now += NOTIFICATION_RETENTION_MS - 60_000;
    await app.notifications.emit('auto_action', { key: 'b' });
    now += 2 * 60_000;
    expect(app.notifications.purge()).toBe(1);
    expect(app.notifications.log()).toHaveLength(1);
  });
});

describe('migration de l’ancienne configuration ntfy', () => {
  const legacy = {
    enabled: true,
    serverUrl: NTFY,
    topic: 'hubarr-e2e',
    auth: 'token',
    token: TOKEN,
    user: '',
    password: '',
    publicUrl: 'https://hubarr.example.test',
    events: { service_down: { enabled: true, priority: 5 }, seerr_request: { enabled: true } },
  };

  it('devient le canal « ntfy », historique et anti-répétition compris', async () => {
    await start((db) => {
      setSetting(db.db, SETTING_KEYS.notifications, legacy);
      db.db
        .insert(notificationLog)
        .values({
          createdAt: new Date(Date.UTC(2026, 10, 29, 11)),
          event: 'service_down',
          dedupKey: 'service_down:radarr:films',
          title: 'Films injoignable',
          status: 'sent',
        })
        .run();
    });
    const data = await snapshot();
    expect(data.publicUrl).toBe('https://hubarr.example.test');
    expect(data.channels).toHaveLength(1);
    const [channel] = data.channels;
    expect(channel).toMatchObject({
      type: 'ntfy',
      name: 'ntfy',
      enabled: true,
      ready: true,
      config: { serverUrl: NTFY, topic: 'hubarr-e2e', auth: 'token', hasToken: true },
    });
    expect(channel?.events.service_down).toEqual({ enabled: true, priority: 5 });
    // Événement incomplet dans l'ancienne configuration : valeur par défaut.
    expect(channel?.events.seerr_request).toEqual({ enabled: false, priority: 3 });
    expect(data.log[0]?.channel).toEqual({ name: 'ntfy', type: 'ntfy' });
    expect(getSetting(database.db, SETTING_KEYS.notifications)).toEqual({
      version: 2,
      publicUrl: 'https://hubarr.example.test',
      digest: { day: 1, hour: 9 },
    });
    // Envoyé il y a une heure : toujours dans le délai de répétition.
    expect(await app.notifications.emit('service_down', { key: 'radarr:films', values: {} })).toBe(
      'skipped',
    );
  });

  it('configuration jamais remplie : aucun canal', async () => {
    await start((db) => {
      setSetting(db.db, SETTING_KEYS.notifications, { ...legacy, enabled: false, topic: '' });
    });
    expect((await snapshot()).channels).toEqual([]);
  });
});
