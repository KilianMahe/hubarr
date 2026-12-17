// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Livres (Chaptarr, lot 36), en desktop et en mobile, contre le faux
// Chaptarr : bibliothèque (filtre par type de média, recherche), fiche livre
// et fichiers, fiche auteur et suivi par format, ajout d'un livre (ajouté, en
// attente, ambigu, refusé, serveur de métadonnées indisponible), onglets
// « Auteurs », « Séries » (#500, fiche série), « Sorties » et « File d'attente ». Administration (lot 36b) :
// engrenage de la page vers les paramètres de Chaptarr (qualité), profils de
// qualité par format, profils de métadonnées et dossiers racine typés.
// Calendrier commun (lot 36c) : sorties de livres, fiche du livre au clic.

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL } from './env';
import { librarySearch, openServiceAdmin, openServicePage } from './nav';

const BOOKS = '/livres';

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/chaptarr/__reset`);
});

// Hubarr garde la bibliothèque en cache (60 s) : les tests ne dépendent ni du
// total ni du suivi d'un livre modifié par un autre test.
async function openLibrary(page: Page, query = ''): Promise<void> {
  await page.goto(`${BOOKS}${query}`);
  await expect(page.getByTestId('books-grid')).toBeVisible();
}

test('bibliothèque : type de média, recherche, fiche livre, fiche auteur', async ({
  page,
  isMobile,
}) => {
  await openLibrary(page);
  const grid = page.getByTestId('books-grid');

  // Filtre « Livres audio » : badge de type sur chaque carte.
  await page.getByTestId('books-media-audiobook').click();
  await expect(page).toHaveURL(/media=audiobook/);
  // Le test d'ajout crée un livre audio : seul le type des cartes compte.
  await expect(grid.getByTestId('book-media-audiobook').first()).toBeVisible();
  await expect(grid.getByTestId('book-media-ebook')).toHaveCount(0);
  await expect(grid).not.toContainText('Orbite basse');

  await openLibrary(page);
  await (await librarySearch(page, isMobile, 'books-search')).fill('orbite');
  await expect(page).toHaveURL(/search=orbite/);
  await expect(grid.getByTestId('book-card')).toHaveCount(1);
  await grid.getByText('Orbite basse', { exact: true }).first().click();

  // Fiche livre : auteur, aucun fichier, recherche.
  const detail = page.getByTestId('book-detail');
  await expect(page).toHaveURL(/\/livres\/21$/);
  await expect(detail.getByTestId('book-title')).toHaveText('Orbite basse');
  await expect(detail.getByTestId('book-author')).toHaveText('Bastien Ardoise');
  await expect(detail.getByTestId('book-files')).toContainText('Aucun fichier');
  await page.getByTestId('book-search').click();
  await expect(page.getByText('Recherche lancée pour « Orbite basse ».')).toBeVisible();

  // Fiche auteur : livres, suivi du seul format configuré (livres).
  await detail.getByTestId('book-author').click();
  const author = page.getByTestId('author-detail');
  await expect(page).toHaveURL(/\/livres\/auteurs\/2$/);
  await expect(author.getByTestId('author-title')).toHaveText('Bastien Ardoise');
  await expect(author.getByTestId('author-book-row')).toHaveCount(2);
  await expect(author.getByTestId('author-format-audiobook')).toHaveCount(0);
  const monitor = page.getByTestId('author-monitor-ebook');
  await expect(monitor).toHaveAccessibleName('Ne plus suivre les livres');
  await monitor.click();
  await expect(monitor).toHaveAccessibleName('Suivre les livres');
});

test('fiche d’un livre audio : narrateur, durée, fichier', async ({ page }) => {
  await page.goto(`${BOOKS}/12`);
  const detail = page.getByTestId('book-detail');
  await expect(detail.getByTestId('book-title')).toHaveText('Les Marées de septembre');
  await expect(detail.getByTestId('book-media-audiobook')).toBeVisible();
  await expect(detail).toContainText('Lu par Jeanne Lecteur');
  await expect(detail).toContainText('9 h 00');
  await expect(detail.getByTestId('book-file')).toContainText('.m4b');
});

test('ajout d’un livre : ajouté, en attente, ambigu, refusé, indisponible', async ({
  page,
  isMobile,
}) => {
  await openLibrary(page);
  // Bouton de l'en-tête (desktop) ou FAB du service (mobile).
  await page.getByTestId('books-add').click();
  const term = page.getByTestId('books-add-term').locator('input');
  const result = page.getByTestId('books-add-result');

  // Serveur de métadonnées indisponible.
  await term.fill('panne');
  await expect(page.getByTestId('books-add-search-error')).toContainText(
    'momentanément indisponible',
  );

  // Refus déclaré : motif affiché, bouton d'ajout désactivé.
  await term.fill('recueil');
  await result.filter({ hasText: 'Le Recueil refusé' }).click();
  await page.getByTestId('books-add-confirm').click();
  await expect(page.getByTestId('books-add-refused')).toContainText('omnibus');
  await expect(page.getByTestId('books-add-confirm')).toBeDisabled();
  await page.getByTestId('books-add-back').click();

  // Plusieurs exemplaires : choix d'un candidat, qui ouvre sa fiche.
  await term.fill('double');
  await result.filter({ hasText: 'Le Double exemplaire' }).click();
  await page.getByTestId('books-add-confirm').click();
  const candidates = page.getByTestId('books-add-candidate');
  await expect(candidates).toHaveCount(2);
  await candidates.filter({ hasText: 'Livre audio' }).click();
  await expect(page).toHaveURL(/\/livres\/12$/);

  // Ajout en attente des métadonnées, puis ajout réussi en livre audio.
  await openLibrary(page);
  await page.getByTestId('books-add').click();
  await term.fill('attente');
  await result.filter({ hasText: 'La Bibliothèque en attente' }).click();
  await page.getByTestId('books-add-confirm').click();
  await expect(page.getByText(/Chaptarr prépare les métadonnées/)).toBeVisible();

  await page.getByTestId('books-add').click();
  await page.getByTestId('books-add-media-audiobook').click();
  await term.fill('jardin');
  await result.filter({ hasText: 'Le Jardin des sémaphores' }).click();
  await expect(page.getByTestId('books-add-root')).toContainText('/audiobooks');
  await page.getByTestId('books-add-confirm').click();
  await expect(page.getByText('« Le Jardin des sémaphores » ajouté.')).toBeVisible();
  await expect(page.getByTestId('book-title')).toHaveText('Le Jardin des sémaphores');
  await expect(page.getByTestId('book-detail').getByTestId('book-media-audiobook')).toBeVisible();
  // Le projet mobile ouvre la même fiche : la barre d'actions la reprend.
  if (isMobile) await expect(page.getByTestId('book-search')).toBeVisible();
});

test('onglets « Auteurs », « Sorties » et « File d’attente »', async ({ page, isMobile }) => {
  await openLibrary(page);
  const nav = 'chaptarr-nav';
  // Image d'auteur : Chaptarr renvoie `poster-250.jpg`, la taille n'est pas doublée (#499).
  const authorImage = page.waitForResponse((response) =>
    /\/api\/livres\/images\/author\/\d+\/poster-250\.jpg$/.test(response.url()),
  );
  await openServicePage(page, isMobile, { nav, tab: 'Auteurs', bottomLabel: 'Auteurs' });
  await expect(page).toHaveURL(/\/livres\/auteurs$/);
  await expect(page.getByTestId('author-card')).toHaveCount(3);
  expect((await authorImage).status()).toBe(200);

  await openServicePage(page, isMobile, { nav, tab: 'Sorties', bottomLabel: 'Sorties' });
  await expect(page).toHaveURL(/\/livres\/sorties$/);
  const upcoming = page.getByTestId('books-releases-upcoming');
  await expect(upcoming.getByTestId('books-release')).toHaveCount(1);
  await expect(upcoming).toContainText('Le Phare des brumes');

  await openServicePage(page, isMobile, {
    nav,
    tab: "File d'attente",
    bottomLabel: "File d'attente",
  });
  await expect(page).toHaveURL(/\/livres\/file-attente$/);
  const items = page.getByTestId('books-queue-item');
  await expect(items).toHaveCount(2);
  await expect(items.filter({ hasText: 'Le Phare des brumes' })).toContainText(
    'Import en attente de confirmation',
  );
  await items.filter({ hasText: 'Orbite basse' }).getByTestId('books-queue-delete').click();
  await page.getByTestId('books-queue-delete-confirm').click();
  await expect(page.getByTestId('books-queue-item')).toHaveCount(1);
});

test('onglet « Séries » : une série par format, fiche dans l’ordre de la série (#500)', async ({
  page,
  isMobile,
}) => {
  await openLibrary(page);
  await openServicePage(page, isMobile, {
    nav: 'chaptarr-nav',
    tab: 'Séries',
    bottomLabel: 'Séries',
  });
  await expect(page).toHaveURL(/\/livres\/series$/);
  // Les cinq onglets restent atteignables sur mobile (rangée défilante sous le titre).
  if (isMobile) {
    await expect(
      page.getByTestId('route-tabs').getByRole('link', { name: "File d'attente" }),
    ).toBeAttached();
  }
  const cards = page.getByTestId('series-card');
  await expect(cards).toHaveCount(2);
  await expect(page.getByTestId('chaptarr-nav')).toContainText('2 séries');
  const ebook = cards.filter({ has: page.getByTestId('book-media-ebook') });
  await expect(ebook).toContainText('Saga des côtes');
  await expect(ebook).toContainText('1/2');

  await ebook.click();
  await expect(page).toHaveURL(/\/livres\/series\/1$/);
  const detail = page.getByTestId('series-detail');
  await expect(detail.getByTestId('series-title')).toHaveText('Saga des côtes');
  await expect(detail.getByTestId('series-meta')).toContainText('3 titres dans la série');
  const rows = detail.getByTestId('series-book-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('Tome 1');
  await expect(rows.nth(0)).toContainText('Les Marées de septembre');
  await expect(rows.nth(1)).toContainText('Tome 2');
  await expect(rows.nth(1)).toContainText('Le Phare des brumes');

  // Un livre ouvre sa fiche ; le retour ramène à la série puis à l'onglet.
  await rows.nth(1).click();
  await expect(page).toHaveURL(/\/livres\/13$/);
  await expect(page.getByTestId('book-title')).toHaveText('Le Phare des brumes');
  await page.goBack();
  await expect(page).toHaveURL(/\/livres\/series\/1$/);
  await page.getByTestId('series-back').click();
  await expect(page).toHaveURL(/\/livres\/series$/);
});

test('série absente : message d’erreur (#500)', async ({ page }) => {
  await page.goto(`${BOOKS}/series/99`);
  await expect(page.getByText('Série introuvable dans Chaptarr.')).toBeVisible();
});

test('engrenage de la page Livres : qualité de Chaptarr, puis retour', async ({ page }) => {
  await openLibrary(page);
  await page.getByTestId('arr-settings').click();
  await expect(page).toHaveURL(/\/livres\/qualite$/);
  const rows = page.getByTestId('quality-profile-row');
  await expect(rows).toHaveCount(2);
  await expect(
    rows.filter({ hasText: 'Livre audio' }).getByTestId('book-media-audiobook'),
  ).toBeVisible();
  const back = page.getByTestId('settings-back');
  await expect(back).toHaveAttribute('href', /\/livres$/);
  await back.click();
  await expect(page.getByTestId('books-grid')).toBeVisible();
});

test('administration : profil de qualité, profil de métadonnées et dossier racine ajoutés', async ({
  page,
}) => {
  await openServiceAdmin(page, 'chaptarr', 'service-settings-chaptarr', 'chaptarr-quality');
  await expect(page).toHaveURL(/\/livres\/qualite$/);
  const dialog = page.getByTestId('arr-admin-dialog');

  // Profil de qualité d'un format : qualités de son modèle (livres audio).
  const profiles = page.getByTestId('quality-profile-row');
  await expect(profiles).toHaveCount(2);
  await page.getByTestId('quality-profile-add').click();
  await page.getByTestId('quality-profile-add-audiobook').click();
  await expect(dialog.getByTestId('quality-profile-format')).toContainText('Livre audio');
  await expect(dialog).toContainText('M4B');
  await expect(dialog).not.toContainText('EPUB');
  await dialog.getByTestId('quality-profile-name').locator('input').fill('Audio HQ');
  await dialog.getByTestId('arr-admin-dialog-save').click();
  await expect(profiles).toHaveCount(3);
  await expect(
    profiles.filter({ hasText: 'Audio HQ' }).getByTestId('book-media-audiobook'),
  ).toBeVisible();

  // Profil de métadonnées : type, minimum de pages, omnibus écartés.
  await page.goto('/livres/profils-metadonnees');
  const metadata = page.getByTestId('metadata-profile-row');
  await expect(metadata).toHaveCount(2);
  await expect(metadata.first()).toContainText('fre, eng');
  await page.getByTestId('metadata-profile-add').click();
  // Le nom prend le focus à la fin de l'ouverture (`autofocus`) : saisir avant
  // enverrait les pages dans le nom (« Romans200 »).
  const name = dialog.getByTestId('metadata-profile-name').locator('input');
  await expect(name).toBeFocused();
  await name.fill('Romans');
  await dialog.getByTestId('metadata-profile-pages').locator('input').fill('200');
  await dialog.getByTestId('metadata-profile-skipOmnibus').locator('input').check();
  await dialog.getByTestId('arr-admin-dialog-save').click();
  await expect(metadata).toHaveCount(3);
  await expect(metadata.filter({ hasText: 'Romans' })).toContainText('200 pages minimum');

  // Dossier racine mixte : profils des deux formats.
  await page.goto('/livres/dossiers-racine');
  const folders = page.getByTestId('root-folder-row');
  await expect(folders).toHaveCount(2);
  await expect(folders.first()).toContainText('Livres');
  await page.getByTestId('root-folder-add').click();
  await expect(dialog.getByTestId('root-folder-quality-audiobook')).toHaveCount(0);
  await dialog.getByTestId('root-folder-type').click();
  await page.getByRole('option', { name: 'Mixte' }).click();
  await expect(dialog.getByTestId('root-folder-quality-audiobook')).toContainText('Livre audio');
  await expect(dialog.getByTestId('root-folder-quality-ebook')).toContainText('eBook');
  await dialog.getByTestId('root-folder-path').locator('input').fill('/data/mix');
  await dialog.getByTestId('arr-admin-dialog-save').click();
  await expect(folders).toHaveCount(3);
  await expect(folders.filter({ hasText: '/data/mix' })).toContainText('Mixte');
});

test('calendrier commun : sortie d’un livre, type « Livres », fiche du livre au clic', async ({
  page,
  isMobile,
}) => {
  const day = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/calendrier?date=${day}`);
  const agenda = page.getByTestId('calendar-day');
  const book = agenda.getByTestId('calendar-event').filter({ hasText: 'Le Phare des brumes' });
  await expect(book).toContainText('Adèle Marronnier · Livre');
  // Type « Livres » (segmenté de l'en-tête, sur grand écran).
  if (!isMobile) {
    await page.getByTestId('calendar-kind-book').click();
    await expect(agenda.getByTestId('calendar-event')).toHaveCount(1);
  }
  await book.click();
  await expect(page).toHaveURL(/\/livres\/13$/);
});
