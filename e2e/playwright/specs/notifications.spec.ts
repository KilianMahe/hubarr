// SPDX-License-Identifier: AGPL-3.0-or-later
// Centre de notifications de la barre du haut, en desktop et en mobile : le
// résultat d'une action reste un toast ; un événement de fond apparaît dans la
// cloche, lu à la fermeture du menu, conservé au rechargement, effaçable ;
// cloche présente aussi dans la pilule mobile.

import { expect, test } from '@playwright/test';
import { LIBRARY } from './env';

test('centre de notifications : historique, lecture, persistance, effacement', async ({
  page,
  isMobile,
}) => {
  await page.goto('/profil');
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('hubarr.notifications.')) localStorage.removeItem(key);
  });
  await page.reload();

  const bell = page.getByTestId('notification-center');
  // Non lues : point sans nombre, le nombre est dans le nom accessible.
  const badge = page.getByTestId('notification-dot');
  // Cloche : barre latérale sur desktop ; sur mobile, page Plus (point sur son entrée).
  if (!isMobile) await expect(bell).toBeVisible();
  await expect(badge).toBeHidden();

  await page.getByTestId('profile-preferences-save').click();
  // Confirmation d'enregistrement : toast bref, mais rien dans le centre.
  await expect(page.getByTestId('toast-region')).toContainText(
    "Préférences d'affichage enregistrées.",
  );
  await expect(badge).toBeHidden();

  // Événement consigné (téléchargement terminé, déposé comme par le suivi de fond).
  const userId = await page.evaluate(async () => {
    const response = await fetch('api/bootstrap');
    const body = (await response.json()) as { user: { id: number } };
    return body.user.id;
  });
  await page.evaluate((id) => {
    const entry = {
      id: 'e2e-1',
      key: 'downloads.toast.completed',
      values: { name: 'Film.mkv', size: '1 Go' },
      kind: 'success',
      at: Date.now(),
      read: false,
    };
    localStorage.setItem(`hubarr.notifications.${id}`, JSON.stringify([entry]));
  }, userId);
  await page.reload();
  if (isMobile) {
    await expect(page.getByTestId('mobile-nav-unread')).toBeVisible();
    await page.getByTestId('mobile-nav-more').click();
  }
  await expect(badge).toBeVisible();
  await expect(bell).toHaveAccessibleName('Notifications, 1 non lue');

  await bell.click();
  const panel = page.getByTestId('notification-panel');
  await expect(panel.locator('[data-notification="success"][data-unread]')).toContainText(
    'Film.mkv',
  );
  // Mobile : fenêtre modale sur fond assombri ; PC : panneau sous la cloche.
  if (isMobile) await expect(page.getByRole('dialog', { name: 'Notifications' })).toBeVisible();
  else await expect(panel).toHaveAttribute('role', 'dialog');
  await page.keyboard.press('Escape');
  await expect(badge).toBeHidden();

  await page.reload();
  await page.getByTestId('notification-center').click();
  await expect(panel.locator('[data-notification]')).toHaveCount(1);
  await expect(panel.locator('[data-unread]')).toHaveCount(0);
  await panel.getByTestId('notification-clear').click();
  await expect(panel.getByTestId('notification-empty')).toBeVisible();
});

test('centre de notifications : cloche dans la barre latérale, ou l’accueil et Plus sur mobile', async ({
  page,
  isMobile,
}) => {
  await page.goto(isMobile ? '/tableau-de-bord' : LIBRARY);
  await expect(page.getByTestId('notification-center')).toBeVisible();
  if (isMobile) {
    await page.getByTestId('mobile-nav-more').click();
    await expect(page.getByTestId('more-view').getByTestId('notification-center')).toBeVisible();
  }
});
