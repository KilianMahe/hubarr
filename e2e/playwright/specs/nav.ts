// SPDX-License-Identifier: AGPL-3.0-or-later
// Parcours communs desktop / mobile (P5b.4, refonte 3b) : sur mobile, la
// recherche de la bibliothèque est sous le titre de la page, les pages d'un
// service dans ses onglets (`route-tabs`) et l'onglet « Serveur ».

import {
  expect,
  type Browser,
  type BrowserContextOptions,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';

/**
 * Nouveau contexte sans session, aux réglages du projet (URL, langue, écran,
 * tactile) et avec son en-tête `X-Forwarded-For` : un `browser.newContext()`
 * nu ne reprend pas les `use` du projet, et ses connexions entameraient le
 * quota par IP partagé avec l'autre projet (`playwright.config.ts`).
 */
export async function freshContext(browser: Browser, info: TestInfo) {
  const { baseURL, locale, viewport, isMobile, hasTouch, extraHTTPHeaders } = info.project.use;
  const settings = { baseURL, locale, viewport, isMobile, hasTouch, extraHTTPHeaders };
  return browser.newContext({
    ...(Object.fromEntries(
      Object.entries(settings).filter(([, value]) => value !== undefined),
    ) as BrowserContextOptions),
    storageState: { cookies: [], origins: [] },
  });
}

/**
 * Champ de recherche de la bibliothèque (`movies-search`, `series-search`…) ;
 * sur mobile, celui de l'en-tête de la page, déplié par son bouton rond.
 */
export async function librarySearch(
  page: Page,
  isMobile: boolean,
  testId: string,
): Promise<Locator> {
  if (!isMobile) return page.getByTestId(testId).locator('input');
  const field = page.getByTestId('page-search');
  if (!(await field.isVisible())) await page.getByTestId('page-search-toggle').click();
  return field.locator('input');
}

/**
 * Page d'un service : onglet `tab` (desktop, dans `nav`) ; sur mobile, onglet
 * `bottomLabel` sous le titre, ou entrée `serverItem` de l'onglet « Serveur ».
 */
export async function openServicePage(
  page: Page,
  isMobile: boolean,
  target: { nav: string; tab: string; bottomLabel?: string; serverItem?: string },
): Promise<void> {
  if (!isMobile) {
    await page.getByTestId(target.nav).getByRole('tab', { name: target.tab }).click();
    return;
  }
  const bottom = page.getByTestId('route-tabs');
  if (target.bottomLabel) {
    await bottom.getByRole('link', { name: target.bottomLabel }).click();
    return;
  }
  await bottom.getByRole('link', { name: 'Serveur' }).click();
  await page.getByTestId(`server-item-${target.serverItem ?? ''}`).click();
}

/**
 * Page d'administration d'un service (P5c.4) : bouton
 * « Paramètres » de sa carte dans `/admin/settings` (`opener` :
 * `service-settings-<service>` ou `instance-settings-<slug>`, P5d.3, D149),
 * panneau déplié au besoin, puis la page `link` : onglet du groupe et de la
 * page sur desktop ; sur mobile, groupe des onglets sous le titre et page de
 * son menu.
 */
export async function openServiceAdmin(
  page: Page,
  service: string,
  opener: string,
  link: string,
): Promise<void> {
  await page.goto('/admin/settings/services');
  const card = page.locator(`[data-service-card="${service}"]`);
  await card.waitFor();
  const button = page.getByTestId(opener);
  if (!(await button.isVisible())) await card.locator('.v-expansion-panel-title').click();
  await button.click();
  // Mobile : sous le point de rupture `md` de Vuetify (960 px).
  if ((page.viewportSize()?.width ?? 0) < 960) {
    const groups = page.getByTestId('route-tabs').getByTestId('admin-group');
    await groups.first().waitFor();
    // Menu de groupe ouvert (les menus fermés sont retirés du DOM après leur transition).
    const menu = page.locator('.v-overlay--active .v-list');
    const count = await groups.count();
    for (let i = 0; i < count; i += 1) {
      await groups.nth(i).click();
      await menu.first().waitFor();
      if ((await menu.getByTestId(`admin-link-${link}`).count()) > 0) {
        await menu.getByTestId(`admin-link-${link}`).click();
        break;
      }
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
    }
    await expect(page.getByTestId('route-tabs').locator('[aria-current="page"]')).toHaveCount(1);
    return;
  }
  await page.getByTestId('service-settings-pages').waitFor();
  const target = page.getByTestId(`admin-link-${link}`);
  const groups = page.getByTestId('admin-group');
  const count = await groups.count();
  // Page d'un autre groupe : on parcourt les onglets de groupe.
  for (let i = 0; i < count && !(await target.isVisible()); i += 1) {
    await groups.nth(i).click();
    await expect(groups.nth(i)).toHaveClass(/v-tab--selected/);
  }
  await target.click();
}

/**
 * Toutes les animations finies sont terminées ; les animations sans fin
 * (chargement) sont ignorées. Script exécuté dans la page (le projet
 * Playwright n'a pas les types du DOM).
 */
const ANIMATIONS_DONE = `document
  .getAnimations()
  .every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity)`;

/** Boîte d'un élément une fois son animation d'ouverture (dialogue) terminée. */
export async function settledBox(locator: Locator) {
  const page = locator.page();
  await expect.poll(() => page.evaluate<boolean>(ANIMATIONS_DONE)).toBe(true);
  return locator.boundingBox();
}

/**
 * Compte simple créé par l'admin (`page`) avec ces droits, puis connecté dans
 * un contexte neuf aux réglages du projet (desktop ou mobile). Adresse unique
 * par projet et par `name`. Fermer `context` en fin de test.
 */
export async function userPage(
  page: Page,
  browser: Browser,
  info: TestInfo,
  name: string,
  permissions: Record<string, 'read' | 'write'>,
) {
  const email = `${name}-${info.project.name}@hubarr.test`;
  const password = `${name}-e2e-123`;
  const csrf = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const created = await page.request.post('/api/admin/users/create', {
    headers: { 'x-csrf-token': csrf.token },
    data: { email, password, role: 'user', permissions },
  });
  expect(created.ok()).toBe(true);

  const context = await freshContext(browser, info);
  const user = await context.newPage();
  await user.goto('/login');
  await user.getByTestId('login-email').locator('input').fill(email);
  await user.getByTestId('login-password').locator('input').fill(password);
  await user.getByTestId('login-submit').click();
  await expect(user).not.toHaveURL(/\/login$/);
  return { context, user };
}
