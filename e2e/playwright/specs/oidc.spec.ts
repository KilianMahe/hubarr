// SPDX-License-Identifier: AGPL-3.0-or-later
// Authentification unique OpenID Connect (lot 40) : l'admin règle le faux
// fournisseur (`/oidc` des mocks) ; un compte inconnu se connecte, attend la
// validation, l'admin le valide avec des droits, puis il arrive sur
// l'accueil ; un refus du fournisseur est expliqué. L'adresse vérifiée d'un
// compte avec mot de passe ne le relie pas d'office : la personne relie son
// compte depuis son profil, puis se connecte par le fournisseur (#237). Un compte par projet
// (desktop, mobile) : la base est commune aux deux. La connexion est
// désactivée à la fin, pour ne pas changer l'écran de connexion des autres tests.

import {
  expect,
  test,
  type Browser,
  type BrowserContextOptions,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { MOCKS_URL } from './env';

const CLIENT_ID = 'hubarr-e2e';
const CLIENT_SECRET = 'e2e-oidc-secret';
const PROVIDER = 'Pocket ID';

async function anonymousPage(browser: Browser, info: TestInfo) {
  const { baseURL, locale, viewport, isMobile, hasTouch } = info.project.use;
  const settings = { baseURL, locale, viewport, isMobile, hasTouch };
  const context = await browser.newContext({
    ...(Object.fromEntries(
      Object.entries(settings).filter(([, value]) => value !== undefined),
    ) as BrowserContextOptions),
    storageState: { cookies: [], origins: [] },
  });
  return { context, page: await context.newPage() };
}

async function setEnabled(page: Page, enabled: boolean) {
  await page.goto('/admin/settings/users');
  const card = page.getByTestId('users-oidc');
  await expect(card.getByTestId('users-oidc-redirect-uri').locator('input')).toHaveValue(
    /\/api\/auth\/oidc\/callback$/,
  );
  await card.getByTestId('users-oidc-provider').locator('input').fill(PROVIDER);
  await card.getByTestId('users-oidc-issuer').locator('input').fill(`${MOCKS_URL}/oidc`);
  await card.getByTestId('users-oidc-client-id').locator('input').fill(CLIENT_ID);
  await card.getByTestId('users-oidc-client-secret').locator('input').fill(CLIENT_SECRET);
  const toggle = card.getByTestId('users-oidc-enabled').locator('input');
  if ((await toggle.isChecked()) !== enabled) await toggle.click();
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/admin/users/oidc/settings') &&
      response.request().method() === 'POST',
  );
  await card.getByTestId('users-oidc-save').click();
  expect((await saved).status()).toBe(200);
  return card;
}

test('authentification unique : demande, validation puis connexion', async ({
  page,
  browser,
  request,
}, info) => {
  const sub = `oidc-frank-${info.project.name}`;
  const email = `frank-${info.project.name}@oidc.test`;
  await request.post(`${MOCKS_URL}/oidc/__reset`);
  await request.post(`${MOCKS_URL}/oidc/__login-as`, {
    data: { sub, name: 'Frank', email, email_verified: true },
  });

  try {
    await setEnabled(page, true);

    // Première connexion : compte inconnu, en attente de validation.
    const frank = await anonymousPage(browser, info);
    await frank.page.goto('/login');
    await frank.page.getByTestId('login-oidc').click();
    await expect(frank.page.getByTestId('login-oidc-pending')).toContainText(
      'un administrateur doit valider votre compte',
    );
    await expect(frank.page).toHaveURL(/\/login$/);

    // L'admin valide la demande avec un droit de lecture.
    await page.goto('/admin/settings/users');
    const row = page.locator('[data-test^="oidc-request-"]', { hasText: email });
    await expect(row).toContainText('Frank');
    await row.locator('[data-test^="oidc-approve-"]').click();
    const dialog = page.getByTestId('oidc-approve-dialog');
    await expect(dialog).toContainText(PROVIDER);
    await dialog.getByTestId('oidc-approve-submit').click();
    await expect(dialog).toBeHidden();
    await expect(row).toHaveCount(0);
    const account = page.locator('[data-test^="user-row-"]', { hasText: email });
    await expect(account).toContainText(PROVIDER);
    await expect(account).toContainText(`Connexion avec ${PROVIDER} uniquement`);

    // Seconde connexion : session ouverte, accueil.
    await frank.page.getByTestId('login-oidc').click();
    await expect(frank.page).not.toHaveURL(/\/login/, { timeout: 15_000 });
    const bootstrap = (await (await frank.page.request.get('/api/bootstrap')).json()) as {
      user: { email: string } | null;
    };
    expect(bootstrap.user?.email).toBe(email);
    await frank.context.close();

    // Refus chez le fournisseur : message explicite.
    await request.post(`${MOCKS_URL}/oidc/__deny`);
    const denied = await anonymousPage(browser, info);
    await denied.page.goto('/login');
    await denied.page.getByTestId('login-oidc').click();
    await expect(denied.page.getByTestId('login-oidc-error')).toContainText('refusée ou annulée');
    await denied.context.close();
  } finally {
    await setEnabled(page, false);
    await request.post(`${MOCKS_URL}/oidc/__reset`);
  }
});

test('authentification unique : compte avec mot de passe relié depuis le profil (PT-GRIS-03)', async ({
  page,
  browser,
  request,
}, info) => {
  const email = `grace-${info.project.name}@hubarr.test`;
  const password = 'grace-e2e-123';
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const created = await page.request.post('/api/admin/users/create', {
    headers: { 'x-csrf-token': token },
    data: { email, displayName: 'Grace', password },
  });
  expect(created.status()).toBe(200);
  await request.post(`${MOCKS_URL}/oidc/__reset`);
  await request.post(`${MOCKS_URL}/oidc/__login-as`, {
    data: { sub: `oidc-grace-${info.project.name}`, name: 'Grace', email, email_verified: true },
  });

  try {
    await setEnabled(page, true);

    // Même adresse vérifiée qu'un compte avec mot de passe : pas de liaison d'office.
    const stranger = await anonymousPage(browser, info);
    await stranger.page.goto('/login');
    await stranger.page.getByTestId('login-oidc').click();
    await expect(stranger.page.getByTestId('login-oidc-error')).toContainText(
      'reliez votre compte depuis votre profil',
    );

    // Grace, connectée par mot de passe, relie son compte depuis son profil.
    const grace = await anonymousPage(browser, info);
    await grace.page.goto('/login');
    await grace.page.getByTestId('login-email').locator('input').fill(email);
    await grace.page.getByTestId('login-password').locator('input').fill(password);
    await grace.page.getByTestId('login-submit').click();
    await expect(grace.page).not.toHaveURL(/\/login$/);
    await grace.page.goto('/profil');
    const card = grace.page.getByTestId('profile-oidc');
    await expect(card).toContainText(PROVIDER);
    await expect(card.getByTestId('profile-oidc-linked')).toHaveCount(0);
    await card.getByTestId('profile-oidc-link').click();
    await expect(grace.page).toHaveURL(/\/profil$/, { timeout: 15_000 });
    await expect(grace.page.getByTestId('profile-oidc-linked')).toContainText(
      `Compte relié à ${PROVIDER}`,
    );
    await grace.context.close();

    // Connexion par le fournisseur : le compte relié.
    await stranger.page.getByTestId('login-oidc').click();
    await expect(stranger.page).not.toHaveURL(/\/login/, { timeout: 15_000 });
    const bootstrap = (await (await stranger.page.request.get('/api/bootstrap')).json()) as {
      user: { email: string } | null;
    };
    expect(bootstrap.user?.email).toBe(email);
    await stranger.context.close();
  } finally {
    await setEnabled(page, false);
    await request.post(`${MOCKS_URL}/oidc/__reset`);
  }
});
