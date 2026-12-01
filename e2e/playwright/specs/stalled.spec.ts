// SPDX-License-Identifier: AGPL-3.0-or-later
// Téléchargements bloqués (lot 4), desktop et mobile : le faux Transmission
// passe en scénario « bloqué » (torrents en cours sans source ni débit), le
// seuil descend à 1 minute ; la ligne apparaît dans « À traiter » avec son
// menu, puis disparaît une fois relancée. La suppression (élément suivi par
// une file *arr, confirmation) est couverte par les tests Vitest : le faux
// Radarr ne relie pas ce torrent à sa file.

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL } from './env';

async function post(page: Page, url: string, data: object) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post(url, { data, headers: { 'x-csrf-token': token } });
  expect(response.ok()).toBe(true);
}

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/transmission-mock/__stall`);
});
test.afterEach(async ({ page, request }) => {
  await request.post(`${MOCKS_URL}/transmission-mock/__reset`);
  await post(page, '/api/admin/settings/stalled', { thresholdMinutes: 30 });
  await post(page, '/api/admin/settings/stalled/check', {});
});

test('téléchargement bloqué : ligne « À traiter », menu, relance', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/tableau-de-bord');
  await post(page, '/api/admin/settings/stalled', { thresholdMinutes: 1 });
  // Premier constat, puis seuil d'une minute franchi.
  await expect
    .poll(
      async () => {
        await post(page, '/api/admin/settings/stalled/check', {});
        const response = await page.request.get('/api/tableau-de-bord/widget/attention');
        return ((await response.json()) as { stalled: unknown[] }).stalled.length;
      },
      { timeout: 150_000, intervals: [5_000, 15_000] },
    )
    .toBeGreaterThan(0);

  await page.reload();
  const row = page.locator('[data-test^="attention-stalled-torrent:transmission:"]').first();
  await expect(row).toContainText('Bloqué : Orbite.Basse.2019');
  await expect(row).toContainText('Transmission');

  await row.getByTestId('stalled-menu').click();
  await expect(page.getByTestId('stalled-retry')).toBeVisible();
  await expect(page.getByTestId('stalled-ignore')).toBeVisible();
  await page.keyboard.press('Escape');
  // Menu refermé (fin de la transition) avant de le rouvrir : sinon le clic
  // vise l'entrée du menu sortant, retirée du DOM.
  await expect(page.getByTestId('stalled-retry')).toBeHidden();

  await row.getByTestId('stalled-menu').click();
  await page.getByTestId('stalled-retry').click();
  await expect(page.getByTestId('toast-region')).toContainText('Téléchargement relancé');
  await expect(row).toBeHidden();
});
