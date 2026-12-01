// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12), desktop et mobile : le faux Radarr passe en
// scénario « téléchargements non importés » (film connu par le grab avec un
// échantillon, année contredite, deux vidéos, fichier refusé). Réglage dans
// Paramètres › Tâches planifiées (tâche et instance cochée), puis la fenêtre
// d'aperçu de l'instance montre la raison de chaque fichier ; « Lancer
// maintenant » importe le seul téléchargement sûr.

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL } from './env';

const SETTINGS = '/api/admin/settings/tasks/arr_auto_import';

async function post(page: Page, url: string, data: object) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post(url, { data, headers: { 'x-csrf-token': token } });
  expect(response.ok()).toBe(true);
}

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/radarr/__reset`);
  await request.post(`${MOCKS_URL}/radarr/__unimported`);
});
test.afterEach(async ({ page, request }) => {
  await post(page, `${SETTINGS}/instances/save`, {
    service: 'radarr',
    slug: 'films',
    enabled: false,
  });
  await post(page, `${SETTINGS}/save`, { enabled: false });
  await request.post(`${MOCKS_URL}/radarr/__reset`);
});

test('import automatique : réglage dans les tâches, aperçu en fenêtre, passage', async ({
  page,
}) => {
  // Réglage : tâche activée, instance « Films » cochée.
  await page.goto('/admin/settings/automation/tasks');
  const card = page.locator('[data-task="arr_auto_import"]');
  await expect(card).toContainText('Import automatique Radarr et Sonarr');
  await card.getByTestId('task-enabled').locator('input').check();
  const films = card.getByTestId('auto-import-instance-radarr:films');
  await films.locator('input').check();
  await expect(films.locator('input')).toBeChecked();
  await expect(films).toContainText('Radarr ·');

  // Aperçu en fenêtre, sans quitter les paramètres : une raison par fichier.
  await films.getByTestId('auto-import-instance-preview').click();
  const dialog = page.getByTestId('responsive-dialog');
  await expect(dialog).toContainText('Aperçu de l’import automatique — Films');
  await expect(page).toHaveURL(/\/admin\/settings/);
  const sure = dialog.getByTestId('auto-import-item-AUTOIMPORT0001');
  await expect(sure).toContainText('Brise.Glace.2022.1080p.WEB-DL-HUBARR');
  await expect(sure.getByTestId('auto-import-status')).toHaveText('À importer');
  await expect(sure.getByTestId('auto-import-file').first()).toContainText('Brise-Glace (2022)');
  await expect(sure.getByTestId('auto-import-file').first()).toContainText(
    'Correspondance : historique du grab',
  );
  await expect(sure.getByTestId('auto-import-file').nth(1)).toContainText('Échantillon');
  await expect(dialog.getByTestId('auto-import-item-AUTOIMPORT0002')).toContainText(
    "L'année de la release ne correspond pas",
  );
  await expect(dialog.getByTestId('auto-import-item-AUTOIMPORT0003')).toContainText(
    'Plusieurs fichiers vidéo',
  );
  await expect(dialog.getByTestId('auto-import-item-AUTOIMPORT0004')).toContainText(
    'Not an upgrade for existing movie file(s)',
  );

  // Passage : seul le téléchargement sûr est importé, il quitte la file.
  await dialog.getByTestId('auto-import-run').click();
  await expect(page.getByTestId('toast-region')).toContainText(
    'Passage terminé : 1 téléchargement importé',
  );
  await expect(sure.getByTestId('auto-import-status')).toHaveText('Import lancé');
  await dialog.getByTestId('auto-import-refresh').click();
  await expect(dialog.getByTestId('auto-import-item-AUTOIMPORT0001')).toHaveCount(0);
  await expect(dialog.getByTestId('auto-import-item-AUTOIMPORT0002')).toBeVisible();

  // Fermée, la fenêtre laisse le dernier passage sur la ligne de l'instance.
  await page.keyboard.press('Escape');
  await expect(films).toContainText('1 import');
});
