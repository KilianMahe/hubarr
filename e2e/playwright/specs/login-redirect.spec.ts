// SPDX-License-Identifier: AGPL-3.0-or-later
// Retour à la page demandée après la connexion (#488) : le lien d'une
// notification (fiche d'un film) ouvert sans session passe par l'écran de
// connexion, puis ouvre la fiche ; une adresse externe en `redirect` est
// ignorée (accueil).

import { expect, test, type Page } from '@playwright/test';
import { ADMIN, LIBRARY } from './env';

test.use({ storageState: { cookies: [], origins: [] } });

async function signIn(page: Page) {
  await page.getByTestId('login-email').locator('input').fill(ADMIN.email);
  await page.getByTestId('login-password').locator('input').fill(ADMIN.password);
  await page.getByTestId('login-submit').click();
}

test('connexion : lien de notification ouvert sans session, puis fiche demandée', async ({
  page,
}) => {
  await page.goto(`${LIBRARY}/1`);
  await expect(page).toHaveURL(/\/login\?redirect=/);
  expect(new URL(page.url()).searchParams.get('redirect')).toBe(`${LIBRARY}/1`);
  await signIn(page);
  await expect(page).toHaveURL(new RegExp(`${LIBRARY}/1$`));
  await expect(page.getByTestId('movie-detail')).toBeVisible();
});

test('connexion : adresse externe en redirect ignorée, accueil', async ({ page }) => {
  await page.goto('/login?redirect=//evil.example/x');
  await signIn(page);
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page).not.toHaveURL(/evil/);
});
