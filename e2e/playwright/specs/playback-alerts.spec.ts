// SPDX-License-Identifier: AGPL-3.0-or-later
// Alertes de lecture (lot 34), desktop et mobile : la règle « bande passante
// totale » à 1 Mbit/s est franchie par la lecture simulée de Plex (vue aussi
// par Tautulli, comptée une fois) ; le relevé immédiat l'affiche. Les règles,
// le dédoublonnage et les notifications sont couverts par les tests Vitest.

import { expect, test, type Page } from '@playwright/test';

const URL = '/api/admin/settings/playback-alerts';
/** Réglages par défaut (`DEFAULT_PLAYBACK_ALERT_SETTINGS`), remis après le test. */
const DEFAULTS = {
  transcodesEnabled: false,
  transcodesMax: 3,
  bandwidthEnabled: false,
  bandwidthMaxMbps: 100,
  transcode4kEnabled: false,
};

async function post(page: Page, url: string, data: object) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post(url, { data, headers: { 'x-csrf-token': token } });
  expect(response.ok()).toBe(true);
}

test.afterEach(async ({ page }) => {
  await post(page, URL, DEFAULTS);
});

test('alertes de lecture : règle activée, relevé immédiat', async ({ page }) => {
  await page.goto('/admin/settings/automation/playback-alerts');
  await expect(page.getByTestId('playback-snapshot')).toBeVisible();
  await expect(page.getByTestId('playback-save')).toBeDisabled();

  await page.getByTestId('playback-bandwidth').getByRole('checkbox').check();
  const limit = page.getByTestId('playback-bandwidth-max').getByRole('spinbutton');
  await limit.fill('1');
  await page.getByTestId('playback-save').click();
  await expect(page.getByTestId('toast-region')).toContainText('Alertes de lecture enregistrées');

  await page.getByTestId('playback-check').click();
  await expect(page.getByTestId('playback-snapshot-values')).toContainText('Mbit/s');
  await expect(page.getByTestId('playback-snapshot')).toContainText('Plex');
  await expect(page.getByTestId('playback-breached')).toHaveText('Bande passante au-delà du seuil');
});
