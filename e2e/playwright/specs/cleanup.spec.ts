// SPDX-License-Identifier: AGPL-3.0-or-later
// Suggestions de nettoyage (lot 15), desktop et mobile : calcul avec le faux
// Plex (aucun film vu) et les faux Radarr/Sonarr, liste triée par taille,
// confirmation d'une suppression abandonnée (rien n'est supprimé), exclusion
// d'un titre, retrouvé dans la section des réglages ; entrée du menu (desktop)
// et de la page Plus (mobile).

import { expect, test, type Page } from '@playwright/test';

async function post(page: Page, url: string, data: object) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post(url, { data, headers: { 'x-csrf-token': token } });
  expect(response.ok()).toBe(true);
}

test.afterEach(async ({ page }) => {
  await post(page, '/api/admin/settings/cleanup', { exclusions: [] });
});

test('nettoyage : calcul, confirmation, exclusion, réglages', async ({ page, isMobile }) => {
  if (isMobile) {
    await page.goto('/plus');
    await page.locator('[data-drawer-item="maintenance"]').click();
  } else {
    await page.goto('/tableau-de-bord');
    await page.locator('[data-drawer-item="maintenance"]').click();
  }
  await expect(page).toHaveURL(/\/nettoyage$/);
  await expect(page.getByTestId('cleanup-view')).toBeVisible();
  await page.getByTestId('cleanup-refresh').click();

  const row = page.locator('[data-test="cleanup-item"]', { hasText: 'Ascenseur pour Kepler' });
  await expect(row).toBeVisible();
  await expect(row).toContainText('Jamais regardé');
  await expect(page.getByTestId('cleanup-stats')).toContainText('Place récupérable');

  // Filtre par type : un film disparaît avec « Séries », revient avec « Films ».
  await page.getByTestId('cleanup-kind-series').click();
  await expect(row).toBeHidden();
  await page.getByTestId('cleanup-kind-movies').click();
  await expect(row).toBeVisible();

  // Suppression : la confirmation s'ouvre, « Annuler » ne supprime rien.
  await row.getByTestId('cleanup-item-menu').click();
  await page.getByTestId('cleanup-item-delete').click();
  const dialog = page.getByTestId('cleanup-confirm');
  await expect(dialog).toContainText('Ascenseur pour Kepler');
  await expect(page.getByTestId('cleanup-delete-files')).toBeVisible();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toBeVisible();

  // Exclusion : le titre quitte la liste.
  await row.getByTestId('cleanup-item-menu').click();
  await page.getByTestId('cleanup-item-exclude').click();
  await page.getByTestId('cleanup-confirm-run').click();
  await expect(page.getByTestId('toast-region')).toContainText('Titre exclu');
  await expect(row).toBeHidden();

  // Réglages : l'exclusion y figure.
  await page.getByTestId('cleanup-settings').click();
  await expect(page).toHaveURL(/\/admin\/settings\/automation\/cleanup$/);
  await expect(page.getByTestId('cleanup-exclusion')).toContainText('Ascenseur pour Kepler');
});
