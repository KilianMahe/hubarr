// SPDX-License-Identifier: AGPL-3.0-or-later
// Parcours Seerr (P3f.4), en desktop et en mobile, contre le faux Seerr :
// demandes (approbation, y compris Seerr injoignable juste après), utilisateurs (création, permissions), réglages
// (secrets jamais affichés, serveur Radarr enregistré avec sa clé
// conservée), tâches.

import { expect, test } from '@playwright/test';
import { MOCKS_URL } from './env';

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/seerr/__reset`);
});

test('demandes : en attente par défaut, destination préremplie, approbation', async ({ page }) => {
  await page.goto('/jellyseerr');
  await expect(page.getByTestId('seerr-filter-pending')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('seerr-request')).toHaveCount(2);
  const destination = page.getByTestId('seerr-destination').first();
  await expect(destination).toContainText('Radarr E2E');
  await expect(destination).toContainText('HD-1080p');
  await page.getByTestId('seerr-approve').first().click();
  await expect(page.getByTestId('seerr-request')).toHaveCount(1);
  await page.getByTestId('seerr-filter-all').click();
  await expect(page).toHaveURL(/filter=all/);
  await expect(page.getByTestId('seerr-request')).toHaveCount(3);
  await expect(page.getByTestId('seerr-request').first()).toContainText('Orbite Basse');
});

test('demandes : approbation sans bandeau d’erreur si Seerr ne répond plus ensuite (#547)', async ({
  page,
  request,
}) => {
  await page.goto('/jellyseerr');
  await expect(page.getByTestId('seerr-destination').first()).toContainText('HD-1080p');
  // Après l'approbation, les réglages Radarr de Seerr ne répondent plus : la
  // page ne doit pas les relire (invalidation ciblée) ni afficher le bandeau.
  await request.post(`${MOCKS_URL}/seerr/__settings-down`);
  const servers: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/jellyseerr/service/')) servers.push(r.url());
  });
  await page.getByTestId('seerr-approve').first().click();
  await expect(page.getByTestId('seerr-request')).toHaveCount(1);
  await expect(page.getByTestId('seerr-destination').first()).toContainText('HD-1080p');
  expect(servers).toEqual([]);
  await expect(page.getByTestId('service-down-banner')).toHaveCount(0);
});

test('demandes : « Tout approuver » (bandeau sur mobile, en-tête sur PC)', async ({
  page,
  isMobile,
}) => {
  await page.goto('/jellyseerr');
  await expect(page.getByTestId('seerr-request')).toHaveCount(2);
  const banner = page.getByTestId('seerr-pending-banner');
  if (isMobile) {
    await expect(banner).toContainText('2 demandes à valider');
    await banner.getByTestId('seerr-approve-all').click();
  } else {
    await expect(banner).toHaveCount(0);
    await page.getByTestId('seerr-approve-all').click();
  }
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('seerr-request')).toHaveCount(0);
  await expect(banner).toHaveCount(0);
});

test('modification : demandeurs proposés par leur nom (PT-GRIS-01)', async ({ page }) => {
  await page.goto('/jellyseerr');
  await page.getByTestId('seerr-more').first().click();
  await page.getByTestId('seerr-edit').click();
  const requester = page.getByTestId('seerr-edit-requester');
  await expect(requester).toContainText('bob');
  await requester.locator('.v-field').click();
  const options = page.getByRole('option');
  await expect(options.filter({ hasText: 'owner' })).toHaveCount(1);
  await expect(options.filter({ hasText: 'carol' })).toHaveCount(1);
  await expect(page.getByRole('listbox')).not.toContainText('@');
});

test('utilisateurs : création puis permissions d’un utilisateur', async ({ page }) => {
  await page.goto('/jellyseerr/utilisateurs');
  await expect(page.getByTestId('seerr-user-row')).toHaveCount(3);
  // Sur mobile, création et import sont dans le menu ⋮ de l'en-tête.
  const more = page.getByTestId('seerr-users-more');
  if (await more.isVisible()) await more.click();
  await page.getByTestId('seerr-user-create').click();
  await page.getByTestId('seerr-create-email').locator('input').fill('dave@seerr.test');
  await page.getByTestId('seerr-create-password').locator('input').fill('motdepasse-e2e');
  await page.getByTestId('seerr-create-submit').click();
  await expect(page.getByTestId('seerr-user-row')).toHaveCount(4);
  // Les toasts s'empilent : celui de la création est fermé, pour que
  // « Enregistré » désigne ensuite l'enregistrement des permissions.
  await expect(page.getByTestId('toast')).toContainText('Enregistré');
  await page.getByTestId('toast-close').click();
  await expect(page.getByTestId('toast')).toHaveCount(0);
  await page.getByRole('link', { name: 'bob' }).click();
  await page.getByTestId('seerr-tab-perms').click();
  await page.getByTestId('seerr-perm-128').locator('input').check();
  await page.getByTestId('seerr-perms-save').click();
  await expect(page.getByTestId('toast')).toContainText('Enregistré');
});

test('réglages : aucun secret affiché, serveur Radarr enregistré, tâche lancée', async ({
  page,
}) => {
  await page.goto('/jellyseerr/parametres');
  await expect(page.getByTestId('seerr-app-title').locator('input')).toHaveValue('Seerr E2E');
  await expect(page.locator('body')).not.toContainText('seerr-secret-api-key');
  await page.goto('/jellyseerr/parametres/services');
  await expect(page.getByTestId('seerr-server')).toHaveCount(1);
  await page.getByTestId('seerr-server-edit').click();
  await expect(page.getByTestId('seerr-server-key').locator('input')).toHaveValue('********');
  await page.getByTestId('seerr-server-test').click();
  await expect(page.getByText('Connexion réussie')).toBeVisible();
  // Sur mobile, le toast recouvre les actions de la feuille du bas (dette d'UX, P5b).
  await page.getByTestId('toast-close').click();
  await page.getByTestId('seerr-server-name').locator('input').fill('Radarr renommé');
  await page.getByTestId('seerr-server-save').click();
  await expect(page.getByTestId('seerr-server')).toContainText('Radarr renommé');
  await page.goto('/jellyseerr/parametres/taches-cache');
  await page.getByTestId('seerr-job-run').first().click();
  await expect(page.getByTestId('seerr-job').first()).toContainText('En cours');
});
