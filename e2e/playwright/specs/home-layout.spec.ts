// SPDX-License-Identifier: AGPL-3.0-or-later
// Accueil en widgets (lot 9) : mode édition, déplacement au clavier et au
// pointeur, redimensionnement, retrait, enregistrement relu après
// rechargement ; une colonne sur mobile (ordre et présence seulement). La
// disposition du compte est réinitialisée après chaque test.

import { expect, test, type Page } from '@playwright/test';

/** Widgets affichés, dans l'ordre du document. */
async function shown(page: Page): Promise<string[]> {
  const items = await page.getByTestId('home-grid').locator('[data-widget]').all();
  return Promise.all(items.map(async (item) => (await item.getAttribute('data-widget')) ?? ''));
}

test.afterEach(async ({ page }) => {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  await page.request.post('/api/tableau-de-bord/disposition/reinitialiser', {
    headers: { 'x-csrf-token': token },
  });
  await page.request.post('/api/tableau-de-bord/raccourcis', {
    headers: { 'x-csrf-token': token },
    data: { items: [] },
  });
});

test('accueil en widgets : déplacer, redimensionner, retirer, enregistrer', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Grille à 12 colonnes propre au grand écran');
  // Fenêtre haute : sous le bandeau fixe, les widgets glissés restent loin des
  // bords de l'écran (défilement automatique pendant le geste).
  await page.setViewportSize({ width: 1440, height: 1600 });
  await page.goto('/tableau-de-bord');
  const grid = page.getByTestId('home-grid');
  await expect(grid.locator('[data-widget="attention"]')).toBeVisible();
  const before = await shown(page);
  expect(before.slice(0, 2)).toEqual(['attention', 'queue']);

  await page.getByTestId('layout-edit').click();
  await expect(page.getByRole('toolbar', { name: "Disposition de l'accueil" })).toBeVisible();

  // Clavier : Espace saisit « Files d'attente », flèche gauche, Espace dépose.
  const handle = page.getByTestId('home-widget-handle-queue');
  await handle.focus();
  await page.keyboard.press('Space');
  await expect(handle).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('home-grid-live')).toContainText('position 1 sur');
  await page.keyboard.press('Space');
  await expect(handle).toHaveAttribute('aria-pressed', 'false');
  expect((await shown(page)).slice(0, 2)).toEqual(['queue', 'attention']);

  // Pointeur : la poignée de « À traiter » glissée sur « Files d'attente ».
  const dragHandle = await page.getByTestId('home-widget-handle-attention').boundingBox();
  const target = await grid.locator('[data-widget="queue"]').boundingBox();
  if (dragHandle === null || target === null) throw new Error('widgets sans dimensions');
  // Le widget suit le pointeur ; l'emplacement réservé montre où il sera
  // déposé, la disposition ne change qu'au relâchement.
  const placeholder = page.getByTestId('home-grid-placeholder');
  await page.mouse.move(dragHandle.x + 10, dragHandle.y + 10);
  await page.mouse.down();
  await page.mouse.move(target.x + 40, target.y + 40, { steps: 8 });
  await expect(placeholder).toBeVisible();
  await expect(grid.locator('[data-widget="attention"]')).toHaveAttribute('data-floating', '');
  const floating = await grid.locator('[data-widget="attention"]').boundingBox();
  expect(Math.abs((floating?.x ?? 0) - (target.x + 30))).toBeLessThan(8);
  // Au relâchement, le widget se pose directement à la place réservée (aucune
  // case intermédiaire ni animation des voisins).
  // L'emplacement réservé glisse vers sa place (animation de déplacement) :
  // il est mesuré une fois arrivé.
  await expect(placeholder).not.toHaveClass(/home-widget-move/);
  const slot = await placeholder.boundingBox();
  await page.mouse.up();
  const dropped = await grid.locator('[data-widget="attention"]').boundingBox();
  expect(Math.abs((dropped?.x ?? 0) - (slot?.x ?? 0))).toBeLessThan(2);
  expect(Math.abs((dropped?.y ?? 0) - (slot?.y ?? 0))).toBeLessThan(2);
  await expect(placeholder).toHaveCount(0);
  expect((await shown(page)).slice(0, 2)).toEqual(['attention', 'queue']);

  // Échap pendant le geste : rien ne change.
  const again = await page.getByTestId('home-widget-handle-attention').boundingBox();
  const below = await grid.locator('[data-widget="queue"]').boundingBox();
  if (again === null || below === null) throw new Error('widgets sans dimensions');
  await page.mouse.move(again.x + 10, again.y + 10);
  await page.mouse.down();
  await page.mouse.move(below.x + 40, below.y + 40, { steps: 8 });
  await expect(placeholder).toBeVisible();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(placeholder).toHaveCount(0);
  expect((await shown(page)).slice(0, 2)).toEqual(['attention', 'queue']);

  // Redimensionnement au clavier : « À traiter » passe à 8 colonnes et 9 rangées.
  const attention = grid.locator('[data-widget="attention"]');
  await expect(attention.getByTestId('home-widget-size')).toHaveText('6 × 8');
  await page.getByTestId('home-widget-resize-attention').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(attention.getByTestId('home-widget-size')).toHaveText('8 × 9');

  // Retrait, puis retour par le catalogue (à la fin).
  await page.getByTestId('home-widget-remove-queue').click();
  expect(await shown(page)).not.toContain('queue');
  await page.getByTestId('layout-add').click();
  await page.getByTestId('layout-catalog-queue').click();
  await page.getByTestId('layout-catalog-confirm').click();
  expect((await shown(page)).at(-1)).toBe('queue');

  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  await page.reload();
  await expect(grid.locator('[data-widget="attention"]')).toBeVisible();
  const after = await shown(page);
  expect(after[0]).toBe('attention');
  expect(after.at(-1)).toBe('queue');
  // 8 colonnes sur 12 (écart de 20 px compris) : plus large qu'une demi-grille.
  const width = (await attention.boundingBox())?.width ?? 0;
  const full = (await grid.boundingBox())?.width ?? 0;
  expect(width).toBeGreaterThan(full / 2 + 20);
});

test('accueil en widgets sur mobile : une colonne, monter et descendre', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Disposition à une colonne propre au mobile');
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  // Ni taille ni poignée de redimensionnement sur une colonne.
  await expect(page.getByTestId('home-widget-resize-attention')).toHaveCount(0);
  await page.getByTestId('home-widget-down-attention').click();
  expect((await shown(page)).slice(0, 2)).toEqual(['queue', 'attention']);
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();
  await page.reload();
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  expect((await shown(page)).slice(0, 2)).toEqual(['queue', 'attention']);
});

test('nouveaux widgets (lot 9.2) : ajoutés depuis le catalogue, relus après rechargement', async ({
  page,
  isMobile,
}) => {
  const added = [
    'today',
    'status',
    'updates',
    'truenas',
    'truenas_network',
    'watch_stats',
    'my_requests',
    'search',
  ];
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  // Fenêtre du catalogue : widgets rangés par service, plusieurs cochés à la fois.
  await page.getByTestId('layout-add').click();
  const catalog = page.getByTestId('layout-catalog');
  await expect(
    catalog.getByTestId('layout-catalog-group-monitoring').getByTestId('layout-catalog-truenas'),
  ).toBeVisible();
  for (const id of added) await catalog.getByTestId(`layout-catalog-${id}`).click();
  // Aperçu, rendu avec les données du compte : le widget survolé (grand écran),
  // sinon le dernier touché.
  const preview = catalog.getByTestId('layout-catalog-preview');
  const previewed = preview.getByTestId('layout-catalog-preview-widget');
  if (isMobile) {
    await expect(preview.getByTestId('layout-catalog-preview-name')).toHaveText('Recherche rapide');
    await expect(previewed.getByTestId('global-search-open')).toBeAttached();
  } else {
    await catalog.getByTestId('layout-catalog-truenas').hover();
    await expect(preview.getByTestId('layout-catalog-preview-name')).toHaveText('TrueNAS');
    await expect(previewed.getByTestId('truenas-pool').first()).toBeAttached();
  }
  await expect(page.getByTestId('layout-catalog-confirm')).toHaveText('Ajouter 8 widgets');
  await page.getByTestId('layout-catalog-confirm').click();
  expect((await shown(page)).slice(-added.length)).toEqual(added);
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  await page.reload();
  // Sorties du jour : liste ou « aucune sortie » selon le jour des fixtures.
  await expect(
    page.getByTestId('card-today').getByTestId('today-item').or(page.getByTestId('today-empty')),
  ).not.toHaveCount(0);
  // TrueNAS : informations sous les anneaux du processeur et des pools.
  await expect(page.getByTestId('truenas-cpu-facts')).toBeVisible();
  await expect(page.getByTestId('truenas-pool-facts').first()).toBeVisible();
  // Statut des services : relevés du sondeur, disponibilité sur 24 h.
  await expect(page.getByTestId('status-row').first()).toBeVisible();
  await expect(page.getByTestId('card-updates')).toBeVisible();
  await expect(page.getByTestId('truenas-pool').first()).toBeVisible();
  // Réseau TrueNAS : interface principale, adresse et débits.
  const network = page.getByTestId('card-truenas-network');
  await expect(network.getByTestId('interface-address')).not.toHaveText('—');
  await expect(network.getByTestId('interface-in')).toBeVisible();
  await expect(page.getByTestId('watch-stats-time')).toBeVisible();
  // Le compte admin n'est relié à aucun utilisateur Seerr des fixtures.
  await expect(page.getByTestId('my-requests-unlinked')).toBeVisible();
  // Recherche rapide : le champ ouvre la recherche globale.
  await page.getByTestId('card-search').getByTestId('global-search-open').click();
  await expect(
    page.getByPlaceholder('Rechercher un film, une série, un artiste, un livre…'),
  ).toBeVisible();
});

test('widgets du lot 9.3 : débit et VPN, dernières notifications, raccourcis', async ({ page }) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  const catalog = page.getByTestId('layout-catalog');
  for (const id of ['throughput', 'notifications', 'shortcuts'])
    await catalog.getByTestId(`layout-catalog-${id}`).click();
  await page.getByTestId('layout-catalog-confirm').click();
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  // Débit : une ligne par client de téléchargement, VPN Gluetun des fixtures.
  const throughput = page.getByTestId('card-throughput');
  await expect(throughput.locator('[data-client="qbittorrent"]')).toBeVisible();
  await expect(throughput.locator('[data-client="sabnzbd"]')).toBeVisible();
  await expect(throughput.getByTestId('throughput-vpn-facts')).toContainText('203.0.113.7');
  await expect(throughput.getByTestId('throughput-vpn-state')).toContainText('Connecté');

  // Dernières notifications : liste ou message vide selon les tests précédents.
  await expect(
    page
      .getByTestId('card-notifications')
      .getByTestId('notification-row')
      .or(page.getByTestId('notifications-empty')),
  ).not.toHaveCount(0);

  // Raccourcis : une page de Hubarr et une adresse externe, relus après rechargement.
  const shortcuts = page.getByTestId('card-shortcuts');
  await expect(shortcuts.getByTestId('shortcuts-empty')).toBeVisible();
  await shortcuts.getByTestId('shortcuts-edit').click();
  await page.getByTestId('shortcut-add-page').click();
  const firstPage = page.getByTestId('shortcut-page').first();
  const pagePath = (await firstPage.getAttribute('data-path')) ?? '';
  await firstPage.click();
  await page.getByTestId('shortcut-add-url').click();
  const external = page.getByTestId('shortcut-row').nth(1);
  await external.getByTestId('shortcut-label').locator('input').fill('NAS');
  // Adresse refusée : enregistrement impossible.
  await external.getByTestId('shortcut-url').locator('input').fill('ftp://nas');
  await expect(page.getByTestId('shortcuts-save')).toBeDisabled();
  await external.getByTestId('shortcut-url').locator('input').fill('https://nas.example.com');
  await page.getByTestId('shortcuts-save').click();
  await expect(shortcuts.getByTestId('shortcut')).toHaveCount(2);

  await page.reload();
  const links = page.getByTestId('card-shortcuts').getByTestId('shortcut');
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveAttribute('href', new RegExp(`${pagePath}$`));
  await expect(links.nth(1)).toHaveAttribute('href', 'https://nas.example.com');
  await expect(links.nth(1)).toHaveAttribute('target', '_blank');
});

test('widget Prévision du stockage (lot 38) : ajouté depuis le catalogue', async ({ page }) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  const catalog = page.getByTestId('layout-catalog');
  await catalog
    .getByTestId('layout-catalog-group-monitoring')
    .getByTestId('layout-catalog-storage_forecast')
    .click();
  await page.getByTestId('layout-catalog-confirm').click();
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  // Volumes relevés par le sondeur, ou message vide avant le premier relevé.
  const card = page.getByTestId('card-storage-forecast');
  await expect(
    card.getByTestId('storage-forecast-row').or(card.getByTestId('storage-forecast-empty')),
  ).not.toHaveCount(0);
});
