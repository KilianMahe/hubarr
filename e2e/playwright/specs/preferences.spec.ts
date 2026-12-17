// SPDX-License-Identifier: AGPL-3.0-or-later
// Préférences d'affichage du compte (page Profil), en desktop et en mobile :
// la bibliothèque Radarr et la liste qBittorrent s'ouvrent sur le mode et le
// filtre choisis ; un changement fait sur la page ne survit pas à la visite ;
// la cadence de rafraîchissement part avec le flux temps réel ; le dock mobile
// suit les entrées épinglées (lot 4B) ; le menu PC suit l'ordre et les
// masquages choisis par le compte (ticket #408) ; les pages Livres de
// Chaptarr et de BookOrbit, et leurs onglets Auteurs et Séries, s'ouvrent sur
// le mode choisi (#558).

import { expect, test, type Page } from '@playwright/test';
import { LIBRARY, MOCKS_URL, SERIES_LIBRARY } from './env';

test.beforeEach(async ({ request }) => {
  for (const service of ['radarr', 'qbittorrent']) {
    await request.post(`${MOCKS_URL}/${service}/__reset`);
  }
});

async function choose(page: Page, field: string, option: RegExp | string): Promise<void> {
  await page.getByTestId(field).click();
  const listbox = page.locator('.v-overlay--active [role="listbox"]');
  await listbox
    .getByRole(
      'option',
      typeof option === 'string' ? { name: option, exact: true } : { name: option },
    )
    .click();
  // Menu refermé avant le champ suivant (sinon deux listes ouvertes à la fois).
  await expect(listbox).toHaveCount(0);
}

async function savePreferences(page: Page): Promise<void> {
  await page.getByTestId('profile-preferences-save').click();
  await expect(page.getByText("Préférences d'affichage enregistrées.")).toBeVisible();
}

test('les pages s’ouvrent sur les préférences d’affichage du compte', async ({ page }) => {
  await page.goto('/profil');
  const card = page.getByTestId('profile-preferences');
  await expect(card).toBeVisible();
  try {
    await choose(page, 'pref-movies-view', 'Tableau');
    await choose(page, 'pref-torrents-view', 'Liste');
    await choose(page, 'pref-torrents-filter', 'En cours');
    await savePreferences(page);

    await page.goto(LIBRARY);
    await expect(page.locator('.movie-table')).toBeVisible();

    const filtered = page.waitForRequest(
      (request) =>
        request.url().includes('/api/qbittorrent/torrents?') &&
        request.url().includes('filter=downloading'),
    );
    await page.goto('/qbittorrent');
    await filtered;
    await expect(page.getByTestId('torrent-rows')).toHaveAttribute('data-view', 'list');

    // Un autre mode choisi sur la page ne vaut que pour la visite.
    await page.goto(LIBRARY);
    await page.getByTestId('movies-view-menu').click();
    await page.getByTestId('view-extended').click();
    await expect(page.locator('.movie-table')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.movie-table')).toBeVisible();
  } finally {
    await page.goto('/profil');
    await choose(page, 'pref-movies-view', /^Automatique/);
    await choose(page, 'pref-torrents-view', 'Tableau');
    await choose(page, 'pref-torrents-filter', 'Tous');
    await savePreferences(page);
  }
});

test('les pages Livres s’ouvrent sur le mode d’affichage du compte (#558)', async ({ page }) => {
  await page.goto('/profil');
  await expect(page.getByTestId('profile-preferences')).toBeVisible();
  // Audible a aussi son sélecteur (son ouverture est couverte par Vitest).
  await expect(page.getByTestId('pref-audible-view')).toBeVisible();
  try {
    await choose(page, 'pref-chaptarr-view', 'Tableau');
    await choose(page, 'pref-bookorbit-view', 'Étendu');
    await savePreferences(page);

    await page.goto('/livres');
    await expect(page.getByTestId('books-content')).toHaveAttribute('data-view', 'table');
    await expect(page.getByTestId('book-table-row').first()).toBeVisible();
    // Un autre mode choisi sur la page ne vaut que pour la visite.
    await page.getByTestId('books-view-menu').click();
    await page.getByTestId('view-wall').click();
    await expect(page.getByTestId('books-content')).toHaveAttribute('data-view', 'wall');
    await page.reload();
    await expect(page.getByTestId('books-content')).toHaveAttribute('data-view', 'table');
    // La préférence du service vaut pour ses onglets Auteurs et Séries.
    await page.goto('/livres/auteurs');
    await expect(page.getByTestId('authors-content')).toHaveAttribute('data-view', 'table');
    await expect(page.getByTestId('author-table-row').first()).toBeVisible();

    await page.goto('/livres/bookorbit');
    await expect(page.getByTestId('bookorbit-content')).toHaveAttribute('data-view', 'extended');
    await expect(page.getByTestId('bookorbit-book-row').first()).toBeVisible();
    await page.getByTestId('bookorbit-view-menu').click();
    await page.getByTestId('view-table').click();
    await expect(page.getByTestId('bookorbit-table-row').first()).toBeVisible();
    await page.goto('/livres/bookorbit/series');
    await expect(page.getByTestId('bookorbit-groups-content')).toHaveAttribute(
      'data-view',
      'extended',
    );
    await expect(page.getByTestId('bookorbit-series-row').first()).toBeVisible();
  } finally {
    await page.goto('/profil');
    await choose(page, 'pref-chaptarr-view', /^Automatique/);
    await choose(page, 'pref-bookorbit-view', /^Automatique/);
    await savePreferences(page);
  }
});

test('la cadence Rapide part avec le flux temps réel (lot 25)', async ({ page }) => {
  await page.goto('/profil');
  await expect(page.getByTestId('profile-preferences')).toBeVisible();
  try {
    await choose(page, 'pref-refresh-rate', 'Rapide');
    await expect(page.getByText(/Vitesses chaque seconde/)).toBeVisible();
    await savePreferences(page);

    const stream = page.waitForRequest(
      (request) => request.url().includes('/api/events?') && request.url().includes('rate=fast'),
    );
    await page.goto('/qbittorrent');
    await stream;
  } finally {
    await page.goto('/profil');
    await choose(page, 'pref-refresh-rate', 'Normal');
    await savePreferences(page);
  }
});

test('dock mobile : entrées épinglées par le compte, réordonnées au clavier (lot 4B)', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Dock propre au mobile');
  await page.goto('/profil');
  const setting = page.getByTestId('dock-setting');
  await expect(setting.getByTestId('dock-summary')).toHaveText(
    'Accueil · Films · Séries · Calendrier · Plus',
  );
  const dialog = page.getByTestId('dock-dialog');
  try {
    await setting.getByTestId('dock-edit').click();
    await expect(dialog.getByTestId('dock-full')).toBeVisible();
    await dialog.locator('[data-dock-pinned="series"]').getByTestId('dock-unpin').click();
    await dialog.locator('[data-dock-available="downloads"]').getByTestId('dock-pin').click();
    // Monter au clavier : Entrée sur le bouton, trois fois.
    const up = dialog.locator('[data-dock-pinned="downloads"]').getByTestId('dock-move-up');
    for (let i = 0; i < 3; i++) {
      await up.focus();
      await page.keyboard.press('Enter');
    }
    await expect
      .poll(async () =>
        Promise.all(
          (await dialog.locator('[data-dock-pinned]').all()).map((row) =>
            row.getAttribute('data-dock-pinned'),
          ),
        ),
      )
      .toEqual(['downloads', 'home', 'films', 'calendar', 'more']);
    await dialog.getByTestId('dock-save').click();
    await expect(page.getByText('Dock enregistré.')).toBeVisible();
    await expect(dialog).toBeHidden();

    const dock = page.getByTestId('mobile-nav');
    await expect(dock.locator('a')).toHaveCount(5);
    await expect(page.getByTestId('mobile-nav-series')).toHaveCount(0);
    await page.getByTestId('mobile-nav-downloads').click();
    await expect(page).toHaveURL(/\/telechargements$/);
    // Page du dock : entrée active, pas de retour vers Plus.
    await expect(page.getByTestId('mobile-nav-downloads')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('page-back')).toHaveCount(0);
    // Séries, retirée du dock, devient une page de second niveau (retour, Plus actif).
    await page.goto(SERIES_LIBRARY);
    await expect(page.getByTestId('page-back')).toBeVisible();
    await expect(page.getByTestId('mobile-nav-more')).toHaveAttribute('aria-current', 'page');
  } finally {
    await page.goto('/profil');
    await page.getByTestId('dock-edit').click();
    await dialog.getByTestId('dock-default').click();
    await dialog.getByTestId('dock-save').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('dock-summary')).toHaveText(
      'Accueil · Films · Séries · Calendrier · Plus',
    );
  }
});

test('menu PC : sections et entrées masquées et réordonnées par le compte (#408)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Barre latérale propre au PC');
  await page.goto('/profil');
  const setting = page.getByTestId('sidebar-setting');
  await expect(setting.getByTestId('sidebar-summary')).toHaveText('Par défaut');
  const dialog = page.getByTestId('sidebar-dialog');
  const drawer = page.getByTestId('nav-drawer');
  const drawerItems = async () =>
    Promise.all(
      (await drawer.locator('[data-drawer-item]').all()).map((row) =>
        row.getAttribute('data-drawer-item'),
      ),
    );
  try {
    await setting.getByTestId('sidebar-edit').click();
    // Accueil : toujours visible, sans commande.
    await expect(
      dialog.locator('[data-sidebar-item="sidebar.nav.home"]').getByTestId('sidebar-item-toggle'),
    ).toHaveCount(0);
    // Masque Découvrir ; monte Séries au clavier ; Infrastructure en premier ; masque Pipeline.
    await dialog.locator('[data-sidebar-item="tmdb"]').getByTestId('sidebar-item-toggle').click();
    const up = dialog.locator('[data-sidebar-item="sonarr"]').getByTestId('sidebar-item-up');
    await up.focus();
    await page.keyboard.press('Enter');
    const sectionUp = dialog
      .locator('[data-sidebar-section="infrastructure"]')
      .getByTestId('sidebar-section-up')
      .first();
    for (let i = 0; i < 2; i++) await sectionUp.click();
    await dialog
      .locator('[data-sidebar-section="pipeline"]')
      .getByTestId('sidebar-section-toggle')
      .first()
      .click();
    await dialog.getByTestId('sidebar-save').click();
    await expect(page.getByText('Menu enregistré.')).toBeVisible();
    await expect(dialog).toBeHidden();

    await expect.poll(drawerItems).not.toContain('tmdb');
    const items = await drawerItems();
    expect(items[0]).toBe('sidebar.nav.home');
    expect(items).not.toContain('downloads');
    expect(items.indexOf('monitoring')).toBeLessThan(items.indexOf('sonarr'));
    expect(items.indexOf('sonarr')).toBeLessThan(items.indexOf('radarr'));
  } finally {
    await page.goto('/profil');
    await page.getByTestId('sidebar-edit').click();
    await dialog.getByTestId('sidebar-default').click();
    await dialog.getByTestId('sidebar-save').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('sidebar-summary')).toHaveText('Par défaut');
  }
});

test('page Plus : suit le menu du compte, personnalisé depuis la page (#557)', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Page Plus propre au mobile');
  await page.goto('/plus');
  const more = page.getByTestId('more-view');
  const dialog = page.getByTestId('sidebar-dialog');
  const sections = async () =>
    Promise.all(
      (await more.locator('[data-more-section]').all()).map((row) =>
        row.getAttribute('data-more-section'),
      ),
    );
  await expect(more.locator('[data-drawer-item="tmdb"]')).toBeVisible();
  try {
    await more.getByTestId('more-customize').click();
    await expect(dialog).toBeVisible();
    // Masque Découvrir ; Infrastructure en premier.
    await dialog.locator('[data-sidebar-item="tmdb"]').getByTestId('sidebar-item-toggle').click();
    const sectionUp = dialog
      .locator('[data-sidebar-section="infrastructure"]')
      .getByTestId('sidebar-section-up')
      .first();
    for (let i = 0; i < 2; i++) await sectionUp.click();
    await dialog.getByTestId('sidebar-save').click();
    await expect(page.getByText('Menu enregistré.')).toBeVisible();
    await expect(dialog).toBeHidden();

    await expect(more.locator('[data-drawer-item="tmdb"]')).toHaveCount(0);
    // Explorer en tête (tête du menu), puis Infrastructure remontée.
    expect((await sections()).slice(0, 2)).toEqual([
      'sidebar.section.explore',
      'sidebar.section.infrastructure',
    ]);
    // Même réglage dans le profil, ligne affichée sur mobile.
    await page.goto('/profil');
    await expect(page.getByTestId('sidebar-summary')).toHaveText('Personnalisé · 1 entrée masquée');
  } finally {
    await page.goto('/plus');
    await more.getByTestId('more-customize').click();
    await dialog.getByTestId('sidebar-default').click();
    await dialog.getByTestId('sidebar-save').click();
    await expect(dialog).toBeHidden();
    await expect(more.locator('[data-drawer-item="tmdb"]')).toBeVisible();
  }
});
