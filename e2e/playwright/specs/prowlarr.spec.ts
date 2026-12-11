// SPDX-License-Identifier: AGPL-3.0-or-later
// Parcours Prowlarr (P3c.5), en desktop et en mobile, contre le faux Prowlarr :
// page des indexeurs (tuiles, santé, bascule, test global), ajout d'un
// indexeur depuis le catalogue, recherche et grab, applications et profils,
// général, pages système. Compte en lecture seule : pas de recherche (#417).

import { expect, test } from '@playwright/test';
import { MOCKS_URL } from './env';
import { openServiceAdmin, settledBox, userPage } from './nav';

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/prowlarr/__reset`);
});

test('indexeurs : en-tête, santé, bascule et test global', async ({ page, isMobile }) => {
  await page.goto('/prowlarr');
  await expect(page.getByTestId('prowlarr-indexer-row')).toHaveCount(3);
  const subtitle = page.getByTestId('prowlarr-subtitle');
  await expect(subtitle).toContainText('3 indexeurs');
  await expect(subtitle).toContainText('2 actifs');
  await expect(page.getByTestId('prowlarr-health')).toContainText('Archives Lentes');
  await expect(page.locator('body')).not.toContainText('secret-mock');

  // Grand écran : bascule dans le menu ⋯ ; mobile : interrupteur de la carte.
  if (!isMobile) await page.getByTestId('prowlarr-indexer-more').first().click();
  await page.getByTestId('prowlarr-indexer-toggle').first().click();
  await expect(subtitle).toContainText('1 actif');

  if (isMobile) await page.getByTestId('prowlarr-page-more').click();
  await page.getByTestId('prowlarr-test-all').click();
  await expect(page.getByTestId('prowlarr-feedback')).toContainText('Délai dépassé');
});

test('fiche d’un indexeur : onglets à taille fixe, feuille du bas sur mobile', async ({ page }) => {
  await page.goto('/prowlarr');
  await page.getByTestId('prowlarr-indexer-name').first().click();
  const info = page.getByTestId('indexer-info');
  await expect(info.getByTestId('indexer-capability').first()).toBeVisible();
  const dialog = page.getByTestId('responsive-dialog').filter({ has: info });
  const before = await settledBox(dialog);
  for (const tab of ['categories', 'history', 'details']) {
    await page.getByTestId(`indexer-info-tab-${tab}`).click();
    await expect(page.getByTestId(`indexer-info-tab-${tab}`)).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect((await dialog.boundingBox())?.height).toBeCloseTo(before?.height ?? 0, 0);
  }
  await expect(page.getByTestId('indexer-info-edit')).toBeVisible();
});

test('ajout d’un indexeur depuis le catalogue, test puis ajout', async ({ page }) => {
  await page.goto('/prowlarr');
  await expect(page.getByTestId('prowlarr-indexer-row')).toHaveCount(3);
  await page.getByTestId('prowlarr-add').click();
  const dialog = page.getByTestId('arr-admin-dialog');
  await expect(dialog.getByTestId('indexer-definition')).toHaveCount(2);
  await dialog.getByTestId('indexer-catalog-search').locator('input').fill('cinema');
  await expect(dialog.getByTestId('indexer-definition')).toHaveCount(1);
  await dialog.getByTestId('indexer-definition').click();
  await expect(dialog.getByTestId('indexer-name').locator('input')).toHaveValue('Cinéma Libre');
  await dialog.getByTestId('indexer-test').click();
  await expect(dialog.getByTestId('indexer-test-result')).toContainText('Connexion réussie');
  await dialog.getByTestId('arr-admin-dialog-save').click();
  await expect(page.getByTestId('prowlarr-feedback')).toContainText('Indexeur ajouté');
  await expect(page.getByTestId('prowlarr-indexer-row')).toHaveCount(4);
});

test('recherche multi-indexeurs et grab, onglet Applications', async ({ page }) => {
  await page.goto('/prowlarr');
  // Onglets Recherche et Applications (plan des écarts D3).
  await page.locator('a[href$="prowlarr/recherche"]').first().click();
  await expect(page).toHaveURL(/\/prowlarr\/recherche$/);
  await page.getByTestId('prowlarr-search-input').locator('input').fill('orbite');
  await page.getByTestId('prowlarr-search-submit').click();
  await expect(page.getByTestId('prowlarr-release')).toHaveCount(2);
  await expect(page.getByTestId('prowlarr-search-count')).toContainText('2 résultats');
  await expect(page.getByTestId('prowlarr-search').locator('a[href^="javascript"]')).toHaveCount(0);
  await page.getByTestId('prowlarr-grab').first().click();
  await expect(page.getByText('Envoyé au client de téléchargement')).toBeVisible();
  await page.goto('/prowlarr/applications');
  await expect(page.getByTestId('prowlarr-app').first()).toBeVisible();
  await expect(page.getByTestId('app-profile-row').first()).toBeVisible();
  await expect(page.getByTestId('app-profile-edit')).toHaveCount(0);
});

test('lecture seule : ni onglet, ni bouton, ni page de recherche (#417)', async ({
  page,
  browser,
}, info) => {
  const { context, user } = await userPage(page, browser, info, 'indexeurs', {
    prowlarr: 'read',
  });

  await user.goto('/prowlarr');
  await expect(user.getByTestId('prowlarr-indexer-row')).toHaveCount(3);
  await expect(user.locator('a[href$="prowlarr/historique"]').first()).toBeVisible();
  await expect(user.locator('a[href$="prowlarr/recherche"]:visible')).toHaveCount(0);
  // Adresse directe : retour à la liste des indexeurs ; route serveur fermée.
  await user.goto('/prowlarr/recherche');
  await expect(user).toHaveURL(/\/prowlarr$/);
  await expect(user.getByTestId('prowlarr-search-page')).toHaveCount(0);
  expect((await user.request.get('/api/prowlarr/search?q=orbite')).status()).toBe(403);
  await context.close();
});

test('applications et profil de synchronisation, général, système', async ({ page }) => {
  // Réglages et système : depuis les paramètres de Hubarr (P5c.4, D140).
  await openServiceAdmin(page, 'prowlarr', 'service-settings-prowlarr', 'prowlarr-apps');
  await expect(page).toHaveURL(/\/prowlarr\/apps$/);
  await expect(page.getByTestId('provider-card')).toHaveCount(1);
  await expect(page.locator('body')).not.toContainText('radarr-secret');
  await page.getByTestId('app-profile-add').click();
  const dialog = page.getByTestId('arr-admin-dialog').last();
  await dialog.getByTestId('app-profile-name').locator('input').fill('Interactif');
  await dialog.getByTestId('arr-admin-dialog-save').click();
  await expect(page.getByTestId('app-profile-row')).toHaveCount(2);

  await page.goto('/prowlarr/general');
  const port = page.getByTestId('config-field-port').locator('input');
  await expect(port).toHaveValue('9696');
  await port.fill('9697');
  await page.getByTestId('config-save').click();
  await expect(page.getByTestId('prowlarr-feedback')).toContainText('Sauvegardé');
  await expect(page.locator('body')).not.toContainText('prowlarr-api-key');

  await page.goto('/prowlarr/systeme');
  await expect(page.getByTestId('prowlarr-system-info')).toContainText('3.0.2.5780');
  await page.goto('/prowlarr/historique');
  await expect(page.getByTestId('history-row')).toHaveCount(2);
});
