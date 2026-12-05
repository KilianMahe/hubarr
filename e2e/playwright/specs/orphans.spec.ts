// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16), desktop et mobile : calcul avec les faux
// Radarr/Sonarr (explorateur de dossiers) et les faux Plex et Emby
// (correspondances de chemins détectées), liste, filtre par indicateur,
// ouverture de l'import d'une vidéo, entrée ignorée retrouvée dans les
// réglages ; entrée du menu (desktop) et de la page Plus (mobile) ; pistes
// du faux Lidarr (filtre « Musique », lot 35c) et leur import, limité aux
// pistes que Lidarr identifie (lot 35d) ; livres du faux Chaptarr (filtre
// « Livres », lot 36c) et leur import, limité aux livres que Chaptarr
// identifie (lot 36d).

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL } from './env';

async function post(page: Page, url: string, data: object) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post(url, { data, headers: { 'x-csrf-token': token } });
  expect(response.ok()).toBe(true);
}

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/lidarr/__reset`);
  await request.post(`${MOCKS_URL}/chaptarr/__reset`);
});

test.afterEach(async ({ page, request }) => {
  await request.post(`${MOCKS_URL}/lidarr/__reset`);
  await request.post(`${MOCKS_URL}/chaptarr/__reset`);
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
  // Filtre « Musique » (lot 35c) : piste non suivie du faux Lidarr, sans import.
  const bonus = page.locator('[data-test="orphans-item"]', { hasText: 'Bonus non suivi' });
  await page.getByTestId('orphans-service-lidarr').click();
  await expect(bonus).toBeVisible();
  await expect(unknown).toBeHidden();
  await bonus.getByTestId('orphans-item-menu').click();
  await page.getByTestId('orphans-item-import').click();
  const identifiedImport = page.getByTestId('orphan-identified-import');
  await expect(identifiedImport.getByTestId('orphan-identified-file-match')).toContainText(
    'Les Phares — Brise-Lames',
  );
  await expect(
    identifiedImport.getByTestId('orphan-identified-file-select').locator('input'),
  ).toBeChecked();
  await page.getByTestId('orphan-import-confirm').click();
  await expect(page.getByTestId('toast-region')).toContainText('Lidarr importe');
  await expect(bonus).toBeHidden();
  // Piste d'un artiste inconnu : Lidarr ne l'identifie pas, rien à cocher.
  const demo = page.locator('[data-test="orphans-item"]', { hasText: 'Artiste inconnu' });
  await demo.getByTestId('orphans-item-menu').click();
  await page.getByTestId('orphans-item-import').click();
  await expect(identifiedImport.getByTestId('orphan-identified-file-unidentified')).toBeVisible();
  await expect(page.getByTestId('orphan-import-confirm')).toBeDisabled();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(identifiedImport).toBeHidden();

  // Filtre « Livres » (lot 36c) : édition non suivie et auteur inconnu du faux
  // Chaptarr ; les livres audio suivis (autre racine) n'y sont pas.
  await page.getByTestId('orphans-service-chaptarr').click();
  const mobi = page.locator('[data-test="orphans-item"]', { hasText: 'septembre.mobi' });
  await expect(mobi).toContainText('Non suivi');
  await expect(
    page.locator('[data-test="orphans-item"]', { hasText: 'Auteur inconnu' }),
  ).toBeVisible();
  await expect(page.locator('[data-test="orphans-item"]', { hasText: '.m4b' })).toHaveCount(0);
  await expect(unknown).toBeHidden();
  // Import (lot 36d) : livre inconnu, rien à cocher ; édition identifiée, importée.
  const lost = page.locator('[data-test="orphans-item"]', { hasText: 'Auteur inconnu' });
  await lost.getByTestId('orphans-item-menu').click();
  await page.getByTestId('orphans-item-import').click();
  await expect(identifiedImport.getByTestId('orphan-identified-file-unidentified')).toContainText(
    'Non identifié par Chaptarr',
  );
  await expect(page.getByTestId('orphan-import-confirm')).toBeDisabled();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(identifiedImport).toBeHidden();
  await mobi.getByTestId('orphans-item-menu').click();
  await page.getByTestId('orphans-item-import').click();
  await expect(identifiedImport.getByTestId('orphan-identified-file-match')).toContainText(
    'Adèle Marronnier — Les Marées de septembre',
  );
  await page.getByTestId('orphan-import-confirm').click();
  await expect(page.getByTestId('toast-region')).toContainText('Chaptarr importe');
  await expect(mobi).toBeHidden();
  await expect(page.getByTestId('orphans-item-ignore')).toBeHidden();

  await page.getByTestId('orphans-service-all').click();
  await expect(unknown).toBeVisible();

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
