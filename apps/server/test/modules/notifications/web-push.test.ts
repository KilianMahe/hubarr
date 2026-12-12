// SPDX-License-Identifier: AGPL-3.0-or-later
// Web push (lot 14.2) : chiffrement RFC 8291 relu par un « navigateur » de
// test, jeton VAPID vérifiable, abonnements par compte (types filtrés par les
// droits, appareil d'un autre compte invisible, limite), envoi par le bus
// d'événements (droits relus à chaque envoi, anti-répétition, historique),
// abonnement expiré supprimé, message de test.

import {
  NOTIFICATION_EVENTS,
  WEB_PUSH_DEVICE_LIMIT,
  notificationsResponseSchema,
  notificationTestResponseSchema,
  personalNotificationEvents,
  webPushResponseSchema,
  type WebPushPayload,
  type WebPushResponse,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import {
  createDecipheriv,
  createECDH,
  createPublicKey,
  hkdfSync,
  randomBytes,
  verify,
  type ECDH,
} from 'node:crypto';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { buildApp } from '../../../src/app';
import type { AppDatabase as Database } from '../../../src/db/client';
import { pushSubscription } from '../../../src/db/schema';
import { purgeInvalidDevices } from '../../../src/modules/notifications/web-push';
import {
  encryptWebPush,
  generateVapidKeys,
  sendWebPush,
  vapidJwt,
  webPushUrgency,
} from '../../../src/integrations/notify/webpush';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTestDatabase,
  createUser,
  grantPermissions,
} from '../../helpers';
import { EMAIL, PASSWORD, noDns } from '../movies/radarr-env';

const URL = '/api/profil/notifications';
/** Clé non compressée bien formée, mais hors de la courbe P-256 (#247). */
const OFF_CURVE = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString('base64url');
const PUSH = 'https://push.example.test';
const USER_EMAIL = 'user@example.com';

/** Navigateur de test : sa paire de clés P-256 et son secret d'authentification. */
interface FakeBrowserKeys {
  ecdh: ECDH;
  auth: Buffer;
  endpoint: string;
}

function browserKeys(path: string): FakeBrowserKeys {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return { ecdh, auth: randomBytes(16), endpoint: `${PUSH}${path}` };
}

function subscription(keys: FakeBrowserKeys, events: string[] = [...NOTIFICATION_EVENTS]) {
  return {
    endpoint: keys.endpoint,
    keys: {
      p256dh: keys.ecdh.getPublicKey().toString('base64url'),
      auth: keys.auth.toString('base64url'),
    },
    label: 'Firefox · Linux',
    events,
  };
}

/** Déchiffrement côté navigateur (RFC 8291 §3.4, RFC 8188 §2). */
function decrypt(body: Buffer, keys: FakeBrowserKeys): string {
  const salt = body.subarray(0, 16);
  const recordSize = body.readUInt32BE(16);
  const idLength = body.readUInt8(20);
  const serverKey = body.subarray(21, 21 + idLength);
  const record = body.subarray(21 + idLength);
  expect(recordSize).toBeGreaterThanOrEqual(record.length);
  const shared = keys.ecdh.computeSecret(serverKey);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), keys.ecdh.getPublicKey(), serverKey]);
  const ikm = Buffer.from(hkdfSync('sha256', shared, keys.auth, info, 32));
  const cek = Buffer.from(
    hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16),
  );
  const nonce = Buffer.from(
    hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12),
  );
  const decipher = createDecipheriv('aes-128-gcm', cek, nonce);
  decipher.setAuthTag(record.subarray(record.length - 16));
  const plain = Buffer.concat([
    decipher.update(record.subarray(0, record.length - 16)),
    decipher.final(),
  ]);
  // Dernier enregistrement : délimiteur 0x02.
  expect(plain.at(-1)).toBe(2);
  return plain.subarray(0, -1).toString('utf8');
}

function verifyJwt(jwt: string, publicKey: string): Record<string, unknown> {
  const [header, claims, signature] = jwt.split('.');
  const point = Buffer.from(publicKey, 'base64url');
  const key = createPublicKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: point.subarray(1, 33).toString('base64url'),
      y: point.subarray(33, 65).toString('base64url'),
    },
  });
  expect(
    verify(
      'sha256',
      Buffer.from(`${header ?? ''}.${claims ?? ''}`),
      { key, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature ?? '', 'base64url'),
    ),
  ).toBe(true);
  expect(JSON.parse(Buffer.from(header ?? '', 'base64url').toString())).toEqual({
    typ: 'JWT',
    alg: 'ES256',
  });
  return JSON.parse(Buffer.from(claims ?? '', 'base64url').toString()) as Record<string, unknown>;
}

describe('chiffrement et VAPID', () => {
  it('chiffre un message que le navigateur relit', () => {
    const keys = browserKeys('/a');
    const body = encryptWebPush(Buffer.from('Bonjour ✓'), {
      p256dh: keys.ecdh.getPublicKey().toString('base64url'),
      auth: keys.auth.toString('base64url'),
    });
    expect(body.readUInt32BE(16)).toBe(4096);
    expect(body.readUInt8(20)).toBe(65);
    expect(decrypt(body, keys)).toBe('Bonjour ✓');
  });

  it('signe un jeton ES256 pour l’origine du service de push', () => {
    const vapid = generateVapidKeys();
    expect(vapid.publicKey).toMatch(/^[A-Za-z0-9_-]{87}$/);
    const claims = verifyJwt(
      vapidJwt(`${PUSH}/send/x?y=1`, 'mailto:admin@example.com', vapid, 1000),
      vapid.publicKey,
    );
    expect(claims).toEqual({ aud: PUSH, exp: 1000 + 12 * 3600, sub: 'mailto:admin@example.com' });
  });

  it('urgence selon la priorité', () => {
    expect([1, 2, 3, 4, 5].map((p) => webPushUrgency(p as 1))).toEqual([
      'very-low',
      'low',
      'normal',
      'high',
      'high',
    ]);
  });

  it('refuse une adresse de push en HTTP', async () => {
    const keys = browserKeys('/a');
    const result = await sendWebPush(
      { ...subscription(keys).keys, endpoint: 'http://push.example.test/a' },
      { title: 't', body: 'b', path: '/', tag: 't', event: 'test' },
      { vapid: generateVapidKeys(), subject: 'mailto:a@b.c', priority: 3 },
    );
    expect(result).toEqual({ ok: false, error: 'blocked', httpStatus: null });
  });

  it('refuse à l’envoi une adresse IP du réseau local (abonnement ancien)', async () => {
    const keys = browserKeys('/a');
    for (const endpoint of ['https://192.168.1.10/a', 'https://[::1]/a', 'https://100.64.0.1/a']) {
      const result = await sendWebPush(
        { ...subscription(keys).keys, endpoint },
        { title: 't', body: 'b', path: '/', tag: 't', event: 'test' },
        { vapid: generateVapidKeys(), subject: 'mailto:a@b.c', priority: 3 },
      );
      expect(result, endpoint).toEqual({ ok: false, error: 'blocked', httpStatus: null });
    }
  });
});

describe('types d’événements selon les droits', () => {
  it('admin : tous ; utilisateur : selon ses accès', () => {
    expect(personalNotificationEvents({ role: 'admin', permissions: {} })).toEqual([
      ...NOTIFICATION_EVENTS,
    ]);
    expect(personalNotificationEvents({ role: 'user', permissions: {} })).toEqual([]);
    expect(
      personalNotificationEvents({
        role: 'user',
        permissions: { qbittorrent: 'read', seerr: 'request', truenas: 'read' },
      }),
    ).toEqual(['download_stalled', 'truenas_alert', 'download_completed']);
    expect(personalNotificationEvents({ role: 'user', permissions: { seerr: 'write' } })).toEqual([
      'seerr_request',
    ]);
  });
});

interface Received {
  path: string;
  headers: Record<string, string>;
  body: Buffer;
}

let app: FastifyInstance;
let agent: MockAgent;
let database: Database;
let admin: TestBrowser;
let user: TestBrowser;
let userId: number;
let now: number;
let received: Received[];

function pushReplies(path: string, ...statuses: number[]): void {
  const pool = agent.get(PUSH);
  for (const status of statuses.length === 0 ? [201] : statuses) {
    pool.intercept({ path, method: 'POST' }).reply(status, (options) => {
      received.push({
        path,
        headers: options.headers as Record<string, string>,
        body: Buffer.from(options.body as Uint8Array),
      });
      return '';
    });
  }
}

beforeEach(async () => {
  now = Date.UTC(2026, 11, 1, 12);
  received = [];
  agent = new MockAgent();
  agent.disableNetConnect();
  database = await createTestDatabase();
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
  userId = await createUser(database, { email: USER_EMAIL, password: PASSWORD, role: 'user' });
  admin = new TestBrowser(() => app);
  user = new TestBrowser(() => app);
  expect((await admin.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  expect((await user.login({ email: USER_EMAIL, password: PASSWORD })).statusCode).toBe(200);
});

afterEach(async () => {
  await app.close();
  await agent.close();
});

async function state(browser: TestBrowser): Promise<WebPushResponse> {
  const response = await browser.get(URL);
  expect(response.statusCode, response.body).toBe(200);
  return webPushResponseSchema.parse(response.json());
}

async function subscribe(browser: TestBrowser, body: object): Promise<WebPushResponse> {
  const response = await browser.post(`${URL}/subscribe`, body);
  expect(response.statusCode, response.body).toBe(200);
  return webPushResponseSchema.parse(response.json());
}

describe('abonnements', () => {
  it('clé VAPID stable, types permis selon le compte', async () => {
    const first = await state(admin);
    expect(first.publicKey).toMatch(/^[A-Za-z0-9_-]{87}$/);
    expect(first.events).toEqual([...NOTIFICATION_EVENTS]);
    expect(first.devices).toEqual([]);
    expect((await state(user)).publicKey).toBe(first.publicKey);
    expect((await state(user)).events).toEqual([]);
    grantPermissions(database, userId, { sabnzbd: 'read' });
    expect((await state(user)).events).toEqual(['download_stalled', 'download_completed']);
  });

  it('ne garde que les types permis ; un appareil n’est visible que de son compte', async () => {
    grantPermissions(database, userId, { qbittorrent: 'read' });
    const keys = browserKeys('/user');
    const data = await subscribe(user, subscription(keys));
    expect(data.devices).toEqual([
      expect.objectContaining({
        label: 'Firefox · Linux',
        endpoint: keys.endpoint,
        events: ['download_stalled', 'download_completed'],
        lastSuccessAt: null,
      }),
    ]);
    // Les clés du navigateur ne ressortent jamais.
    expect(JSON.stringify(data)).not.toContain(subscription(keys).keys.p256dh);
    const id = data.devices[0]?.id ?? 0;
    expect((await state(admin)).devices).toEqual([]);
    for (const action of ['edit', 'delete', 'test']) {
      const response = await admin.post(
        `${URL}/${id}/${action}`,
        action === 'edit' ? { events: [] } : undefined,
      );
      expect(response.statusCode).toBe(404);
    }
    const edited = await user.post(`${URL}/${id}/edit`, {
      events: ['service_down', 'download_stalled'],
    });
    expect(webPushResponseSchema.parse(edited.json()).devices[0]?.events).toEqual([
      'download_stalled',
    ]);
    // Sources d'import (#458) : enregistrées dédoublonnées, gardées si absentes.
    const sources = await user.post(`${URL}/${id}/edit`, {
      events: ['download_stalled'],
      importSources: ['radarr:films', 'radarr:films'],
    });
    expect(webPushResponseSchema.parse(sources.json()).devices[0]?.importSources).toEqual([
      'radarr:films',
    ]);
    const kept = await user.post(`${URL}/${id}/edit`, { events: [] });
    expect(webPushResponseSchema.parse(kept.json()).devices[0]?.importSources).toEqual([
      'radarr:films',
    ]);
  });

  it('refuse un abonnement invalide', async () => {
    const keys = browserKeys('/x');
    const body = subscription(keys);
    for (const invalid of [
      { ...body, endpoint: 'ftp://push.example.test/x' },
      { ...body, keys: { ...body.keys, p256dh: 'abc' } },
      { ...body, keys: { ...body.keys, auth: randomBytes(8).toString('base64url') } },
      { ...body, events: ['nope'] },
    ]) {
      expect((await admin.post(`${URL}/subscribe`, invalid)).statusCode).toBe(400);
    }
  });

  it('adresse du réseau local ou clé hors courbe refusées (PT-GRIS-02)', async () => {
    const body = subscription(browserKeys('/x'));
    const offCurve = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url');
    for (const invalid of [
      { ...body, endpoint: 'https://192.168.1.10/push' },
      { ...body, endpoint: 'https://10.0.0.2:8443/push' },
      { ...body, endpoint: 'https://127.0.0.1/push' },
      { ...body, endpoint: 'https://[::1]/push' },
      { ...body, endpoint: 'https://[fd12::1]/push' },
      { ...body, endpoint: 'https://localhost/push' },
      { ...body, endpoint: 'https://nas.localhost/push' },
      { ...body, endpoint: 'https://169.254.169.254/latest' },
      { ...body, endpoint: 'http://push.example.test/x' },
      { ...body, keys: { ...body.keys, p256dh: offCurve } },
    ]) {
      const response = await user.post(`${URL}/subscribe`, invalid);
      expect(response.statusCode, invalid.endpoint).toBe(400);
      expect(response.json()).toMatchObject({ message: 'profile.push.error.invalid_subscription' });
    }
    expect((await state(user)).devices).toEqual([]);
  });

  it('un navigateur réabonné change de compte ; au-delà de la limite, le plus ancien part', async () => {
    const keys = browserKeys('/shared');
    await subscribe(admin, subscription(keys));
    grantPermissions(database, userId, { seerr: 'write' });
    expect((await subscribe(user, subscription(keys))).devices).toHaveLength(1);
    expect((await state(admin)).devices).toEqual([]);

    for (let index = 0; index < WEB_PUSH_DEVICE_LIMIT; index++) {
      now += 1000;
      await subscribe(admin, subscription(browserKeys(`/d${String(index)}`)));
    }
    now += 1000;
    const data = await subscribe(admin, subscription(browserKeys('/last')));
    expect(data.devices).toHaveLength(WEB_PUSH_DEVICE_LIMIT);
    expect(data.devices.map((device) => device.endpoint)).not.toContain(`${PUSH}/d0`);
    expect(data.devices.at(-1)?.endpoint).toBe(`${PUSH}/last`);
  });

  it('déconnexion : l’appareil de ce navigateur est retiré du compte, pas celui d’un autre (#248)', async () => {
    await subscribe(admin, subscription(browserKeys('/admin')));
    await subscribe(user, subscription(browserKeys('/user'), []));
    // Adresse d'un appareil d'un autre compte : ignorée.
    expect(
      (await user.post('/api/auth/logout', { pushEndpoint: `${PUSH}/admin` })).statusCode,
    ).toBe(204);
    expect((await state(admin)).devices).toHaveLength(1);
    expect(
      (await admin.post('/api/auth/logout', { pushEndpoint: `${PUSH}/admin` })).statusCode,
    ).toBe(204);
    const rows = database.db.select().from(pushSubscription).all();
    expect(rows.map((row) => row.endpoint)).toEqual([`${PUSH}/user`]);
  });

  it('désabonnement', async () => {
    const data = await subscribe(admin, subscription(browserKeys('/a')));
    const response = await admin.post(`${URL}/${String(data.devices[0]?.id)}/delete`);
    expect(webPushResponseSchema.parse(response.json()).devices).toEqual([]);
  });
});

describe('envoi', () => {
  const payload = {
    key: 'radarr:films',
    values: { service: 'Films', minutes: 5 },
    path: '/monitoring',
  };

  it('chiffre le message pour chaque appareil, avec jeton VAPID, urgence et durée de vie', async () => {
    const keys = browserKeys('/admin');
    const { publicKey } = await subscribe(admin, subscription(keys));
    pushReplies('/admin');
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
    expect(received).toHaveLength(1);
    const [sent] = received;
    expect(sent?.headers).toMatchObject({
      'content-type': 'application/octet-stream',
      'content-encoding': 'aes128gcm',
      ttl: '86400',
      urgency: 'high',
    });
    const match = /^vapid t=([^,]+), k=(.+)$/.exec(sent?.headers.authorization ?? '');
    expect(match?.[2]).toBe(publicKey);
    // Sans adresse publique en HTTPS : contact = dépôt du code.
    expect(verifyJwt(match?.[1] ?? '', publicKey)).toMatchObject({
      aud: PUSH,
      sub: expect.stringMatching(/^https:\/\//) as unknown,
    });
    const message = JSON.parse(decrypt(sent?.body ?? Buffer.alloc(0), keys)) as WebPushPayload;
    expect(message).toEqual({
      title: expect.stringContaining('Films') as unknown,
      body: expect.stringContaining('5') as unknown,
      path: '/monitoring',
      tag: 'service_down:radarr:films',
      event: 'service_down',
    });
    // Historique : une ligne « Web push » ; dernière réception notée.
    const log = notificationsResponseSchema.parse(
      (await admin.get('/api/admin/settings/notifications')).json(),
    ).log;
    expect(log[0]).toMatchObject({
      event: 'service_down',
      channel: { name: 'Web push', type: 'webpush' },
      status: 'sent',
    });
    expect((await state(admin)).devices[0]?.lastSuccessAt).toBe(new Date(now).toISOString());
    // Répétition dans le délai : ignorée.
    expect(await app.notifications.emit('service_down', payload)).toBe('skipped');
  });

  it('respecte les types cochés et les droits du moment', async () => {
    grantPermissions(database, userId, { qbittorrent: 'read' });
    await subscribe(user, subscription(browserKeys('/user'), ['download_stalled']));
    await subscribe(admin, subscription(browserKeys('/admin'), ['service_down']));
    const stalled = { key: 'q:1', values: { name: 'x', minutes: 30, client: 'q' }, path: '/' };
    pushReplies('/user');
    expect(await app.notifications.emit('download_stalled', stalled)).toBe('sent');
    expect(received.map((item) => item.path)).toEqual(['/user']);
    // Droit retiré : plus rien, sans toucher à l'abonnement.
    grantPermissions(database, userId, {});
    expect(await app.notifications.emit('download_stalled', { ...stalled, key: 'q:2' })).toBe(
      'skipped',
    );
    expect(received).toHaveLength(1);
  });

  it('supprime un abonnement expiré (410) et le note dans l’historique', async () => {
    await subscribe(admin, subscription(browserKeys('/gone')));
    pushReplies('/gone', 410);
    expect(await app.notifications.emit('service_down', payload)).toBe('failed');
    expect((await state(admin)).devices).toEqual([]);
    const log = notificationsResponseSchema.parse(
      (await admin.get('/api/admin/settings/notifications')).json(),
    ).log;
    expect(log[0]).toMatchObject({ status: 'failed', error: 'expired', httpStatus: 410 });
  });

  it('abonnement à clé invalide en base : envoi consigné, autres appareils servis, appareil supprimé (#247)', async () => {
    await subscribe(admin, subscription(browserKeys('/ok')));
    await subscribe(admin, subscription(browserKeys('/bad')));
    // Abonnement enregistré avant le contrôle des clés (#236).
    database.db
      .update(pushSubscription)
      .set({ p256dh: OFF_CURVE })
      .where(eq(pushSubscription.endpoint, `${PUSH}/bad`))
      .run();
    pushReplies('/ok');
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
    expect(received.map((item) => item.path)).toEqual(['/ok']);
    expect((await state(admin)).devices.map((device) => device.label)).toHaveLength(1);
    const log = notificationsResponseSchema.parse(
      (await admin.get('/api/admin/settings/notifications')).json(),
    ).log;
    expect(log[0]).toMatchObject({ event: 'service_down', status: 'sent' });
    // Anti-répétition : l'envoi est bien consigné.
    expect(await app.notifications.emit('service_down', payload)).toBe('skipped');
  });

  it('test d’un appareil à clé invalide : échec « invalid », appareil supprimé (#247)', async () => {
    const data = await subscribe(admin, subscription(browserKeys('/bad'), []));
    database.db.update(pushSubscription).set({ p256dh: OFF_CURVE }).run();
    const response = await admin.post(`${URL}/${String(data.devices[0]?.id)}/test`);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: false, error: 'invalid', httpStatus: null });
    expect((await state(admin)).devices).toEqual([]);
  });

  it('purge des abonnements à clé invalide (#247)', async () => {
    await subscribe(admin, subscription(browserKeys('/ok')));
    await subscribe(admin, subscription(browserKeys('/bad')));
    database.db
      .update(pushSubscription)
      .set({ p256dh: OFF_CURVE })
      .where(eq(pushSubscription.endpoint, `${PUSH}/bad`))
      .run();
    expect(purgeInvalidDevices(database.db)).toBe(1);
    expect(purgeInvalidDevices(database.db)).toBe(0);
    expect((await state(admin)).devices).toHaveLength(1);
  });

  it('réessaie un échec passager', async () => {
    await subscribe(admin, subscription(browserKeys('/flaky')));
    pushReplies('/flaky', 503, 201);
    expect(await app.notifications.emit('service_down', payload)).toBe('sent');
    expect(received).toHaveLength(2);
  });

  it('message de test vers un appareil, sans historique', async () => {
    const keys = browserKeys('/test');
    const data = await subscribe(admin, subscription(keys, []));
    pushReplies('/test');
    const response = await admin.post(`${URL}/${String(data.devices[0]?.id)}/test`);
    expect(notificationTestResponseSchema.parse(response.json())).toEqual({
      ok: true,
      error: null,
      httpStatus: null,
    });
    expect(JSON.parse(decrypt(received[0]?.body ?? Buffer.alloc(0), keys))).toMatchObject({
      path: '/profil',
      event: 'test',
    });
    const log = notificationsResponseSchema.parse(
      (await admin.get('/api/admin/settings/notifications')).json(),
    ).log;
    expect(log).toEqual([]);
  });
});
