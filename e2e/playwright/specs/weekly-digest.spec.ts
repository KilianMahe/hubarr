// SPDX-License-Identifier: AGPL-3.0-or-later
// Résumé de la semaine (lot 39), desktop et mobile : entrée du menu (barre
// latérale, page Plus), totaux et rangées des imports des faux Radarr, Sonarr,
// Lidarr et Chaptarr, plus regardés selon Tracearr ; aperçu rapide d'un film.
// Paramètres › Notifications : jour et heure du résumé enregistrés, prochain
// envoi affiché.

import { expect, test } from '@playwright/test';

test('résumé de la semaine : menu, ajouts, plus regardés', async ({ page, isMobile }) => {
  await page.goto('/tableau-de-bord');
  if (isMobile) {
    await page.getByTestId('mobile-nav-more').click();
    await page.getByTestId('more-view').locator('[data-drawer-item="weekly-digest"]').click();
  } else {
    await page.getByTestId('nav-drawer').locator('[data-drawer-item="weekly-digest"]').click();
  }
  await expect(page).toHaveURL(/\/resume-semaine$/);
  const view = page.getByTestId('weekly-digest-view');
  await expect(view.getByTestId('page-header')).toContainText('Résumé de la semaine');

  // Deux films importés cette semaine par le faux Radarr.
  const totals = view.getByTestId('weekly-digest-totals');
  await expect(totals.locator('[data-tile="movies"]')).toContainText('2');
  const movies = view.getByTestId('weekly-digest-movies');
  await expect(movies.getByTestId('weekly-digest-item')).toHaveCount(2);
  await expect(movies).toContainText('Orbite Basse');
  for (const section of ['episodes', 'albums', 'books']) {
    await expect(
      view.getByTestId(`weekly-digest-${section}`).getByTestId('weekly-digest-item').first(),
    ).toBeVisible();
  }
  await expect(view.getByTestId('weekly-digest-books')).toContainText('Livres');

  // Les plus regardés : Tracearr, première source configurée.
  const watched = view.getByTestId('weekly-digest-watched');
  await expect(watched).toHaveAttribute('data-source', 'tracearr');
  await expect(watched).toContainText('selon Tracearr');

  // Un film ouvre son aperçu rapide.
  await movies.getByTestId('weekly-digest-item').first().click();
  await expect(page.getByTestId('quicklook')).toBeVisible();
});

test('résumé de la semaine : jour et heure dans les notifications', async ({ page }) => {
  await page.goto('/admin/settings/notifications');
  const card = page.getByTestId('notifications-digest');
  await expect(card.getByTestId('notifications-digest-next')).toContainText('Prochain envoi');
  const save = card.getByTestId('notifications-digest-save');
  await expect(save).toBeDisabled();

  await card.getByTestId('notifications-digest-day').click();
  await page.getByRole('option', { name: 'Vendredi' }).click();
  await card.getByTestId('notifications-digest-hour').click();
  await page.getByRole('option', { name: '6 h', exact: true }).click();
  await save.click();
  await expect(page.getByTestId('toast-region')).toContainText('Résumé de la semaine enregistré');
  await expect(save).toBeDisabled();

  // Réglage gardé au rechargement, puis remis à lundi 9 h pour les autres tests.
  await page.reload();
  await expect(card.getByTestId('notifications-digest-day')).toContainText('Vendredi');
  await card.getByTestId('notifications-digest-day').click();
  await page.getByRole('option', { name: 'Lundi' }).click();
  await card.getByTestId('notifications-digest-hour').click();
  await page.getByRole('option', { name: '9 h', exact: true }).click();
  await save.click();
  await expect(save).toBeDisabled();
});
