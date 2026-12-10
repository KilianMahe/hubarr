// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Hôte (ticket #397), desktop et mobile : ressources réelles du conteneur
// de test (processeur, mémoire, Hubarr, volumes, réseau), courbe, seuils
// enregistrés puis remis ; entrée « Infrastructure » du menu (desktop).

import { expect, test } from '@playwright/test';

test('Hôte : widgets, courbe, seuils, entrée du menu', async ({ page, isMobile }) => {
  await page.goto('/hote');
  await expect(page.getByTestId('host-widgets')).toBeVisible();
  // Processeur (widget de TrueNAS) : jauge, un histogramme par thread, charge.
  const cpu = page.getByTestId('truenas-cpu');
  await expect(cpu.locator('[role="meter"]')).toHaveAttribute('aria-valuenow', /^\d+$/);
  await expect(cpu.getByTestId('cpu-bars')).toBeVisible();
  await expect(cpu.getByTestId('host-load')).toHaveText(/\d/);
  // Mémoire : programmes, cache, libre ; Hubarr ; au moins un volume.
  await expect(page.getByTestId('host-memory').locator('[data-segment]')).toHaveCount(3);
  await expect(page.getByTestId('host-hubarr')).toContainText('Base SQLite');
  await expect(page.locator('[data-volume]').first()).toBeVisible();
  await expect(page.locator('[data-interface]').first()).toBeVisible();

  // Courbe de la période : mesure, sinon l'état vide (base neuve).
  await page.getByTestId('host-metric-memory').click();
  await page.getByTestId('host-range-30d').click();
  await expect(
    page.getByTestId('host-chart').or(page.getByTestId('host-chart-empty')),
  ).toBeVisible();

  // Seuils : enregistrés puis remis à leur valeur.
  await page.getByTestId('host-settings').click();
  const disk = page.getByTestId('host-setting-diskPercent').locator('input');
  await disk.fill('80');
  await page.getByTestId('host-settings-save').click();
  await expect(page.getByTestId('toast-region')).toContainText("Réglages de l'hôte enregistrés");
  await page.getByTestId('host-settings').click();
  await expect(disk).toHaveValue('80');
  await disk.fill('90');
  await page.getByTestId('host-settings-save').click();
  await expect(page.getByTestId('host-setting-diskPercent')).toBeHidden();

  if (!isMobile) {
    await page.goto('/tableau-de-bord');
    await page.locator('[data-drawer-item="host"]').first().click();
    await expect(page).toHaveURL(/\/hote$/);
  }
});
