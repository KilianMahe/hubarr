// SPDX-License-Identifier: AGPL-3.0-or-later
// Accueil en widgets (lot 9 ; grille « Cinéma » du lot 6) : mode édition,
// déplacement au clavier et au pointeur, redimensionnement, retrait,
// enregistrement relu après rechargement ; sur mobile, 2 colonnes, tailles
// S/M/L et boutons avant/après de la barre flottante. La disposition du
// compte est réinitialisée après chaque test.

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL } from './env';
import { enlarge } from './home';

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
  await expect(page.getByTestId('layout-edit')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('hero-fixed')).toHaveText('Zone fixe');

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
  const source = await grid.locator('[data-widget="attention"]').boundingBox();
  const target = await grid.locator('[data-widget="queue"]').boundingBox();
  if (dragHandle === null || source === null || target === null)
    throw new Error('widgets sans dimensions');
  // Point de saisie dans le widget (la poignée déborde du coin).
  const grabX = dragHandle.x + 10 - source.x;
  // Le widget suit le pointeur ; l'emplacement réservé montre où il sera
  // déposé, la disposition ne change qu'au relâchement.
  const placeholder = page.getByTestId('home-grid-placeholder');
  await page.mouse.move(dragHandle.x + 10, dragHandle.y + 10);
  await page.mouse.down();
  await page.mouse.move(target.x + 40, target.y + 40, { steps: 8 });
  await expect(placeholder).toBeVisible();
  await expect(grid.locator('[data-widget="attention"]')).toHaveAttribute('data-floating', '');
  const floating = await grid.locator('[data-widget="attention"]').boundingBox();
  expect(Math.abs((floating?.x ?? 0) - (target.x + 40 - grabX))).toBeLessThan(8);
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

  // Redimensionnement au clavier : « À traiter » passe à 8 colonnes et 3
  // rangées ; la taille s'affiche tant que la poignée a le focus.
  const attention = grid.locator('[data-widget="attention"]');
  await page.getByTestId('home-widget-resize-attention').focus();
  await expect(attention).toHaveClass(/home-widget--selected/);
  await expect(attention.getByTestId('home-widget-size')).toHaveText('6 × 2');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(attention.getByTestId('home-widget-size')).toHaveText('8 × 3');
  await expect(page.getByTestId('home-grid-live')).toContainText('8 colonnes sur 12, 3 rangées');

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
  // 8 colonnes sur 12 (écart de 16 px compris) : plus large qu'une demi-grille ;
  // 3 rangées de 150 px.
  const box = await attention.boundingBox();
  const full = (await grid.boundingBox())?.width ?? 0;
  expect(box?.width ?? 0).toBeGreaterThan(full / 2 + 16);
  expect(Math.round(box?.height ?? 0)).toBe(3 * 150 + 2 * 16);
});

test('accueil en widgets sur mobile : deux colonnes, tailles S/M/L, avant/après, Annuler', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Grille à deux colonnes propre au mobile');
  await page.goto('/tableau-de-bord');
  const grid = page.getByTestId('home-grid');
  await expect(grid.locator('[data-widget="attention"]')).toBeVisible();
  const queue = grid.locator('[data-widget="queue"]');
  const full = (await grid.boundingBox())?.width ?? 0;
  // Files d'attente : taille S par défaut, une colonne sur deux.
  expect((await queue.boundingBox())?.width ?? 0).toBeLessThan(full / 2);

  // Mode édition : la barre flottante remplace le dock.
  await page.getByTestId('layout-edit').click();
  await expect(page.getByTestId('layout-edit')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('layout-toolbar')).toBeVisible();
  await expect(page.getByTestId('mobile-nav')).toBeHidden();

  // Annuler (menu ⋯) restaure la disposition.
  await queue.click();
  await page.getByTestId('layout-move-before').click();
  expect((await shown(page)).slice(0, 2)).toEqual(['queue', 'attention']);
  await page.getByTestId('layout-more').click();
  await page.getByTestId('layout-cancel').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();
  expect((await shown(page)).slice(0, 2)).toEqual(['attention', 'queue']);

  // Sélection, taille M, puis « À traiter » placé après « Files d'attente ».
  await page.getByTestId('layout-edit').click();
  await queue.click();
  await expect(queue).toHaveClass(/home-widget--selected/);
  await page.getByTestId('layout-size-m').click();
  await expect(page.getByTestId('layout-size-m')).toHaveAttribute('aria-pressed', 'true');
  await grid.locator('[data-widget="attention"]').click();
  // S est réservé aux widgets compacts.
  await expect(page.getByTestId('layout-size-s')).toBeDisabled();
  await page.getByTestId('layout-move-after').click();
  expect((await shown(page)).slice(0, 2)).toEqual(['queue', 'attention']);
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();
  await expect(page.getByTestId('mobile-nav')).toBeVisible();

  await page.reload();
  await expect(grid.locator('[data-widget="attention"]')).toBeVisible();
  expect((await shown(page)).slice(0, 2)).toEqual(['queue', 'attention']);
  // Taille M : toute la largeur, une rangée de 140 px.
  const box = await queue.boundingBox();
  expect(Math.round(box?.width ?? 0)).toBe(Math.round(full));
  expect(Math.round(box?.height ?? 0)).toBe(140);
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
    await expect(preview.getByTestId('layout-catalog-preview-name')).toContainText(
      'Recherche rapide',
    );
    await expect(previewed.getByTestId('global-search-open')).toBeAttached();
    // Tailles mobiles de l'ajout : L n'est pas proposé pour la recherche.
    await expect(preview.getByTestId('layout-catalog-size-l')).toBeDisabled();
  } else {
    await catalog.getByTestId('layout-catalog-truenas').hover();
    await expect(preview.getByTestId('layout-catalog-preview-name')).toHaveText('TrueNAS');
    await expect(preview.getByTestId('layout-catalog-preview-size')).toHaveText('12 × 2');
    await expect(previewed.getByTestId('truenas-pool').first()).toBeAttached();
  }
  await expect(page.getByTestId('layout-catalog-confirm')).toHaveText('Ajouter 8 widgets');
  await page.getByTestId('layout-catalog-confirm').click();
  expect((await shown(page)).slice(-added.length)).toEqual(added);
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  // TrueNAS en S sur mobile : rendu compact (rails du processeur, de la
  // mémoire et du pool le plus rempli), détail une fois agrandi.
  if (isMobile) {
    await expect(page.getByTestId('truenas-mini')).toBeVisible();
    await expect(page.getByTestId('truenas-rail-disk')).toContainText('75 %');
    await enlarge(page, ['truenas']);
  }
  await page.reload();
  // Sorties du jour : liste ou « aucune sortie » selon le jour des fixtures.
  await expect(
    page.getByTestId('card-today').getByTestId('today-item').or(page.getByTestId('today-empty')),
  ).not.toHaveCount(0);
  // TrueNAS : informations à côté des anneaux du processeur et des pools ; en L
  // sur mobile, les tuiles qui ne tiennent pas dans la case sont masquées.
  await expect(page.getByTestId('truenas-cpu-facts')).toBeVisible();
  if (isMobile) {
    await expect(page.getByTestId('truenas-pool').first()).toHaveAttribute('data-fit-hidden');
  } else {
    await expect(page.getByTestId('truenas-pool-facts').first()).toBeVisible();
  }
  // Statut des services : relevés du sondeur, disponibilité sur 24 h.
  await expect(page.getByTestId('status-row').first()).toBeVisible();
  await expect(page.getByTestId('card-updates')).toBeVisible();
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

test('widgets du lot 9.3 : débit et VPN, dernières notifications, raccourcis', async ({
  page,
  isMobile,
}) => {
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

  // Débit, une rangée par défaut : rendu compact (barres et débit total).
  const throughput = page.getByTestId('card-throughput');
  await expect(throughput.getByTestId('throughput-mini')).toBeVisible();
  await expect(throughput.getByTestId('throughput-total')).toContainText('/s');
  // Agrandi : une ligne par client de téléchargement, VPN Gluetun des fixtures ;
  // en L sur mobile, ce qui ne tient pas sous la courbe est masqué.
  await enlarge(page, ['throughput']);
  await page.reload();
  await expect(throughput.locator('[data-client="qbittorrent"]')).toBeVisible();
  await expect(throughput.getByTestId('throughput-vpn-facts')).toContainText('203.0.113.7');
  await expect(throughput.getByTestId('throughput-vpn-state')).toContainText('Connecté');
  if (isMobile) {
    await expect(throughput.locator('[data-client="sabnzbd"]')).toHaveAttribute('data-fit-hidden');
    await expect(throughput.getByTestId('throughput-vpn')).toHaveAttribute('data-fit-hidden');
  } else {
    await expect(throughput.locator('[data-client="sabnzbd"]')).toBeVisible();
    await expect(throughput.getByTestId('throughput-vpn')).toBeVisible();
  }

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

test('widget Place récupérable (#377) : calcul lancé depuis le widget, total et titres', async ({
  page,
}) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  await page
    .getByTestId('layout-catalog')
    .getByTestId('layout-catalog-group-libraries')
    .getByTestId('layout-catalog-reclaimable')
    .click();
  await page.getByTestId('layout-catalog-confirm').click();
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  // Sans calcul (ou après celui d'un autre test) : « Calculer » lance les calculs manquants.
  const card = page.getByTestId('card-reclaimable');
  const compute = card.getByTestId('reclaimable-compute');
  const total = card.getByTestId('reclaimable-total');
  await expect(compute.or(total)).toBeVisible();
  if (await compute.isVisible()) await compute.click();
  await expect(total).toBeVisible({ timeout: 30_000 });
  // Calcul neuf : celui d'un autre test peut avoir perdu le film exclu par
  // cleanup.spec.ts (vider les exclusions ne recalcule pas les suggestions).
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const refresh = await page.request.post('/api/nettoyage/refresh', {
    headers: { 'x-csrf-token': token },
  });
  expect(refresh.ok()).toBe(true);

  // Agrandi (L sur mobile, où il arrive en S) : répartition et plus gros titres.
  await enlarge(page, ['reclaimable']);
  await page.reload();
  await expect(card.getByTestId('reclaimable-part')).toHaveCount(2);
  // Faux Plex : aucun film vu, le film du faux Radarr est proposé au nettoyage.
  const item = card.getByTestId('reclaimable-item').filter({ hasText: 'Ascenseur pour Kepler' });
  await expect(item).toBeVisible();
  await item.click();
  await expect(page).toHaveURL(/\/medias\/[a-z0-9-]+\/films\/\d+$/);
});

test('widget Bilan de la semaine (#378) : chiffres en compact, tuiles et ajouts en grand', async ({
  page,
  isMobile,
}) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  await page
    .getByTestId('layout-catalog')
    .getByTestId('layout-catalog-group-libraries')
    .getByTestId('layout-catalog-weekly_digest')
    .click();
  await page.getByTestId('layout-catalog-confirm').click();
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  const card = page.getByTestId('card-weekly-digest');
  await expect(card).toContainText('Bilan de la semaine');

  // Agrandi : tuiles (sur PC, deux films du faux Radarr ; sur mobile, case
  // étroite, le total des ajouts), visionnage selon Tracearr, puis la rangée
  // des ajouts ; un film ouvre son aperçu rapide.
  await enlarge(page, ['weekly_digest']);
  await page.reload();
  const tiles = card.getByTestId('weekly-digest-tiles');
  if (isMobile) await expect(tiles.locator('[data-tile="additions"]')).toBeVisible();
  else await expect(tiles.locator('[data-tile="movies"]')).toContainText('2');
  await expect(tiles.locator('[data-tile="watch"]')).toBeVisible();
  const movie = card
    .getByTestId('weekly-digest-card-item')
    .filter({ hasText: 'Orbite Basse' })
    .first();
  await expect(movie).toBeVisible();
  await movie.click();
  await expect(page.getByTestId('quicklook')).toBeVisible();
});

test('widget Sous-titres manquants (#379) : compteurs, langues et recherche automatique', async ({
  page,
  request,
  isMobile,
}) => {
  await request.post(`${MOCKS_URL}/bazarr/__reset`);
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  await page
    .getByTestId('layout-catalog')
    .getByTestId('layout-catalog-group-libraries')
    .getByTestId('layout-catalog-subtitles')
    .click();
  await page.getByTestId('layout-catalog-confirm').click();
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  const card = page.getByTestId('card-subtitles');
  await expect(card).toContainText('Sous-titres manquants');
  // Sur mobile (S par défaut) : deux films et un épisode du faux Bazarr en grand
  // (index construit en arrière-plan au premier passage, relu toutes les 5 s).
  if (isMobile) {
    const figures = card.getByTestId('subtitles-figures');
    await expect(figures.locator('[data-count="movies"]')).toContainText('2', {
      timeout: 20_000,
    });
    await expect(figures.locator('[data-count="episodes"]')).toContainText('1');
  }

  // Agrandi : tuiles, puis les titres les plus manquants avec leurs langues ;
  // la recherche automatique est lancée depuis le widget.
  await enlarge(page, ['subtitles']);
  await page.reload();
  await expect(card.getByTestId('subtitles-tiles').locator('[data-tile="movies"]')).toContainText(
    '2',
    { timeout: 20_000 },
  );
  const item = card.getByTestId('subtitles-item').filter({ hasText: 'Orbite Basse III' });
  await expect(item.getByTestId('subtitles-langs')).toContainText('FR, EN');
  await item.getByTestId('subtitles-auto').click();
  await expect(page.getByText('Recherche automatique lancée')).toBeVisible();
});

test('widget Statistiques des indexeurs (#383) : requêtes, taux d’échec et tableau par indexeur', async ({
  page,
  isMobile,
}) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  await page
    .getByTestId('layout-catalog')
    .getByTestId('layout-catalog-group-downloads')
    .getByTestId('layout-catalog-indexer_stats')
    .click();
  await page.getByTestId('layout-catalog-confirm').click();
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  const card = page.getByTestId('card-indexer-stats');
  await expect(card).toContainText('Statistiques des indexeurs');
  // Sur mobile (S par défaut) : 72 requêtes du faux Prowlarr, 4 échecs sur 78.
  if (isMobile) {
    const figures = card.getByTestId('indexer-stats-figures');
    await expect(figures.locator('[data-figure="queries"]')).toContainText('72');
    await expect(figures.locator('[data-figure="failure-rate"]')).toContainText('5,1');
  }

  // Agrandi : tuiles des totaux, puis l'indexeur en échec en tête du tableau.
  await enlarge(page, ['indexer_stats']);
  await page.reload();
  const tiles = card.getByTestId('indexer-stats-tiles');
  await expect(tiles.locator('[data-tile="queries"]')).toContainText('72');
  await expect(tiles.locator('[data-tile="grabs"]')).toContainText('6');
  await expect(tiles.locator('[data-tile="failures"]')).toContainText('4');
  await expect(tiles.locator('[data-tile="response"]')).toContainText('233');
  const first = card.getByTestId('indexer-stats-row').first();
  await expect(first).toContainText('Archives Lentes');
  await expect(first.getByTestId('indexer-stats-failures')).toHaveText('4');
});

test('widget Charge du serveur (#382) : processeur, transcodages, débit et courbes', async ({
  page,
  isMobile,
}) => {
  // Lectures en cours fusionnées des fixtures (même lecture que la page Activité).
  const now = (await (await page.request.get('/api/activite/en-cours')).json()) as {
    streamCount: number;
    transcodeCount: number;
  };
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  await page
    .getByTestId('layout-catalog')
    .getByTestId('layout-catalog-group-monitoring')
    .getByTestId('layout-catalog-server_load')
    .click();
  await page.getByTestId('layout-catalog-confirm').click();
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  const card = page.getByTestId('card-server-load');
  await expect(card).toContainText('Charge du serveur');
  // Sur mobile (S par défaut) : valeurs seules ; processeur du faux TrueNAS à 23,5 %.
  if (isMobile) {
    const figures = card.getByTestId('server-load-figures');
    await expect(figures.locator('[data-figure="cpu"]')).toContainText('24 %');
    await expect(figures.locator('[data-figure="transcodes"]')).toContainText(
      String(now.transcodeCount),
    );
    await expect(figures.locator('[data-figure="down"]')).toContainText('/s');
    await enlarge(page, ['server_load']);
    await page.reload();
  }

  // Case haute : quatre rails, puis les courbes dès le deuxième relevé (10 s).
  await expect(card.locator('[data-rail="cpu"]')).toContainText('24 %');
  await expect(card.locator('[data-rail="transcodes"]')).toContainText(
    `${String(now.transcodeCount)} / ${String(now.streamCount)}`,
  );
  await expect(card.locator('[data-rail="down"]')).toContainText('/s');
  await expect(card.locator('[data-rail="net"]')).toContainText('/s');
  await expect(card.getByTestId('server-load-chart')).toBeVisible({ timeout: 25_000 });
  await expect(card.locator('[data-series="cpu"]')).toBeAttached();
});

test('widget Suivi des demandes (#380) : en cours, étape réelle et action d’un blocage', async ({
  page,
  isMobile,
}) => {
  // Demandes approuvées : Cartographes (9005) en téléchargement dans le faux
  // Radarr, Minuit à Valparaíso (9007) sorti sans fichier ni téléchargement.
  await page.request.post(`${MOCKS_URL}/seerr/__reset`);
  for (const tmdbId of [9005, 9007])
    await page.request.post(`${MOCKS_URL}/seerr/__request`, {
      data: { tmdbId, status: 2, mediaStatus: 3 },
    });
  try {
    await page.goto('/tableau-de-bord');
    await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
    await page.getByTestId('layout-edit').click();
    await page.getByTestId('layout-add').click();
    await page
      .getByTestId('layout-catalog')
      .getByTestId('layout-catalog-group-requests')
      .getByTestId('layout-catalog-request_tracking')
      .click();
    await page.getByTestId('layout-catalog-confirm').click();
    await page.getByTestId('layout-save').click();
    await expect(page.getByTestId('layout-toolbar')).toBeHidden();

    const card = page.getByTestId('card-request-tracking');
    await expect(card).toContainText('Suivi des demandes');
    // Sur mobile (S par défaut) : 4 demandes en cours (2 en attente du faux
    // Seerr et les 2 ajoutées), dont 1 bloquée.
    if (isMobile) {
      await expect(card.getByTestId('request-tracking-total')).toHaveText('4');
      await expect(card.getByTestId('request-tracking-blocked')).toContainText('dont 1 bloquée');
    }

    // Agrandi : la demande bloquée d'abord, avec son motif et l'action vers la fiche.
    await enlarge(page, ['request_tracking']);
    await page.reload();
    const rows = card.getByTestId('request-tracking-row');
    const blocked = rows.first();
    await expect(blocked).toHaveAttribute('data-issue', 'no_release');
    await expect(blocked).toContainText('Minuit à Valparaíso');
    await expect(blocked.getByTestId('request-tracking-state')).toContainText('Aucune release');
    await expect(blocked.getByTestId('request-tracking-issue')).toContainText(
      'Aucune release trouvée',
    );
    const downloading = rows.filter({ hasText: 'Cartographes' });
    await expect(downloading).toHaveAttribute('data-stage', 'downloading');
    await expect(downloading).toContainText('75 %');
    await blocked.getByTestId('request-tracking-action').click();
    await expect(page).toHaveURL(/\/medias\/[^/]+\/films\/\d+$/);
  } finally {
    await page.request.post(`${MOCKS_URL}/seerr/__reset`);
  }
});
