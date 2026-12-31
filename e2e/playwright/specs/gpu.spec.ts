// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Carte graphique (Vikunja #308), desktop et mobile, sur le faux
// gpu-dashboard : mesures de la carte (consommation absente : pas de ligne),
// courbe, seuil de l'alerte enregistré puis remis, entrée « Infrastructure »
// du menu (desktop).

import { expect, test } from '@playwright/test';

test('Carte graphique : mesures, courbe, réglages, entrée du menu', async ({ page, isMobile }) => {
  await page.goto('/gpu');
  const card = page.locator('[data-gpu="0000:09:00.0"]');
  await expect(card).toContainText('NVIDIA GeForce GTX 1050 Ti');
  await expect(card.getByTestId('gpu-usage').locator('[role="meter"]')).toHaveAttribute(
    'aria-valuenow',
    '38',
  );
  await expect(card.getByTestId('gpu-memory').locator('[role="meter"]')).toHaveAttribute(
    'aria-valuenow',
    '30',
  );
  await expect(card.locator('[data-fact="temperature"]')).toContainText('57 °C');
  await expect(card.locator('[data-fact="power"]')).toHaveCount(0);

  // Courbe de la période : mesure, sinon l'état vide (base neuve).
  await page.getByTestId('gpu-metric-temperature').click();
  await page.getByTestId('gpu-range-7d').click();
  await expect(page.getByTestId('gpu-chart').or(page.getByTestId('gpu-chart-empty'))).toBeVisible();

  const temperature = page.getByTestId('gpu-setting-temperature').locator('input');
  for (const value of ['75', '85']) {
    await page.getByTestId('gpu-settings').click();
    await temperature.fill(value);
    await page.getByTestId('gpu-settings-save').click();
    await expect(temperature).toBeHidden();
  }
  await page.getByTestId('gpu-settings').click();
  await expect(temperature).toHaveValue('85');
  await page.keyboard.press('Escape');

  if (!isMobile) {
    await page.goto('/tableau-de-bord');
    await page.locator('[data-drawer-item="gpu"]').first().click();
    await expect(page).toHaveURL(/\/gpu$/);
  }
});
