// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Demandes › BookOrbit (#509), desktop et mobile, sur le faux
// BookOrbit : groupe « Demandes » du menu (page Plus sur mobile) et sélecteur Seerr / BookOrbit de
// l'en-tête ; clé sans la permission « Manage book requests » (celle des
// autres specs) ; clé en lecture avec la permission (file visible, décisions
// renvoyées à BookOrbit) ; clé en écriture : sections et compteurs, recherche,
// type de livre, approbation, refus avec une note par la boîte de
// confirmation ; option « Demandes de livres » décochée dans les paramètres
// (#576) : BookOrbit hors du groupe « Demandes », page introuvable. La clé
// d'origine, l'option et les demandes du faux BookOrbit sont rétablies après
// chaque test.

import { expect, test, type Page } from '@playwright/test';
import {
  BOOKORBIT_READ_KEY,
  BOOKORBIT_REQUESTS_READ_KEY,
  BOOKORBIT_REQUESTS_WRITE_KEY,
  MOCKS_URL,
} from './env';
import { librarySearch } from './nav';

async function useKey(page: Page, apiKey: string) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post('/api/admin/settings', {
    data: { services: { bookorbit: { url: `${MOCKS_URL}/bookorbit`, apiKey, requests: true } } },
    headers: { 'x-csrf-token': token },
  });
  expect(response.ok()).toBe(true);
}

test.afterEach(async ({ page, request }) => {
  await useKey(page, BOOKORBIT_READ_KEY);
  await request.post(`${MOCKS_URL}/bookorbit/__reset`);
});

test('demandes BookOrbit : menu, sélecteur, permission manquante, clé en lecture seule', async ({
  page,
  isMobile,
}) => {
  // Menu (desktop) : groupe « Demandes », une ligne par service.
  await page.goto('/tableau-de-bord');
  if (!isMobile) {
    const drawer = page.getByTestId('nav-drawer');
    const group = drawer.locator('[data-drawer-item="requests"]');
    await expect(group).toContainText('Demandes');
    const row = drawer.locator('[data-drawer-item="bookorbit-requests"]');
    if (!(await row.isVisible())) await group.click();
    await expect(drawer.locator('[data-drawer-item="seerr"]')).toContainText('Seerr');
    await row.click();
    await expect(page).toHaveURL(/\/demandes\/bookorbit$/);
    await expect(row).toHaveClass(/v-list-item--active/);
  } else {
    // Page Plus (mobile) : groupe « Demandes » dans Explorer, ses deux lignes (#555).
    await page.getByTestId('mobile-nav-more').click();
    const more = page.getByTestId('more-view');
    await expect(more.locator('[data-drawer-item="requests"]')).toContainText('Demandes');
    await expect(more.locator('[data-drawer-item="seerr"]')).toContainText('Seerr');
    await more.locator('[data-drawer-item="bookorbit-requests"]').click();
    await expect(page).toHaveURL(/\/demandes\/bookorbit$/);
  }

  // Sélecteur de l'en-tête : de Seerr à BookOrbit, et retour.
  await page.goto('/jellyseerr');
  if (!isMobile) await page.getByTestId('requests-switcher').click();
  await page.getByTestId('requests-source-bookorbit').click();
  await expect(page).toHaveURL(/\/demandes\/bookorbit$/);
  await expect(page.getByTestId('page-title')).toHaveText('Demandes');
  await expect(page.getByTestId('bookorbit-requests-permission')).toBeVisible();
  if (!isMobile) await page.getByTestId('requests-switcher').click();
  await page.getByTestId('requests-source-seerr').click();
  await expect(page).toHaveURL(/\/jellyseerr$/);
  await page.goBack();
  await expect(page.getByTestId('bookorbit-requests-permission')).toBeVisible();

  // Clé en lecture avec la permission : la file, sans boutons de décision.
  await useKey(page, BOOKORBIT_REQUESTS_READ_KEY);
  await page.reload();
  await expect(page.getByTestId('bookorbit-requests-read-only')).toBeVisible();
  const rows = page.getByTestId('bookorbit-request');
  await expect(rows).toHaveCount(4);
  await expect(page.getByTestId('bookorbit-request-approve')).toHaveCount(0);
  await expect(rows.filter({ hasText: 'Dune' }).getByTestId('bookorbit-request-status')).toHaveText(
    'En attente',
  );
});

test('demandes BookOrbit : sections, recherche, approbation et refus', async ({
  page,
  isMobile,
}) => {
  await useKey(page, BOOKORBIT_REQUESTS_WRITE_KEY);
  await page.goto('/demandes/bookorbit');
  await expect(page.getByTestId('bookorbit-requests-read-only')).toHaveCount(0);

  // À traiter : trois demandes en attente et un échec, la plus ancienne d'abord.
  const rows = page.getByTestId('bookorbit-request');
  await expect(rows).toHaveCount(4);
  await expect(page.getByTestId('bookorbit-requests-view-needs_action')).toContainText('4');
  const dune = rows.filter({ hasText: 'Dune' });
  await expect(dune.getByTestId('bookorbit-request-note')).toBeVisible();

  // En cours : le téléchargement et sa progression.
  await page.getByTestId('bookorbit-requests-view-in_progress').click();
  await expect(page).toHaveURL(/view=in_progress/);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Foundation');
  await expect(rows.first().getByTestId('bookorbit-request-detail')).toContainText('42');

  // Recherche, puis type « Livres audio » dans À traiter.
  await page.getByTestId('bookorbit-requests-view-needs_action').click();
  const search = await librarySearch(page, isMobile, 'bookorbit-requests-search');
  await search.fill('prince');
  await expect(page).toHaveURL(/q=prince/);
  await expect(rows).toHaveCount(1);
  await search.fill('');
  await expect(rows).toHaveCount(4);
  await page.getByTestId('bookorbit-requests-kind').getByRole('button', { name: /audio/i }).click();
  await expect(page).toHaveURL(/kind=audiobook/);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Project Hail Mary');
  await page.getByTestId('bookorbit-requests-kind').getByRole('button', { name: 'Tous' }).click();
  await expect(rows).toHaveCount(4);

  // Approbation : la demande reste dans À traiter, approuvée.
  const prince = rows.filter({ hasText: 'Le Petit Prince' });
  await prince.getByTestId('bookorbit-request-approve').click();
  await expect(page.getByTestId('toast')).toContainText('Demande « Le Petit Prince » approuvée.');
  await expect(prince.getByTestId('bookorbit-request-status')).toHaveText('Approuvée');

  // Refus avec une note : la demande passe dans Closes.
  await dune.getByTestId('bookorbit-request-reject').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Refuser la demande « Dune » ?');
  const rejectNote = dialog.getByTestId('bookorbit-request-reject-note').locator('textarea');
  await rejectNote.fill('Déjà lu');
  // Ni le focus porté sur « Annuler » à l'ouverture, ni la transition ne perdent la note (#586).
  await expect(rejectNote).toBeFocused();
  await expect(rejectNote).toHaveValue('Déjà lu');
  await dialog.getByTestId('confirm').click();
  await expect(page.getByTestId('toast').last()).toContainText('Demande « Dune » refusée.');
  await expect(rows.filter({ hasText: 'Dune' })).toHaveCount(0);
  await page.getByTestId('bookorbit-requests-view-closed').click();
  const closed = rows.filter({ hasText: 'Dune' });
  await expect(closed.getByTestId('bookorbit-request-status')).toHaveText('Refusée');
  await expect(closed.getByTestId('bookorbit-request-detail')).toContainText('Déjà lu');
});

test('demandes BookOrbit désactivées : hors du menu, page introuvable', async ({
  page,
  isMobile,
}) => {
  await page.goto('/admin/settings/services');
  const card = page.locator('[data-service-card="bookorbit"]');
  await card.waitFor();
  const option = card.getByTestId('service-requests');
  if (!(await option.isVisible())) await card.locator('.v-expansion-panel-title').click();
  await expect(option.locator('input')).toBeChecked();
  await option.locator('input').uncheck();
  await card.getByTestId('service-save').click();
  await expect(page.getByText('Modifications enregistrées.')).toBeVisible();

  // Seerr seul dans « Demandes » : lien direct, sans ligne BookOrbit.
  await page.goto('/tableau-de-bord');
  const nav = isMobile ? page.getByTestId('more-view') : page.getByTestId('nav-drawer');
  if (isMobile) await page.getByTestId('mobile-nav-more').click();
  await expect(nav.locator('[data-drawer-item="seerr"]')).toContainText('Demandes');
  await expect(nav.locator('[data-drawer-item="bookorbit-requests"]')).toHaveCount(0);

  await page.goto('/demandes/bookorbit');
  await expect(page.getByTestId('not-found')).toBeVisible();
  // Les autres pages de BookOrbit restent ouvertes.
  await page.goto('/livres/bookorbit');
  await expect(page.getByTestId('not-found')).toHaveCount(0);
});
