// SPDX-License-Identifier: AGPL-3.0-or-later
// Liaison Tracearr du compte admin des E2E : depuis #241, seul un admin relie
// un compte à une identité Tracearr (Paramètres → Utilisateurs → Modifier).

import { expect, type Page } from '@playwright/test';
import { ADMIN } from './env';

/** L'admin associe son propre compte à une identité Tracearr (`null` : aucune). */
export async function setTracearrLink(page: Page, name: string | null): Promise<void> {
  await page.goto('/admin/settings/users');
  const row = page.locator('[data-test^="user-row-"]', { hasText: ADMIN.email });
  await row.locator('[data-test^="user-edit-"]').click();
  const dialog = page.getByTestId('user-dialog');
  await dialog.getByTestId('user-tracearr').click();
  await page.getByRole('option', { name: name ?? 'Aucun', exact: true }).click();
  await dialog.getByTestId('user-submit').click();
  await expect(dialog).toBeHidden();
}
