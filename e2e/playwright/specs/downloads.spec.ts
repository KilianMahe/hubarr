// SPDX-License-Identifier: AGPL-3.0-or-later
// Parcours des clients de téléchargement (P3d.6), en desktop et en mobile,
// contre les faux clients : qBittorrent (VPN, pause, fiche, ajout, badge
// Radarr), Transmission (suppression avec les fichiers), Deluge (tout
// reprendre), SABnzbd (file, pause générale, historique), NZBGet
// (suppression) et la page Téléchargements agrégée. Compte en lecture seule :
// fiches sans actions, sans trackers ni pairs, clé d'annonce jamais reçue (#416).

import { expect, test } from '@playwright/test';
import { settledBox, userPage } from './nav';
import { MOCKS_URL } from './env';

test.beforeEach(async ({ request }) => {
  for (const service of ['qbittorrent', 'transmission-mock', 'deluge', 'sabnzbd', 'nzbget']) {
    await request.post(`${MOCKS_URL}/${service}/__reset`);
  }
});

test('qBittorrent : liste, VPN synchronisé, pause, fiche et ajout d’un magnet', async ({
  page,
}) => {
  await page.goto('/qbittorrent');
  const rows = page.getByTestId('torrent-row');
  await expect(rows).toHaveCount(4);
  await expect(page.getByTestId('torrent-vpn')).toContainText('203.0.113.7');
  await expect(page.getByTestId('vpn-sync')).toContainText('Sync');

  const first = rows.filter({ hasText: 'Orbite.Basse' });
  await first.getByTestId('torrent-toggle').click();
  await expect(page.getByText('Torrent mis en pause')).toBeVisible();

  await first.getByText('Orbite.Basse.2019').click();
  const detail = page.getByTestId('torrent-detail');
  await expect(detail).toBeVisible();
  await page.getByTestId('torrent-tab-files').click();
  await expect(detail.getByTestId('torrent-file')).toHaveCount(2);
  await page.keyboard.press('Escape');

  await page.getByTestId('torrent-add-open').click();
  await page
    .getByTestId('torrent-add-urls')
    .locator('textarea')
    .first()
    .fill('magnet:?xt=urn:btih:abc&dn=Nouveau.Film.E2E');
  await page.getByTestId('torrent-add-submit').click();
  await expect(rows.filter({ hasText: 'Nouveau.Film.E2E' })).toHaveCount(1);
});

test('fiche d’un torrent : changer d’onglet ne redimensionne pas la fenêtre', async ({ page }) => {
  await page.goto('/qbittorrent');
  await page
    .getByTestId('torrent-row')
    .filter({ hasText: 'Orbite.Basse' })
    .getByText('Orbite.Basse.2019')
    .click();
  const detail = page.getByTestId('torrent-detail');
  const dialog = page.getByTestId('responsive-dialog').filter({ has: detail });
  await expect(dialog).toBeVisible();
  const before = await settledBox(dialog);
  for (const tab of ['files', 'trackers', 'peers', 'general']) {
    await page.getByTestId(`torrent-tab-${tab}`).click();
    await expect(page.getByTestId(`torrent-tab-${tab}`)).toHaveAttribute('aria-selected', 'true');
    const box = await dialog.boundingBox();
    expect(box?.height).toBeCloseTo(before?.height ?? 0, 0);
    expect(box?.width).toBeCloseTo(before?.width ?? 0, 0);
  }
});

test('qBittorrent : le badge de catégorie ouvre la fiche Radarr', async ({ page }) => {
  await page.goto('/qbittorrent');
  const row = page.getByTestId('torrent-row').filter({ hasText: 'Orbite.Basse' });
  await row.getByTestId('torrent-category').click();
  await expect(page).toHaveURL(/\/medias\/films\/films\/\d+$/);
});

test('Transmission : suppression avec les fichiers', async ({ page }) => {
  await page.goto('/transmission');
  const rows = page.getByTestId('torrent-row');
  await expect(rows).toHaveCount(4);
  await rows.filter({ hasText: 'Distribution.Libre' }).getByTestId('torrent-delete').click();
  await expect(page.getByTestId('torrent-delete-message')).toContainText('Distribution.Libre');
  await page.getByTestId('torrent-delete-files').locator('input').check();
  await page.getByTestId('torrent-delete-confirm').click();
  await expect(rows).toHaveCount(3);
});

test('Deluge : tout reprendre', async ({ page }) => {
  await page.goto('/deluge');
  await expect(page.getByTestId('torrent-row')).toHaveCount(4);
  await expect(page.getByTestId('torrent-filter-paused')).toContainText('1');
  await page.getByTestId('torrent-resume-all').click();
  await expect(page.getByTestId('torrent-filter-paused')).toContainText('0');
});

test('SABnzbd : file, pause générale et historique paginé', async ({ page }) => {
  await page.goto('/usenet/sabnzbd');
  await expect(page.getByTestId('usenet-row')).toHaveCount(3);
  await expect(page.getByTestId('usenet-history-row').first()).toBeVisible();
  await page.getByTestId('usenet-pause-all').click();
  await expect(page.getByTestId('usenet-resume-all')).toBeVisible();
  await page.getByTestId('usenet-history-link').click();
  await expect(page.getByTestId('usenet-history-page-of')).toContainText('1 / 2');
  await page.getByTestId('usenet-history-next').click();
  await expect(page.getByTestId('usenet-history-page-of')).toContainText('2 / 2');
});

test('NZBGet : suppression confirmée', async ({ page }) => {
  await page.goto('/usenet/nzbget');
  const rows = page.getByTestId('usenet-row');
  await expect(rows).toHaveCount(3);
  await rows.first().getByTestId('usenet-delete').click();
  await page.getByTestId('confirm').click();
  await expect(rows).toHaveCount(2);
});

test('page Téléchargements : tous les clients dans une liste, filtre par client', async ({
  page,
  isMobile,
}) => {
  // L'ancienne adresse mène à la page unifiée.
  await page.goto('/medias/films/telechargements');
  await expect(page).toHaveURL(/\/telechargements$/);
  for (const id of ['qbittorrent', 'transmission', 'deluge', 'sabnzbd', 'nzbget']) {
    await expect(page.getByTestId(`downloads-client-${id}`)).toBeVisible();
  }
  const rows = page.getByTestId('download-row');
  await expect(rows.filter({ hasText: 'Orbite.Basse' }).first()).toBeVisible();
  await page.getByTestId('downloads-client-qbittorrent').click();
  await expect(rows.first()).toBeVisible();
  // Fiche d'un torrent au clic ; ajout avec le dossier proposé par le client.
  // Sur mobile, un écran de détail (plan des écarts B5) mène à la fiche complète.
  await page.getByTestId('download-open').first().click();
  if (isMobile) {
    await expect(page.getByTestId('torrent-mobile-detail')).toBeVisible();
    await page.getByTestId('torrent-mobile-details').click();
  }
  await expect(page.getByTestId('torrent-detail')).toBeVisible();
  await page.keyboard.press('Escape');
  if (isMobile) {
    await page.getByTestId('torrent-mobile-detail').getByTestId('dialog-close').click();
  }
  await page.getByTestId('downloads-add').click();
  await expect(page.getByTestId('torrent-add-savepath').locator('input')).toHaveValue('/downloads');
});

test('lecture seule : fiches sans actions, trackers ni pairs (#416)', async ({
  page,
  browser,
  isMobile,
}, info) => {
  const { context, user } = await userPage(page, browser, info, 'telechargements', {
    qbittorrent: 'read',
    sabnzbd: 'read',
  });
  // La clé d'annonce du faux tracker n'arrive jamais au navigateur.
  const leaks: string[] = [];
  user.on('response', async (response) => {
    if (!response.url().includes('/api/')) return;
    const body = await response.text().catch(() => '');
    if (body.includes('e2e-passkey')) leaks.push(response.url());
  });

  await user.goto('/telechargements');
  const rows = user.getByTestId('download-row');
  await expect(rows.filter({ hasText: 'Orbite.Basse' }).first()).toBeVisible();
  await expect(user.getByTestId('download-toggle')).toHaveCount(0);
  await expect(user.getByTestId('downloads-add')).toHaveCount(0);

  await rows.filter({ hasText: 'Orbite.Basse' }).first().getByTestId('download-open').click();
  if (isMobile) {
    const screen = user.getByTestId('torrent-mobile-detail');
    await expect(screen).toBeVisible();
    for (const id of ['torrent-mobile-toggle', 'torrent-mobile-force', 'torrent-mobile-delete']) {
      await expect(user.getByTestId(id)).toBeHidden();
    }
    await user.getByTestId('torrent-mobile-details').click();
  }
  const detail = user.getByTestId('torrent-detail');
  await expect(detail).toBeVisible();
  await expect(user.getByTestId('torrent-tab-files')).toBeVisible();
  await expect(user.getByTestId('torrent-tab-trackers')).toHaveCount(0);
  await expect(user.getByTestId('torrent-tab-peers')).toHaveCount(0);
  await expect(user.getByTestId('detail-toggle')).toBeHidden();
  await expect(user.getByTestId('torrent-more')).toBeHidden();
  await user.getByTestId('torrent-tab-files').click();
  const files = detail.getByTestId('torrent-file');
  await expect(files).toHaveCount(2);
  await expect(files.locator('.v-select')).toHaveCount(0);
  await user.keyboard.press('Escape');
  if (isMobile) {
    await user.getByTestId('torrent-mobile-detail').getByTestId('dialog-close').click();
  }

  // Routes serveur : pas d'action, fiche sans trackers ni pairs.
  const hash = (
    (await (await user.request.get('/api/qbittorrent/torrents?perPage=1')).json()) as {
      torrents: { hash: string }[];
    }
  ).torrents[0]?.hash;
  const sheet = (await (await user.request.get(`/api/qbittorrent/torrent/${hash}`)).json()) as {
    trackers: unknown[];
    peers: unknown[];
  };
  expect(sheet.trackers).toEqual([]);
  expect(sheet.peers).toEqual([]);
  expect(leaks).toEqual([]);

  // Usenet : fiche sans suppression.
  await user.getByTestId('downloads-client-sabnzbd').click();
  await user.getByTestId('download-open').first().click();
  await expect(user.getByTestId('usenet-detail')).toBeVisible();
  await expect(user.getByTestId('usenet-detail-delete')).toBeHidden();
  await context.close();
});
