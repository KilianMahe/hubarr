// SPDX-License-Identifier: AGPL-3.0-or-later
// Toasts enrichis (lot 10), en desktop et en mobile : commande lancée dans un
// toast lié à une promesse, « Réessayer » sur une coupure réseau, délai
// suspendu au survol, puis fermeture à la reprise.

import { expect, test } from '@playwright/test';

test('toasts : commande en promesse, « Réessayer » sur une coupure, pause au survol', async ({
  page,
}) => {
  await page.goto('/medias/films/radarr/serveur');
  const command = '**/api/medias/films/films/command/refresh-all';

  // Coupure réseau : un seul toast, en erreur, avec « Réessayer ».
  await page.route(command, (route) => route.abort());
  await page.getByTestId('server-item-refresh-all').click();
  const toast = page.getByTestId('toast');
  await expect(toast).toHaveCount(1);
  await expect(toast).toHaveAttribute('role', 'alert');
  await expect(toast).toContainText('Impossible de lancer la commande');

  // Réessayer : la commande repart et le toast passe à « lancée ».
  await page.unroute(command);
  await toast.getByTestId('toast-action').click();
  await expect(toast).toContainText('Commande lancée');
  await expect(toast).toHaveAttribute('role', 'status');

  // Survol : le délai (4 s) est suspendu ; il reprend à la sortie.
  await toast.hover();
  await page.waitForTimeout(5_000);
  await expect(toast).toBeVisible();
  await page.mouse.move(1, 1);
  await expect(toast).toBeHidden({ timeout: 8_000 });
});
