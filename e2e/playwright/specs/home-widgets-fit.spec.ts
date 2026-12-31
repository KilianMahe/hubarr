// SPDX-License-Identifier: AGPL-3.0-or-later
// Widgets de l'accueil sans barre de défilement (ticket #372) : chaque widget,
// à chaque hauteur permise sur PC et à chaque taille S/M/L sur mobile, ajuste
// son contenu à sa case au lieu de défiler. La disposition du compte est
// réinitialisée après le test.

import { expect, test, type Page } from '@playwright/test';
import { BOOKORBIT_PERSONAL_KEY } from './env';

type MobileSize = 's' | 'm' | 'l';

/**
 * Gabarit des widgets (`HOME_WIDGET_SIZES` de `packages/shared`) : largeur par
 * défaut, hauteurs minimale et maximale (rangées), tailles mobiles permises.
 */
const WIDGETS: [id: string, w: number, hMin: number, hMax: number, m: MobileSize[]][] = [
  ['stats', 12, 1, 2, ['s', 'm', 'l']],
  ['attention', 6, 1, 5, ['m', 'l']],
  ['queue', 6, 1, 5, ['s', 'm', 'l']],
  ['upcoming', 12, 2, 3, ['m', 'l']],
  ['trending', 6, 2, 3, ['m', 'l']],
  ['downloads', 6, 2, 4, ['m', 'l']],
  ['requests', 6, 1, 5, ['s', 'm', 'l']],
  ['plex', 6, 1, 5, ['s', 'm', 'l']],
  ['health', 6, 1, 5, ['m', 'l']],
  ['disks', 6, 1, 5, ['m', 'l']],
  ['transmission', 6, 1, 5, ['s', 'm', 'l']],
  ['watchlist', 12, 2, 3, ['m', 'l']],
  ['recent', 12, 2, 3, ['m', 'l']],
  ['today', 6, 2, 3, ['m', 'l']],
  ['resume', 6, 1, 4, ['m', 'l']],
  ['status', 6, 1, 5, ['m', 'l']],
  ['updates', 4, 1, 5, ['m', 'l']],
  ['truenas', 12, 1, 4, ['s', 'm', 'l']],
  ['truenas_network', 6, 1, 4, ['s', 'm', 'l']],
  ['truenas_disk_io', 6, 1, 4, ['s', 'm', 'l']],
  ['watch_stats', 6, 1, 4, ['m', 'l']],
  ['my_requests', 6, 1, 5, ['m', 'l']],
  ['search', 6, 1, 1, ['s', 'm']],
  ['throughput', 6, 1, 4, ['s', 'm', 'l']],
  ['notifications', 6, 1, 5, ['m', 'l']],
  ['shortcuts', 6, 1, 4, ['m', 'l']],
  ['recommended', 12, 2, 3, ['m', 'l']],
  ['storage_forecast', 6, 1, 5, ['s', 'm', 'l']],
  ['reclaimable', 4, 1, 5, ['s', 'm', 'l']],
  ['weekly_digest', 6, 1, 4, ['s', 'm', 'l']],
  ['subtitles', 4, 1, 5, ['s', 'm', 'l']],
  ['indexer_stats', 6, 1, 5, ['s', 'm', 'l']],
  ['request_tracking', 6, 1, 5, ['s', 'm', 'l']],
  ['server_load', 6, 1, 4, ['s', 'm', 'l']],
  ['gpu', 6, 1, 4, ['s', 'm', 'l']],
  ['bookorbit_recent', 6, 2, 3, ['m', 'l']],
  ['bookorbit_reading', 6, 1, 4, ['m', 'l']],
  ['bookorbit_stats', 6, 1, 4, ['m', 'l']],
  ['audiobookshelf_recent', 6, 2, 3, ['m', 'l']],
  ['audiobookshelf_listening', 6, 1, 4, ['m', 'l']],
];

async function csrf(page: Page): Promise<string> {
  return ((await (await page.request.get('/api/auth/csrf')).json()) as { token: string }).token;
}

/** Enregistre la disposition `widgets`, puis recharge l'accueil et attend ses données. */
async function showLayout(
  page: Page,
  widgets: { id: string; w: number; h: number; m: MobileSize }[],
): Promise<void> {
  const response = await page.request.post('/api/tableau-de-bord/disposition', {
    headers: { 'x-csrf-token': await csrf(page) },
    data: { version: 2, widgets },
  });
  expect(response.ok()).toBe(true);
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('home-grid').locator('[data-widget]').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
}

/**
 * Éléments des widgets qui défilent (ou débordent de leur case), avec leurs
 * mesures. Script exécuté dans la page (le typage des specs n'a pas le DOM).
 */
const SCROLLERS = `(() => {
  const found = [];
  for (const cell of document.querySelectorAll('[data-test="home-grid"] [data-widget]')) {
    const id = cell.dataset.widget;
    for (const el of [cell, ...cell.querySelectorAll('*')]) {
      const overflowY = getComputedStyle(el).overflowY;
      const scrolls = overflowY === 'auto' || overflowY === 'scroll' || el === cell;
      if (scrolls && el.scrollHeight > el.clientHeight + 1) {
        const name = el.classList[0] || el.tagName.toLowerCase();
        found.push(id + ' · ' + name + ' : ' + el.scrollHeight + ' > ' + el.clientHeight);
      }
    }
  }
  return found;
})()`;

async function scrollers(page: Page): Promise<string[]> {
  return page.evaluate<string[]>(SCROLLERS);
}

// « Statistiques de lecture » n'est proposé qu'avec une clé BookOrbit personnelle (#527).
test.beforeEach(async ({ page }) => {
  const saved = await page.request.post('/api/profil/bookorbit', {
    headers: { 'x-csrf-token': await csrf(page) },
    data: { apiKey: BOOKORBIT_PERSONAL_KEY },
  });
  expect(saved.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  await page.request.post('/api/tableau-de-bord/disposition/reinitialiser', {
    headers: { 'x-csrf-token': await csrf(page) },
  });
  await page.request.post('/api/profil/bookorbit/delete', {
    headers: { 'x-csrf-token': await csrf(page) },
  });
});

test('widgets de l’accueil : aucun ne défile, quelle que soit sa taille', async ({
  page,
  isMobile,
}) => {
  test.slow();
  if (isMobile) {
    for (const size of ['s', 'm', 'l'] as const) {
      await showLayout(
        page,
        WIDGETS.filter(([, , , , m]) => m.includes(size)).map(([id, w, h]) => ({
          id,
          w,
          h,
          m: size,
        })),
      );
      expect(await scrollers(page), `taille ${size}`).toEqual([]);
    }
    return;
  }
  for (let h = 1; h <= 5; h += 1) {
    await showLayout(
      page,
      WIDGETS.filter(([, , hMin, hMax]) => hMin <= h && h <= hMax).map(([id, w, , , m]) => ({
        id,
        w,
        h,
        m: m[0] ?? 'm',
      })),
    );
    expect(await scrollers(page), `${String(h)} rangée(s)`).toEqual([]);
  }
});

test('taille S sur mobile (#587) : nombre de lectures, volume le plus proche de la saturation', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'taille propre au mobile');
  await showLayout(page, [
    { id: 'plex', w: 6, h: 2, m: 's' },
    { id: 'storage_forecast', w: 6, h: 2, m: 's' },
  ]);
  const activity = page.getByTestId('card-activity');
  await expect(activity.getByTestId('activity-tile-count')).toHaveText(/^\d+$/);
  await expect(activity.getByTestId('activity-row')).toHaveCount(0);
  const storage = page.getByTestId('card-storage-forecast');
  await expect(
    storage.getByTestId('storage-forecast-tile').or(storage.getByTestId('storage-forecast-empty')),
  ).toHaveCount(1);
  await expect(storage.getByTestId('storage-forecast-row')).toHaveCount(0);
});

test('Activité média en cours (#603) : lectures de Plex, Emby et Jellyfin réunies', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'case trop basse sur mobile pour toutes les lectures');
  await showLayout(page, [{ id: 'plex', w: 12, h: 5, m: 'l' }]);
  const activity = page.getByTestId('card-activity');
  await expect(activity).toContainText('Activité média en cours');
  const rows = activity.getByTestId('activity-row');
  await expect(rows.filter({ hasText: 'Le Phare des Brumes' })).toHaveCount(1);
  await expect(rows.filter({ hasText: 'Les Lanternes' })).toHaveCount(1);
  await rows.filter({ hasText: 'Le Phare des Brumes' }).getByRole('button').first().click();
  await expect(page.getByTestId('session-detail-title')).toHaveText('Le Phare des Brumes');
});

test('réseau TrueNAS en case compacte (#588) : débits entrant et sortant seuls', async ({
  page,
}) => {
  await showLayout(page, [{ id: 'truenas_network', w: 6, h: 1, m: 's' }]);
  const network = page.getByTestId('card-truenas-network');
  await expect(network.getByTestId('truenas-network-tile-in')).toBeVisible();
  await expect(network.getByTestId('truenas-network-tile-out')).toBeVisible();
  await expect(network.getByTestId('interface-address')).toHaveCount(0);
  expect(await scrollers(page)).toEqual([]);
});

test('réseau TrueNAS en L sur mobile (#607) : adresse, débits et courbe', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'taille propre au mobile');
  await showLayout(page, [{ id: 'truenas_network', w: 6, h: 2, m: 'l' }]);
  const network = page.getByTestId('card-truenas-network');
  await expect(network.getByTestId('interface-address')).toBeVisible();
  await expect(network.getByTestId('interface-in')).toBeVisible();
  const chart = network.getByTestId('interface-chart');
  await expect(chart.locator('svg').first()).toBeVisible();
  await expect(chart).not.toHaveAttribute('data-fit-hidden');
  expect(await scrollers(page)).toEqual([]);
});

test('disques TrueNAS (#605) : débits de lecture et d’écriture, courbe ; case compacte', async ({
  page,
}) => {
  await showLayout(page, [{ id: 'truenas_disk_io', w: 6, h: 2, m: 'l' }]);
  const card = page.getByTestId('card-truenas-disk-io');
  await expect(card.getByTestId('disk-io-read')).not.toHaveText('—');
  await expect(card.getByTestId('disk-io-write')).not.toHaveText('—');
  await showLayout(page, [{ id: 'truenas_disk_io', w: 6, h: 1, m: 's' }]);
  await expect(card.getByTestId('truenas-disk-io-tile-read')).toBeVisible();
  await expect(card.getByTestId('truenas-disk-io-tile-write')).toBeVisible();
  await expect(card.getByTestId('truenas-disk-io')).toHaveCount(0);
  expect(await scrollers(page)).toEqual([]);
});
