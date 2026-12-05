// SPDX-License-Identifier: AGPL-3.0-or-later
// Comptes Emby et Jellyfin (lot 29) : l'admin active la connexion et importe
// bob (faux Emby) puis dave (faux Jellyfin) ; bob se connecte par identifiant
// et mot de passe, dave par Quick Connect (code approuvé comme depuis une
// application Jellyfin) ; alice, non importée, est refusée. alice et carol ne
// sont pas importées : les tests du suivi de lecture les relient à l'admin.
// La base est commune aux deux projets : l'import est idempotent, et la
// connexion est désactivée à la fin pour laisser l'écran de connexion intact.

import {
  expect,
  test,
  type Browser,
  type BrowserContextOptions,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { MOCKS_URL } from './env';

const EMBY_BOB = 'b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0';
const JELLYFIN_DAVE = 'd00dd00dd00dd00dd00dd00dd00dd00d';

async function anonymousPage(browser: Browser, info: TestInfo) {
  const { baseURL, locale, viewport, isMobile, hasTouch } = info.project.use;
  const settings = { baseURL, locale, viewport, isMobile, hasTouch };
  const context = await browser.newContext({
    ...(Object.fromEntries(
      Object.entries(settings).filter(([, value]) => value !== undefined),
    ) as BrowserContextOptions),
    storageState: { cookies: [], origins: [] },
  });
  return { context, page: await context.newPage() };
}

async function setLogin(page: Page, service: 'emby' | 'jellyfin', enabled: boolean) {
  await page.goto('/admin/settings/users');
  const toggle = page.getByTestId(`users-${service}-login`).locator('input');
  if ((await toggle.isChecked()) !== enabled) {
    await toggle.setChecked(enabled);
    await expect(toggle).toBeChecked({ checked: enabled });
  }
}

async function importUser(page: Page, service: 'emby' | 'jellyfin', id: string) {
  await page.getByTestId(`users-${service}-import`).click();
  const dialog = page.getByTestId(`${service}-import-dialog`);
  await dialog.getByTestId(`${service}-candidate-${id}`).locator('input').check();
  await expect(dialog.getByTestId(`${service}-import-count`)).toContainText('1');
  await dialog.getByTestId(`${service}-import-submit`).click();
  await expect(dialog).toBeHidden();
}

/** Formulaire Emby rempli, une fois le champ identifiant focalisé (`autofocus`). */
async function signInForm(page: Page, username: string, password: string) {
  await page.getByTestId('login-emby').click();
  const field = page.getByTestId('login-media-username').locator('input');
  await expect(field).toBeFocused();
  await field.fill(username);
  await page.getByTestId('login-media-password').locator('input').fill(password);
}

async function signedInEmail(page: Page): Promise<string | undefined> {
  const bootstrap = (await (await page.request.get('/api/bootstrap')).json()) as {
    user: { email: string } | null;
  };
  return bootstrap.user?.email;
}

test('comptes Emby : import puis connexion par identifiant et mot de passe', async ({
  page,
  browser,
}, info) => {
  await setLogin(page, 'emby', true);
  try {
    // Utilisateurs actifs seulement : le compte désactivé n'est pas proposé.
    await page.getByTestId('users-emby-import').click();
    const dialog = page.getByTestId('emby-import-dialog');
    await expect(dialog.getByTestId(`emby-candidate-${'c'.repeat(32)}`)).toHaveCount(0);
    await expect(
      dialog.getByTestId('emby-candidate-a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1'),
    ).toContainText('Admin du serveur');
    await dialog.getByRole('button', { name: 'Annuler' }).click();
    await importUser(page, 'emby', EMBY_BOB);
    const row = page.locator('[data-test^="user-row-"]', { hasText: `emby-${EMBY_BOB}` });
    await expect(row.getByTestId(/^user-emby-/)).toHaveText('Emby');
    await expect(row).toContainText('Connexion avec Emby uniquement');

    const bob = await anonymousPage(browser, info);
    await bob.page.goto('/login');
    await signInForm(bob.page, 'bob', 'bob-emby');
    await bob.page.getByTestId('login-media-submit').click();
    await expect(bob.page).not.toHaveURL(/\/login$/);
    expect(await signedInEmail(bob.page)).toBe(`emby-${EMBY_BOB}@emby.invalid`);
    await bob.context.close();

    // alice a de vrais identifiants Emby, mais aucun compte Hubarr.
    const alice = await anonymousPage(browser, info);
    await alice.page.goto('/login');
    await signInForm(alice.page, 'alice', 'alice-emby');
    await alice.page.getByTestId('login-media-submit').click();
    await expect(alice.page.getByTestId('login-media-error')).toContainText('Connexion refusée');
    await expect(alice.page).toHaveURL(/\/login$/);
    await alice.page.getByTestId('login-media-back').click();
    await expect(alice.page.getByTestId('login-email')).toBeVisible();
    await alice.context.close();
  } finally {
    await setLogin(page, 'emby', false);
  }
});

test('comptes Jellyfin : import puis connexion par Quick Connect', async ({
  page,
  browser,
  request,
}, info) => {
  await request.post(`${MOCKS_URL}/jellyfin/__reset`);
  await setLogin(page, 'jellyfin', true);
  try {
    await importUser(page, 'jellyfin', JELLYFIN_DAVE);

    const dave = await anonymousPage(browser, info);
    await dave.page.goto('/login');
    await dave.page.getByTestId('login-jellyfin').click();
    await dave.page.getByTestId('login-quick-connect').click();
    const code = dave.page.getByTestId('login-quick-connect-code');
    await expect(code).toHaveText(/^\d{6}$/);
    // dave approuve le code depuis une application Jellyfin déjà connectée.
    const approved = await request.post(`${MOCKS_URL}/jellyfin/__quick-connect/approve`, {
      data: { code: (await code.textContent())?.trim(), userId: JELLYFIN_DAVE },
    });
    expect(approved.ok()).toBe(true);
    await expect(dave.page).not.toHaveURL(/\/login$/, { timeout: 15_000 });
    expect(await signedInEmail(dave.page)).toBe(`jellyfin-${JELLYFIN_DAVE}@jellyfin.invalid`);
    await dave.context.close();
  } finally {
    await setLogin(page, 'jellyfin', false);
  }
});
