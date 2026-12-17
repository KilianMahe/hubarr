// SPDX-License-Identifier: AGPL-3.0-or-later
// Accueil (lot 11, refonte §3) : Tableau de bord, Découverte, Explorateur,
// Watchlist et Calendrier gardent leurs URL. Sur desktop, la barre latérale a
// une entrée par page (Découvrir garde ses onglets) ; sur mobile, barre du bas
// globale (Calendrier compris ; Téléchargements dans Plus), Découvrir avec ses
// onglets sous le titre.

import { expect, test, type Page } from '@playwright/test';

/** Entrée de la barre latérale (desktop) ou de la page Plus (mobile). */
async function navItem(page: Page, isMobile: boolean, key: string) {
  if (isMobile) {
    await page.getByTestId('mobile-nav-more').click();
    return page.getByTestId('more-view').locator(`[data-drawer-item="${key}"]`);
  }
  return page.getByTestId('nav-drawer').locator(`[data-drawer-item="${key}"]`);
}

test('accueil : navigation entre les pages', async ({ page, isMobile }) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('dashboard-view')).toBeVisible();
  await expect(page.getByTestId(isMobile ? 'nav-drawer' : 'mobile-nav')).toHaveCount(0);

  await (await navItem(page, isMobile, 'tmdb')).click();
  await expect(page).toHaveURL(/\/decouverte$/);
  await expect(page.getByTestId('discover-view')).toBeVisible();

  // Onglets de Découvrir : sous le titre (mobile) ou sous l'en-tête (desktop).
  const tabs = page.getByTestId(isMobile ? 'route-tabs' : 'home-tabs');
  await tabs.getByTestId('home-tab-explorer').click();
  await expect(page).toHaveURL(/\/decouverte\/explorer$/);
  await expect(page.getByTestId('explorer-view')).toBeVisible();

  await tabs.getByTestId('home-tab-watchlist').click();
  await expect(page).toHaveURL(/\/decouverte\/watchlist$/);
  await expect(page.getByTestId('watchlist-view')).toBeVisible();

  // Calendrier : barre du bas sur mobile.
  if (isMobile) await page.getByTestId('mobile-nav-calendar').click();
  else await (await navItem(page, isMobile, 'calendar')).click();
  await expect(page).toHaveURL(/\/calendrier$/);
  await expect(page.getByTestId('calendar-view')).toBeVisible();

  if (isMobile) await page.getByTestId('mobile-nav-home').click();
  else await (await navItem(page, isMobile, 'sidebar.nav.home')).click();
  await expect(page).toHaveURL(/\/tableau-de-bord$/);
  await expect(page.getByTestId('dashboard-view')).toBeVisible();
});

test('barre latérale : Accueil, Découvrir et Calendrier, entrée active', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Barre latérale propre au grand écran');
  await page.goto('/calendrier');
  await expect(page.getByTestId('calendar-view')).toBeVisible();
  const drawer = page.getByTestId('nav-drawer');
  const home = drawer.locator('[data-drawer-item="sidebar.nav.home"]');
  const calendar = drawer.locator('[data-drawer-item="calendar"]');
  await expect(home).toHaveText('Accueil');
  await expect(calendar).toHaveAttribute('aria-current', 'page');
  await expect(home).not.toHaveAttribute('aria-current', 'page');
  await expect(drawer.locator('[data-drawer-item="tmdb"]')).toHaveText('Découvrir');

  await home.click();
  await expect(page).toHaveURL(/\/tableau-de-bord$/);
});

test('barre latérale repliée en rail : icônes, infobulle, choix mémorisé', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Barre latérale propre au grand écran');
  await page.goto('/tableau-de-bord');
  const drawer = page.getByTestId('nav-drawer');
  const width = (await drawer.boundingBox())?.width ?? 0;
  // Repli dans le menu du compte (profil en pied de barre).
  await page.getByTestId('drawer-profile').click();
  await page.getByTestId('drawer-rail-toggle').click();
  await expect(drawer).toHaveClass(/sidebar--rail/);
  await expect.poll(async () => (await drawer.boundingBox())?.width).toBeLessThan(width);
  // Loupe puis cloche, en colonne sous le logo (ticket #330).
  const search = drawer.getByTestId('global-search-open');
  const bell = drawer.getByTestId('notification-center');
  await expect(search).toBeVisible();
  await expect(bell).toBeVisible();
  const [searchBox, bellBox] = [await search.boundingBox(), await bell.boundingBox()];
  expect(searchBox && bellBox && searchBox.y < bellBox.y).toBe(true);
  await page.keyboard.press('Control+k');
  await expect(page.getByTestId('global-search')).toBeVisible();
  await page.getByRole('dialog').getByTestId('dialog-close').click();
  await expect(page.getByRole('dialog')).toBeHidden();

  const calendar = drawer.locator('[data-drawer-item="calendar"]');
  await calendar.hover();
  await expect(page.getByRole('tooltip', { name: 'Calendrier' })).toBeVisible();
  await calendar.click();
  await expect(page).toHaveURL(/\/calendrier$/);

  await page.reload();
  await expect(drawer).toHaveClass(/sidebar--rail/);
  await page.keyboard.press('[');
  await expect(drawer).not.toHaveClass(/sidebar--rail/);
});
