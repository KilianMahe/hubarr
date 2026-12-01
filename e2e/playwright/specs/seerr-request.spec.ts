// SPDX-License-Identifier: AGPL-3.0-or-later
// Niveau « Demande » sur Seerr (lot 7) : l'admin crée un compte avec la
// lecture sur TMDB et la demande sur Seerr, puis le lie à l'utilisateur Seerr
// « bob » (« Demandes avancées » dans Seerr). Ce compte ne voit que les
// demandes de bob sur la page Seerr, passe à Découvrir par « Nouvelle
// demande », puis ouvre une série : pas d'ajout à Sonarr,
// mais « Demander » ; la fenêtre annonce bob et son quota, propose les saisons
// encore à demander et les options de Sonarr (profil, dossier, étiquettes),
// et la demande part au nom de bob avec ces choix. Un compte par projet
// (desktop, mobile) : la base est commune aux deux passages.

import { expect, test, type BrowserContextOptions } from '@playwright/test';
import { MOCKS_URL } from './env';

const SEERR_API_KEY = 'e2e-seerr-key';

test.beforeEach(async ({ request }) => {
  for (const service of ['sonarr', 'seerr', 'tmdb']) {
    await request.post(`${MOCKS_URL}/${service}/__reset`);
  }
  // bob : « Demander » et « Demandes avancées » (choix du profil, du dossier…).
  await request.post(`${MOCKS_URL}/seerr/api/v1/user/2/settings/permissions`, {
    headers: { 'X-Api-Key': SEERR_API_KEY },
    data: { permissions: 32 | 8192 },
  });
});

test('demande Seerr : compte « Demande », série demandée au nom de l’utilisateur lié', async ({
  page,
  browser,
}, info) => {
  const email = `demandeur-${info.project.name}@hubarr.test`;
  const password = 'demandeur-e2e-123';

  await page.goto('/admin/settings/users');
  await page.getByTestId('user-add').click();
  let dialog = page.getByTestId('user-dialog');
  await dialog.getByTestId('user-email').locator('input').fill(email);
  await dialog.getByTestId('user-display-name').locator('input').fill('Demandeur');
  await dialog.getByTestId('user-password').locator('input').fill(password);
  await dialog.getByTestId('permission-tmdb-read').click();
  // « Demande » n'existe que sur la ligne de Seerr.
  await expect(dialog.getByTestId('permission-tmdb-request')).toHaveCount(0);
  await dialog.getByTestId('permission-seerr-request').click();
  await dialog.getByTestId('user-submit').click();
  await expect(dialog).toBeHidden();
  const row = page.locator('[data-test^="user-row-"]', { hasText: email });
  await expect(row).toContainText('Demande : 1');

  // Lien avec l'utilisateur Seerr « bob », choisi par l'admin.
  await row.locator('[data-test^="user-edit-"]').click();
  dialog = page.getByTestId('user-dialog');
  await expect(dialog.getByTestId('user-seerr')).toContainText('Automatique : aucun');
  // Le champ lui-même : le centre du conteneur tombe sur l'aide permanente.
  await dialog.getByTestId('user-seerr').locator('.v-field').click();
  await page.getByRole('option', { name: /bob/ }).click();
  await dialog.getByTestId('user-submit').click();
  await expect(dialog).toBeHidden();

  const { baseURL, locale, viewport, isMobile, hasTouch } = info.project.use;
  const settings = { baseURL, locale, viewport, isMobile, hasTouch };
  const context = await browser.newContext({
    ...(Object.fromEntries(
      Object.entries(settings).filter(([, value]) => value !== undefined),
    ) as BrowserContextOptions),
    storageState: { cookies: [], origins: [] },
  });
  const user = await context.newPage();
  await user.goto('/login');
  await user.getByTestId('login-email').locator('input').fill(email);
  await user.getByTestId('login-password').locator('input').fill(password);
  await user.getByTestId('login-submit').click();
  await expect(user).not.toHaveURL(/\/login$/);

  // Page des demandes Seerr : celles de bob seulement (2 sur 3), puis
  // « Nouvelle demande » mène à Découvrir.
  await user.goto('/jellyseerr');
  await user.getByTestId('seerr-filter-all').click();
  await expect(user.getByTestId('seerr-request')).toHaveCount(2);
  await user.getByTestId('seerr-new-request').click();
  await expect(user).toHaveURL(/\/decouverte$/);
  await expect(user.getByTestId('seerr-new-request')).toHaveCount(0);

  await user.goto('/decouverte?detail=tv/9602');
  const detail = user.getByTestId('tmdb-detail');
  await expect(detail).toContainText('Marées Hautes');
  await expect(detail.getByTestId('detail-add')).toHaveCount(0);
  await detail.getByTestId('detail-request').click();
  const request = user.getByTestId('request-dialog');
  await expect(request.getByTestId('request-requester')).toContainText('bob');
  await expect(request.getByTestId('request-quota')).toContainText('4 demandes restantes sur 5');
  await expect(request.getByTestId('request-season-state-1')).toHaveText('Disponible');
  await expect(request.getByTestId('request-season-0')).toHaveCount(0);
  await expect(request.getByTestId('request-submit')).toContainText('Demander 2 saisons');
  await request.getByTestId('request-season-3').locator('input').uncheck();
  // Options : serveur Sonarr par défaut présélectionné, avec ses valeurs ;
  // l'autre serveur reprend les siennes.
  await expect(request.getByTestId('request-server')).toContainText('Sonarr (par défaut)');
  await expect(request.getByTestId('request-profile')).toContainText('HD-1080p');
  await request.getByTestId('request-server').locator('.v-field').click();
  await user.getByRole('option', { name: 'Sonarr Anime' }).click();
  await expect(request.getByTestId('request-profile')).toContainText('Anime-1080p');
  await expect(request.getByTestId('request-folder')).toContainText('/anime');
  await request.getByTestId('request-profile').locator('.v-field').click();
  await user.getByRole('option', { name: 'Anime-Remux' }).click();
  await request.getByTestId('request-folder').locator('.v-field').click();
  await user.getByRole('option', { name: '/anime-films' }).click();
  await request.getByTestId('request-tags').locator('.v-field').click();
  await user.getByRole('option', { name: 'anime', exact: true }).click();
  await request.getByTestId('request-requester').click();
  await request.getByTestId('request-submit').click();
  await expect(request).toBeHidden();
  await expect(user.getByText('Demande envoyée à Seerr, en attente d’approbation.')).toBeVisible();

  const sent = (await (
    await user.request.get(`${MOCKS_URL}/seerr/api/v1/request?take=1`, {
      headers: { 'X-Api-Key': SEERR_API_KEY },
    })
  ).json()) as {
    results: {
      requestedBy: { id: number };
      seasons: { seasonNumber: number }[];
      profileId?: number;
      rootFolder?: string;
      tags?: number[];
    }[];
  };
  expect(sent.results[0]?.requestedBy.id).toBe(2);
  expect(sent.results[0]?.seasons).toEqual([{ seasonNumber: 2 }]);
  expect(sent.results[0]).toMatchObject({
    serverId: 1,
    profileId: 9,
    rootFolder: '/anime-films',
    tags: [2],
  });
  await context.close();
});
