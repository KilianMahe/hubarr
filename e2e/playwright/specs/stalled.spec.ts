// SPDX-License-Identifier: AGPL-3.0-or-later
// Téléchargements bloqués (lot 4), desktop et mobile : le faux Transmission
// passe en scénario « bloqué » (torrents en cours sans source ni débit), le
// seuil descend à 1 minute ; la ligne apparaît dans « À traiter » avec son
// menu, puis disparaît une fois relancée. La suppression (élément suivi par
// une file *arr, confirmation) est couverte par les tests Vitest : le faux
// Radarr ne relie pas ce torrent à sa file. Le faux Lidarr (lot 35c) met
// aussi un élément de sa file en avertissement : ligne liée à Lidarr, avec
// l'action « supprimer + liste noire + rechercher » ; de même le faux
// Chaptarr (lot 36c).

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL } from './env';

async function post(page: Page, url: string, data: object) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post(url, { data, headers: { 'x-csrf-token': token } });
  expect(response.ok()).toBe(true);
}

// Mocks réinitialisés avant le scénario « bloqué » : un test passé avant
// (file d'attente Lidarr ou Chaptarr) peut avoir vidé la file, et `__stall`
// ne met en avertissement que le premier élément présent.
test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/transmission-mock/__reset`);
  await request.post(`${MOCKS_URL}/lidarr/__reset`);
  await request.post(`${MOCKS_URL}/chaptarr/__reset`);
  await request.post(`${MOCKS_URL}/transmission-mock/__stall`);
  await request.post(`${MOCKS_URL}/lidarr/__stall`);
  await request.post(`${MOCKS_URL}/chaptarr/__stall`);
});
test.afterEach(async ({ page, request }) => {
  await request.post(`${MOCKS_URL}/transmission-mock/__reset`);
  await request.post(`${MOCKS_URL}/lidarr/__reset`);
  await request.post(`${MOCKS_URL}/chaptarr/__reset`);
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
    .toBeGreaterThan(2);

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

  // File Lidarr : artiste · album, action de remplacement par Lidarr.
  const music = page.locator('[data-test^="attention-stalled-arr:lidarr:"]').first();
  await expect(music).toContainText('Les Phares · ');
  await music.getByTestId('stalled-menu').click();
  await expect(page.getByTestId('stalled-remove')).toBeVisible();
  await expect(page.getByTestId('stalled-retry')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('stalled-remove')).toBeHidden();

  // File Chaptarr (lot 36c) : auteur · livre, même action.
  const book = page.locator('[data-test^="attention-stalled-arr:chaptarr:"]').first();
  await expect(book).toContainText('Bastien Ardoise · Orbite basse');
  await expect(book).toContainText('Chaptarr');
  await book.getByTestId('stalled-menu').click();
  await expect(page.getByTestId('stalled-remove')).toBeVisible();
  await expect(page.getByTestId('stalled-retry')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('stalled-remove')).toBeHidden();

  await row.getByTestId('stalled-menu').click();
  await page.getByTestId('stalled-retry').click();
  await expect(page.getByTestId('toast-region')).toContainText('Téléchargement relancé');
  await expect(row).toBeHidden();
});
