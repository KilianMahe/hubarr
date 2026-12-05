// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Musique (Lidarr, lot 35), en desktop et en mobile, contre le faux
// Lidarr : bibliothèque et filtre, fiche artiste et suivi, fiche album et
// pistes, ajout d'un artiste, onglets « Sorties » et « File d'attente ».
// Administration (lot 35b) : engrenage de la page vers les paramètres de
// l'instance (qualité), profils de métadonnées et dossiers racine.
// Calendrier commun (lot 35c) : sorties d'albums, suivis ou non.

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL, MUSIC_LIBRARY } from './env';
import { librarySearch, openServiceAdmin, openServicePage } from './nav';

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/lidarr/__reset`);
});

// Hubarr garde la bibliothèque en cache (45 s) : les tests ne dépendent ni du
// total ni du suivi d'un artiste modifié par un autre test.
async function openLibrary(page: Page, query = ''): Promise<void> {
  await page.goto(`${MUSIC_LIBRARY}${query}`);
  await expect(page.getByTestId('music-grid')).toBeVisible();
}

test('bibliothèque : filtre et recherche, fiche artiste, fiche album', async ({
  page,
  isMobile,
}) => {
  await openLibrary(page);
  const grid = page.getByTestId('music-grid');

  await page.getByTestId('music-filter-unmonitored').click();
  await expect(page).toHaveURL(/filter=unmonitored/);
  await expect(grid).toContainText('Vieux Port');
  await expect(grid).not.toContainText('Écho Polaire');

  await openLibrary(page);
  await (await librarySearch(page, isMobile, 'music-search')).fill('phares');
  await expect(page).toHaveURL(/search=phares/);
  await expect(grid.getByTestId('artist-card')).toHaveCount(1);
  await grid.getByText('Les Phares', { exact: true }).first().click();

  // Fiche artiste : albums groupés par type (Albums, EP), du plus récent au plus ancien.
  const detail = page.getByTestId('artist-detail');
  await expect(page).toHaveURL(/\/musique\/1$/);
  await expect(detail.getByTestId('artist-title')).toHaveText('Les Phares');
  await expect(detail.getByTestId('album-group')).toHaveCount(2);
  await expect(detail.getByTestId('album-row')).toHaveCount(3);
  await expect(detail.getByTestId('album-row').first()).toContainText('Brise-Lames');

  // Suivi : rangée d'actions (desktop) ou barre d'actions fixe (mobile).
  const monitor = page.getByTestId('artist-monitor');
  await expect(monitor).toHaveAccessibleName('Ne plus suivre');
  await monitor.click();
  await expect(monitor).toHaveAccessibleName('Suivre');

  // Fiche album : pistes, dont deux manquantes.
  await detail.getByTestId('album-row').first().click();
  const album = page.getByTestId('album-detail');
  await expect(page).toHaveURL(/\/musique\/albums\/12$/);
  await expect(album.getByTestId('album-title')).toHaveText('Brise-Lames');
  await expect(album.getByTestId('track-row')).toHaveCount(4);
  await expect(album.getByTestId('track-row').filter({ hasText: 'Manquante' })).toHaveCount(2);
  await page.getByTestId('album-search').click();
  await expect(page.getByText('Recherche lancée pour « Brise-Lames ».')).toBeVisible();

  // Retour : la fiche de l'artiste.
  await album.getByTestId('album-back').click();
  await expect(page.getByTestId('artist-detail')).toBeVisible();
});

test('ajout d’un artiste depuis la recherche', async ({ page, isMobile }) => {
  // Un artiste par projet : l'ajout de l'un reste dans la bibliothèque en cache.
  const [term, name] = isMobile ? ['lune', 'Lune Cuivrée'] : ['orage', 'Orage Lent'];
  await openLibrary(page);
  // Bouton de la barre (desktop) ou FAB du service (mobile).
  await page.getByTestId('music-add').click();
  await page.getByTestId('music-add-term').locator('input').fill(term);
  const result = page.getByTestId('music-add-result');
  await expect(result).toHaveCount(1);
  await result.click();
  await expect(page.getByTestId('music-add-form')).toBeVisible();
  await page.getByTestId('music-add-confirm').click();
  await expect(page.getByText(`« ${name} » ajouté.`)).toBeVisible();
  await expect(page.getByTestId('artist-title')).toHaveText(name);
});

test('onglets « Sorties » et « File d’attente »', async ({ page, isMobile }) => {
  await openLibrary(page);
  const nav = 'lidarr-nav';
  await openServicePage(page, isMobile, { nav, tab: 'Sorties', bottomLabel: 'Sorties' });
  await expect(page).toHaveURL(/\/musique\/sorties$/);
  const upcoming = page.getByTestId('music-releases-upcoming');
  await expect(upcoming.getByTestId('music-release')).toHaveCount(1);
  await expect(upcoming).toContainText('Lumières du Large');

  await openServicePage(page, isMobile, {
    nav,
    tab: "File d'attente",
    bottomLabel: "File d'attente",
  });
  await expect(page).toHaveURL(/\/musique\/file-attente$/);
  const item = page.getByTestId('music-queue-item');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('Brise-Lames');
  await item.getByTestId('music-queue-delete').click();
  await page.getByTestId('music-queue-delete-confirm').click();
  await expect(page.getByTestId('music-queue-item')).toHaveCount(0);
});

test('engrenage de la page Musique : qualité de l’instance, puis retour', async ({ page }) => {
  await openLibrary(page);
  await page.getByTestId('arr-settings').click();
  await expect(page).toHaveURL(/\/medias\/musique\/lidarr\/qualite$/);
  await expect(page.getByTestId('quality-profile-row')).toHaveCount(2);
  await expect(page.getByTestId('quality-profile-row').first()).toContainText('Lossless');
  const back = page.getByTestId('settings-back');
  await expect(back).toHaveAttribute('href', /\/medias\/musique\/musique$/);
  await back.click();
  await expect(page.getByTestId('music-grid')).toBeVisible();
});

test('administration : profil de métadonnées et dossier racine ajoutés', async ({ page }) => {
  await openServiceAdmin(page, 'lidarr', 'instance-settings-musique', 'lidarr-metadata-profiles');
  await expect(page).toHaveURL(/\/medias\/musique\/lidarr\/profils-metadonnees$/);
  const rows = page.getByTestId('metadata-profile-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Album, EP');

  await page.getByTestId('metadata-profile-add').click();
  const dialog = page.getByTestId('arr-admin-dialog');
  await dialog.getByTestId('metadata-profile-name').locator('input').fill('Singles');
  await dialog
    .getByTestId('metadata-profile-primaryAlbumTypes')
    .getByLabel('Single', { exact: true })
    .check();
  await dialog
    .getByTestId('metadata-profile-releaseStatuses')
    .getByLabel('Official', { exact: true })
    .check();
  await dialog.getByTestId('arr-admin-dialog-save').click();
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ hasText: 'Singles' })).toContainText('Official');

  await page.goto('/medias/musique/lidarr/dossiers-racine');
  const folders = page.getByTestId('root-folder-row');
  await expect(folders).toHaveCount(1);
  await page.getByTestId('root-folder-add').click();
  await expect(dialog.getByTestId('root-folder-quality')).toContainText('Lossless');
  await dialog.getByTestId('root-folder-path').locator('input').fill('/data/flac');
  await dialog.getByTestId('arr-admin-dialog-save').click();
  await expect(folders).toHaveCount(2);
  await expect(folders.filter({ hasText: '/data/flac' })).toContainText('flac');
});

test('calendrier commun : sorties d’albums, fiche album au clic', async ({ page }) => {
  const day = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  const agenda = page.getByTestId('calendar-day');
  // Les albums non suivis (masqués par défaut) sont couverts par les tests Vitest.
  // EP à paraître dans 20 jours : la fiche de l'album s'ouvre.
  await page.goto(`/calendrier?date=${day(20)}`);
  const ep = agenda.getByTestId('calendar-event').filter({ hasText: 'Lumières du Large' });
  await expect(ep).toContainText('Les Phares');
  await ep.click();
  await expect(page).toHaveURL(/\/medias\/musique\/musique\/albums\/13$/);
});
