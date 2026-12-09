// SPDX-License-Identifier: AGPL-3.0-or-later
// Assistant de premier démarrage (ticket #331), étapes de l'admin connecté :
// l'instance des E2E est déjà initialisée (`global-setup.ts` crée l'admin par
// l'API), donc on reprend à l'étape Services. Préférences laissées telles
// quelles (base partagée avec les autres specs) : rien n'est enregistré.

import { expect, test } from '@playwright/test';

test('assistant : services, préférences et récapitulatif', async ({ page }) => {
  await page.goto('/setup/services');
  await expect(page.getByText('Étape 3 sur 5')).toBeVisible();
  // Section des services des paramètres, avec les services de la stack de test.
  await expect(page.locator('[data-section="services"]')).toBeVisible();
  await expect(page.getByTestId('services-count')).toBeVisible();
  const next = page.getByTestId('setup-services-next');
  await expect(next).toHaveText(/Continuer/);
  await next.click();

  await expect(page).toHaveURL(/\/setup\/preferences$/);
  await expect(page.getByTestId('setup-home-page')).toBeVisible();
  await expect(page.getByTestId('setup-timezone')).toBeVisible();
  await expect(page.getByTestId('setup-preview')).toContainText('Aperçu');
  await page.getByTestId('setup-preferences-next').click();

  await expect(page).toHaveURL(/\/setup\/fin$/);
  await expect(page.getByTestId('setup-done-count')).toContainText('services connectés');
  await expect(page.getByTestId('setup-done-prowlarr')).toBeVisible();
  await page.getByTestId('setup-done-home').click();
  await expect(page).not.toHaveURL(/\/setup\//);
});
