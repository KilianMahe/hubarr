// SPDX-License-Identifier: AGPL-3.0-or-later
// Saison d'animés (#610), en desktop et en mobile, contre le faux AniList et
// le faux Sonarr : onglet de Découvrir, recherche lancée à la demande, aperçu
// par groupes, choix d'un
// candidat pour une ligne « à vérifier », import et compte rendu ;
// correspondance mémorisée puis oubliée ; rapprochement manuel par TMDB et par
// identifiant TVDB (#633). Les séries ajoutées et les
// correspondances sont supprimées par l'API de Hubarr après le test : la
// remise à zéro du faux Sonarr ne vide ni le cache de bibliothèque de Hubarr,
// ni sa base.

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL } from './env';

/** Instance Sonarr des E2E (`global-setup.ts`). */
const SLUG = 'series';
/** Séries ajoutées par le test, supprimées ensuite. */
let added: number[] = [];

test.afterEach(async ({ page }) => {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const headers = { 'x-csrf-token': token };
  // Correspondance mémorisée par le test, s'il s'est arrêté avant de l'oublier (404 sinon).
  await page.request.post(`/api/decouverte/animes/${SLUG}/mappings/9004/delete`, { headers });
  if (added.length === 0) return;
  await page.request.post(`/api/medias/${SLUG}/series/bulk/delete`, {
    data: { seriesIds: added },
    headers,
  });
  added = [];
});

/** Choisit, dans la fenêtre du rapprochement manuel, une série proposée par Sonarr. */
async function chooseSuggested(page: Page, anilistId: number, title: string): Promise<void> {
  await page
    .getByTestId(`anime-season-row-${String(anilistId)}`)
    .getByTestId('anime-season-manual-open')
    .click();
  await page
    .getByTestId('anime-season-manual-candidates')
    .getByTestId('anime-season-manual-result')
    .filter({ hasText: title })
    .getByTestId('anime-season-manual-choose')
    .click();
  await expect(
    page.getByTestId('anime-season-manual-candidates').getByTestId('anime-season-manual-chosen'),
  ).toBeVisible();
}

test.beforeEach(async ({ request }) => {
  for (const service of ['sonarr', 'anilist', 'tmdb']) {
    await request.post(`${MOCKS_URL}/${service}/__reset`);
  }
});

test('saison d’animés : onglet de Découvrir, aperçu, candidat choisi, import et compte rendu', async ({
  page,
  isMobile,
}) => {
  await page.goto('/decouverte');
  const tabs = page.getByTestId(isMobile ? 'route-tabs' : 'home-tabs');
  await tabs.getByTestId('home-tab-anime-season').click();
  await expect(page).toHaveURL(/\/decouverte\/animes$/);
  await expect(page.getByTestId('anime-season-view')).toBeVisible();

  // Rien n'est cherché avant « Rechercher », même en changeant de saison.
  let previews = 0;
  page.on('request', (request) => {
    if (request.url().includes(`/api/decouverte/animes/${SLUG}?`)) previews += 1;
  });
  await expect(page.getByTestId('anime-season-idle')).toBeVisible();
  await page.getByTestId('anime-season-season').getByRole('button', { name: 'Hiver' }).click();
  await page.getByTestId('anime-season-year').click();
  // Saison du faux AniList : les candidats du faux Sonarr sont de 2027.
  await page.getByRole('option', { name: '2027' }).click();
  await expect(page.getByTestId('anime-season-period')).toHaveText('Janvier – mars 2027');
  await expect(page).toHaveURL(/\/decouverte\/animes$/);
  expect(previews).toBe(0);
  await page.getByTestId('anime-season-launch').click();
  await expect(page).toHaveURL(/season=WINTER&year=2027/);
  const group = (status: string) => page.getByTestId(`anime-season-group-${status}`);
  await expect(group('new')).toContainText('Lantern of the Tides');
  await expect(group('new')).toContainText('Castle in the Clouds');
  // Trouvé dans Sonarr par son dernier synonyme AniList.
  await expect(group('new')).toContainText('The Café Beyond the Snow');
  await expect(group('review')).toContainText('Hoshizora Kitchen');
  await expect(group('existing')).toContainText('Les Veilleurs');
  await expect(group('sequel')).toContainText('Sakura Express 2nd Season');
  await expect(
    page.getByTestId('anime-season-row-9002').getByTestId('anime-season-sequel-origin'),
  ).toHaveText('Série suivie');
  // Suite sans série d'origine connue : séries de Sonarr à choisir, décochée.
  await expect(
    page.getByTestId('anime-season-row-9006').getByTestId('anime-season-choice'),
  ).toContainText('proposée');
  await expect(
    page.getByTestId('anime-season-row-9006').getByTestId('anime-season-manual-open'),
  ).toBeVisible();
  await expect(
    page.getByTestId('anime-season-row-9006').locator('button[aria-pressed]'),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(group('sequel')).toContainText('Castle in the Clouds: Second Siege');

  // « Masquer ce qui est déjà dans Sonarr » : groupe caché, gardé dans l'URL.
  await page.getByTestId('anime-season-hide-existing').locator('input').click();
  await expect(page).toHaveURL(/hide_existing=1/);
  await expect(group('existing')).toHaveCount(0);
  // Suite d'une série suivie masquée ; série d'origine inconnue : gardée.
  await expect(page.getByTestId('anime-season-row-9002')).toHaveCount(0);
  await expect(group('sequel')).toContainText('Castle in the Clouds: Second Siege');
  await page.getByTestId('anime-season-hide-existing').locator('input').click();
  await expect(page).not.toHaveURL(/hide_existing/);
  await expect(group('existing')).toContainText('Les Veilleurs');

  // Nouvelles séries cochées, ligne « à vérifier » décochée.
  const toggle = (id: number) =>
    page.getByTestId(`anime-season-row-${String(id)}`).locator('button[aria-pressed]');
  await expect(toggle(9001)).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle(9003)).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle(9004)).toHaveAttribute('aria-pressed', 'false');
  await expect(
    page.getByTestId('anime-season-row-9005').locator('button[aria-pressed]'),
  ).toHaveCount(0);

  // Copie du titre (en HTTP hors `localhost` : repli `execCommand`), toast de confirmation.
  await page.getByTestId('anime-season-row-9004').getByTestId('anime-season-copy').click();
  await expect(page.getByTestId('toast-region')).toContainText('Copié');

  // Série choisie dans la fenêtre du rapprochement : la ligne se coche.
  await chooseSuggested(page, 9004, 'Hoshizora Kitchen Deluxe');
  await page.getByTestId('anime-season-manual-close').click();
  await expect(toggle(9004)).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByTestId('anime-season-row-9004').getByTestId('anime-season-choice'),
  ).toContainText('Série choisie : Hoshizora Kitchen Deluxe · 20 janv. 2027');

  await expect(page.getByTestId('anime-season-folder')).toContainText('/');
  const imported = page.waitForResponse(
    (response) =>
      response.url().includes(`/api/decouverte/animes/${SLUG}/import`) &&
      response.request().method() === 'POST',
  );
  await page.getByTestId(isMobile ? 'anime-season-import-mobile' : 'anime-season-import').click();
  const body = (await (await imported).json()) as {
    results: { outcome: string; seriesId: number | null }[];
  };
  added = body.results.flatMap((result) =>
    result.outcome === 'added' && result.seriesId !== null ? [result.seriesId] : [],
  );

  const report = page.getByTestId('anime-season-report');
  await expect(report).toBeVisible();
  // Compte rendu des quatre séries envoyées, et toast de fin d'import.
  await expect(page.getByTestId('anime-season-report-added')).toContainText('4');
  await expect(page.getByTestId('anime-season-report-existing')).toHaveCount(0);
  await expect(page.getByTestId('anime-season-result-9004')).toContainText('Ajoutée');
  await expect(page.getByTestId('toast-region')).toContainText('Import terminé : 4 ajoutée(s)');
  // Aperçu rechargé : les séries importées sont désormais dans Sonarr.
  await expect(group('existing')).toContainText('Lantern of the Tides');
  await expect(group('new')).toHaveCount(0);
});

test('saison d’animés : correspondance mémorisée, reprise à l’aperçu, puis oubliée', async ({
  page,
}) => {
  await page.goto('/decouverte/animes?season=WINTER&year=2027');
  const group = (status: string) => page.getByTestId(`anime-season-group-${status}`);
  const kitchen = () => page.getByTestId('anime-season-row-9004');
  await expect(group('review')).toContainText('Hoshizora Kitchen');

  // « Mémoriser », dans la fenêtre du choix, s'active une fois la série choisie.
  await kitchen().getByTestId('anime-season-manual-open').click();
  const dialog = page.getByTestId('anime-season-manual-dialog');
  await expect(dialog.getByTestId('anime-season-remember')).toBeDisabled();
  await dialog.getByTestId('anime-season-manual-close').click();
  await chooseSuggested(page, 9004, 'Hoshizora Kitchen Deluxe');
  await dialog.getByTestId('anime-season-remember').click();
  await expect(page.getByTestId('toast-region')).toContainText('Correspondance mémorisée');
  await expect(dialog).toBeHidden();

  // Aperçu relu : nouvelle série cochée, avec son badge et la série retenue.
  await expect(group('new').getByTestId('anime-season-row-9004')).toBeVisible();
  await expect(kitchen().getByTestId('anime-season-manual-badge')).toBeVisible();
  await expect(kitchen().getByTestId('anime-season-manual-target')).toContainText(
    'Hoshizora Kitchen Deluxe (2027)',
  );
  await expect(kitchen().locator('button[aria-pressed]')).toHaveAttribute('aria-pressed', 'true');

  // « Oublier » ne bouge pas quand le nom de la série s'allonge.
  const forgetX = async () =>
    (await kitchen().getByTestId('anime-season-forget').boundingBox())?.x ?? null;
  const initialX = await forgetX();
  expect(initialX).not.toBeNull();
  await kitchen()
    .getByTestId('anime-season-manual-target')
    .evaluate((element) => {
      (element as unknown as { textContent: string }).textContent =
        'Série Sonarr : un nom de série vraiment très long '.repeat(6);
    });
  expect(await forgetX()).toBe(initialX);

  // Toujours là après un rechargement de la page.
  await page.reload();
  await expect(group('new').getByTestId('anime-season-row-9004')).toBeVisible();

  // Liste des correspondances : saison d'origine, « Oublier ».
  await page.getByTestId('anime-season-mappings-open').click();
  const entry = page.getByTestId('anime-season-mapping-9004');
  await expect(entry).toContainText('Hoshizora Kitchen Deluxe (2027)');
  await expect(entry).toContainText('Hiver 2027');
  await entry.getByTestId('anime-season-mapping-forget').click();
  await expect(page.getByTestId('anime-season-mappings-empty')).toBeVisible();
  await page.keyboard.press('Escape');

  // La ligne redevient « à vérifier ».
  await expect(group('review').getByTestId('anime-season-row-9004')).toBeVisible();
  await expect(kitchen().getByTestId('anime-season-manual-badge')).toHaveCount(0);
});

test('saison d’animés : rapprochement manuel par TMDB, puis par identifiant TVDB', async ({
  page,
}) => {
  await page.goto('/decouverte/animes?season=WINTER&year=2027');
  const bakery = page.getByTestId('anime-season-row-9007');
  await expect(page.getByTestId('anime-season-group-review')).toContainText('Moonlit Bakery');
  await expect(bakery.getByTestId('anime-season-choice')).toHaveText(
    'Aucune série correspondante trouvée dans Sonarr.',
  );

  // Ouverture : titre d'AniList cherché dans Sonarr, sans résultat.
  await bakery.getByTestId('anime-season-manual-open').click();
  const dialog = page.getByTestId('anime-season-manual-dialog');
  await expect(dialog).toContainText('Rapprochement manuel — Moonlit Bakery');
  await expect(dialog.getByTestId('anime-season-manual-query').locator('input')).toHaveValue(
    'Moonlit Bakery',
  );
  await expect(dialog.getByTestId('anime-season-manual-empty')).toContainText(
    'Aucune série trouvée.',
  );

  // TMDB : titre d'origine, série sans id TVDB non choisissable.
  await dialog
    .getByTestId('anime-season-manual-source')
    .getByRole('button', { name: 'TMDB' })
    .click();
  const results = dialog
    .getByTestId('anime-season-manual-results')
    .getByTestId('anime-season-manual-result');
  await expect(results).toHaveCount(2);
  await expect(results.nth(0)).toContainText('月明かりベーカリー');
  await expect(results.nth(0)).toContainText('TVDB 91007');
  await expect(results.nth(1).getByTestId('anime-season-manual-no-tvdb')).toBeVisible();
  await expect(results.nth(1).getByTestId('anime-season-manual-choose')).toBeDisabled();
  await results.nth(0).getByTestId('anime-season-manual-choose').click();

  // Choix : la série rejoint les séries proposées, marquée « Choisie ».
  await expect(
    dialog.getByTestId('anime-season-manual-candidates').getByTestId('anime-season-manual-chosen'),
  ).toBeVisible();
  await expect(bakery.locator('button[aria-pressed]')).toHaveAttribute('aria-pressed', 'true');
  await expect(bakery.getByTestId('anime-season-choice')).toContainText(
    'Série choisie : Moonlit Bakery',
  );

  // Par identifiant TVDB dans Sonarr : la fiche TVDB, sous son titre.
  await dialog
    .getByTestId('anime-season-manual-mode')
    .getByRole('button', { name: 'Identifiant' })
    .click();
  await dialog.getByTestId('anime-season-manual-query').locator('input').fill('0');
  await dialog.getByTestId('anime-season-manual-search').click();
  await expect(dialog).toContainText("L'identifiant doit être un nombre entier positif.");
  await dialog.getByTestId('anime-season-manual-query').locator('input').fill('91007');
  await dialog.getByTestId('anime-season-manual-search').click();
  const found = dialog
    .getByTestId('anime-season-manual-results')
    .getByTestId('anime-season-manual-result');
  await expect(found).toHaveCount(1);
  await expect(found).toContainText('Gekkou Pan Monogatari');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
