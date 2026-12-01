// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Plex (lot 7) : l'admin active la connexion avec Plex et importe
// Carol depuis le faux plex.tv ; Carol se connecte avec Plex (fenêtre de
// Plex, sondage du PIN) et arrive sur l'accueil ; Erin, non importée, est
// refusée avec un message explicite. La base est commune aux deux projets :
// l'import est idempotent (mise à jour au second passage).

import {
  expect,
  test,
  type Browser,
  type BrowserContextOptions,
  type TestInfo,
} from '@playwright/test';
import { MOCKS_URL } from './env';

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

test('comptes Plex : import puis connexion avec Plex', async ({ page, browser, request }, info) => {
  await request.post(`${MOCKS_URL}/plextv/__reset`);
  await page.goto('/admin/settings/users');
  const plex = page.getByTestId('users-plex');
  await expect(plex).toBeVisible();
  const toggle = plex.getByTestId('users-plex-login').locator('input');
  if (!(await toggle.isChecked())) {
    await toggle.check();
    await expect(toggle).toBeChecked();
  }

  await plex.getByTestId('users-plex-import').click();
  const dialog = page.getByTestId('plex-import-dialog');
  await expect(dialog.getByTestId('plex-candidate-101')).toContainText('Carol');
  await expect(dialog.getByTestId('plex-candidate-102')).toBeVisible();
  // Erin n'a pas accès au serveur : absente de la liste.
  await expect(dialog.getByTestId('plex-candidate-103')).toHaveCount(0);
  await dialog.getByTestId('plex-candidate-101').locator('input').check();
  await expect(dialog.getByTestId('plex-import-count')).toContainText('1');
  await dialog.getByTestId('plex-import-submit').click();
  await expect(dialog).toBeHidden();
  const row = page.locator('[data-test^="user-row-"]', { hasText: 'carol@plex.test' });
  await expect(row).toContainText('Plex · carol');
  await expect(row).toContainText('Connexion avec Plex uniquement');

  // Carol se connecte avec Plex.
  const carol = await anonymousPage(browser, info);
  await carol.page.goto('/login');
  const popupPromise = carol.page.waitForEvent('popup');
  await carol.page.getByTestId('login-plex').click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(/\/plextv\/auth#\?/);
  await expect(carol.page).not.toHaveURL(/\/login$/, { timeout: 15_000 });
  const bootstrap = (await (await carol.page.request.get('/api/bootstrap')).json()) as {
    user: { email: string } | null;
  };
  expect(bootstrap.user?.email).toBe('carol@plex.test');
  // Compte Plex : pas de changement de mot de passe dans le profil.
  await carol.page.goto('/profil');
  await expect(carol.page.getByTestId('profile-password-plex')).toBeVisible();
  await expect(carol.page.getByTestId('profile-current-password')).toHaveCount(0);
  await carol.context.close();

  // Erin n'a pas été importée : refus explicite.
  await request.post(`${MOCKS_URL}/plextv/__login-as`, { data: { id: 103 } });
  const erin = await anonymousPage(browser, info);
  await erin.page.goto('/login');
  const erinPopup = erin.page.waitForEvent('popup');
  await erin.page.getByTestId('login-plex').click();
  await erinPopup;
  await expect(erin.page.getByTestId('login-plex-error')).toContainText(
    "Ce compte Plex n'a pas accès à Hubarr",
  );
  await expect(erin.page).toHaveURL(/\/login$/);
  await erin.context.close();
  await request.post(`${MOCKS_URL}/plextv/__reset`);
});

// Lot 7.4 : l'admin se connecte à Plex depuis la carte du service ; seul le
// serveur qu'il possède est proposé, l'adresse locale d'abord. Le choix remplit
// l'URL et le jeton et lance le test ; rien n'est enregistré sans « Enregistrer ».
test('service Plex : configuration par le compte Plex', async ({ page, request }) => {
  await request.post(`${MOCKS_URL}/plextv/__login-as`, { data: { id: 1 } });
  await page.goto('/admin/settings/services');
  const card = page.locator('[data-service-card="plex"]');
  await card.waitFor();
  const connect = card.getByTestId('plex-setup-connect');
  if (!(await connect.isVisible())) await card.locator('.v-expansion-panel-title').click();

  const popupPromise = page.waitForEvent('popup');
  await connect.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(/\/plextv\/auth#\?/);

  await expect(card.getByTestId('plex-setup-server')).toContainText('Plex E2E');
  await expect(card.getByTestId('plex-setup-shared')).toContainText('1 serveur partagé');
  await expect(card.getByTestId('plex-setup-uri-local').locator('input')).toBeChecked();
  await card.getByTestId('plex-setup-uri-relay').locator('input').check();
  await expect(card.getByTestId('plex-setup-relay')).toBeVisible();
  await card.getByTestId('plex-setup-uri-local').locator('input').check();
  await expect(card.getByTestId('plex-setup-relay')).toHaveCount(0);
  await card.getByTestId('plex-setup-use').click();

  await expect(card.locator('input[name="plex-url"]')).toHaveValue(`${MOCKS_URL}/plex`);
  await expect(card.getByTestId('plex-setup-filled')).toBeVisible();
  await expect(card.getByTestId('test-result')).toContainText('Connecté');
  await request.post(`${MOCKS_URL}/plextv/__reset`);
});
