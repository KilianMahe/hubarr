// SPDX-License-Identifier: AGPL-3.0-or-later
// Web push du Profil (lot 14.2), en desktop et en mobile. Le navigateur de test
// n'a pas de service de push (page en HTTP, sans FCM) : `PushManager` est
// simulé avec une vraie clé P-256, et l'adresse de push pointe sur le faux
// service (`e2e/mocks`, `/webpush/:id`), que l'application joint en HTTP
// (`HUBARR_WEB_PUSH_ALLOW_HTTP`). On vérifie : activation, types cochés,
// message de test reçu (chiffré, avec jeton VAPID), puis désactivation.

import { expect, test } from '@playwright/test';
import { createECDH, randomBytes } from 'node:crypto';
import { ADMIN, MOCKS_URL } from './env';

interface FakePush {
  endpoint: string;
  p256dh: number[];
  auth: number[];
}

/**
 * Simule un navigateur compatible : contexte sûr, permission accordée,
 * `PushManager`. L'abonnement survit au rechargement, comme dans un vrai
 * navigateur (clé VAPID gardée dans `sessionStorage`).
 */
function fakePushManager(fake: FakePush): void {
  const storage = (
    globalThis as unknown as {
      sessionStorage: {
        getItem(key: string): string | null;
        setItem(key: string, value: string): void;
        removeItem(key: string): void;
      };
    }
  ).sessionStorage;
  const STORE = 'e2e-push-key';
  const make = (serverKey: number[]) => ({
    endpoint: fake.endpoint,
    options: { applicationServerKey: new Uint8Array(serverKey).buffer },
    getKey: (name: string) => new Uint8Array(name === 'p256dh' ? fake.p256dh : fake.auth).buffer,
    unsubscribe: () => {
      storage.removeItem(STORE);
      return Promise.resolve(true);
    },
  });
  Object.defineProperty(globalThis, 'isSecureContext', { value: true });
  const pushManager = {
    getSubscription: () => {
      const stored = storage.getItem(STORE);
      return Promise.resolve(stored === null ? null : make(JSON.parse(stored) as number[]));
    },
    subscribe: (options: { applicationServerKey: Uint8Array }) => {
      const serverKey = [...options.applicationServerKey];
      storage.setItem(STORE, JSON.stringify(serverKey));
      return Promise.resolve(make(serverKey));
    },
  };
  const registration = { pushManager };
  // Seule sa présence compte (`'PushManager' in window`).
  Object.defineProperty(globalThis, 'PushManager', { value: {} });
  Object.defineProperty(globalThis, 'Notification', {
    value: { permission: 'default', requestPermission: () => Promise.resolve('granted') },
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    value: {
      ready: Promise.resolve(registration),
      getRegistration: () => Promise.resolve(registration),
      register: () => Promise.resolve(registration),
    },
  });
}

test('profil : notifications web push sur cet appareil', async ({ page, request }, testInfo) => {
  const id = `e2e-${testInfo.project.name}`;
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  await page.addInitScript(fakePushManager, {
    endpoint: `${MOCKS_URL}/webpush/${id}`,
    p256dh: [...ecdh.getPublicKey()],
    auth: [...randomBytes(16)],
  });

  await page.goto('/profil');
  const card = page.getByTestId('profile-push');
  await expect(card.getByTestId('profile-push-off')).toBeVisible();
  await card.getByTestId('profile-push-enable').click();
  await expect(page.getByTestId('toast-region')).toContainText(
    'Notifications activées sur cet appareil.',
  );

  // Admin : tous les types proposés ; cochés par défaut, ceux des canaux.
  const device = card.getByTestId('profile-push-device');
  await expect(device).toBeVisible();
  const event = (name: string) =>
    device.locator(`[data-test="profile-push-event"][data-event="${name}"] input`);
  await expect(event('service_down')).toBeChecked();
  await expect(event('download_completed')).not.toBeChecked();
  await event('service_down').uncheck();
  await expect(event('service_down')).not.toBeChecked();
  await page.reload();
  await expect(event('service_down')).not.toBeChecked();

  // Message de test : reçu chiffré par le faux service de push.
  await card.getByTestId('profile-push-test').click();
  await expect(page.getByTestId('toast-region')).toContainText('Notification de test envoyée.');
  const inbox = (await (await request.get(`${MOCKS_URL}/webpush/__messages`)).json()) as {
    id: string;
    headers: Record<string, string>;
    size: number;
  }[];
  const received = inbox.filter((message) => message.id === id);
  expect(received).toHaveLength(1);
  expect(received[0]?.headers['content-encoding']).toBe('aes128gcm');
  expect(received[0]?.size).toBeGreaterThan(86);

  await card.getByTestId('profile-push-disable').click();
  await expect(card.getByTestId('profile-push-off')).toBeVisible();
  await expect(card.getByTestId('profile-push-enable')).toBeVisible();
});

test.describe('déconnexion', () => {
  // Session propre : la déconnexion ne doit pas fermer celle des autres tests.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('profil : la déconnexion retire l’appareil du compte et le désabonne', async ({
    page,
    isMobile,
  }, testInfo) => {
    const endpoint = `${MOCKS_URL}/webpush/e2e-logout-${testInfo.project.name}`;
    const ecdh = createECDH('prime256v1');
    ecdh.generateKeys();
    await page.addInitScript(fakePushManager, {
      endpoint,
      p256dh: [...ecdh.getPublicKey()],
      auth: [...randomBytes(16)],
    });
    const login = async () => {
      await page.goto('/login');
      await page.getByTestId('login-email').locator('input').fill(ADMIN.email);
      await page.getByTestId('login-password').locator('input').fill(ADMIN.password);
      await page.getByTestId('login-submit').click();
      await expect(page).not.toHaveURL(/\/login/);
    };
    const endpoints = async () =>
      (
        (await (await page.request.get('/api/profil/notifications')).json()) as {
          devices: { endpoint: string }[];
        }
      ).devices.map((device) => device.endpoint);

    await login();
    await page.goto('/profil');
    const card = page.getByTestId('profile-push');
    await card.getByTestId('profile-push-enable').click();
    await expect(card.getByTestId('profile-push-device')).toBeVisible();
    expect(await endpoints()).toContain(endpoint);

    await page.getByTestId(isMobile ? 'mobile-nav-more' : 'drawer-profile').click();
    await page.getByTestId('drawer-logout').click();
    await expect(page).toHaveURL(/\/login/);

    await login();
    expect(await endpoints()).not.toContain(endpoint);
    await page.goto('/profil');
    await expect(card.getByTestId('profile-push-off')).toBeVisible();
  });
});
