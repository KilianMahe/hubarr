// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16), desktop et mobile : calcul avec les faux
// Radarr/Sonarr (explorateur de dossiers) et les faux Plex et Emby
// (correspondances de chemins détectées), liste, filtre par indicateur,
// ouverture de l'import d'une vidéo, entrée ignorée retrouvée dans les
// réglages ; entrée du menu (desktop) et de la page Plus (mobile).

import { expect, test, type Page } from '@playwright/test';

async function post(page: Page, url: string, data: object) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post(url, { data, headers: { 'x-csrf-token': token } });
  expect(response.ok()).toBe(true);
}

test.afterEach(async ({ page }) => {
  await post(page, '/api/admin/settings/orphans', { pathMappings: [], exclusions: [] });
});

test('fichiers orphelins : calcul, filtres, import, ignorer, réglages', async ({
  page,
  isMobile,
}) => {
  await page.goto(isMobile ? '/plus' : '/tableau-de-bord');
  // Entrée Maintenance, puis onglet Fichiers orphelins.
  await page.locator('[data-drawer-item="maintenance"]').click();
  await expect(page).toHaveURL(/\/nettoyage$/);
  await (
    isMobile
      ? page.getByTestId('maintenance-tab-orphans')
      : page.getByRole('tab', { name: 'Fichiers orphelins' })
  ).click();
  await expect(page).toHaveURL(/\/fichiers-orphelins$/);
  await expect(page.getByTestId('orphans-view')).toBeVisible();
  await page.getByTestId('orphans-refresh').click();

  const unknown = page.locator('[data-test="orphans-item"]', { hasText: 'Sans titre (2019)' });
  const empty = page.locator('[data-test="orphans-item"]', { hasText: 'Season 99' });
  const notes = page.locator('[data-test="orphans-item"]', { hasText: 'notes.txt' });
  const hideUntracked = page.getByTestId('orphans-hide-untracked').getByRole('checkbox');
  const hideEmpty = page.getByTestId('orphans-hide-empty').getByRole('checkbox');

  // Par défaut, non suivis et dossiers vides masqués.
  await expect(notes).toContainText('Fichier inattendu');
  await expect(hideUntracked).toBeChecked();
  await expect(hideEmpty).toBeChecked();
  await expect(unknown).toBeHidden();
  await expect(empty).toBeHidden();

  // « Masquer les non suivis » décoché : la vidéo inconnue apparaît.
  await hideUntracked.uncheck();
  await expect(unknown).toBeVisible();
  await expect(unknown).toContainText('Non suivi');
  // « Masquer les dossiers vides » décoché : « Season 99 » apparaît.
  await hideEmpty.uncheck();
  await expect(empty).toContainText('Dossier vide');
  // Dernier film téléchargé : absent du faux Plex.
  await expect(
    page.locator('[data-test="orphans-item"]', { hasText: 'Absent de Plex' }),
  ).toHaveCount(1);
  await expect(page.getByTestId('orphans-server-plex')).toHaveCount(0);

  // Filtre « Annexes, autres, vides » : la vidéo inconnue disparaît.
  await page.getByTestId('orphans-stat-leftovers').click();
  await expect(unknown).toBeHidden();
  await expect(notes).toBeVisible();
  await page.getByTestId('orphans-stat-leftovers').click();
  await expect(unknown).toBeVisible();

  // « Masquer les dossiers vides » : « Season 99 » disparaît, puis revient.
  await hideEmpty.check();
  await expect(empty).toBeHidden();
  await hideEmpty.uncheck();
  await expect(empty).toBeVisible();

  // Import : l'aperçu s'ouvre, « Annuler » n'importe rien.
  await unknown.getByTestId('orphans-item-menu').click();
  await page.getByTestId('orphans-item-import').click();
  await expect(page.getByTestId('orphan-import')).toContainText('/movies/Sans titre (2019)');
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByTestId('orphan-import')).toBeHidden();

  // Ignorer : l'entrée quitte la liste.
  await notes.getByTestId('orphans-item-menu').click();
  await page.getByTestId('orphans-item-ignore').click();
  await expect(page.getByTestId('toast-region')).toContainText('notes.txt est ignoré');
  await expect(notes).toBeHidden();

  // Réglages : le chemin ignoré et les correspondances détectées y figurent.
  await page.getByTestId('orphans-settings').click();
  await expect(page).toHaveURL(/\/admin\/settings\/automation\/orphans$/);
  await expect(page.getByTestId('orphans-exclusion')).toContainText('/movies/notes.txt');
  await expect(page.getByTestId('orphans-detected')).toContainText('/data/movies');
});
