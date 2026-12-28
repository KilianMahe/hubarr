// SPDX-License-Identifier: AGPL-3.0-or-later
// Parcours principal Sonarr (P3a.4), en desktop et en mobile, contre le faux
// Sonarr : bibliothèque et filtre, fiche et suivi, recherche d'un épisode et
// recherche interactive d'une saison (les épisodes entrent dans la file),
// import d'un téléchargement bloqué, ajout d'une série, pages de l'instance,
// redirection de la page d'une série.

import { expect, test, type Page } from '@playwright/test';
import { LIBRARY, MOCKS_URL, SERIES_LIBRARY } from './env';
import { librarySearch, openServiceAdmin, openServicePage, userPage } from './nav';
import { checkPosterZoom, fakePoster } from './poster';

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/sonarr/__reset`);
});

// Hubarr garde la bibliothèque en cache (45 s) : les tests ne dépendent pas du total.
async function openLibrary(page: Page, query = ''): Promise<void> {
  await page.goto(`${SERIES_LIBRARY}${query}`);
  await expect(page.getByTestId('series-stats')).toBeVisible();
  await expect(page.getByTestId('series-content')).toBeVisible();
}

test('bibliothèque : filtre, fiche, affiche agrandie et suivi', async ({ page }) => {
  await fakePoster(page);
  await openLibrary(page);
  await page.getByTestId('status-ended').click();
  await expect(page).toHaveURL(/status=ended/);
  const content = page.getByTestId('series-content');
  await expect(content).toContainText('Brume');
  await expect(content).not.toContainText('Les Veilleurs');

  await content.getByText('Brume', { exact: true }).first().click();
  const detail = page.getByTestId('series-detail');
  await expect(detail.getByTestId('series-title')).toHaveText('Brume (2016)');
  // Affiche agrandie au clic (ticket #204).
  await checkPosterZoom(page, 'Brume');
  await expect(detail.getByTestId('episode-row')).toHaveCount(4);

  // Rangée d'actions du bandeau (desktop) ou barre d'actions fixe (mobile, bouton carré nommé).
  const monitor = page.getByTestId('series-monitor');
  await expect(monitor).toHaveAccessibleName('Ne plus suivre');
  await monitor.click();
  await expect(monitor).toHaveAccessibleName('Suivre');

  // Fiche en page (D130, page n° 195) : « Retour » ramène à la bibliothèque.
  await expect(page).toHaveURL(/\/series\/\d+$/);
  await detail.getByTestId('series-detail-close').click();
  await expect(page.getByTestId('series-detail')).toBeHidden();
  await expect(page.getByTestId('series-content')).toBeVisible();
});

test('fiche : recherche d’un épisode puis recherche interactive de la saison', async ({ page }) => {
  await openLibrary(page);
  await expect(page.getByTestId('series-queue-count')).toHaveText('1');
  await page.goto(`${SERIES_LIBRARY}?open=1`);
  await expect(page).toHaveURL(/\/series\/1$/);
  const detail = page.getByTestId('series-detail');
  await expect(detail.getByTestId('series-title')).toHaveText('Les Veilleurs (2021)');
  // Saison 2 ouverte : les épisodes 5 et 6 manquent ; le dernier en premier (V20).
  const rows = detail.getByTestId('episode-row');
  await expect(rows).toHaveCount(6);
  await expect(rows.first()).toContainText('6');
  await rows.first().getByTestId('episode-search').click();
  await expect(detail.getByTestId('series-detail-banner')).toContainText(
    'téléchargement(s) lancé(s)',
  );
  // L'épisode mis en file n'est plus « Manquant » : il est en téléchargement.
  await expect(rows.first().locator('.episode__status')).toHaveText('En téléchargement · 25 %');

  // Actions secondaires de la saison dans son menu « ⋮ » (téléporté).
  await detail.getByTestId('season-menu').first().click();
  await page.getByTestId('season-interactive').click();
  // Releases en feuille (bottom sheet sur mobile, dialogue sur desktop).
  const sheet = page.getByTestId('series-releases');
  await expect(sheet.getByTestId('release-row')).toHaveCount(2);
  await expect(sheet.getByTestId('release-label').first()).toContainText('Saison 2');
  await sheet.getByTestId('release-grab').first().click();
  await expect(detail.getByTestId('series-detail-banner')).toContainText('Téléchargement lancé');
  await page.getByTestId('series-panel-back').click();
  await expect(sheet).toBeHidden();
  await expect(detail.getByTestId('series-seasons')).toBeVisible();

  await detail.getByTestId('series-detail-close').click();
  await expect(page.getByTestId('series-queue-count')).not.toHaveText('1', { timeout: 15_000 });
});

test('fiche : informations d’un épisode en modale, avec le chemin du fichier', async ({ page }) => {
  await page.goto(`${SERIES_LIBRARY}?open=1`);
  const detail = page.getByTestId('series-detail');
  await expect(detail.getByTestId('series-title')).toHaveText('Les Veilleurs (2021)');
  // Saison 2 : E6, E5 manquants, puis E4 téléchargé.
  await detail.getByTestId('episode-row').nth(2).getByTestId('episode-open').click();
  const info = page.getByTestId('episode-info');
  await expect(info).toBeVisible();
  await expect(info.getByTestId('episode-info-path')).toContainText(
    '/tv/Les Veilleurs/Season 02/Les Veilleurs - S02E04.mkv',
  );
  await expect(info.getByTestId('episode-info-quality')).toContainText('WEBDL-1080p');
  await page.getByTestId('dialog-close').click();
  await expect(info).toBeHidden();
});

test('lecture seule : ni alertes ni Réglages ; Fichiers lisibles, film compris (#415)', async ({
  page,
  browser,
}, info) => {
  const { context, user } = await userPage(page, browser, info, 'series-lecture', {
    'sonarr:series': 'read',
    'radarr:films': 'read',
  });

  await openLibrary(user);
  await expect(user.getByTestId('series-warning')).toHaveCount(0);
  expect((await user.request.get('/api/medias/series/series/warnings')).status()).toBe(403);

  // Adresse directe vers « Réglages » : onglet par défaut, sans onglet Réglages.
  await user.goto(`${SERIES_LIBRARY}/1?onglet=reglages`);
  const detail = user.getByTestId('series-detail');
  await expect(detail.getByTestId('series-title')).toHaveText('Les Veilleurs (2021)');
  await expect(user.getByTestId('detail-tab-saisons')).toHaveAttribute('aria-selected', 'true');
  await expect(user.getByTestId('detail-tab-reglages')).toHaveCount(0);
  await expect(user.getByTestId('series-settings')).toHaveCount(0);

  // Fichiers : la liste en texte, sans case, suppression ni enregistrement.
  await user.getByTestId('detail-tab-fichiers').click();
  await expect(user.getByTestId('series-files-tab')).toBeVisible();
  const row = user.getByTestId('series-file-row').first();
  await expect(row).toContainText('WEBDL-1080p');
  await expect(row.locator('button, input')).toHaveCount(0);
  await expect(user.getByTestId('series-file-delete')).toHaveCount(0);
  await expect(user.getByTestId('series-files-save')).toHaveCount(0);

  // Fiche d'un film : pas d'onglet Réglages, les informations du fichier restent.
  await user.goto(`${LIBRARY}/1?onglet=reglages`);
  await expect(user.getByTestId('detail-tab-apercu')).toHaveAttribute('aria-selected', 'true');
  await expect(user.getByTestId('detail-tab-reglages')).toHaveCount(0);
  await user.getByTestId('detail-tab-fichiers').click();
  await expect(user.getByTestId('movie-files-tab')).toBeVisible();
  await context.close();
});

test('file d’attente : actions par ligne, sans import groupé', async ({ page }) => {
  await openLibrary(page);
  await expect(page.getByTestId('series-queue-count')).toHaveText('1');
  await page.getByTestId('series-queue-toggle').click();
  const row = page.getByTestId('series-queue-row');
  await expect(row.getByTestId('queue-refresh-scan')).toBeVisible();
  await expect(row.getByTestId('queue-row-manage')).toBeVisible();
  await expect(page.getByTestId('series-queue-warnings')).toHaveCount(0);
  await expect(page.getByTestId('series-queue-import')).toHaveCount(0);
});

test('ajout d’une série depuis la recherche', async ({ page, isMobile }) => {
  await openLibrary(page);
  await page.getByTestId('series-add').click();
  const dialog = page.getByTestId('add-series');
  await dialog.getByTestId('add-series-search').locator('input').fill('Archipel');
  await expect(dialog.getByTestId('add-series-result-item')).toHaveCount(1);
  await dialog.getByTestId('add-series-result-item').getByTestId('add-series-pick').click();
  await expect(dialog.getByTestId('add-series-form')).toContainText('Archipel Nord (2022)');
  await dialog.getByTestId('add-series-confirm').click();
  await expect(dialog.getByTestId('add-series-result')).toContainText('Série ajoutée');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await (await librarySearch(page, isMobile, 'series-search')).fill('Archipel');
  await expect(page.getByTestId('series-content')).toContainText('Archipel Nord');
});

test('fiche : changer la fiche TVDB en gardant le dossier', async ({ page, request }) => {
  await openLibrary(page);
  await page.getByTestId('series-content').getByText('Brume').first().click();
  await page.getByTestId('detail-tab-reglages').click();
  const path = await page.getByTestId('series-settings').getByLabel('Chemin').first().inputValue();
  const before = new URL(page.url());
  await page.getByTestId('series-rematch-search').locator('input').fill('tvdb:81001');
  await expect(page.getByTestId('series-rematch-result')).toHaveCount(1);
  await page.getByTestId('series-rematch-choose').click();
  const dialog = page.getByTestId('series-rematch-dialog');
  await expect(dialog).toContainText('Brume');
  await expect(dialog).toContainText('Archipel Nord (2022)');
  await dialog.getByTestId('series-rematch-confirm').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('series-detail')).toContainText('Archipel Nord');
  expect(new URL(page.url()).pathname).not.toBe(before.pathname);
  await page.getByTestId('detail-tab-reglages').click();
  await expect(page.getByTestId('series-settings').getByLabel('Chemin').first()).toHaveValue(path);

  // « Brume » revient dans le faux Sonarr ; une modification vide le cache de la
  // bibliothèque (45 s), que les tests suivants liraient sans elle.
  await request.post(`${MOCKS_URL}/sonarr/__reset`);
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const reset = await page.request.post(`/api${before.pathname}/monitor`, {
    data: { monitored: true },
    headers: { 'x-csrf-token': token },
  });
  expect(reset.ok()).toBe(true);
});

test('pages de l’instance : manquants, historique, liste de blocage, système', async ({
  page,
  isMobile,
}) => {
  await openLibrary(page);
  const nav = 'sonarr-nav';

  // Mobile : manquants et historique sont dans « Serveur » (P5c.6, D143).
  await openServicePage(page, isMobile, { nav, tab: 'Manquants', serverItem: 'sonarr-missing' });
  await expect(page).toHaveURL(/\/series\/manquants$/);
  await expect(page.getByTestId('missing-row').first()).toBeVisible();

  await openServicePage(page, isMobile, { nav, tab: 'Historique', serverItem: 'sonarr-history' });
  await expect(page.getByTestId('history-row').first()).toBeVisible();

  await openServicePage(page, isMobile, {
    nav,
    tab: 'Blocklist',
    serverItem: 'sonarr-blocklist',
  });
  await expect(page.getByTestId('blocklist-row')).toHaveCount(1);
  await expect(page.getByTestId('blocklist-row')).toContainText('Brume');

  // État du système : administration, depuis les paramètres de Hubarr (P5c.4, D140).
  await openServiceAdmin(page, 'sonarr', 'instance-settings-series', 'sonarr-system');
  await expect(page.getByTestId('system-status')).toContainText('4.0.20.3014');
});

test('manquants par série : modes d’affichage, recherche interactive, filtre par nombre, tri, recherche par titre, épisodes, affichage mémorisé', async ({
  page,
  isMobile,
}) => {
  const choose = async (mode: string) => {
    if (isMobile) await page.getByTestId('missing-series-view-menu').click();
    await page.getByTestId(`view-${mode}`).click();
    await expect(page.getByTestId('missing-series-content')).toHaveAttribute('data-view', mode);
  };
  await page.goto(`${SERIES_LIBRARY}/manquants`);
  await expect(page.getByTestId('missing-row').first()).toBeVisible();
  // Recherche interactive d'un épisode : releases dans une fenêtre.
  const releases = page.getByTestId('missing-releases-dialog');
  await page.getByTestId('missing-row').first().getByTestId('missing-interactive').click();
  await expect(releases.getByTestId('release-row').first()).toBeVisible();
  await page.getByTestId('missing-releases-close').click();
  await expect(releases).toBeHidden();
  await page.getByTestId('missing-view-series').click();
  await expect(page.getByTestId('missing-row')).toHaveCount(0);
  const series = page.getByTestId('missing-series');
  // Mode d'ouverture de la page Séries : grille sur PC, liste sur mobile.
  await expect(page.getByTestId('missing-series-content')).toHaveAttribute(
    'data-view',
    isMobile ? 'extended' : 'grid',
  );

  // Liste : épisodes sous la série, recherche de la série.
  await choose('extended');
  await expect(series.first().getByTestId('missing-series-count')).toContainText(/manquants?$/);
  await series.first().getByTestId('missing-series-toggle').click();
  await expect(series.first().getByTestId('missing-series-episode').first()).toContainText(
    /S\d+E\d+/,
  );
  const search = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && /\/(\d+|episode)\/search$/.test(response.url()),
  );
  await series.first().getByTestId('missing-series-search').click();
  expect((await search).ok()).toBe(true);

  // Grille et tableau : épisodes dans une fenêtre.
  for (const mode of ['grid', 'table']) {
    await choose(mode);
    await series.first().getByRole('button').first().click();
    const dialog = page.getByTestId('missing-series-dialog');
    await expect(dialog.getByTestId('missing-series-episode').first()).toBeVisible();
    // Recherche interactive de la saison, par-dessus la fenêtre de la série.
    await dialog.getByTestId('missing-season-interactive').first().click();
    await expect(releases.getByTestId('release-label').first()).toContainText('Saison');
    await page.getByTestId('missing-releases-close').click();
    await expect(releases).toBeHidden();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
  await choose('wall');

  // Nombre d'épisodes manquants : quatre par série dans les données de test.
  const all = await series.count();
  await page.getByTestId('missing-count-21-plus').click();
  await expect(page).toHaveURL(/count=21-plus/);
  await expect(page.getByText('Aucun élément ne correspond aux filtres.')).toBeVisible();
  await page.getByTestId('missing-count-2-5').click();
  await expect(page.getByTestId('missing-count-2-5')).toHaveAttribute('aria-pressed', 'true');
  await expect(series).toHaveCount(all);

  // Séries les plus récentes d'abord : années décroissantes, puis croissantes.
  await choose('extended');
  const years = async () =>
    (await series.allInnerTexts()).map((text) => Number(/· (\d{4})/.exec(text)?.[1]));
  const sortBy = async (name: string, param: string) => {
    await page.getByTestId('missing-sort').click();
    await page.getByRole('option', { name }).click();
    await expect(page).toHaveURL(new RegExp(`sort=${param}`));
  };
  await sortBy('Séries les plus récentes', 'release-desc');
  await expect.poll(years).toEqual((await years()).toSorted((a, b) => b - a));
  const newest = await years();
  expect(new Set(newest).size).toBeGreaterThan(1);
  await sortBy('Séries les plus anciennes', 'release-asc');
  await expect.poll(years).toEqual(newest.toReversed());
  await choose('wall');

  // Recherche par titre, dans l'adresse ; l'affichage par série est mémorisé.
  await page.getByTestId('missing-search-field').locator('input').fill('polaire');
  await expect(page).toHaveURL(/q=polaire/);
  await expect(series).toHaveCount(1);
  await page.reload();
  await expect(series).toHaveCount(1);
  await expect(page.getByTestId('pagination-range').first()).toContainText('sur 1');
});

test('page d’une série (n° 195) : la fiche en page', async ({ page }) => {
  await page.goto(`${SERIES_LIBRARY}/2`);
  await expect(page).toHaveURL(/\/series\/2$/);
  await expect(page.getByTestId('series-title')).toHaveText('Brume (2016)');
  // Onglets (plan des écarts C1) : historique en frise, réglages en ligne.
  await page.getByTestId('detail-tab-historique').click();
  await expect(page).toHaveURL(/onglet=historique/);
  await expect(page.getByTestId('series-history')).toBeVisible();
  await page.getByTestId('detail-tab-reglages').click();
  await expect(page.getByTestId('series-settings')).toBeVisible();
});

test('onglets « Prochains » et « File d’attente » (P5c.6, V17, V18)', async ({
  page,
  isMobile,
}) => {
  await openLibrary(page);
  const nav = 'sonarr-nav';
  await openServicePage(page, isMobile, { nav, tab: 'Prochains', bottomLabel: 'Prochains' });
  await expect(page).toHaveURL(/\/series\/prochains$/);
  await expect(page.getByTestId('sonarr-upcoming-page')).toBeVisible();

  await openServicePage(page, isMobile, {
    nav,
    tab: "File d'attente",
    bottomLabel: "File d'attente",
  });
  await expect(page).toHaveURL(/\/series\/file-attente$/);
  await expect(page.getByTestId('series-queue-row').first()).toBeVisible();
  await page.getByTestId('queue-page-reload').click();
  await expect(page.getByTestId('series-queue-row').first()).toBeVisible();
  await page.getByTestId('queue-refresh-scan').first().click();
  await expect(page.getByText(/Commande lancée/)).toBeVisible();
});

test('bibliothèque : filtre « Langue manquante », épisodes concernés (#324)', async ({ page }) => {
  // Liste vide tant que l'analyse n'est pas prête : on attend l'en-tête seul.
  await page.goto(`${SERIES_LIBRARY}?missing_lang=fr`);
  await expect(page.getByTestId('series-stats')).toBeVisible();
  const content = page.getByTestId('series-content');
  // Analyse des fichiers d'épisode en arrière-plan : la liste se remplit d'elle-même.
  await expect(content).toContainText('Station Polaire', { timeout: 45_000 });
  await expect(content).toContainText('4 épisodes concernés');
  await expect(content).not.toContainText('Brume');
  await expect(page.getByTestId('active-filters')).toContainText('Langue manquante : Français');
});
