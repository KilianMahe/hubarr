// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Paramètres de Hubarr (lot 3) : sections dans la navigation latérale sur
// desktop, dans la barre basse sur mobile, avec la section nommée dans la
// barre du haut (« Paramètres · Sauvegarde »). Sur mobile, la barre du haut
// nomme aussi le service et la page des vues de service (« Radarr · Films »).

import { expect, test, type Page } from '@playwright/test';
import { LIBRARY, MOCKS_URL, SERIES_LIBRARY } from './env';

/** Sur mobile, les sections autres que Services et Utilisateurs sont dans un menu de groupe. */
const GROUP_OF: Record<string, string> = {
  display: 'interface',
  languages: 'interface',
  tasks: 'system',
  backup: 'system',
  logs: 'system',
  about: 'system',
};

async function openSection(page: Page, isMobile: boolean, section: string): Promise<void> {
  const group = GROUP_OF[section];
  if (isMobile && group !== undefined) await page.getByTestId(`tab-group-${group}`).click();
  await page.getByTestId(`tab-${section}`).click();
}

test('paramètres : navigation entre les sections', async ({ page, isMobile }) => {
  await page.goto('/admin/settings');
  await expect(page.getByTestId('tab-services')).toBeVisible();
  await openSection(page, isMobile, 'backup');
  await expect(page).toHaveURL(/\/admin\/settings#section-backup$/);
  if (isMobile) {
    // Huit sections, quatre onglets : la sauvegarde est dans le groupe « Système ».
    const tabs = page.getByTestId('route-tabs');
    await expect(tabs.locator('.route-tabs__tab')).toHaveCount(4);
    await expect(tabs.getByTestId('tab-group-system')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('page-header').locator('.page-header__meta')).toHaveText(
      'Sauvegarde',
    );
  } else {
    await expect(page.getByTestId('route-tabs')).toHaveCount(0);
    await expect(page.getByTestId('mobile-nav')).toHaveCount(0);
  }
});

test('paramètres : section Journaux', async ({ page, isMobile }) => {
  await page.goto('/admin/settings');
  await openSection(page, isMobile, 'logs');
  await expect(page).toHaveURL(/\/admin\/settings#section-logs$/);
  await expect(page.getByTestId('logs-list')).toBeVisible();
  if (isMobile) {
    await expect(page.getByTestId('page-header').locator('.page-header__meta')).toHaveText(
      'Journaux',
    );
  }
});

test('paramètres : tâches planifiées', async ({ page, request, isMobile }) => {
  await request.post(`${MOCKS_URL}/sonarr/__reset`);
  await page.goto('/admin/settings');
  await openSection(page, isMobile, 'tasks');
  await expect(page).toHaveURL(/\/admin\/settings#section-tasks$/);
  if (isMobile) {
    await expect(page.getByTestId('page-header').locator('.page-header__meta')).toHaveText(
      'Tâches',
    );
  }
  const card = page.locator('[data-task="sonarr_tba_refresh"]');
  const toggle = card.getByTestId('task-enabled').locator('input');
  const status = card.getByTestId('task-status');

  // Désactivée par défaut, toutes les heures.
  await expect(toggle).not.toBeChecked();
  await expect(card.getByTestId('task-interval')).toContainText('Toutes les heures');
  await expect(status).toContainText('aucun passage planifié');

  await toggle.check();
  await expect(status).toContainText('Prochain passage');
  await card.getByTestId('task-interval').click();
  await page.getByRole('option', { name: 'Toutes les 2 heures', exact: true }).click();
  await expect(card.getByTestId('task-interval')).toContainText('Toutes les 2 heures');

  // L'import bloqué du mock ne l'est pas pour un titre TBA : rien à actualiser.
  await card.getByTestId('task-run').click();
  await expect(status).toContainText('Dernier passage');
  await expect(status).toContainText('aucune série actualisée');

  // Réglages conservés au rechargement, puis remis par défaut.
  await page.reload();
  await expect(toggle).toBeChecked();
  await expect(card.getByTestId('task-interval')).toContainText('Toutes les 2 heures');
  await toggle.uncheck();
  await expect(status).toContainText('aucun passage planifié');
  await card.getByTestId('task-interval').click();
  await page.getByRole('option', { name: 'Toutes les heures', exact: true }).click();
  await expect(card.getByTestId('task-interval')).toContainText('Toutes les heures');
});

test('barre latérale : liens Aide et Code source, réglages par l’icône', async ({
  page,
  isMobile,
}) => {
  await page.goto(LIBRARY);
  // Mobile : la page Plus tient lieu de barre latérale.
  if (isMobile) await page.getByTestId('mobile-nav-more').click();
  const footer = page.getByTestId('drawer-footer');
  await expect(footer.getByRole('link', { name: 'Aide' })).toBeVisible();
  await expect(footer.getByRole('link', { name: 'Code source' })).toHaveAttribute(
    'target',
    '_blank',
  );
  await page.getByTestId('drawer-settings').click();
  await expect(page).toHaveURL(/\/admin\/settings/);
});

test('mobile : barre du bas, onglets du service sous le titre (Radarr, Sonarr)', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Barre du bas propre au mobile');
  await page.goto(LIBRARY);
  await expect(page.getByTestId('page-title')).toHaveText('Films');
  await expect(page.getByTestId('page-search')).toBeVisible();
  await expect(page.getByTestId('mobile-nav-films')).toHaveClass(/v-btn--active/);
  await page.getByTestId('route-tabs').getByRole('link', { name: 'Serveur' }).click();
  await expect(page.getByTestId('route-tabs').locator('[aria-current="page"]')).toHaveText(
    'Serveur',
  );
  await page.getByTestId('mobile-nav-series').click();
  await expect(page).toHaveURL(new RegExp(`${SERIES_LIBRARY}$`));
  await expect(page.getByTestId('page-title')).toHaveText('Séries');
  // Films rouvre la dernière instance consultée.
  await page.getByTestId('mobile-nav-films').click();
  await expect(page).toHaveURL(new RegExp(`${LIBRARY}$`));
  // Plus : pages de second niveau avec retour.
  await page.getByTestId('mobile-nav-more').click();
  await page.getByTestId('more-view').locator('[data-drawer-item="downloads"]').click();
  await expect(page).toHaveURL(/\/telechargements$/);
  await page.getByTestId('page-back').click();
  await expect(page).toHaveURL(/\/plus$/);
});
