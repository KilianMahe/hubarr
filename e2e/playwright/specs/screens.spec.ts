// SPDX-License-Identifier: AGPL-3.0-or-later
// Captures de référence des écrans maquettés de la refonte « Cinéma »
// (design/cinema/captures : accueil, édition, ajout de widgets, films, fiche
// film, séries, téléchargements, calendrier, découvrir, demandes, indexeurs,
// paramètres, page Plus), plus quelques écrans voisins, à comparer avec les
// planches. Desktop en 1440 × 900 (`screenshots/desktop/`) et en 1920 × 1080
// (`screenshots/desktop-1920/`), mobile dans `screenshots/mobile/`. Les images
// sont versionnées : elles servent de référence visuelle, sans comparaison au
// pixel (les données des faux services et l'heure varient).

import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { LIBRARY, MOCKS_URL, SERIES_LIBRARY } from './env';
import { openServiceAdmin } from './nav';

test.beforeEach(async ({ request }) => {
  for (const service of ['radarr', 'qbittorrent', 'seerr']) {
    await request.post(`${MOCKS_URL}/${service}/__reset`);
  }
});

/** Planches PC de la refonte (`PC-*`), en plus des 1440 × 900 du projet. */
const WIDE = { width: 1920, height: 1080 };

/** Capture à la taille du projet, puis en 1920 × 1080 pour le desktop. */
async function snap(page: Page, info: TestInfo, name: string, fullPage = false): Promise<void> {
  await page.screenshot({ path: `screenshots/${info.project.name}/${name}.png`, fullPage });
  if (info.project.name !== 'desktop') return;
  const size = page.viewportSize();
  await page.setViewportSize(WIDE);
  // Mise en page recalculée (grilles, colonnes d'affiches) et transitions.
  await page.waitForTimeout(800);
  await page.screenshot({ path: `screenshots/desktop-1920/${name}.png`, fullPage });
  if (size !== null) await page.setViewportSize(size);
}

async function capture(
  page: Page,
  info: TestInfo,
  name: string,
  ready: Locator,
  fullPage = false,
): Promise<void> {
  await expect(ready).toBeVisible();
  // Images proxifiées et transitions Vuetify.
  await page.waitForLoadState('load');
  await page.waitForTimeout(1_500);
  await snap(page, info, name, fullPage);
}

test('tableau de bord', async ({ page }, info) => {
  await page.goto('/tableau-de-bord');
  await capture(page, info, '1-dashboard', page.getByTestId('dashboard-view'), true);
});

test('accueil : mode édition', async ({ page }, info) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  await capture(page, info, '1b-dashboard-edit', page.getByTestId('layout-toolbar'));
});

test('accueil : ajout de widgets', async ({ page }, info) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  await capture(page, info, '1c-dashboard-add', page.getByTestId('layout-catalog'));
});

test('liste des films', async ({ page }, info) => {
  await page.goto(LIBRARY);
  await capture(page, info, '2-films', page.getByTestId('movies-content'));
});

test('liste des séries', async ({ page }, info) => {
  await page.goto(SERIES_LIBRARY);
  await capture(page, info, '2b-series', page.getByTestId('series-content'));
});

test('fiche film', async ({ page }, info) => {
  await page.goto(`${LIBRARY}/7`);
  await capture(page, info, '3-film', page.getByTestId('movie-detail'));
});

test('fiche série', async ({ page }, info) => {
  await page.goto(`${SERIES_LIBRARY}/1`);
  await capture(page, info, '3b-serie', page.getByTestId('series-detail'), true);
});

test('téléchargements unifiés', async ({ page }, info) => {
  await page.goto('/telechargements');
  await expect(page.getByTestId('download-row').first()).toBeVisible();
  await capture(page, info, '18-downloads', page.getByTestId('downloads-page'));
});

test('qBittorrent', async ({ page }, info) => {
  await page.goto('/qbittorrent');
  await capture(page, info, '4-qbittorrent', page.getByTestId('torrent-row').first());
});

test('demandes Seerr', async ({ page }, info) => {
  await page.goto('/jellyseerr');
  await capture(page, info, '5-seerr', page.getByTestId('seerr-request').first());
});

test('réglages', async ({ page }, info) => {
  await page.goto('/admin/settings');
  await capture(page, info, '6-settings', page.getByTestId('tab-services'));
});

test('tiroir', async ({ page }, info) => {
  await page.goto(LIBRARY);
  await expect(page.getByTestId('movies-content')).toBeVisible();
  // Mobile : la page Plus tient lieu de menu.
  if (info.project.name === 'mobile') {
    await page.getByTestId('mobile-nav-more').click();
    await capture(page, info, '7-drawer', page.getByTestId('more-view'));
  } else await capture(page, info, '7-drawer', page.getByTestId('nav-drawer'));
});

// Habillage mobile (P5b.4) : onglet « Serveur », actions de la fiche,
// sélection par appui long (barre contextuelle en haut).
test('onglet « Serveur » Radarr', async ({ page }, info) => {
  await page.goto('/medias/films/radarr/serveur');
  await capture(page, info, '8-server', page.getByTestId('server-panel'), true);
});

test('actions de la fiche (mobile)', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'Disposition propre au mobile');
  await page.goto(`${LIBRARY}/7`);
  await expect(page.getByTestId('movie-detail')).toBeVisible();
  // Sur mobile aussi, les actions sont dans la page, sans menu à ouvrir.
  await capture(page, info, '9-detail-actions', page.getByTestId('movie-interactive'));
});

test('sélection par appui long (mobile)', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'Appui long propre au mobile');
  await page.goto(LIBRARY);
  const row = page.getByTestId('movies-content').locator('.movie-row, .poster-card').first();
  await expect(row).toBeVisible();
  const box = await row.boundingBox();
  if (box === null) throw new Error('ligne invisible');
  const point = { identifier: 0, clientX: box.x + 20, clientY: box.y + 20 };
  await row.dispatchEvent('touchstart', { touches: [point], changedTouches: [point] });
  await page.waitForTimeout(700);
  await row.dispatchEvent('touchend', { touches: [], changedTouches: [point] });
  await capture(page, info, '10-selection', page.getByTestId('selection-bar'));
});

// Évolutions d'usage (P5c) : écrans retouchés, captures de référence.
test('recherche globale depuis la barre latérale (desktop)', async ({ page, isMobile }, info) => {
  test.skip(isMobile, 'Bouton de la barre latérale propre au grand écran');
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('dashboard-view')).toBeVisible();
  // Loupe de l'en-tête de la barre latérale, à côté de la cloche (ticket #330).
  await page.getByTestId('nav-drawer').getByTestId('global-search-open').click();
  await page.getByTestId('global-search').locator('input').fill('ma');
  const results = page.getByTestId('global-search-results');
  await expect(results).toBeVisible();
  await capture(page, info, '11-search', page.getByRole('dialog'));
});

test('calendrier : grille à points et liste du jour', async ({ page }, info) => {
  // Hier : Cartographes, dans la file (liste du jour non vide).
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/calendrier?date=${yesterday}`);
  await expect(page.getByTestId('calendar-event').first()).toBeVisible();
  await expect(page.getByTestId('calendar-cell').locator('.cal-dot').first()).toBeVisible();
  await capture(page, info, '12-calendar', page.getByTestId('calendar-day'), true);
});

test('découvrir : « À la une » et affiches avec leur état', async ({ page }, info) => {
  await page.goto('/decouverte?onglet=tendances');
  const spotlight = page.getByTestId('discover-spotlight');
  await expect(spotlight).toBeVisible();
  await expect(page.getByTestId('discover-tab-tendances')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('lib-status').first()).toBeVisible();
  await capture(page, info, '13-discover', spotlight);
});

test('P5c ajout de film sans recherche saisie', async ({ page }, info) => {
  await page.goto(LIBRARY);
  await expect(page.getByTestId('movies-content')).toBeVisible();
  await page.getByTestId('movies-add').click();
  await capture(page, info, '14-add-movie', page.getByTestId('add-suggestions'));
});

test('ajout de film, formulaire', async ({ page }, info) => {
  await page.goto(LIBRARY);
  await expect(page.getByTestId('movies-content')).toBeVisible();
  await page.getByTestId('movies-add').click();
  const dialog = page.getByTestId('add-movie');
  await dialog.getByTestId('add-movie-search').locator('input').fill('Détour');
  await dialog.getByTestId('add-movie-result-item').first().getByTestId('add-movie-pick').click();
  await capture(page, info, '14b-add-movie-form', dialog.getByTestId('add-movie-form'));
});

test('P5d paramètres d’un service, onglets groupes puis pages', async ({
  page,
  isMobile,
}, info) => {
  await openServiceAdmin(page, 'radarr', 'instance-settings-films', 'radarr-tags');
  if (isMobile) await expect(page.getByTestId('arr-admin-title')).toHaveText('Tags');
  else await expect(page.getByTestId('admin-link-radarr-tags')).toHaveClass(/v-tab--selected/);
  await snap(page, info, '15-service-settings', !isMobile);
});

test('P5d Activité, utilisateurs puis statistiques', async ({ page }, info) => {
  await page.goto('/activite/utilisateurs');
  await expect(page.getByTestId('tracearr-user-card')).toHaveCount(2);
  await snap(page, info, '16-tracearr-users');
  await page.goto('/activite/statistiques');
  await expect(page.getByTestId('bar-chart').first()).toBeVisible();
  await snap(page, info, '17-tracearr-stats', true);
});

test('activité : filtre par serveur, tuiles, lectures en cours et dernières lectures', async ({
  page,
}, info) => {
  await page.goto('/activite');
  await expect(page.getByTestId('activity-server').first()).toBeVisible();
  await expect(page.getByTestId('watch-summary-totals')).toBeVisible();
  await capture(page, info, '19-activity', page.getByTestId('session-card').first(), true);
});

test('indexeurs : santé et tableau', async ({ page }, info) => {
  await page.goto('/prowlarr');
  await expect(page.getByTestId('prowlarr-health')).toBeVisible();
  await capture(page, info, '20-indexers', page.getByTestId('prowlarr-indexer-row').first());
});

test('téléchargements : écran de détail sur mobile', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'Mobile seulement');
  await page.goto('/telechargements');
  await page
    .getByTestId('download-row')
    .filter({ hasText: 'BluRay' })
    .first()
    .getByTestId('download-open')
    .click();
  await capture(page, info, '21-download-detail', page.getByTestId('torrent-mobile-detail'));
});

test('Seerr : utilisateurs en cartes', async ({ page }, info) => {
  await page.goto('/jellyseerr/utilisateurs');
  await expect(page.getByTestId('seerr-user-row').first()).toBeVisible();
  await capture(page, info, '22-seerr-users', page.getByTestId('seerr-page'));
});

test('Seerr : fiche utilisateur, retour et annulation', async ({ page }) => {
  await page.goto('/jellyseerr/utilisateurs');
  await page.locator('[data-test="seerr-user-row"][data-linked="true"]').first().click();
  const cancel = page.getByTestId('seerr-user-cancel');
  await expect(cancel).toBeDisabled();
  const name = page.locator('.v-window input').first();
  const initial = await name.inputValue();
  await name.fill(`${initial} modifié`);
  await expect(cancel).toBeEnabled();
  await cancel.click();
  await expect(name).toHaveValue(initial);
  await page.getByTestId('seerr-user-back').click();
  await expect(page).toHaveURL(/\/jellyseerr\/utilisateurs$/);
});
