// SPDX-License-Identifier: AGPL-3.0-or-later
// Journal d'activité (lot 11) : la création du compte de test par l'assistant
// (`global-setup.ts`) y figure ; détail d'une entrée, filtres par action et
// par résultat, recherche sans résultat et téléchargement filtré ; vue
// personnelle sur la page Profil. Dans la suite complète, les autres tests
// remplissent le journal : l'entrée la plus ancienne n'est plus sur la
// première page, d'où le filtre par action avant de la chercher.

import { expect, test } from '@playwright/test';

test('journal d’activité : liste, détail, filtres et téléchargement', async ({ page }) => {
  await page.goto('/admin/settings/system/audit');
  const list = page.getByTestId('audit-list');
  await expect(list.locator('[data-action]').first()).toBeVisible();
  // La liste des actions est virtualisée : seules les premières options sont
  // rendues, la saisie filtre jusqu'à celle cherchée.
  await page.getByTestId('audit-action').locator('input').fill('Création du compte');
  await page.getByRole('option', { name: 'Création du compte administrateur' }).click();
  const setup = list.locator('[data-action="setup.admin"]').first();
  await expect(setup).toBeVisible();
  await expect(setup).toContainText('Création du compte administrateur');
  await expect(setup).toContainText('Réussi');

  await setup.click();
  const detail = page.getByTestId('audit-detail');
  await expect(detail).toBeVisible();
  await expect(page.getByTestId('audit-detail-route')).toContainText('POST /api/setup/admin');
  await page.getByTestId('dialog-close').click();
  await expect(detail).toBeHidden();

  await page.getByTestId('audit-result').click();
  await page.getByRole('option', { name: 'Réussi' }).click();
  await expect(page.getByTestId('audit-download')).toHaveAttribute(
    'href',
    'api/admin/audit/export?action=setup.admin&result=success',
  );
  await expect(setup).toBeVisible();

  await page.getByTestId('audit-search').locator('input').fill('aucune-action-ne-contient-ceci');
  await expect(page.getByTestId('audit-empty')).toContainText(
    'Aucune action ne correspond aux filtres',
  );
  await page.getByTestId('audit-reset').click();
  await expect(page.getByTestId('audit-empty')).toBeHidden();
  await expect(list.locator('[data-action]').first()).toBeVisible();
});

test('journal d’activité : mes dernières actions sur le profil', async ({ page }) => {
  await page.goto('/profil');
  const card = page.getByTestId('profile-activity');
  await expect(card).toBeVisible();
  // Les dernières actions du compte (la création du compte, en tête d'une
  // instance neuve, cède la place aux actions des autres tests).
  await expect(card.locator('[data-action]').first()).toBeVisible();
});
