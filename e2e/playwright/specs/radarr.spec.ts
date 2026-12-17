// SPDX-License-Identifier: AGPL-3.0-or-later
// Parcours principal Radarr (P2.8), en desktop et en mobile, contre le faux
// Radarr : bibliothèque et filtre, fiche et suivi, recherche interactive et
// grab (le film entre dans la file), ajout d'un film, pages de l'instance.

import { expect, test, type Page } from '@playwright/test';
import { LIBRARY, MOCKS_URL } from './env';
import { librarySearch, openServiceAdmin, openServicePage, userPage } from './nav';
import { checkPosterZoom, fakePoster } from './poster';

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/radarr/__reset`);
});

// Hubarr garde la bibliothèque en cache (45 s) : après la remise à zéro du faux
// Radarr, elle peut encore montrer un film ajouté par un test précédent. Les
// tests ne dépendent donc pas du total.
async function openLibrary(page: Page, query = ''): Promise<void> {
  await page.goto(`${LIBRARY}${query}`);
  await expect(page.getByTestId('movies-stats')).toBeVisible();
  await expect(page.getByTestId('movies-content')).toBeVisible();
}

test('bibliothèque : filtre, fiche, affiche agrandie et suivi', async ({ page, isMobile }) => {
  await fakePoster(page);
  await openLibrary(page);
  await (await librarySearch(page, isMobile, 'movies-search')).fill('Orbite');
  await expect(page).toHaveURL(/q=Orbite/);
  const content = page.getByTestId('movies-content');
  await expect(content).toContainText('Orbite Basse II');
  await expect(content).not.toContainText('Archipel');

  await content.getByText('Orbite Basse II', { exact: true }).first().click();
  const detail = page.getByTestId('movie-detail');
  await expect(detail.getByTestId('movie-title')).toHaveText('Orbite Basse II (2022)');
  // Affiche agrandie au clic (ticket #204).
  await checkPosterZoom(page, 'Orbite Basse II');
  // Onglets dans l'URL (plan des écarts C1) : informations techniques dans
  // « Fichiers », équipe dans « Distribution ».
  await detail.getByTestId('detail-tab-fichiers').click();
  await expect(page).toHaveURL(/onglet=fichiers/);
  await expect(detail.getByTestId('movie-techinfo')).toContainText('WEBDL-2160p');
  await detail.getByTestId('detail-tab-distribution').click();
  await expect(detail.getByTestId('movie-crew')).toContainText('Inès Morel');
  await detail.getByTestId('detail-tab-apercu').click();

  // Rangée d'actions du bandeau (desktop) ou barre d'actions fixe (mobile, bouton carré nommé).
  const monitor = page.getByTestId('movie-monitor');
  await expect(monitor).toHaveAccessibleName('Ne plus suivre');
  await monitor.click();
  await expect(monitor).toHaveAccessibleName('Suivre');

  // Fiche en page (D130) : « Retour » ramène à la bibliothèque filtrée.
  await expect(page).toHaveURL(/\/films\/\d+$/);
  await detail.getByTestId('movie-detail-close').click();
  await expect(page.getByTestId('movie-detail')).toBeHidden();
  await expect(page).toHaveURL(/q=Orbite/);
});

test('fiche : recherche interactive et grab, le film entre dans la file', async ({ page }) => {
  await openLibrary(page);
  await expect(page.getByTestId('queue-count')).toHaveText('1');
  // L'ancien lien profond `?open=` mène à la page du film.
  await page.goto(`${LIBRARY}?open=7`);
  await expect(page).toHaveURL(/\/films\/7$/);
  const detail = page.getByTestId('movie-detail');
  await expect(detail.getByTestId('movie-title')).toHaveText('Minuit à Valparaíso (2023)');
  await page.getByTestId('movie-interactive').click();
  // Releases en feuille (bottom sheet sur mobile, dialogue sur desktop).
  const releases = page.getByTestId('movie-releases');
  await expect(releases.getByTestId('release-row')).toHaveCount(3);
  await releases.getByTestId('release-grab').first().click();
  await expect(detail.getByTestId('movie-feedback')).toContainText('Téléchargement lancé');
  await page.keyboard.press('Escape');
  await expect(releases).toBeHidden();
  await detail.getByTestId('movie-detail-close').click();
  await expect(page.getByTestId('queue-count')).toHaveText('2', { timeout: 15_000 });
});

test('fiche : suggestions TMDB, fiche TMDB ou fiche Hubarr', async ({ page }) => {
  await page.goto(`${LIBRARY}/7`);
  const detail = page.getByTestId('movie-detail');
  await expect(detail.getByTestId('movie-title')).toHaveText('Minuit à Valparaíso (2023)');
  // Faux TMDB : recommandations « Le Grand Détour » et « Nébuleuse » ; le
  // doublon est retiré des similaires, où reste « Orbite Basse » (possédé).
  const recommendations = detail.getByTestId('suggestions-recommendations');
  await expect(recommendations).toContainText('Nébuleuse');
  const similar = detail.getByTestId('suggestions-similar');
  await expect(similar).not.toContainText('Le Grand Détour');
  await recommendations.getByTestId('media-card-movie-9801').click();
  const tmdb = page.getByTestId('tmdb-detail');
  await expect(tmdb).toContainText('Nébuleuse');
  await tmdb.getByTestId('dialog-close').click();
  await expect(tmdb).toBeHidden();
  await similar.getByTestId('media-card-movie-9001').click();
  await expect(page).toHaveURL(/\/films\/1$/);
  await expect(detail.getByTestId('movie-title')).toHaveText('Orbite Basse (2019)');
});

test('fiche : « Me notifier des sorties », suivi listé dans le Profil (#458)', async ({
  page,
  isMobile,
}) => {
  await page.goto(`${LIBRARY}/7`);
  const detail = page.getByTestId('movie-detail');
  await expect(detail.getByTestId('movie-title')).toHaveText('Minuit à Valparaíso (2023)');
  // Grand écran : cloche de la rangée d'actions ; mobile : menu « Plus » de la barre.
  const bell = async () => {
    if (isMobile) await page.getByTestId('action-bar-more').click();
    return page.getByTestId('import-follow').last();
  };
  await (await bell()).click();
  await expect(page.getByTestId('toast-region')).toContainText(
    /Rien ne recevra ces notifications|Aucun appareil abonné|Vous serez notifié/,
  );
  if (!isMobile) {
    await expect(detail.getByTestId('import-follow')).toHaveAttribute('aria-pressed', 'true');
    await expect(detail.getByTestId('import-follow')).toHaveAccessibleName('Ne plus me notifier');
  }

  await page.goto('/profil');
  const follows = page.getByTestId('profile-follows');
  const row = follows.getByTestId('profile-follow').filter({ hasText: 'Minuit à Valparaíso' });
  await expect(row).toContainText('Film');
  await row.getByTestId('profile-follow-delete').click();
  await expect(follows.getByTestId('profile-follows-empty')).toBeVisible();
});

test('ajout d’un film depuis la recherche', async ({ page, isMobile }) => {
  await openLibrary(page);
  await page.getByTestId('movies-add').click();
  const dialog = page.getByTestId('add-movie');
  await dialog.getByTestId('add-movie-search').locator('input').fill('Détour');
  await expect(dialog.getByTestId('add-movie-result-item')).toHaveCount(2);
  await dialog.getByTestId('add-movie-result-item').first().getByTestId('add-movie-pick').click();
  await expect(dialog.getByTestId('add-movie-form')).toContainText('Le Grand Détour (2020)');
  // « Retour » : la recherche et ses résultats sont conservés.
  await dialog.getByTestId('add-movie-back').click();
  await expect(dialog.getByTestId('add-movie-form')).toBeHidden();
  await expect(dialog.getByTestId('add-movie-search').locator('input')).toHaveValue('Détour');
  await expect(dialog.getByTestId('add-movie-result-item')).toHaveCount(2);
  await dialog.getByTestId('add-movie-result-item').first().getByTestId('add-movie-pick').click();
  await expect(dialog.getByTestId('add-movie-form')).toContainText('Le Grand Détour (2020)');
  await dialog.getByTestId('add-movie-confirm').click();
  await expect(dialog.getByTestId('add-movie-result')).toContainText('Le Grand Détour');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  // Le film ajouté apparaît dans la bibliothèque (relue après l'ajout).
  await (await librarySearch(page, isMobile, 'movies-search')).fill('Détour');
  await expect(page.getByTestId('movies-content')).toContainText('Le Grand Détour');
});

test('pages de l’instance : manquants, historique, collections, système', async ({
  page,
  isMobile,
}) => {
  await openLibrary(page);
  const nav = 'radarr-nav';

  await openServicePage(page, isMobile, { nav, tab: 'Manquants', bottomLabel: 'Manquants' });
  await expect(page).toHaveURL(/\/films\/manquants$/);
  await expect(page.getByTestId('missing-row').first()).toBeVisible();
  // Tri par titre puis recherche : l'URL porte les critères, la liste suit.
  const titles = page.getByTestId('missing-row').locator('.v-list-item-title a');
  await page.getByTestId('missing-sort').click();
  await page.getByRole('option', { name: 'Titre (A → Z)' }).click();
  await expect(page).toHaveURL(/sort=title-asc/);
  const sorted = await titles.allTextContents();
  expect(sorted).toEqual(
    [...sorted].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })),
  );
  const first = sorted[0] ?? '';
  await page.getByTestId('missing-search-field').locator('input').fill(first);
  await expect(page).toHaveURL(/q=/);
  await expect(titles.first()).toHaveText(first);

  // Mobile : l'historique est dans « Serveur » (P5c.6, D143).
  await openServicePage(page, isMobile, { nav, tab: 'Historique', serverItem: 'radarr-history' });
  await expect(page.getByTestId('history-row').first()).toBeVisible();
  await page.getByTestId('history-filter-1').click();
  await expect(page).toHaveURL(/eventType=1/);

  await openServicePage(page, isMobile, {
    nav,
    tab: 'Collections',
    serverItem: 'radarr-collections',
  });
  await expect(page.getByTestId('collection-card')).toHaveCount(1);
  await page.getByTestId('collection-monitor').click();
  await expect(page.getByTestId('collection-monitor')).toHaveText('Ne plus suivre');

  // État du système : administration, depuis les paramètres de Hubarr (P5c.4, D140).
  await openServiceAdmin(page, 'radarr', 'instance-settings-films', 'radarr-system');
  await expect(page.getByTestId('system-status')).toContainText('5.14.0.9383');
  await expect(page.getByTestId('system-health')).toContainText('Un indexeur ne répond pas');
});

test('accueil « À traiter » : manquants sortis, lien vers le filtre « Sortis » (#564)', async ({
  page,
}) => {
  // Faux Radarr : Brise-Glace sorti en physique seulement (compté), Les
  // Veilleurs de Lune sorti en salles seulement, Tempête sur Ys en salles et
  // Orbite Basse III annoncé (non comptés). Le nombre exact n'est pas vérifié :
  // la lecture « À traiter » est partagée 5 min entre les tests.
  await page.goto('/tableau-de-bord');
  const row = page.getByTestId('attention-missing-radarr-films');
  await expect(row).toContainText(/\d+ films? manquants? surveillés?/);
  await row.getByTestId('attention-open').click();
  await expect(page).toHaveURL(/\/films\/manquants\?status=released$/);
  const rows = page.getByTestId('missing-row');
  await expect(rows.filter({ hasText: 'Brise-Glace' })).toHaveCount(1);
  for (const title of ['Les Veilleurs de Lune', 'Tempête sur Ys', 'Orbite Basse III'])
    await expect(rows.filter({ hasText: title })).toHaveCount(0);
});

test('lecture seule : ni alertes, ni profil ni dossier de collection ; « Manquants » espacé (#414)', async ({
  page,
  browser,
}, info) => {
  const { context, user } = await userPage(page, browser, info, 'films-lecture', {
    'radarr:films': 'read',
  });

  await openLibrary(user);
  await expect(user.getByTestId('movies-warning')).toHaveCount(0);
  expect((await user.request.get('/api/medias/films/films/warnings')).status()).toBe(403);

  await user.goto(`${LIBRARY}/collections`);
  await user.getByTestId('collection-card').locator('button').first().click();
  await expect(user.getByTestId('collection-movie')).toContainText(['Orbite Basse : Origines']);
  await expect(user.locator('.collection-config')).toHaveCount(0);
  await expect(user.locator('[data-test="collection-add"]:visible')).toHaveCount(0);

  // Titre et année séparés d'un espace visible (tous les comptes).
  await user.goto(`${LIBRARY}/manquants`);
  const title = user.getByTestId('missing-row').first().locator('.v-list-item-title');
  const link = await title.locator('a').boundingBox();
  const year = await title.locator('span').boundingBox();
  expect(link && year && year.x - (link.x + link.width)).toBeGreaterThan(2);
  await context.close();
});

test('onglet « File d’attente » : fiche du film, actualiser la liste, actualiser et scanner (P5c.6, V18)', async ({
  page,
  isMobile,
}) => {
  await openLibrary(page);
  await openServicePage(page, isMobile, {
    nav: 'radarr-nav',
    tab: "File d'attente",
    bottomLabel: "File d'attente",
  });
  await expect(page).toHaveURL(/\/films\/file-attente$/);
  await expect(page.getByTestId('queue-item').first()).toBeVisible();
  await page.getByTestId('queue-page-reload').click();
  await expect(page.getByTestId('queue-item').first()).toBeVisible();
  await expect(page.getByTestId('queue-import')).toHaveCount(0);
  await expect(page.getByTestId('queue-grab-all')).toHaveCount(0);
  await page.getByTestId('queue-refresh-scan').first().click();
  await expect(page.getByText(/Commande lancée/)).toBeVisible();
  await page.getByTestId('queue-open').first().click();
  await expect(page).toHaveURL(/\/films\/\d+$/);
});

test('bibliothèque : onglet « Seuil qualité », filtres actifs en puces', async ({ page }) => {
  await page.goto(`${LIBRARY}?genre=Drama`);
  const chips = page.getByTestId('active-filters');
  await expect(chips).toContainText('Drama');
  await page.getByTestId('active-filters-clear').click();
  await expect(chips).toBeHidden();
  await expect(page).not.toHaveURL(/genre=/);
  await page.getByTestId('status-cutoff').first().click();
  await expect(page).toHaveURL(/\/films\/cutoff/);
});

test('bibliothèque : filtre « Langue manquante » (#324)', async ({ page, isMobile }) => {
  await openLibrary(page);
  if (isMobile) await page.getByTestId('movies-filters-open').click();
  else await page.getByTestId('movies-filters-toggle').click();
  await page.getByTestId('filter-missing-lang').locator('.v-field').click();
  await page.getByRole('option', { name: 'Français', exact: true }).click();
  if (isMobile) await page.getByTestId('movies-filters-apply').click();
  await expect(page).toHaveURL(/missing_lang=fr/);
  const content = page.getByTestId('movies-content');
  // « Archipel » : ni audio ni sous-titre français ; « Ascenseur pour Kepler » a des sous-titres.
  await expect(content).toContainText('Archipel');
  await expect(content).not.toContainText('Ascenseur pour Kepler');
  await expect(content).not.toContainText('Orbite Basse');
  await expect(page.getByTestId('active-filters')).toContainText(
    'Langue manquante : Français (ni audio ni sous-titre)',
  );

  // Audio seul : le film sous-titré en français apparaît aussi.
  await openLibrary(page, '?missing_lang=fr&missing_track=audio');
  await expect(content).toContainText('Ascenseur pour Kepler');
  await expect(content).toContainText('Archipel');
});
