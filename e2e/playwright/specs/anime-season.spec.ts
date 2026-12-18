// SPDX-License-Identifier: AGPL-3.0-or-later
// Saison d'animés (#610), en desktop et en mobile, contre le faux AniList et
// le faux Sonarr : onglet de Découvrir, aperçu par groupes, choix d'un
// candidat pour une ligne « à vérifier », import et compte rendu ;
// correspondance mémorisée puis oubliée. Les séries ajoutées et les
// correspondances sont supprimées par l'API de Hubarr après le test : la
// remise à zéro du faux Sonarr ne vide ni le cache de bibliothèque de Hubarr,
// ni sa base.

import { expect, test } from '@playwright/test';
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

  // Saison du faux AniList : les candidats du faux Sonarr sont de 2027.
  await page.goto('/decouverte/animes?season=WINTER&year=2027');
  const group = (status: string) => page.getByTestId(`anime-season-group-${status}`);
  await expect(page.getByTestId('anime-season-period')).toHaveText('Janvier – mars 2027');
  await expect(group('new')).toContainText('Lantern of the Tides');
  await expect(group('new')).toContainText('Castle in the Clouds');
  await expect(group('review')).toContainText('Hoshizora Kitchen');
  await expect(group('existing')).toContainText('Les Veilleurs');
  await expect(group('sequel')).toContainText('Sakura Express 2nd Season');
  await expect(
    page.getByTestId('anime-season-row-9002').getByTestId('anime-season-sequel-origin'),
  ).toHaveText('Série suivie');
  // Suite sans série d'origine connue : candidats de Sonarr à choisir, décochée.
  await expect(
    page.getByTestId('anime-season-row-9006').getByTestId('anime-season-candidate'),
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

  // Candidat choisi : la ligne se coche.
  await page.getByTestId('anime-season-row-9004').getByTestId('anime-season-candidate').click();
  await page.getByRole('option', { name: 'Hoshizora Kitchen Deluxe · 20 janv. 2027' }).click();
  await expect(toggle(9004)).toHaveAttribute('aria-pressed', 'true');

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
  // Compte rendu des trois séries envoyées, et toast de fin d'import.
  await expect(page.getByTestId('anime-season-report-added')).toContainText('3');
  await expect(page.getByTestId('anime-season-report-existing')).toHaveCount(0);
  await expect(page.getByTestId('anime-season-result-9004')).toContainText('Ajoutée');
  await expect(page.getByTestId('toast-region')).toContainText('Import terminé : 3 ajoutée(s)');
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

  // « Mémoriser » s'active une fois le candidat choisi.
  await expect(kitchen().getByTestId('anime-season-remember')).toBeDisabled();
  await kitchen().getByTestId('anime-season-candidate').click();
  await page.getByRole('option', { name: 'Hoshizora Kitchen Deluxe · 20 janv. 2027' }).click();
  await kitchen().getByTestId('anime-season-remember').click();
  await expect(page.getByTestId('toast-region')).toContainText('Correspondance mémorisée');

  // Aperçu relu : nouvelle série cochée, avec son badge et la série retenue.
  await expect(group('new').getByTestId('anime-season-row-9004')).toBeVisible();
  await expect(kitchen().getByTestId('anime-season-manual-badge')).toBeVisible();
  await expect(kitchen().getByTestId('anime-season-manual-target')).toContainText(
    'Hoshizora Kitchen Deluxe (2027)',
  );
  await expect(kitchen().locator('button[aria-pressed]')).toHaveAttribute('aria-pressed', 'true');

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
