// SPDX-License-Identifier: AGPL-3.0-or-later
// Accès aux widgets de l'accueil (ticket #396) : un compte `user` qui lit
// Radarr, Prowlarr, TrueNAS et Transmission enregistre une disposition avec
// des widgets d'admin ; le serveur les retire, l'accueil ne les rend ni ne
// les propose, et aucune route réservée aux admins n'est appelée. Un compte
// par projet (desktop, mobile) : la base est commune aux deux passages.
// Ticket #413 : en lecture seule partout, « À faire » n'est pas proposé ; ses
// lignes sont cliquables sur toute leur largeur.

import { expect, test, type BrowserContextOptions } from '@playwright/test';

const ADMIN_WIDGETS = [
  'updates',
  'notifications',
  'storage_forecast',
  'reclaimable',
  'indexer_stats',
  'server_load',
];
/** Routes lues par les widgets d'admin. */
const ADMIN_ROUTES =
  /\/api\/(monitoring|hote|tableau-de-bord\/widget\/(notifications|reclaimable)|prowlarr\/indexer\/stats)\b/;

test('accueil d’un compte user : aucun widget ni appel réservé aux admins, ni « À faire » en lecture seule', async ({
  page,
  browser,
}, info) => {
  const email = `accueil-${info.project.name}@hubarr.test`;
  const password = 'accueil-e2e-123';

  // Compte créé par l'admin (session du projet), avec les services des widgets d'admin.
  const csrf = async (request: typeof page.request) =>
    ((await (await request.get('/api/auth/csrf')).json()) as { token: string }).token;
  const created = await page.request.post('/api/admin/users/create', {
    headers: { 'x-csrf-token': await csrf(page.request) },
    data: {
      email,
      password,
      role: 'user',
      permissions: {
        'radarr:films': 'read',
        prowlarr: 'read',
        truenas: 'read',
        transmission: 'read',
      },
    },
  });
  expect(created.ok()).toBe(true);

  const { baseURL, locale, viewport, isMobile, hasTouch } = info.project.use;
  const settings = { baseURL, locale, viewport, isMobile, hasTouch };
  const context = await browser.newContext({
    ...(Object.fromEntries(
      Object.entries(settings).filter(([, value]) => value !== undefined),
    ) as BrowserContextOptions),
    storageState: { cookies: [], origins: [] },
  });
  const user = await context.newPage();
  await user.goto('/login');
  await user.getByTestId('login-email').locator('input').fill(email);
  await user.getByTestId('login-password').locator('input').fill(password);
  await user.getByTestId('login-submit').click();
  await expect(user).not.toHaveURL(/\/login$/);

  // Disposition forgée avec des widgets d'admin : le serveur ne garde que la file.
  const saved = await user.request.post('/api/tableau-de-bord/disposition', {
    headers: { 'x-csrf-token': await csrf(user.request) },
    data: {
      version: 2,
      widgets: [
        { id: 'queue', w: 6, h: 2, m: 'l' },
        ...ADMIN_WIDGETS.map((id) => ({ id, w: 6, h: 2, m: 'l' })),
      ],
    },
  });
  expect(saved.ok()).toBe(true);
  const home = (await (await user.request.get('/api/tableau-de-bord')).json()) as {
    home: { layout: { widgets: { id: string }[] } };
  };
  expect(home.home.layout.widgets.map((w) => w.id)).toEqual(['queue']);

  const forbidden: string[] = [];
  user.on('request', (request) => {
    if (ADMIN_ROUTES.test(request.url())) forbidden.push(request.url());
  });

  await user.goto('/tableau-de-bord');
  const grid = user.getByTestId('home-grid');
  await expect(grid.locator('[data-widget="queue"]')).toBeVisible();
  for (const id of ADMIN_WIDGETS)
    await expect(grid.locator(`[data-widget="${id}"]`)).toHaveCount(0);

  // Catalogue : les widgets des services lus restent proposés, pas ceux d'admin.
  await user.getByTestId('layout-edit').click();
  await user.getByTestId('layout-add').click();
  const catalog = user.getByTestId('layout-catalog');
  await expect(catalog.getByTestId('layout-catalog-truenas')).toBeVisible();
  for (const id of ADMIN_WIDGETS)
    await expect(catalog.getByTestId(`layout-catalog-${id}`)).toHaveCount(0);
  // Lecture seule partout : rien à traiter, « À faire » n'est pas proposé (#413).
  await expect(catalog.getByTestId('layout-catalog-attention')).toHaveCount(0);

  // Les routes des widgets d'admin restent fermées au compte.
  for (const url of ['/api/monitoring', '/api/tableau-de-bord/widget/notifications'])
    expect((await user.request.get(url)).status()).toBe(403);
  expect(forbidden).toEqual([]);
  await context.close();
});

test('« À faire » : un clic sur la ligne mène à son action (#413)', async ({ page }) => {
  await page.goto('/tableau-de-bord');
  const card = page.getByTestId('attention-card');
  const link = card.getByTestId('attention-open').first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute('href');
  expect(href).not.toBeNull();
  const target = new URL(href ?? '', page.url()).pathname;
  // Clic sur le titre, loin du chevron : toute la ligne est le lien.
  await link.locator('.attention-line__title').click();
  await expect(page).toHaveURL((url) => url.pathname === target);
});
